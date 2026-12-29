// Delay scripts and simulate a stalled font on the first visit.
// Use the preview server for public pages and the dev server for /ui/.
import assert from "node:assert/strict";
import { chromium } from "./browser.mjs";
import { pathLocale } from "../src/lib/locales.ts";

const site = route => "http://127.0.0.1:" + (process.env.PORT ?? (route.endsWith("/ui/") ? 4321 : 4173));
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function holdAssets(page, types, layoutScripts = new Set()) {
  const gate = Promise.withResolvers();
  let count = 0;
  await page.route("**/*", async route => {
    const request = route.request();
    // Packed docs use classic scripts to restore the layout and initialize
    // the lens. Delay the ES modules, just as on unpacked pages.
    if (!layoutScripts.has(request.url()) && types.includes(request.resourceType())) {
      count++;
      await gate.promise;
    }
    await route.continue();
  });
  return { release: gate.resolve, get count() { return count; } };
}

async function checkSystemTheme() {
  const page = await browser.newPage({ locale: "zh-CN", colorScheme: "light", reducedMotion: "reduce" });
  const home = site("/") + "/";
  const saved = () => page.evaluate(() => localStorage.getItem("cliff-theme"));
  const check = async theme => {
    await page.waitForFunction(value => document.documentElement.dataset.theme === value, theme, { timeout: 3000 });
    const dark = theme === "dark";
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute("content"), dark ? "#0e0f10" : "#f7f7f7");
    assert.equal(await page.locator("[data-theme-toggle]:visible").getAttribute("aria-pressed"), String(dark));
  };
  const gate = await holdAssets(page, ["script"]);
  try {
    await page.goto(home + "#top", { waitUntil: "commit" });
    await page.locator("h1").first().waitFor();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
    // The system can change between first paint and initialization.
    await page.emulateMedia({ colorScheme: "dark" });
  } finally {
    gate.release();
  }
  await page.waitForLoadState("load");
  await check("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await check("light");
  assert.equal(await saved(), null);
  await page.locator("[data-theme-toggle]:visible").click();
  await check("dark");
  assert.deepEqual(JSON.parse(await saved()), { theme: "dark" });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForTimeout(100);
  await check("dark");
  await page.reload();
  await check("dark");
  await page.goto(home + "?t=light#top");
  await check("light");
  assert.deepEqual(JSON.parse(await saved()), { theme: "dark" });
  await page.goto(home + "docs/getting-started/");
  await check("dark");
  await page.keyboard.press("t");
  await check("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await check("light");
  await page.close();
  console.log("System theme, live changes, manual overrides and temporary previews passed.");
}

async function checkPendingFilm(page, url, action) {
  const gate = await holdAssets(page, ["script"]);
  const film = page.locator("[data-film]:modal");
  try {
    await page.goto(url + "?t=light#intro", { waitUntil: "commit" });
    await film.waitFor({ timeout: 8000 });
    if (action === "escape") await page.keyboard.press("Escape");
    else await film.locator("[data-skip]").click();
    await page.locator("[data-replay]:focus").waitFor({ timeout: 3000 });
    assert.equal(await film.count(), 0);
  } finally {
    gate.release();
  }
  await page.waitForLoadState("load");
  await page.unrouteAll({ behavior: "wait" });
  assert.equal(await film.count(), 0, "a late module must not reopen a dismissed film");
}

function snapshot(selector) {
  const title = document.querySelector(selector);
  const scene = title.closest("[data-film], .launch");
  const parts = scene?.querySelectorAll(
    ".film-opening, .film-meaning, .film-key, .film-brand, .film-controls, [data-skip], .launch-copy, .file-stage, .file-body",
  );
  // Measure the layout under the opening camera's changing transform.
  const box = element => {
    if (scene?.matches("[data-film]")) {
      return [element.offsetLeft, element.offsetTop, element.offsetWidth, element.offsetHeight];
    }
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x, y, width, height];
  };
  const pane = document.querySelector(".lens-glass");
  const selection = document.querySelector(
    ":is(.ref-index, .docs-sidebar-sticky) .vertical-track:has(a[aria-current]) .track-lens",
  );
  const bounds = selection?.getBoundingClientRect();
  const current = selection?.parentElement.querySelector("a[aria-current]")?.getBoundingClientRect();
  return {
    styled: !!document.head.querySelector('style[data-app-styles], link[rel="stylesheet"]')?.sheet,
    selectionError: bounds && current && Math.max(...["left", "top", "width", "height"].map(k =>
      Math.abs(bounds[k] - current[k]))),
    origin: performance.timeOrigin,
    firstSize: window.firstSize,
    sigma: document.querySelector("#cliff-aa-panel feGaussianBlur").stdDeviationX.baseVal * devicePixelRatio,
    backgroundReady: ["button", "wide", "panel", "panel-background"].every(name => {
      const href = document.querySelector(`#cliff-live-${name} feImage`)?.href.baseVal;
      if (href?.startsWith("data:image/")) return true;
      if (!location.pathname.includes("/api/") || !href?.startsWith("/optics/")) return false;
      return performance.getEntriesByName(new URL(href, location.href).href)
        .some(resource => resource.responseEnd > 0 && resource.decodedBodySize > 0);
    }),
    theme: document.documentElement.dataset.theme,
    background: getComputedStyle(document.documentElement).backgroundColor,
    lens: getComputedStyle(pane, "::before").backdropFilter,
    visible: title.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    size: parseFloat(getComputedStyle(title).fontSize),
    box: box(title),
    cls: window.layoutShift,
    intro: document.querySelector("[data-film]")?.matches(":modal"),
    complete: window.firstSceneReady,
    scene: parts && [...parts].flatMap(box),
  };
}

