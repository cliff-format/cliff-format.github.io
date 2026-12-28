// Compare the same local route and viewport before and after a change.
import { chromium, median } from "./browser.mjs";

const browser = await chromium.launch({ channel: "msedge", headless: true });
const browserSession = await browser.newBrowserCDPSession();
const processes = async () => (await browserSession.send("SystemInfo.getProcessInfo")).processInfo;
const cpu = (from, to) => Math.round(1000 * to.reduce((sum, p) =>
  sum + p.cpuTime - (from.find(prev => prev.id === p.id)?.cpuTime ?? p.cpuTime), 0));
const route = process.env.ROUTE ?? "/ui/?t=dark";
const ports = (process.env.PORT ?? "4321").split(",");
const samples = new Map(ports.map(port => [port, []]));
const runs = Number(process.env.RUNS ?? 3);
const viewport = { width: 1440, height: 900 };

async function measure(run, port) {
  const url = "http://127.0.0.1:" + port + route;
  const page = await browser.newPage({ viewport });
  page.on("pageerror", e => console.error(e.message));
  const client = await page.context().newCDPSession(page);
  await client.send("Performance.enable");
  const metrics = async () => Object.fromEntries((await client.send("Performance.getMetrics")).metrics
    .map(metric => [metric.name, metric.value]));
  await page.addInitScript(() => {
    localStorage.setItem("cliff-film-v1", "1");
    window.timings = { cls: 0, lcp: 0, blocking: 0 };
    for (const type of ["longtask", "layout-shift", "largest-contentful-paint", "long-animation-frame"]) {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (type === "layout-shift" && !entry.hadRecentInput) window.timings.cls += entry.value;
          if (type === "largest-contentful-paint") window.timings.lcp = Math.round(entry.startTime);
          if (type === "longtask") window.timings.blocking += Math.max(0, Math.round(entry.duration - 50));
          if (type === "long-animation-frame" && entry.duration > 150) {
            for (const s of entry.scripts) if (s.duration > 50)
              console.debug(s.sourceURL, s.invoker, s.sourceFunctionName, Math.round(s.duration), Math.round(s.forcedStyleAndLayoutDuration));
          }
        }
      }).observe({ type, buffered: true });
    }
  });
  if (process.env.VERBOSE) page.on("console", e => { if (e.type() === "debug") console.log(e.text()); });
  const response = await page.goto(url, { waitUntil: "load", timeout: 120000 });
  if (!response?.ok() || !await page.locator(".lens-glass").count()) throw new Error("Invalid page at " + url);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  const perf = await metrics();
  const info = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    return {
      htmlKB: Math.round(nav.decodedBodySize / 1024),
      // The dev server can also inline CSS in the HTML. Count linked CSS
      // separately so moving rules to a cacheable file is visible.
      cssKB: Math.round(performance.getEntriesByType("resource")
        .filter(entry => entry.initiatorType === "link" && new URL(entry.name).pathname.endsWith(".css"))
        .reduce((sum, entry) => sum + entry.decodedBodySize, 0) / 1024),
      ttfb: Math.round(nav.responseStart),
      fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime),
      dcl: Math.round(nav.domContentLoadedEventEnd),
      ...window.timings,
      nodes: document.getElementsByTagName("*").length,
      panes: document.querySelectorAll(".lens-glass").length,
      filters: document.querySelectorAll("filter").length,
    };
  });
  const before = await processes();
  const start = performance.now();
  await page.waitForTimeout(3000);
  const idle = cpu(before, await processes()) / (performance.now() - start);
  const scrollStart = await processes();
  const gaps = await page.evaluate(async () => {
    const times = [];
    const distance = Math.min(4800, document.documentElement.scrollHeight - innerHeight);
    for (let i = 0; i <= 60; i++) {
      times.push(await new Promise(requestAnimationFrame));
      window.scrollTo({ top: distance * i / 60, behavior: "instant" });
    }
    times.push(await new Promise(requestAnimationFrame));
    return times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
  });
  const scrollCPU = cpu(scrollStart, await processes());
  if (process.env.SHOTS && run === 0) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const key of ["top", "forms", "optics"]) {
      await page.evaluate(key => key === "top" ? scrollTo({ top: 0, behavior: "instant" }) :
        document.getElementById(key)?.scrollIntoView({ behavior: "instant" }), key);
      await page.waitForTimeout(1000);
      await page.screenshot({ path: "shots/" + process.env.SHOTS + (ports.length > 1 ? "-" + port : "") + "-" + key + ".png", style: "astro-dev-toolbar{display:none!important}" });
    }
  }
  // Start the repeat visit at the same position as the cold visit. Let
  // scroll listeners save the new position before navigating.
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForFunction(() => scrollY === 0 && !history.state?.catalogScrolled);
  await page.reload({ waitUntil: "load", timeout: 120000 });
  await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0);
  const reloadFcp = await page.evaluate(() =>
    Math.round(performance.getEntriesByName("first-contentful-paint")[0].startTime));
  await page.close();
  return { ...info, reloadFcp, cls: +info.cls.toFixed(4), styleMs: Math.round(1000 * perf.RecalcStyleDuration),
    layouts: perf.LayoutCount, idleCores: +idle.toFixed(3), scrollCPU, frameP95: Math.round(gaps[Math.floor(0.95 * gaps.length)]) };
}

try {
  console.log(browser.version(), ports, route, viewport);
  for (let i = 0; i < runs; i++) {
    // Alternate which build goes first to distribute cold-start and thermal costs.
    for (const port of i % 2 ? [...ports].reverse() : ports) {
      const sample = await measure(i, port);
      samples.get(port).push(sample);
      console.log(port, i + 1, JSON.stringify(sample));
    }
  }
  for (const [port, rows] of samples) {
    console.log(port, "median", JSON.stringify(Object.fromEntries(Object.keys(rows[0]).map(key =>
      [key, median(rows.map(s => s[key]))]))));
  }
} finally {
  await browser.close();
}
