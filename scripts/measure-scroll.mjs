// Run against a local production preview. Compare builds on the same machine.
import { chromium, median } from "./browser.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const session = await browser.newBrowserCDPSession();
const ports = (process.env.PORT ?? "4173").split(",");
const runs = Number(process.env.RUNS ?? 3);
const steps = Number(process.env.STEPS ?? 0);
const screens = [[2560, 1440, 1], [3840, 2160, 1], [3072, 1728, 1.25], [1920, 1080, 2], [390, 844, 3]];
const routes = ["/", "/docs/specification/"];

async function measure(port, route, [width, height, dpr]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
  const cdp = await page.context().newCDPSession(page);
  if (process.env.CORES) {
    await cdp.send("Emulation.setHardwareConcurrencyOverride", { hardwareConcurrency: Number(process.env.CORES) });
  }
  await page.addInitScript(() => localStorage.setItem("cliff-film-v1", "1"));
  await page.goto(`http://127.0.0.1:${port}${route}?t=dark`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2200);
  const { distance, filters, enhanced } = await page.evaluate(() => ({
    distance: Math.min(4800, document.documentElement.scrollHeight - innerHeight),
    filters: [...document.querySelectorAll("filter[id^=cliff-lens-], #cliff-live-panel-background")]
      .map(node => node.id.replace(/^cliff-(lens|live)-/, "")).sort(),
    enhanced: [...document.querySelectorAll(".lens-glass")].some(el =>
      /#cliff-(lens|live)-/.test(getComputedStyle(el, "::before").backdropFilter)),
  }));
  assert.deepEqual(filters, ["button", "panel", "panel-background", "small", "wide"],
    "the page shares four lens families and the half-resolution panel field");
  assert.ok(enhanced, "no active refraction on " + port);
  assert.ok(distance > 0, "page must scroll");
  const processes = async () => (await session.send("SystemInfo.getProcessInfo")).processInfo;
  const start = await processes();
  await page.evaluate(() => {
    window.ticks = [];
    const tick = now => {
      window.ticks.push(now);
      window.raf = requestAnimationFrame(tick);
    };
    window.raf = requestAnimationFrame(tick);
  });
  if (steps) {
    // Hold the number of scroll positions constant to compare CPU work.
    await page.evaluate(async ({ distance, steps }) => {
      for (let i = 1; i <= steps; i++) {
        await new Promise(requestAnimationFrame);
        window.scrollTo({ top: distance * i / steps, behavior: "instant" });
      }
      await new Promise(requestAnimationFrame);
    }, { distance, steps });
  } else {
    await cdp.send("Input.synthesizeScrollGesture", {
      x: Math.round(width / 2), y: Math.round(height / 2), yDistance: -distance,
      speed: Math.round(distance / 3), gestureSourceType: "mouse", preventFling: true,
    });
  }
  const { ticks, y } = await page.evaluate(() => {
    cancelAnimationFrame(window.raf);
    return { ticks: window.ticks, y: scrollY };
  });
  const end = await processes();
  await page.close();
  assert.ok(ticks.length > 1 && y >= distance * 0.95, `incomplete gesture: ${y}/${distance}`);
  const cpu = end.reduce((total, p) => total + p.cpuTime -
    (start.find(old => old.id === p.id)?.cpuTime ?? p.cpuTime), 0);
  const seconds = (ticks.at(-1) - ticks[0]) / 1000;
  const gaps = ticks.slice(1).map((time, i) => time - ticks[i]).sort((a, b) => a - b);
  return { callbacksPerSecond: gaps.length / seconds, p95ms: gaps[Math.floor(gaps.length * 0.95)], cpuSeconds: cpu, cpuPerTick: 1000 * cpu / gaps.length };
}

try {
  console.log("Headless Edge", browser.version(), "median over", runs, "runs");
  if (process.env.CORES) console.log("Reported logical processor count", process.env.CORES);
  console.log(steps ? `${steps} positions` : "3 second gesture");
  for (const screen of screens) {
    if (process.env.WIDTH && screen[0] !== Number(process.env.WIDTH)) continue;
    for (const route of routes) {
      if (process.env.ROUTE && route !== process.env.ROUTE) continue;
      const samples = Object.fromEntries(ports.map(port => [port, []]));
      for (let i = 0; i < runs; i++) {
        for (const port of i % 2 ? ports.toReversed() : ports) {
          samples[port].push(await measure(port, route, screen));
          if (process.env.VERBOSE) console.log(port, screen.join("×"), route, i + 1, JSON.stringify(samples[port].at(-1)));
        }
      }
      for (const [port, values] of Object.entries(samples)) {
        const report = key => median(values.map(v => v[key])).toFixed(2);
        console.log(port, screen.join("×"), route, "rAF/s", report("callbacksPerSecond"),
          "p95 ms", report("p95ms"), "CPU s", report("cpuSeconds"), "CPU ms/rAF", report("cpuPerTick"));
      }
    }
  }
} finally {
  await browser.close();
}