async function verify(route, width) {
  const base = site(route);
  const html = await fetch(base + route);
  const layoutScripts = new Set(Array.from((await html.text()).matchAll(/<script(?: data-filter="[^"]+")? src="(\/_astro\/shared-[a-f0-9]+\.js)">/g),
    match => base + match[1]));
  const home = route === "/" || route === "/en/";
  const sidebar = width > 900 && (route.endsWith("/ui/") || route.endsWith("/docs/getting-started/"));
  const title = home ? "[data-film]:modal .film-key, html:not(.in-film) .launch h1" : "h1";
  const page = await browser.newPage({
    locale: pathLocale(route),
    viewport: { width, height: 850 }, deviceScaleFactor: width === 390 ? 2 : 1,
    reducedMotion: home ? "no-preference" : "reduce",
  });
  await page.addInitScript(selector => {
    // Sample the first frame with visible text, before the delayed modules run.
    requestAnimationFrame(function read() {
      const heading = document.querySelector(selector);
      if (!heading?.getClientRects().length) return requestAnimationFrame(read);
      window.firstSize = getComputedStyle(heading).fontSize;
      const scene = heading.closest("[data-film], .launch");
      if (!scene) return;
      const parts = scene.querySelectorAll(".film-opening, .film-meaning, .film-key, .launch-copy, .file-stage, .file-body");
      window.firstSceneReady = parts.length === 3 && [...parts].every(el => {
        const style = getComputedStyle(el);
        return style.opacity === "1" &&
          el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      });
    });
    localStorage.setItem("cliff-theme", JSON.stringify({ theme: "light" }));
    window.layoutShift = 0;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.layoutShift += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  }, title);
  const errors = [];
  const fullFont = /\/SmileySans-Oblique\.ttf(?:\.[\w-]+)?\.woff2/;
  const originalFace = ["SmileySans-Oblique"];
  let downloads = 0;
  page.on("request", request => { if (fullFont.test(request.url())) downloads++; });
  page.on("pageerror", error => errors.push(error.message));
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  async function renderedFonts(selector = title) {
    const { root } = await client.send("DOM.getDocument");
    const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId });
    return fonts.map(font => font.postScriptName).sort();
  }
  for (const visit of home ? ["cold", "reload", "hard", "return"] : ["cold", "reload"]) {
    const slow = visit === "cold";
    const initialDownloads = downloads;
    const gate = await holdAssets(page, slow ? ["font", "script"] : ["script"], layoutScripts);
    let before, faces;
    try {
      const options = { waitUntil: "commit" };
      if (visit === "hard") {
        await Promise.all([
          page.waitForEvent("framenavigated", frame => frame === page.mainFrame()),
          client.send("Page.reload", { ignoreCache: true }),
        ]);
      } else if (visit === "reload") await page.reload(options);
      else await page.goto(base + route, options);
      await page.locator(title).first().waitFor({ timeout: 7000 });
      await page.locator("#cliff-aa-panel feGaussianBlur").waitFor({ state: "attached", timeout: 7000 });
      await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0);
      if (!slow) await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(180);
      before = await page.evaluate(snapshot, title);
      faces = await renderedFonts();
      if (slow) {
        assert.ok(faces.length && !faces.includes(originalFace[0]), "readable fallback during a stalled font request");
      } else if (home || route.endsWith("/ui/")) {
        assert.deepEqual(faces, originalFace, "reloading must use the original font without waiting for scripts");
      }
      assert.ok(gate.count > 0 && before.visible && before.size > 20, JSON.stringify(before));
      assert.ok(before.backgroundReady && Math.abs(before.sigma - .72) < 1e-6, JSON.stringify(before));
      assert.ok(before.styled, "load the shared stylesheet in the head");
      assert.equal(parseFloat(before.firstSize), before.size);
      if (sidebar) assert.equal(before.selectionError, 0, "the CSS lens must match the selected row");
      assert.equal(before.theme, "light");
      assert.equal(before.background, "rgb(247, 247, 247)");
      assert.match(before.lens, home ? /#cliff-live-([\w-]+).*#cliff-aa-\1/ : /#cliff-lens-([\w-]+).*#cliff-aa-\1/);
      if (home) {
        assert.equal(before.intro, visit === "cold", "the first visible screen uses its final layer");
        assert.ok(before.complete, "show the whole scene together on the first frame");
        if (route === "/" && width === 1440 && visit === "cold") {
          await page.waitForFunction(() => performance.now() > 3300);
          assert.ok(await page.locator("[data-film]:modal").isVisible(), "slow scripts must not dismiss the film");
        }
      }
    } finally {
      gate.release();
    }
    await page.waitForLoadState("load");
    await page.unrouteAll({ behavior: "wait" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
    const after = await page.evaluate(snapshot, title);
    assert.equal(downloads - initialDownloads, 1, "the preload and CSS share one request, even with cache disabled");
    assert.deepEqual(await renderedFonts(), originalFace, "a slow font must replace the temporary fallback");
    if (home && after.intro) {
      assert.deepEqual(await renderedFonts(".film-context p"), originalFace);
      assert.ok(await page.locator(".film-running [data-pause]").isVisible());
    }
    assert.equal(after.origin, before.origin, "loading scripts must not restart navigation");
    assert.equal(after.theme, before.theme);
    assert.equal(after.size, before.size);
    if (sidebar) assert.equal(after.selectionError, 0, "preserve fractional row bounds after initialization");
    assert.ok(after.visible);
    if (home) {
      assert.equal(after.intro, before.intro);
      assert.ok(after.scene.every((n, i) => Math.abs(n - before.scene[i]) < 1),
        "the first screen must keep its geometry when scripts and fonts arrive " +
        JSON.stringify({before: before.scene, after: after.scene}));
    }
    const delta = Math.max(...after.box.map((n, i) => Math.abs(n - before.box[i])));
    console.log(route, width, visit, "title shift", delta, "px, CLS", after.cls.toFixed(4));
    assert.ok(delta < 1 && after.cls < .01, JSON.stringify({ before, after }));
  }
  if (home) {
    const action = width === 390 ? "skip" : "escape";
    await checkPendingFilm(page, base + route, action);
  }
  if (route.endsWith("/ui/")) {
    // Check the standalone calendar. The date picker's calendar is hidden.
    const week = '[data-example-source="Calendar"] .kit-week';
    await page.waitForFunction(selector => !document.querySelector("[data-defer-layout]") &&
      document.querySelector(selector)?.childElementCount === 7, week);
    await page.evaluate(() => document.fonts.ready);
    for (const day of [5, 6]) {
      assert.deepEqual(await renderedFonts(week + " > :nth-child(" + day + ")"), originalFace);
    }
  }
  if (route === "/blog/" && width === 1440) {
    const previous = downloads;
    await page.locator("button[data-search-open]:visible").first().click();
    const search = page.locator("[open] input[type=search]:visible").first();
    await search.fill("按钮杪CLIFF");
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await search.evaluate(el => getComputedStyle(el).fontFamily.startsWith('"Smiley Sans"')));
    assert.equal(downloads, previous, "input shares the original UI font");
  }
  if (route.endsWith("/ui/") && width === 1440) {
    const reading = page.locator("#reading");
    await reading.evaluate(el => el.scrollIntoView({ behavior: "instant" }));
    await page.waitForFunction(() => history.state?.catalogScrolled);
    const top = await reading.evaluate(el => el.getBoundingClientRect().top);
    await page.reload();
    const restored = await reading.evaluate(el => el.getBoundingClientRect().top);
    assert.ok(Math.abs(top - restored) < 1, "reload keeps the current section in place");
    await page.goto(base + route + "#forms");
    const offset = await page.locator("#forms").evaluate(el =>
      el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop));
    assert.ok(Math.abs(offset) < 1, "the fragment lands on the section heading");
  }
  if (route.endsWith("/ui/") && width === 390) {
    // Recreate chunk boundaries that the local server may deliver in one frame.
    const [complete, partial] = await page.evaluate(() => {
      const positions = () => [
        document.querySelector("#main").getBoundingClientRect().top,
        document.querySelector(".mobile-nav .nav-tab .ico").getBoundingClientRect().left,
      ];
      const full = positions();
      const style = document.createElement("style");
      style.textContent = ".ref-hero, .mobile-more, .mobile-nav .nav-tab ~ .nav-tab { display: none !important; }";
      document.head.append(style);
      const partial = positions();
      style.remove();
      return [full, partial];
    });
    assert.deepEqual(complete, partial, "late hero and navigation markup must not move earlier elements");
  }
  assert.deepEqual(errors, []);
  await page.close();
}

try {
  const routes = process.argv.slice(2);
  if (!routes.length || routes.includes("/")) await checkSystemTheme();
  for (const route of routes.length ? routes : ["/", "/en/", "/docs/getting-started/", "/docs/javascript/api/core/parseTolerant/", "/blog/"]) {
    for (const width of [1440, 390]) await verify(route, width);
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto(site(route) + route);
    assert.ok(await plain.locator("h1").first().isVisible(), route + " remains readable without scripts");
    if (route.endsWith("/ui/")) {
      await plain.locator(".ref-example summary").first().click();
      assert.ok(await plain.locator(".ref-source").first().isVisible());
    }
    await plain.close();
  }
} finally {
  await browser.close();
}
