// Browser smoke test for navigation, search, reading, and theme behavior.
// Requires `pnpm preview` on PORT (default 4173).
import assert from "node:assert/strict";
import sharp from "sharp";
import { chromium } from "./browser.mjs";
const base = `http://127.0.0.1:${process.env.PORT ?? 4173}`;
const browser = await chromium.launch({ channel: "msedge", headless: true });
const errors = [];

async function newPage(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "zh-CN", ...options });
  const page = await context.newPage();
  // These checks switch between localized URLs in the same tab. Keep the
  // requested page when the language prompt appears. Overview tests both choices.
  await page.addLocatorHandler(page.locator("#language-suggestion:modal"), async dialog => {
    await dialog.locator("[data-lang-close]").click();
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return { context, page };
}

async function checkScrollbarCaps(bar) {
  const parts = await bar.evaluate(el => {
    const height = parseFloat(getComputedStyle(el, "::-webkit-scrollbar").height);
    return ["track", "thumb"].map(part => {
      const style = getComputedStyle(el, "::-webkit-scrollbar-" + part);
      const radii = ["TopLeft", "TopRight", "BottomLeft", "BottomRight"]
        .map(corner => parseFloat(style["border" + corner + "Radius"]));
      return { part, height, radii };
    });
  });
  for (const { part, height, radii } of parts) {
    assert.ok(radii.every(radius => radius >= height / 2),
      `scrollbar ${part} keeps round ends inside its transparent borders`);
  }
}

// A second surface can be simulated with CSS even without another glass node.
async function checkGlass(page) {
  const issues = await page.evaluate(() => {
    const problems = [];
    if (document.querySelector(".lens-glass .lens-glass")) problems.push("nested glass");
    for (const pane of document.querySelectorAll(".lens-glass:not(.lg-btn-brand)")) {
      const face = getComputedStyle(pane.querySelector(".lg-overlay-bg"));
      if (pane.matches(".pager-limit")) {
        if (!face.backdropFilter.includes("blur(") || !pane.querySelector('[aria-disabled="true"]') ||
            pane.querySelector("button, a")) problems.push("end of pagination must be frosted and inactive");
        continue;
      }
      const channels = face.backgroundColor.match(/\d+/g)?.slice(0, 3).map(Number);
      if (face.backdropFilter.includes("#cliff-green-") || face.backgroundImage !== "none" ||
          (channels && Math.max(...channels) - Math.min(...channels) > 1)) {
        problems.push(pane.className + " should use neutral glass");
      }
    }
    for (const block of document.querySelectorAll(".prose pre, .prose-table, .doc-callout, .prose blockquote")) {
      if (!block.closest(".prose-pane.lens-glass") && !block.querySelector(".prose-pane.lens-glass")) {
        problems.push(block.tagName + " lacks a glass pane");
      }
    }
    for (const card of document.querySelectorAll(".ui-card")) {
      if (card.querySelectorAll(".lens-glass").length !== 1) problems.push(card.className);
      if (card.querySelector('a.btn, button.btn, :is(a,button)[data-surface="solid"]')) {
        problems.push(card.className + " has a raised action on glass");
      }
    }
    for (const item of document.querySelectorAll('[data-surface="inset"]')) {
      const style = getComputedStyle(item);
      if (style.borderWidth !== "1px" || style.borderStyle !== "solid" || !style.boxShadow.includes("inset")) {
        problems.push(item.className + " should have an inner shadow and a 1px stroke");
      }
      if (document.documentElement.dataset.theme === "dark" && new Set([
        style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor,
      ]).size !== 1) {
        problems.push(item.className + " should have the same stroke on all four sides");
      }
    }
    const details = "a, button, kbd, [data-surface], .ctx-symbol, .step-num, .sdk-mark, .validation-status";
    for (const item of document.querySelectorAll(`.lg-content :is(${details}), .foot-social a`)) {
      const style = getComputedStyle(item);
      const name = item.className || item.tagName;
      if (style.backdropFilter !== "none") problems.push(name + " filters the card");
      const selected = item.matches(".lang-list:not([data-menu-recess]) a[aria-current]");
      const shadow = selected
        ? style.boxShadow !== getComputedStyle(document.querySelector(".foot-social .lg-inset > .lg-frost")).boxShadow
        : (style.boxShadow.match(/inset/g) ?? []).length > 1;
      if (style.backgroundImage !== "none" || shadow) {
        problems.push(name + " has a second highlight");
      }
      if (item.matches(".validation-status, .ctx-symbol, .step-num, .foot-social a, .sdk-mark, .docs-search-kbd") &&
          (style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.boxShadow !== "none" || style.borderWidth !== "0px")) {
        problems.push(name + " should sit directly on the pane");
      }
    }
    return problems;
  });
  assert.deepEqual(issues, [], "single glass surface on " + page.url());
}

// Search opens from the keyboard, returns Pagefind hits, and closes with Escape.
{
  const { context, page } = await newPage({ permissions: ["clipboard-read", "clipboard-write"] });
  await page.goto(`${base}/docs/getting-started/?static=1`, { waitUntil: "networkidle" });
  await checkGlass(page);
  const current = page.locator(".docs-sidebar-sticky > .docs-nav-pane .docs-nav-link[aria-current]");
  const syntax = await page.locator("pre[data-language=cliff]").first().evaluate(pre =>
    new Set([...pre.querySelectorAll(".line > span")].map(token => getComputedStyle(token).color)).size);
  assert.ok(syntax >= 5, "a CLIFF sample distinguishes headers, fields, strings, status and text");
  assert.equal(await current.count(), 1);
  assert.equal(await current.evaluate(el => getComputedStyle(el, "::before").content), "none");
  assert.equal(await page.locator("h1").count(), 1, "each content page has one h1");
  const edges = await page.evaluate(() =>
    [".docs-head .wrap", ".docs-shell", ".site-foot .wrap"].map((selector) => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return [Math.round(rect.left), Math.round(rect.right)];
    }),
  );
  assert.deepEqual(edges[1], edges[0], "docs grid shares the header wrap edges");
  assert.deepEqual(edges[2], edges[0], "docs grid shares the footer wrap edges");
  assert.ok(await page.locator(".docs-search-trigger").isVisible(), "docs has a visible search field");
  assert.equal(await page.locator(".docs-head .head-nav").count(), 0);
  assert.equal(await page.locator(".docs-search-kbd").textContent(), "Ctrl+K");
  assert.equal(await page.locator("header.site-head").count(), 0, "docs uses its dedicated sticky header");
  assert.ok(await page.locator(".bd-text").isVisible(), "docs reuses the shared background field");
  assert.ok(await page.locator(".bd-text").evaluate(field => {
    const box = field.getBoundingClientRect();
    const canvas = field.closest(".backdrop").getBoundingClientRect();
    return Math.abs(box.left + box.right - canvas.left - canvas.right) < 1 &&
      Math.abs(box.top + box.bottom - canvas.top - canvas.bottom) < 1;
  }), "the rotated background stays centered behind both sides of the article");
  assert.ok(await page.locator("footer.site-foot").isVisible(), "docs reuses the shared Footer");
  assert.ok(
    (await page.locator(".doc-pager-card.lens-glass").count()) >= 1,
    "docs pager cards use LensGlass",
  );
  await page.goto(`${base}/docs/?static=1`, { waitUntil: "networkidle" });
  await checkGlass(page);
  const logos = await page.locator(".docs-quick-card .sdk-mark img").evaluateAll(images =>
    images.filter(img => img.complete && img.naturalWidth > 0).map(img => img.getAttribute("src")).sort());
  assert.deepEqual(logos, ["/logos/dotnet.svg", "/logos/javascript.svg", "/logos/python.svg"]);
  const marks = await page.locator(".docs-sidebar .docs-nav .sdk-mark img").evaluateAll(images =>
    images.map(img => [img.parentElement.dataset.sdk, img.width, getComputedStyle(img).borderRadius !== "0px"]));
  assert.deepEqual(marks, [["javascript", 17, true], ["python", 17, false], ["dotnet", 17, true]]);
  await page.locator(".docs-landing-actions .lg-btn-brand").waitFor();
  assert.equal(await page.locator(".lens-glass > .lg-overlay-bg").evaluateAll(items =>
    items.filter(item => getComputedStyle(item).backdropFilter.includes("#cliff-green-")).length), 1,
    "only the main docs action uses colored glass");
  assert.equal(
    await page.locator(".docs-quick-card.lens-glass").count(),
    3,
    "docs quick cards use LensGlass",
  );
  assert.equal(
    await page.locator(".docs-landing-actions .lg-btn").count(),
    2,
    "docs actions use GlassButton",
  );
  const bottomDelta = await page.locator(".docs-landing-main .docs-topic-card").last().evaluate(card => {
    card.scrollIntoView({ block: "center", behavior: "instant" });
    const track = document.querySelector(".docs-sidebar-sticky .docs-nav-group:last-child .vertical-track");
    // A full SDK directory can outgrow its own scrollport.
    const nav = track.closest(".docs-nav");
    nav.scrollTop = nav.scrollHeight;
    return track.getBoundingClientRect().bottom - card.getBoundingClientRect().bottom;
  });
  assert.ok(Math.abs(bottomDelta) < 1, `last docs group aligns with the sidebar (${bottomDelta}px)`);
  const gap = await page.locator(".docs-topic-list li + li").first().evaluate(row => {
    const split = getComputedStyle(row, "::before");
    return [split.marginBlockStart, split.marginBlockEnd, split.marginInlineStart, split.marginInlineEnd];
  });
  assert.ok(gap.every(side => parseFloat(side) > 0), "dividers leave space on every side of the hover area");
  const topic = page.locator(".docs-topic-list a").first();
  await topic.hover();
  assert.equal(await topic.evaluate(el => getComputedStyle(el, "::before").content), "none");
  assert.equal(await page.locator(".foot-pane > .foot-backdrop.lens-glass").count(), 1);
  const well = page.locator(".foot-install");
  assert.match(await well.evaluate(el => getComputedStyle(el).backgroundColor), /^rgb\(/, "opaque copy well");
  await well.locator(".copy-glass.lg-inset.lg-well-action .copy-btn").click();
  await well.locator("[data-copied]").waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "pnpm add @cliff-format/core");
  await page.goto(`${base}/docs/getting-started/?static=1`, { waitUntil: "networkidle" });
  const iconColor = selector => page.locator(selector).evaluate(el => getComputedStyle(el).color);
  const ringColor = selector => page.locator(selector).evaluate(el => getComputedStyle(el).outlineColor);
  const neutral = await iconColor(".docs-search-label");
  const accent = await iconColor(".docs-sidebar-sticky .docs-nav-link[aria-current]");
  assert.equal(await iconColor(".docs-search-icon"), neutral);
  await page.locator("[data-search-open]:visible").focus();
  assert.equal(await iconColor(".docs-search-icon"), accent);
  await page.keyboard.press("Control+k");
  await page.locator("[data-search-dialog]").waitFor({ state: "visible" });
  await checkGlass(page);
  assert.equal(await page.locator(".search-dialog .lens-glass").count(), 1);
  assert.equal(await iconColor(".search-field-icon"), accent);
  assert.equal(await ringColor(".search-field"), accent);
  assert.equal(await page.locator(".search-field").evaluate(el => getComputedStyle(el).outlineStyle), "solid",
    "keyboard focus is visible on the shared search field");
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator(".search-suggestion:focus").count(), 1);
  assert.equal(await ringColor(".search-suggestion:focus-visible"), accent);
  assert.equal(await iconColor(".search-field-icon"), neutral);
  await page.keyboard.press("ArrowUp");
  await page.locator("[data-search-input]").fill("宽容");
  await page.locator(".search-result").first().waitFor({ state: "visible", timeout: 5000 });
  const hit = await page.locator(".search-result").first().getAttribute("href");
  assert.match(hit ?? "", /\/(docs|blog)\//, "search results point to docs or blog");
  const highlighted = await page.locator(".search-result-excerpt mark").count();
  assert.ok(highlighted > 0, "search excerpt highlights the query");
  assert.equal(await page.locator(".search-result-excerpt mark").first().evaluate(el =>
    getComputedStyle(el).textDecorationLine), "underline", "search matches have a non-color cue");
  await page.keyboard.press("ArrowDown");
  assert.equal(await ringColor(".search-result:focus-visible"), accent);
  await page.keyboard.press("Escape");
  await page.locator("[data-search-dialog]").waitFor({ state: "hidden" });

  // The copy action shares the code pane and excludes its label from the clipboard.
  const copies = page.locator(".prose-code.lens-glass > .lg-content .code-copy");
  assert.equal(await copies.count(), await page.locator(".prose pre").count());
  await copies.first().click();
  await page.waitForTimeout(80);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copied, /^CLIFF 1\.2/, "code copy includes the block text");
  assert.equal(await copies.first().getAttribute("data-copied"), "true");
  assert.equal(copied.replaceAll("\r\n", "\n"), await page.locator(".prose-code pre code").first().textContent());

  // Reading progress responds to scroll, and a TOC link points at a real heading.
  const toc = page.locator("[data-article-toc] a").first();
  const href = await toc.getAttribute("href");
  assert.ok(href?.startsWith("#"));
  assert.equal(await page.locator(href).count(), 1, "TOC target exists");
  await page.evaluate(() => scrollTo(0, 1000));
  await page.waitForTimeout(150);
  const sticky = await page.evaluate(() => ({
    head: document.querySelector(".docs-head").getBoundingClientRect().top,
    side: document.querySelector(".docs-sidebar-sticky").getBoundingClientRect().top,
  }));
  assert.ok(Math.abs(sticky.head) < 1.5, `docs header stays sticky (${sticky.head})`);
  assert.ok(
    sticky.side >= 80 && sticky.side <= 130,
    `docs sidebar stays below the sticky header (${sticky.side})`,
  );
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(200);
  const progress = await page
    .locator("[data-reading-progress]")
    .evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--reading-progress")));
  assert.ok(progress > 0.95, `reading progress reaches the end (${progress})`);

  // Theme preference changes and persists via localStorage.
  const before = await page.locator("html").getAttribute("data-theme");
  await page.locator("[data-theme-toggle]:visible").click();
  // The theme changes in the asynchronous view transition callback.
  await page.waitForFunction(theme => document.documentElement.dataset.theme !== theme, before);
  const after = await page.locator("html").getAttribute("data-theme");
  assert.notEqual(before, after, "theme toggles");
  const stored = await page.evaluate(() => localStorage.getItem("cliff-theme"));
  assert.ok(stored?.includes(after), "theme persisted");

  // Copy-link button uses the current URL and exposes a copied state.
  await page.goto(`${base}/blog/context-is-the-format/?static=1`, { waitUntil: "networkidle" });
  await page.locator("[data-copy-link]").click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator("[data-copy-link]").getAttribute("data-copied"), "true");
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    `${base}/blog/context-is-the-format/?static=1`,
  );
  await context.close();
}

// Public API signatures have stable links and are scoped to the SDK in each edition.
{
  const { context, page } = await newPage({ viewport: { width: 390, height: 844 } });
  // Capture the payload without changing the system clipboard.
  await page.addInitScript(() => {
    let clipboard = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(text) { clipboard = text; },
        async readText() { return clipboard; },
      },
    });
  });
  for (const [route, slug, path, query, id] of [
    ["/docs/javascript/api/", "core", "parseTolerant", "parseTolerant", "core-parseTolerant"],
    ["/en/docs/1.0/python/api/", "core", "parse_tolerant", "parse_tolerant", "core-parse_tolerant"],
    ["/docs/1.1/dotnet/api/", "cliffformat", "Cliff/ValidateTranslationSet", "Cliff.ValidateTranslationSet", "CliffFormat-Cliff-ValidateTranslationSet"],
  ]) {
    const module = route + slug + "/";
    const href = module + path + "/";
    const url = base + href;
    await page.goto(base + route);
    assert.equal(await page.locator("[data-api-example]").count(), 0);
    await page.locator("[data-api-overview] input").fill(query);
    await page.locator('.api-hits a[href$="' + href + '"]').click();
    await page.waitForURL(url);
    await page.locator('[data-api-tree] a[aria-current="location"][href="' + href + '"]').waitFor({ state: "attached" });
    assert.ok(await page.locator("#mobile-lang-menu a[hreflang]").evaluateAll(
      (links, href) => links.every(a => a.pathname.endsWith(href)), href.replace(/^\/en\//, "/")));
    const detail = page.locator('[data-api-detail="' + id + '"]');
    assert.equal(await page.locator("[data-api-detail]").count(), 1);
    assert.equal(await detail.locator("details").count(), 0, "a function is an article");
    for (const section of ["definition", "parameters", "returns", "example"]) {
      assert.ok(await detail.locator("#" + section).isVisible(), section + " in " + url);
    }
    const examples = detail.locator("[data-api-example] .prose-code");
    const snippet = await examples.first().locator("pre code").textContent();
    await examples.first().locator(".code-copy").click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), snippet);
    await detail.locator(".kit-segments label").last().click();
    const full = await examples.last().locator("pre code").textContent();
    assert.ok(full.endsWith("\n\n" + snippet), "setup precedes the example");
    await examples.last().locator(".code-copy").click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), full);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto(base + module);
    assert.equal(await page.locator("[data-api-example]").count(), 0);
    const filter = page.locator("[data-api-filter]");
    const input = filter.locator(".card-pane.lens-glass .search-field[data-surface=inset] input");
    await input.fill(query);
    assert.ok(await page.locator('.api-table a[href="' + href + '"]').isVisible(), query);
    await filter.locator("[data-search-clear]").click();
    assert.equal(await input.inputValue(), "");
    await filter.locator("[data-api-sample]").click();
    assert.ok(await page.locator('.api-table a[href="' + href + '"]').isVisible());
    await input.fill("no-such-declaration");
    assert.ok(await filter.locator("[role=status]").isVisible());
    for (const previous of [route, module]) {
      await page.goto(base + previous + "#" + id);
      await page.waitForURL(url);
      await detail.waitFor({ state: "visible" });
    }
    await page.reload();
    await detail.waitFor({ state: "visible" });
  }
  await page.goto(base + "/docs/javascript/api/core/");
  await page.mouse.move(78, 310);
  await page.mouse.down();
  await page.mouse.move(208, 310, { steps: 5 });
  await page.mouse.up();
  const drawer = page.locator("#docs-navigation");
  await drawer.waitFor();
  await drawer.locator("[data-tree-search] input").fill("parseTolerant");
  await drawer.locator('.kit-tree .vertical-track a[href$="/core/parseTolerant/"]').click();
  await page.waitForURL("**/docs/javascript/api/core/parseTolerant/");
  await drawer.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  const side = page.locator(".docs-sidebar .docs-sidebar-sticky");
  const names = side.locator("[data-tree-search] input");
  await side.locator('.kit-tree a[aria-current="location"]').waitFor();
  assert.ok(await side.locator(".kit-tree summary .tree-branch.lens-glass").count() > 1);
  assert.ok(await side.locator(".kit-tree .vertical-track .track-lens").count() > 1);
  assert.ok(await side.evaluate(el => el.querySelector("[data-tree-search]").getBoundingClientRect().bottom
    <= el.querySelector(".docs-nav").getBoundingClientRect().top), "filter stays above the scrolling directory");
  await names.fill("I18nOptions.fallbackLocale");
  await names.press("Enter");
  await page.waitForURL("**/docs/javascript/api/i18n/I18nOptions/#i18n-I18nOptions-field-fallbackLocale");
  await page.locator("[data-api-field]:target").waitFor();
  await page.locator('[data-version-rail] a[data-version="1.1"]').click();
  await page.waitForURL("**/docs/1.1/javascript/api/i18n/I18nOptions/#i18n-I18nOptions-field-fallbackLocale");
  await side.locator('.kit-tree [aria-current="location"]').waitFor();
  await page.goto(base + "/docs/javascript/api/core/resolveEntry/");
  assert.equal(await page.locator('[data-version-rail] a[data-version="1.1"]').evaluate(a => a.href),
    base + "/docs/1.1/javascript/api/core/", "older releases omit unavailable entries");
  assert.ok(await page.locator("#lang-menu a[lang=en-US]").evaluate(a => a.pathname === "/en/docs/javascript/api/core/resolveEntry/"));
  await page.goto(base + "/docs/javascript/api/#cliff-formati18n");
  await page.waitForURL("**/docs/javascript/api/i18n/");
  await page.goto(base + "/docs/dotnet/api/");
  await names.fill("Cliff.Validate");
  await side.locator('a[href$="/Cliff/Validate-2/"]').click();
  await page.waitForURL("**/docs/dotnet/api/cliffformat/Cliff/Validate-2/");
  await page.locator('[data-api-detail="CliffFormat-Cliff-Validate-2"]').waitFor();
  assert.equal((await side.locator('.kit-tree [aria-current="location"]').textContent()).trim(), "Validate(text, options)");
  assert.ok(await page.locator('.api-table a[href$="/Cliff/Validate/"]').isVisible());
  await names.fill("invalidAPI");
  assert.ok(await side.locator("[data-tree-search] [role=status]").isVisible());
  await side.locator("[data-tree-search] [data-search-clear]").click();
  assert.equal(await names.inputValue(), "");
  await context.close();
}

// The button and the native list share a pane, anchored at the top right.
{
  const { context, page } = await newPage();
  await page.goto(`${base}/en/?static=1`, { waitUntil: "networkidle" });
  const trigger = page.locator('.lang-btn[aria-controls="lang-menu"]');
  const pane = page.locator(".dropdown-pane");
  const before = await pane.boundingBox();
  const button = await trigger.boundingBox();
  assert.equal(await trigger.innerText(), "");
  await trigger.hover();
  await page.locator("#lang-menu").waitFor({ state: "visible", timeout: 1500 });
  await page.locator("#lang-menu a").last().hover();
  await page.waitForTimeout(230);
  assert.equal(await trigger.getAttribute("aria-expanded"), "true", "hover continues across the menu");
  await page.mouse.move(2, 2);
  await page.locator("#lang-menu").waitFor({ state: "hidden", timeout: 1500 });
  await trigger.click();
  await page.locator("#lang-menu").waitFor({ state: "visible" });
  await checkGlass(page);
  const open = await pane.boundingBox();
  assert.deepEqual(await trigger.boundingBox(), button, "menu button stays in place");
  assert.ok(open.x < before.x && open.height > before.height, "pane grows left and down");
  assert.ok(open.y === before.y && Math.abs(open.x + open.width - before.x - before.width) < 1);
  const list = await page.locator("#lang-menu").boundingBox();
  assert.ok(Math.abs(list.x - open.x) < 1 && Math.abs(list.y + list.height - open.y - open.height) < 1);
  const languageLinks = selector => page.locator(selector).evaluateAll(links =>
    links.map(link => [link.lang, link.getAttribute("href")]));
  assert.deepEqual(await languageLinks("#mobile-lang-menu a"), await languageLinks("#lang-menu a"));
  assert.equal(await trigger.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  await page.locator("#lang-menu").waitFor({ state: "hidden" });
  assert.deepEqual(await pane.boundingBox(), before, "closing restores the button glass");
  await trigger.press("Enter");
  await page.locator("#lang-menu [aria-current]:focus").waitFor({ state: "visible", timeout: 3000 });
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator("#lang-menu a:focus").getAttribute("lang"), "ja-JP");
  await page.mouse.click(2, 2);
  await page.locator("#lang-menu").waitFor({ state: "hidden" });
  await context.close();
}

// The search field yields only the space the language pane actually needs.
{
  const { context, page } = await newPage({ viewport: { width: 990, height: 1020 } });
  await page.goto(base + "/docs/?static=1");
  const search = page.locator(".docs-head .search-glass");
  const before = await search.boundingBox();
  const globe = page.locator('.lang-btn[aria-controls="lang-menu"]');
  const anchor = await globe.boundingBox();
  await globe.click();
  const open = await search.boundingBox();
  const menu = await page.locator(".dropdown-pane").boundingBox();
  assert.ok(open.width < before.width && open.x === before.x && open.x + open.width + 10 < menu.x);
  assert.deepEqual(await globe.boundingBox(), anchor);
  await page.keyboard.press("Escape");
  assert.deepEqual(await search.boundingBox(), before);
  await context.close();
}

// Documentation rails show a fade only where more entries can scroll into view.
{
  const { context, page } = await newPage({ viewport: { width: 1440, height: 380 } });
  await page.goto(`${base}/docs/specification/?static=1`, { waitUntil: "networkidle" });
  for (const selector of [".docs-sidebar-sticky .docs-nav", ".docs-toc-sticky .article-toc"]) {
    const rail = page.locator(selector);
    assert.ok(await rail.evaluate(el => el.scrollHeight > el.clientHeight), `${selector} overflows at this viewport`);
    await rail.evaluate(el => { el.scrollTop = 0; });
    await page.locator(`${selector}[data-scroll-edges="bottom"]`).waitFor();
    const [scrollbar, mask, bottomFade, edgeBlur, edgeMask] = await rail.evaluate(el => [
      getComputedStyle(el).scrollbarWidth,
      getComputedStyle(el).maskImage,
      getComputedStyle(el.parentElement, "::after").backgroundImage,
      getComputedStyle(el.parentElement, "::after").backdropFilter,
      getComputedStyle(el.parentElement, "::after").maskImage,
    ]);
    assert.equal(scrollbar, "none");
    assert.equal(mask, "none");
    assert.match(bottomFade, /^linear-gradient/);
    assert.equal(edgeBlur, "blur(5px)");
    assert.match(edgeMask, /^radial-gradient\((?:ellipse )?48% 100% at (?:50%|center) (?:100%|bottom)/);
    const frame = rail.locator("..");
    await frame.locator('[data-scroll-toward="down"]').click();
    await page.waitForFunction(el => el.scrollTop > 0, await rail.elementHandle());
    await rail.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await page.locator(`${selector}[data-scroll-edges="top"]`).waitFor();
    assert.match(await rail.evaluate(el => getComputedStyle(el.parentElement, "::before").maskImage),
      /^radial-gradient\((?:ellipse )?48% 100% at (?:50%|center) (?:0%|top)/);
    assert.equal(await frame.locator('[data-scroll-toward="down"]').getAttribute("aria-disabled"), "true");
  }
  // A single anchor jump preserves still sampling. Continuous scrolling
  // switches the visible lenses without restarting the background.
  await page.waitForFunction(() => !document.querySelector("[data-glass-motion]"));
  await page.waitForTimeout(160);
  await page.evaluate(async () => {
    scrollTo({ top: 100, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  assert.equal(await page.locator("[data-glass-motion]").count(), 0);
  const lens = await page.evaluate(async () => {
    for (let i = 0; i < 12; i++) {
      scrollBy({ top: 24, behavior: "instant" });
      await new Promise(requestAnimationFrame);
      const active = document.querySelector("[data-glass-motion]");
      if (active) return getComputedStyle(active, "::before").backdropFilter;
    }
  });
  assert.match(lens, /#cliff-motion-\w+.*#cliff-aa-/);
  await page.waitForFunction(() => !document.querySelector("[data-glass-motion]"));
  assert.equal(await page.locator(".text-track").first().evaluate(el => el.getAnimations().length), 0);
  await context.close();
}

// The gradient covers the viewport and fades both in and out for either drawer.
{
  const { context, page } = await newPage({
    viewport: { width: 390, height: 844 }, reducedMotion: "no-preference",
  });
  await page.goto(`${base}/docs/getting-started/`);
  const dock = await page.locator(".mobile-nav").boundingBox();
  for (const [id, direction] of [["docs-navigation", "right"], ["docs-outline", "left"]]) {
    const drawer = page.locator(`#${id}`);
    const waitForFade = () => page.waitForFunction(id => {
      const backdrop = getComputedStyle(document.getElementById(id), "::backdrop");
      return backdrop.display !== "none" && Number(backdrop.opacity) > 0 && Number(backdrop.opacity) < 1;
    }, id, { timeout: 2000 });
    await drawer.evaluate(dialog => dialog.showModal());
    await waitForFade();
    await page.waitForFunction(id => getComputedStyle(document.getElementById(id), "::backdrop").opacity === "1", id);
    const [background, gradient, width, height] = await drawer.evaluate(dialog => {
      const backdrop = getComputedStyle(dialog, "::backdrop");
      return [getComputedStyle(dialog).backgroundColor, backdrop.backgroundImage, backdrop.width, backdrop.height];
    });
    assert.equal(background, "rgba(0, 0, 0, 0)");
    assert.ok(gradient.includes(`linear-gradient(to ${direction},`));
    assert.ok(gradient.startsWith("url("), "dither covers the full drawer fade");
    assert.deepEqual([width, height], ["390px", "844px"]);
    const close = drawer.locator("[data-drawer-close]");
    const button = await close.boundingBox();
    const titleIcon = await drawer.locator(".drawer-heading > .ico").boundingBox();
    assert.deepEqual([button.width, button.height], [40, 40]);
    assert.ok(Math.abs(titleIcon.y + titleIcon.height / 2 - (button.y + button.height / 2)) < 1);
    if (direction === "left") assert.equal(button.x + button.width, dock.x + dock.width);
    else assert.equal(titleIcon.x, dock.x);
    assert.ok(await drawer.locator(".drawer-panel").evaluate(el => el.matches(":focus")));
    await page.keyboard.press("Tab");
    assert.ok(await close.evaluate(el => el.matches(":focus-visible")));
    await drawer.evaluate(dialog => dialog.close());
    await waitForFade();
    await drawer.waitFor({ state: "hidden" });
  }
  await context.close();
}

// Sample the same moments on slow and fast devices.
{
  const { context, page } = await newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" });
  for (const path of ["/blog/", "/docs/getting-started/"]) {
    await page.goto(base + path);
    const samples = await page.locator(".mobile-nav").evaluate(dock => {
      const primary = dock.querySelector(".head-nav, .search-glass");
      const glass = dock.querySelector(".mobile-more");
      const measure = () => {
        const box = glass.getBoundingClientRect();
        return { gap: box.left - primary.getBoundingClientRect().right, width: box.width, height: box.height };
      };
      const start = measure();
      dock.querySelector(".mobile-trigger").click();
      const transitions = dock.getAnimations({ subtree: true }).filter(a => a instanceof CSSTransition);
      const width = transitions.find(a => a.effect.target === glass && a.transitionProperty === "width");
      const duration = width.effect.getTiming().duration;
      return [start, ...[0.2, 0.4, 0.6, 1].map(progress => {
        for (const animation of transitions) {
          animation.pause();
          animation.currentTime = duration * progress;
        }
        return measure();
      })];
    });
    for (const [i, frame] of samples.entries()) {
      assert.ok(Math.abs(frame.gap - samples[0].gap) < 1, path + " keeps a fixed gap while expanding");
      if (i) assert.ok(frame.width > samples[i - 1].width && frame.height > samples[i - 1].height);
    }
  }
  await context.close();
}

// Warm the fonts before opening the blog. Its narrower tag lens shares
// the same field as the header lens while both use motion sampling.
{
  const { context, page } = await newPage({ viewport: { width: 1640, height: 920 } });
  await page.addInitScript(() => {
    localStorage.setItem("cliff-film-v1", "1");
    localStorage.setItem("cliff-theme", JSON.stringify({ theme: "light" }));
  });
  await page.goto(base + "/");
  await page.evaluate(() => document.fonts.ready);
  const nav = page.locator("header .head-nav");
  await nav.locator("a").last().click();
  await page.waitForURL("**/blog/", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: ".text-track { animation: none !important } .lg-highlight { display: none !important }" });
  const lens = nav.locator(".track-lens");
  await lens.evaluate(el => el.addEventListener("transitionrun", event => {
    if (event.target !== el || event.propertyName !== "translate") return;
    // Pausing drops the compositor's moving layer. Slow it near its destination.
    const slide = el.getAnimations().find(a => a.transitionProperty === "translate");
    slide.playbackRate = .003;
    slide.currentTime = slide.effect.getTiming().duration * .85;
  }));
  await nav.locator("a").first().hover();
  await nav.locator(".track-lens[data-glass-motion]").waitFor({ timeout: 4000 });
  await page.waitForTimeout(80);
  const box = await lens.boundingBox();
  const tags = await page.locator(".tag-filter .track-lens").boundingBox();
  assert.ok(box.width > tags.width + 20);
  // Ignore the curved corners. The rail should refract across the entire bottom edge.
  const clip = {
    x: Math.round(box.x), y: Math.round(box.y),
    width: Math.floor(box.width), height: Math.floor(box.height),
  };
  const pixels = await sharp(await page.screenshot({ clip })).greyscale().raw().toBuffer();
  const start = (clip.height - 4) * clip.width;
  const row = pixels.subarray(start + 25, start + clip.width - 25);
  assert.ok(Math.max(...row) - Math.min(...row) < 15, "the moving lens has a continuous lower rim");
  await context.close();
}

// Narrow docs reuse the sidebar and outline in separate modal drawers.
{
  const { context, page } = await newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${base}/docs/getting-started/?static=1`, { waitUntil: "networkidle" });
  const left = page.locator("#docs-navigation");
  const right = page.locator("#docs-outline");
  const dock = page.locator(".mobile-nav");
  const menu = dock.locator("#mobile-menu");
  const toggle = dock.locator(".mobile-trigger");
  assert.ok(await page.locator(".docs-head-row .brand").isHidden());
  assert.ok(await dock.locator(".docs-search-label").isVisible());
  assert.equal(await dock.locator(".head-nav, [commandfor]").count(), 0);
  const fixed = await dock.boundingBox();
  assert.ok(fixed.y + fixed.height <= 844 && fixed.y >= 744);
  const field = await dock.locator(".search-glass.lens-glass").boundingBox();
  const more = await dock.locator(".mobile-more.lens-glass").boundingBox();
  assert.ok(field.x + field.width < more.x && field.height === more.height);
  await dock.locator("[data-search-open]").click();
  await page.locator("#site-search[open]").waitFor();
  await page.keyboard.press("Escape");
  await toggle.click();
  await dock.locator(".search-glass").waitFor({ state: "hidden" });
  const popup = await dock.locator(".mobile-more").boundingBox();
  assert.equal(popup.width, fixed.width);
  assert.ok(popup.height > more.height);
  assert.equal(popup.x, fixed.x);
  assert.equal(popup.y + popup.height, fixed.y + fixed.height);
  assert.equal(popup.x + popup.width, more.x + more.width);
  assert.equal(await dock.locator(".lens-glass:visible").count(), 1);
  const title = dock.locator("#mobile-tools-title");
  assert.equal(await title.innerText(), "工具栏");
  assert.equal((await title.boundingBox()).y, more.y);
  assert.ok(await menu.locator(".tool").evaluateAll(buttons =>
    buttons.every(button => button.offsetWidth >= 44 && button.offsetHeight >= 44)));
  await menu.locator(".lang-btn").click();
  const languages = dock.locator("#mobile-lang-menu");
  await languages.waitFor();
  const list = await languages.boundingBox();
  assert.ok(await languages.evaluate(dialog => dialog.matches(":modal")));
  assert.ok(Math.abs(list.y + list.height / 2 - 422) < 1);
  assert.equal(await languages.locator("[aria-current]").getAttribute("lang"), "zh-CN");
  assert.equal(await languages.locator('a[lang="en-US"]').evaluate(link => link.href),
    base + "/en/docs/getting-started/?static=1");
  await page.keyboard.press("Escape");
  await languages.waitFor({ state: "hidden" });
  assert.ok(await menu.isVisible());
  assert.deepEqual(await menu.locator(".mobile-links a").evaluateAll(links => links.map(a => a.getAttribute("href"))),
    ["/", "/docs/", "/blog/"]);
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  assert.deepEqual(await dock.locator(".mobile-more").boundingBox(), more);
  await toggle.click();
  await title.click();
  await menu.waitFor({ state: "hidden" });
  await toggle.click();
  await page.mouse.click(15, 230);
  await menu.waitFor({ state: "hidden" });
  const drag = async (from, to, y = 300) => {
    await page.mouse.move(from, y);
    await page.mouse.down();
    await page.mouse.move(to, y, { steps: 5 });
    await page.mouse.up();
  };
  assert.equal(await page.locator('.docs-head [aria-controls^="docs-"]').count(), 0);
  assert.equal(await page.locator(".docs-mobile-toc").isVisible(), false);
  await page.mouse.click(120, 300);
  await drag(120, 145);
  assert.equal(await page.locator(".docs-drawer[open]").count(), 0);
  await drag(110, 215);
  assert.equal((await left.boundingBox()).x, 0);
  assert.ok(await left.locator("[data-version-rail]").isVisible());
  assert.ok(await left.locator(".docs-nav-link[aria-current]").isVisible());
  await drag(150, 125);
  assert.ok(await left.evaluate(el => el.open));
  await checkGlass(page);
  await page.keyboard.press("Escape");
  await left.waitFor({ state: "hidden" });
  await drag(280, 175);
  const box = await right.boundingBox();
  assert.ok(box.x > 0 && Math.abs(box.x + box.width - 390) < 1);
  assert.equal(await right.locator(".vertical-track .track-lens").count(), 1);
  const section = right.locator(".toc-item a").nth(1);
  const hash = await section.getAttribute("href");
  await section.click();
  await right.waitFor({ state: "hidden" });
  assert.equal(decodeURIComponent(new URL(page.url()).hash), decodeURIComponent(hash));
  await drag(110, 215);
  await page.mouse.click(383, 300);
  await left.waitFor({ state: "hidden" });
  await drag(110, 215);
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.locator(".docs-sidebar [data-version-rail]").waitFor();
  assert.ok(await page.locator(".docs-toc .article-toc").isVisible());
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.setViewportSize({ width: 390, height: 844 });
  const footer = page.locator(".foot-pane");
  assert.equal(await footer.locator(".foot-col ul:visible").count(), 4);
  assert.equal(await footer.locator(".foot-col a:visible").count(), 20);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  assert.deepEqual(await dock.boundingBox(), fixed);
  const lastLink = await footer.locator(".foot-col a").last().boundingBox();
  assert.ok(lastLink.y + lastLink.height < fixed.y);
  assert.ok(await footer.locator(".foot-col-title").evaluateAll(titles => titles.every(title => {
    const box = title.getBoundingClientRect();
    return Math.abs(box.left + box.right - innerWidth) < 1 && getComputedStyle(title).textAlign === "center";
  })));
  for (const [width, columns] of [[390, 2], [478, 3]]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await footer.locator(".foot-col ul").evaluateAll((groups, columns) => groups.every(group => {
      const links = [...group.children];
      return links.filter(item => item.offsetTop === links[0].offsetTop).length === columns;
    }), columns));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  // The proxy scrollbar is measured by ResizeObserver on the next layout.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await checkGlass(page);
  const widths = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(widths[1] <= widths[0], `no horizontal overflow (${widths.join(" <= ")})`);
  const code = page.locator(".prose-code").last();
  const copy = code.locator(".code-copy");
  const scroller = code.locator('pre[data-scroll-edges]');
  const scrollbar = code.locator(".prose-scrollbar");
  await code.locator('pre[data-scroll-edges="right"]').waitFor();
  const layers = await code.evaluate(el => [
    getComputedStyle(el.querySelector(".lg-content")).zIndex,
    getComputedStyle(el.querySelector("pre")).zIndex,
    getComputedStyle(el, "::before").zIndex,
    getComputedStyle(el.querySelector(".code-toolbar")).zIndex,
    getComputedStyle(el.querySelector(".prose-scrollbar")).zIndex,
  ]);
  assert.deepEqual(layers, ["auto", "auto", "1", "3", "3"], "only the code and line numbers refract");
  assert.equal(await scroller.evaluate(el => getComputedStyle(el).scrollbarWidth), "none");
  const [height, thumb, track] = await scrollbar.evaluate(el => [
    getComputedStyle(el, "::-webkit-scrollbar").height,
    getComputedStyle(el, "::-webkit-scrollbar-thumb").backgroundColor,
    getComputedStyle(el, "::-webkit-scrollbar-track").backgroundColor,
  ]);
  assert.equal(height, "18px");
  assert.notEqual(thumb, track, "the scrollbar thumb and track use separate theme colors");
  await checkScrollbarCaps(scrollbar);
  assert.equal(await scrollbar.evaluate(el => el.scrollWidth - el.clientWidth),
    await scroller.evaluate(el => el.scrollWidth - el.clientWidth), "the two scroll ranges match");
  const divider = await scroller.evaluate(el => {
    const bar = el.parentElement.querySelector(".prose-scrollbar");
    const style = getComputedStyle(bar);
    const toolbar = getComputedStyle(el.closest(".prose-code").querySelector(".code-toolbar"));
    const code = getComputedStyle(el);
    return {
      upper: [toolbar.borderBottomWidth, toolbar.borderBottomColor],
      lower: [style.borderTopWidth, style.borderTopColor],
      gap: bar.getBoundingClientRect().top - el.getBoundingClientRect().bottom,
      padding: [code.paddingTop, code.paddingBottom],
    };
  });
  assert.equal(divider.lower[0], "1px");
  assert.deepEqual(divider.upper, divider.lower);
  assert.equal(divider.gap, 0);
  assert.equal(divider.padding[0], divider.padding[1]);
  const copyOffset = () => copy.evaluate(el => el.getBoundingClientRect().top - el.closest(".prose-code").getBoundingClientRect().top);
  const before = await copyOffset();
  const inspector = await context.newCDPSession(page);
  const { root } = await inspector.send("DOM.getDocument");
  const { nodeIds } = await inspector.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: ".prose-code pre" });
  const firstLine = await inspector.send("DOM.querySelector", { nodeId: nodeIds.at(-1), selector: ".line" });
  const { node } = await inspector.send("DOM.describeNode", { nodeId: firstLine.nodeId, depth: 1 });
  const number = node.pseudoElements.find(element => element.pseudoType === "before");
  const numberX = async () => (await inspector.send("DOM.getBoxModel", { backendNodeId: number.backendNodeId })).model.border[0];
  const initialX = await numberX();
  await scroller.focus();
  // Let the native keyboard animation finish before dragging the proxy bar.
  await scroller.evaluate(el => {
    el.addEventListener("scrollend", () => { el.dataset.keyboardSettled = "1"; }, { once: true });
  });
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(el => el.dataset.keyboardSettled && el.scrollLeft > 0 &&
    el.scrollLeft === el.nextElementSibling.scrollLeft,
    await scroller.elementHandle());
  const travel = await scrollbar.evaluate(el => { el.scrollLeft = el.scrollWidth; return el.scrollLeft; });
  await page.waitForFunction(({ el, travel }) => el.scrollLeft === travel,
    { el: await scroller.elementHandle(), travel });
  assert.ok(Math.abs(initialX - await numberX() - travel) < 1, "line numbers scroll the same distance as the code");
  await inspector.detach();
  assert.equal(await copyOffset(), before, "the copy action stays in place");
  await page.goto(`${base}/docs/syntax/?static=1&t=light`, { waitUntil: "networkidle" });
  await checkGlass(page);
  const table = page.locator(".prose-table").first();
  const tableBar = table.locator("..").locator(".prose-scrollbar");
  await page.setViewportSize({ width: 320, height: 844 });
  await tableBar.waitFor({ state: "visible" });
  await checkScrollbarCaps(tableBar);
  assert.deepEqual(await table.evaluate(el => {
    const pane = el.closest(".prose-scroll-pane");
    const bar = el.nextElementSibling;
    return [getComputedStyle(el).scrollbarWidth, getComputedStyle(el).maskImage,
      getComputedStyle(el.parentElement).zIndex, getComputedStyle(pane, "::before").zIndex,
      getComputedStyle(bar).zIndex];
  }), ["none", "none", "auto", "1", "3"], "the glass refracts the table and leaves its scrollbar on top");
  const tableEnd = await tableBar.evaluate(el => { el.scrollLeft = el.scrollWidth; return el.scrollLeft; });
  assert.ok(tableEnd > 0);
  await page.waitForFunction(({ el, end }) => el.scrollLeft === end, { el: await table.elementHandle(), end: tableEnd });
  await table.evaluate(el => { el.scrollLeft = 0; });
  await page.waitForFunction(el => el.scrollLeft === 0, await tableBar.elementHandle());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1440, height: 844 });
  await tableBar.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/blog/?static=1`, { waitUntil: "networkidle" });
  await checkGlass(page);
  assert.equal(await dock.locator("[data-search-open]").count(), 0);
  assert.equal(await dock.locator(".nav-tab:visible").count(), 3);
  assert.equal(await dock.locator(".nav-tab[aria-current]").getAttribute("href"), "/blog/");
  assert.equal(await page.locator(".blog-hero .hero-kicker").count(), 0);
  assert.ok(await page.locator(".featured-read").isVisible());
  await page.locator(".blog-tools [data-search-open]").click();
  await page.locator(".search-suggestion").first().waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await page.locator(".tag-filter a").last().click();
  await page.locator(".tag-page .tag-filter a[aria-current]").waitFor({ state: "visible" });
  await checkGlass(page);
  const tagLens = page.locator(".tag-filter .track-lens");
  for (const width of [390, 1354]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForFunction(() => {
      const tab = document.querySelector(".tag-filter a[aria-current]").getBoundingClientRect();
      const lens = document.querySelector(".tag-filter .track-lens").getBoundingClientRect();
      return Math.abs(lens.top + lens.bottom - tab.top - tab.bottom) < 2;
    });
    assert.equal(await tagLens.evaluate(lens => lens.offsetHeight -
      lens.parentElement.querySelector("a[aria-current]").offsetHeight), width === 390 ? 16 : 20,
      "the blog lens extends above and below the current row");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/en/blog/?static=1");
  const rows = await page.locator(".tag-filter a").evaluateAll(links => {
    const lines = new Map();
    for (const link of links) lines.set(link.offsetTop, (lines.get(link.offsetTop) ?? 0) + 1);
    return [...lines.values()];
  });
  assert.ok(rows.every(count => count > 1), "no isolated tag on mobile");
  await page.locator(".post-item").first().click();
  await page.locator(".blog-article-body").waitFor({ state: "visible" });
  await checkGlass(page);
  const widths2 = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(widths2[1] <= widths2[0], "blog has no horizontal overflow");
  await context.close();
}

// Keep the homepage tabs and More separate, including on narrow English pages.
{
  const { context, page } = await newPage({ viewport: { width: 320, height: 760 }, hasTouch: true });
  await page.goto(base + "/en/?static=1");
  const dock = page.locator(".mobile-nav");
  const more = dock.locator(".mobile-trigger");
  const tabs = await dock.locator(".head-nav").boundingBox();
  assert.ok(tabs.x + tabs.width < (await more.boundingBox()).x);
  assert.equal(await dock.locator("[data-search-open]:visible").count(), 0);
  await more.tap();
  await dock.locator(".head-nav").waitFor({ state: "hidden" });
  const theme = await page.locator("html").getAttribute("data-theme");
  const action = await dock.locator("#mobile-menu [data-theme-toggle]").boundingBox();
  await page.touchscreen.tap(action.x - 4, action.y + action.height / 2);
  await dock.locator("#mobile-menu").waitFor({ state: "hidden" });
  assert.equal(await page.locator("html").getAttribute("data-theme"), theme, "tapping the gutter only closes the menu");
  await more.tap();
  await dock.locator("#mobile-menu [data-search-open]").tap();
  await page.locator("#site-search[open]").waitFor();
  await dock.locator("#mobile-menu").waitFor({ state: "hidden" });
  await page.keyboard.press("Escape");
  await more.tap();
  await page.setViewportSize({ width: 1280, height: 844 });
  await dock.locator("#mobile-menu").waitFor({ state: "hidden" });
  assert.ok(await more.isHidden());
  assert.equal(await dock.locator(".nav-tab:visible").count(), 3);
  await context.close();
}

// Test individual controls as well as the viewport. A clipped header can hide overlaps.
{
  const { context, page } = await newPage();
  const headerSizes = new Map();
  for (const route of ["/en/", "/en/docs/"]) {
    await page.goto(base + route + "?static=1");
    await checkGlass(page);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 680, 681, 721, 821, 900, 1121, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const metrics = await page.locator("header .brand-glass:visible, header .mobile-more:visible").evaluate(brand => {
        const rect = brand.getBoundingClientRect();
        const height = brand.closest("header").getBoundingClientRect().height;
        return innerWidth > 820 ? [rect.y, rect.height, height] : [rect.y, rect.height];
      });
      if (headerSizes.has(width)) {
        assert.deepEqual(metrics, headerSizes.get(width), "header alignment at " + width + "px");
      } else {
        headerSizes.set(width, metrics);
      }
      const problems = await page.evaluate(() => {
        const issues = [];
        const controls = ".tool, .head-nav, .nav-tab, .ui-tabs a, .lg-btn, .player-label, .docs-search-trigger";
        if (CSS.supports("corner-shape", "squircle")) {
          for (const control of document.querySelectorAll(controls)) {
            if (!control.offsetWidth) continue;
            const shape = getComputedStyle(control).getPropertyValue("corner-shape");
            if (!["squircle", "superellipse(2)"].includes(shape)) issues.push(control.className + " corners");
          }
        }
        if (!document.querySelector("header .brand-glass .brand")) issues.push("unframed header logo");
        const brand = document.querySelector("header .brand");
        const toolbarHeight = brand.offsetHeight || document.querySelector(".mobile-more").offsetHeight;
        for (const tool of document.querySelectorAll("header .tool, header .docs-search-trigger")) {
          if (tool.offsetHeight && toolbarHeight !== tool.offsetHeight) issues.push("uneven toolbar");
        }
        for (const track of document.querySelectorAll("[data-track][data-lit]")) {
          if (!track.offsetWidth) continue;
          const lens = track.querySelector(".track-lens");
          const axis = track.dataset.track === "vertical" ? "offsetWidth" : "offsetHeight";
          if (lens[axis] - track[axis] < 14) {
            issues.push("lens too close to rail " + axis);
          }
        }
        const groups = ".head-row, .docs-head-row, .mobile-nav, .ui-tabs, .actions, .sdk-strip, .docs-landing-actions";
        for (const group of document.querySelectorAll(groups)) {
          if (getComputedStyle(group).display === "contents") continue;
          const bounds = group.getBoundingClientRect();
          const children = [...group.children].flatMap(el => getComputedStyle(el).display === "contents" ? [...el.children] : [el]);
          const boxes = children.filter(el => !el.matches(".track-lens"))
            .map(el => el.getBoundingClientRect()).filter(box => box.width);
          for (const [i, box] of boxes.entries()) {
            if (box.left < bounds.left - 1 || box.right > bounds.right + 1) issues.push(group.className);
            for (const other of boxes.slice(i + 1)) {
              if (Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 &&
                  Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 1) {
                issues.push(group.className);
              }
            }
          }
        }
        return issues;
      });
      assert.deepEqual(problems, [], route + " at " + width + "px");
    }
  }
  await page.goto(base + "/#top");
  await checkGlass(page);
  for (const panel of [".snippet", ".file-map", ".format-pane", ".width-pane", ".compare-pane", ".benchmark-pane"]) {
    assert.equal(await page.locator(panel + " > .card-pane.lens-glass").count(), 1, panel + " uses the shared card");
  }
  assert.equal(await page.locator(".lifecycle-panel > .card-pane.lens-glass").count(), 4);
  assert.equal(await page.locator(".home-mode .kit-segments > .lens-glass.track-lens").count(), 8);
  assert.equal(await page.locator(".kit-controls .kit-steps[data-standalone] .step-marker.lens-glass").count(), 5);
  assert.equal(await page.locator(".auto-tool.lens-glass .auto-switch").count(), 4);
  assert.equal(await page.locator(".field-notes > .control-surface.lens-glass").count(), 7);
  const fadingPanes = await page.locator(".chapter-tabs, .launch-copy, .format-lab, .benchmark, .home-mode .card-pane").evaluateAll(
    panes => panes.filter(pane => pane.getAnimations().some(animation =>
      animation.effect.getKeyframes().some(frame => "opacity" in frame),
    )).map(pane => pane.className),
  );
  assert.deepEqual(fadingPanes, [], "scroll animations keep the glass backdrop visible");
  assert.equal(await page.locator(".cta-panel").count(), 0);
  assert.deepEqual(await page.locator(".sdk-strip a").evaluateAll(links => links.map(a => a.pathname)),
    ["/docs/javascript/", "/docs/python/", "/docs/dotnet/"]);
  assert.deepEqual(await page.locator(".sdk-strip img").evaluateAll(images =>
    images.map(img => getComputedStyle(img).borderRadius !== "0px")), [true, false, true]);
  assert.equal(await page.locator(".snippet .validation-status").count(), 1);
  assert.equal(await page.locator("[data-search-open]:visible, [data-search-dialog]:visible").count(), 0, "no desktop home search");
  assert.equal(await page.locator("button[data-theme-toggle][aria-pressed]:visible").count(), 1);
  const nav = page.locator(".head-nav");
  assert.equal(await nav.locator("a[aria-current]").evaluate(el =>
    getComputedStyle(el).textDecorationLine), "none", "the lens marks the current page");
  const replay = page.locator(".replay .lg-overlay-bg");
  assert.equal(await replay.evaluate(el => getComputedStyle(el).backgroundColor),
    await page.locator(".snippet .card-pane .lg-overlay-bg:visible").evaluate(el =>
      getComputedStyle(el).backgroundColor), "replay uses the neutral pane");
  const greenPanes = page.locator(".launch .lg-btn-brand");
  assert.equal(await greenPanes.count(), 1);
  for (const theme of ["dark", "light"]) {
    if (await page.locator("html").getAttribute("data-theme") !== theme) {
      await page.keyboard.press("t");
      // Wait for the reveal to finish so hovering the lens won't scroll the page.
      await page.waitForFunction(value => document.documentElement.dataset.theme === value &&
        !document.documentElement.matches(":active-view-transition"), theme);
    }
    const ink = theme === "dark" ? "rgb(16, 17, 18)" : "rgb(255, 255, 255)";
    assert.ok(await greenPanes.evaluateAll((panes, theme) => {
      const id = "cliff-green-" + theme;
      return panes.length === 1 && !!document.getElementById(id)?.querySelector("feColorMatrix") &&
        panes.every(pane => {
          const tint = getComputedStyle(pane.querySelector(".lg-overlay-bg"));
          const face = getComputedStyle(pane, "::before");
          const ink = getComputedStyle(pane.querySelector(".lg-content"));
          const profile = "button";
          return tint.backgroundColor === "rgba(0, 0, 0, 0)" &&
            tint.backdropFilter.includes("#" + id) &&
            face.backdropFilter.includes("#cliff-live-" + profile) &&
            face.backdropFilter.includes("#cliff-aa-" + profile) &&
            Number(ink.zIndex) > Number(getComputedStyle(pane.querySelector(".lg-frost")).zIndex) &&
            Number(face.zIndex) < Number(ink.zIndex);
        });
    }, theme), "the primary action tints the backdrop below the lettering in " + theme + " mode");
    assert.ok(await page.locator(".launch .btn-primary").evaluateAll(
      (elements, ink) => elements.every(el => getComputedStyle(el).color === ink), ink,
    ), "the primary action uses the " + theme + " theme ink");
    assert.ok(await page.locator(".launch .btn").evaluateAll(
      elements => elements.every(el => getComputedStyle(el).fontWeight === "400"),
    ), "action labels use the native Smiley Sans weight");
  }
  const materials = await page.evaluate(() =>
    [".head-nav .track-lens", ".site-head .brand-glass", ".launch-actions .lg-btn", ".snippet .card-pane"]
      .map(selector => {
        const pane = document.querySelector(selector);
        const surface = getComputedStyle(pane.querySelector(".lg-frost"));
        const lens = getComputedStyle(pane, "::before");
        return {
          finish: [surface.boxShadow, surface.backgroundImage, getComputedStyle(pane).boxShadow],
          field: /#(cliff-[\w-]+)/.exec(lens.backdropFilter)?.[1],
          covers: lens.inset === "0px" && lens.position === "absolute" && lens.pointerEvents === "none",
        };
      })
  );
  assert.deepEqual(materials.map(m => m.field),
    ["cliff-lens-button", "cliff-live-button", "cliff-live-button", "cliff-live-panel-background"]);
  for (const material of materials) {
    assert.deepEqual(material.finish, materials[0].finish, "one glass material");
    assert.ok(material.covers, "the lens follows the element's full box");
  }
  const graph = await page.locator("#cliff-lens-button").evaluate(filter => ({
    maps: filter.querySelectorAll('feImage[result^="field"]').length,
    rays: [...filter.querySelectorAll("feDisplacementMap")].map(step =>
      [step.getAttribute("in"), step.getAttribute("in2"), Number(step.getAttribute("scale"))]),
    weights: [...filter.querySelectorAll('feColorMatrix[in^="ray"]')].map(step =>
      [0, 6, 12].map(index => step.values.baseVal.getItem(index).value)),
  }));
  assert.equal(graph.maps, 2);
  assert.ok(graph.rays.every(([source, field]) => source === "SourceGraphic" && field === "offset"));
  const [near, far] = [graph.rays[0][2], graph.rays[4][2]];
  assert.ok(far > near && near > 0, "two distinct optical paths");
  assert.deepEqual(graph.rays.map(ray => ray[2]), [near, near, near, near, far, far, far, far]);
  for (const channel of [0, 1, 2]) {
    assert.ok(Math.abs(graph.weights[0][channel] + graph.weights[1][channel] - 1) < 1e-6, "neutral face stays neutral");
  }
  assert.ok(graph.weights[0][2] > graph.weights[0][1] && graph.weights[0][1] > graph.weights[0][0],
    "the blue channel contributes more to the longer path");
  const aligned = () => nav.evaluate(el => {
    const link = el.querySelector("a:hover") ?? el.querySelector("[aria-current]");
    const lens = el.querySelector(".track-lens");
    return Math.abs(parseFloat(getComputedStyle(lens).translate) - link.offsetLeft) < 1;
  });
  const edges = await nav.locator(".track-lens").evaluate(el => {
    const bounds = el.getBoundingClientRect();
    return [bounds.top, bounds.bottom];
  });
  await nav.locator("a").last().hover();
  const steady = await nav.locator(".track-lens").evaluate(async (el, edges) => {
    for (let i = 0; i < 10; i++) {
      await new Promise(requestAnimationFrame);
      const bounds = el.getBoundingClientRect();
      if (bounds.top !== edges[0] || bounds.bottom !== edges[1]) return false;
    }
    return true;
  }, edges);
  assert.ok(steady, "the lens moves horizontally without a vertical bounce");
  await page.waitForFunction(() => !document.querySelector(".head-nav").getAnimations({ subtree: true }).length);
  assert.ok(await aligned(), "hover moves the indicator");
  await page.mouse.move(0, 0);
  await page.waitForFunction(() => !document.querySelector(".head-nav").getAnimations({ subtree: true }).length);
  assert.ok(await aligned(), "leaving restores the active page");
  const chapters = page.locator(".chapter-dock .ui-tabs");
  await chapters.evaluate(track => track.scrollIntoView({ behavior: "instant", block: "center" }));
  // The previous navigation transition keeps the motion filter for a short settle period.
  await page.waitForFunction(() => !document.querySelector(".chapter-dock [data-track]").hasAttribute("data-lit")
    && !document.querySelector("[data-glass-motion]"));
  const chapterLens = chapters.locator(".track-lens");
  let previousLens;
  for (const link of [chapters.locator("a").first(), chapters.locator("a").last()]) {
    // Pause on entry so a slow browser round trip cannot miss the short fade.
    await link.evaluate(anchor => {
      anchor.addEventListener("pointerenter", () => {
        const lens = anchor.closest("[data-track]").querySelector(".track-lens");
        for (const animation of lens.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = Number(animation.effect.getTiming().duration) / 2;
        }
      }, { once: true });
    });
    await link.hover();
    await chapterLens.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const fade = await chapterLens.evaluate(lens => {
      const link = lens.parentElement.querySelector("a:hover").getBoundingClientRect();
      const transitions = lens.getAnimations({ subtree: true });
      const face = getComputedStyle(lens, "::before");
      const rect = lens.getBoundingClientRect();
      const result = {
        outer: getComputedStyle(lens).opacity,
        inner: Number(face.opacity),
        map: face.backdropFilter,
        mapWidth: parseFloat(face.width),
        width: rect.width,
        offset: Math.abs(rect.left + rect.width / 2 - link.left - link.width / 2),
      };
      for (const animation of transitions) animation.finish();
      return result;
    });
    assert.equal(fade.outer, "1", "a fading lens must retain its backdrop");
    assert.ok(fade.inner > 0 && fade.inner < 1, "the filter itself fades");
    assert.ok(fade.offset < 1, "a hidden lens reappears on the hovered chapter");
    assert.match(fade.map, /#cliff-lens-button/);
    assert.ok(Math.abs(fade.mapWidth - fade.width) < 1, "the displacement map matches the visible chapter lens");
    if (previousLens?.width === fade.width) {
      assert.equal(fade.map, previousLens.map, "equal-width tabs reuse the displacement map");
    }
    previousLens = fade;
    await page.mouse.move(0, 0);
    await page.waitForFunction(() => !document.querySelector(".chapter-dock .track-lens").getAnimations({ subtree: true }).length);
  }
  await page.locator('.chapter-dock [href="#structure"]').click();
  await page.locator('.chapter-dock [href="#structure"][aria-current="location"]').waitFor({ timeout: 4000 });
  await context.close();
}

// Drifting text and glass must stay on the same animation and filter during a scroll.
{
  const { context, page } = await newPage({ reducedMotion: "no-preference" });
  await page.goto(base + "/#top");
  await page.evaluate(() => document.fonts.ready);
  const drift = await page.evaluate(async () => {
    const rows = [...document.querySelectorAll(".text-track")].slice(0, 2);
    const animations = rows.map(row => row.getAnimations()[0]);
    const positions = () => rows.map(row => new DOMMatrix(getComputedStyle(row).transform).m41);
    const card = document.querySelector(".launch .card-pane");
    const face = getComputedStyle(card, "::before");
    const button = getComputedStyle(document.querySelector(".launch-actions .lg-btn"), "::before");
    const filter = face.backdropFilter;
    const buttonFilter = button.backdropFilter;
    const start = positions();
    for (let i = 0; i < 10; i++) {
      scrollBy({ top: 20, behavior: "instant" });
      await new Promise(requestAnimationFrame);
      if (card.hasAttribute("data-glass-motion") || face.backdropFilter !== filter ||
          button.backdropFilter !== buttonFilter) return false;
    }
    const [left, right] = positions();
    return scrollY > 0 && left < start[0] && right > start[1] &&
      rows.every((row, i) => row.getAnimations()[0] === animations[i]) &&
      /#cliff-live-button.*#cliff-aa-button/.test(buttonFilter) &&
      /#cliff-live-panel-background.*#cliff-aa-panel-background/.test(filter) && face.maskImage !== "none" &&
      Math.abs(2 * parseFloat(face.width) - card.offsetWidth) < 1;
  });
  assert.ok(drift, "scrolling keeps both rows moving and the button and card rims antialiased");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.locator(".text-track").first().evaluate(el => el.getAnimations().length), 0);
  const file = page.locator(".launch .file-glass.lens-glass");
  assert.match(await file.evaluate(el => getComputedStyle(el, "::before").backdropFilter),
    /#cliff-lens-panel.*#cliff-aa-panel/);
  await context.close();
}

// The file moves with the scroll position unless the visitor reduces motion.
{
  const { context, page } = await newPage({ reducedMotion: "no-preference" });
  await page.goto(base + "/#top");
  const file = page.locator(".file-stage");
  const start = await file.evaluate(el => getComputedStyle(el).translate);
  await page.mouse.wheel(0, 180);
  await page.waitForFunction(() => Number(document.querySelector(".launch").style.getPropertyValue("--depth")) > 0);
  assert.notEqual(await file.evaluate(el => getComputedStyle(el).translate), start);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await file.evaluate(el => getComputedStyle(el).translate), "none");
  await context.close();
}

// One language switch and one format selector govern every SDK.
{
  const { context, page } = await newPage();
  await page.goto(base + "/docs/python/?static=1");
  const rail = page.locator("[data-version-rail]");
  const versions = page.getByRole("navigation", { name: "规范版本" });
  assert.deepEqual((await versions.innerText()).trim().split(/\s+/), ["1.0", "1.1", "1.2"]);
  assert.equal(await versions.getByRole("link", { name: /1\.2.*最新/ }).count(), 1);
  assert.equal(await rail.locator('a[href="/docs/1.0/python/"]').count(), 1);
  const rect = await rail.boundingBox();
  const mid = rect.y + rect.height / 2;
  const center = rect.x + rect.width / 2;
  const lens = rail.locator(".track-lens");
  const rest = await lens.boundingBox();
  assert.ok(Math.abs(rest.x + rest.width / 2 - center) < 1, "version lens starts centred");
  const strip = rail.locator(".version-strip");
  const start = await strip.boundingBox();
  await page.mouse.move(center, mid);
  await page.mouse.down();
  const pulls = [];
  for (const x of [40, 80, 120, 160]) {
    await page.mouse.move(center + x, mid);
    pulls.push((await lens.boundingBox()).x - rest.x);
  }
  assert.ok(pulls[0] > 15 && pulls[3] > 35 && pulls[3] > pulls[2], "end stop still stretches");
  assert.ok(pulls[3] - pulls[2] < pulls[1] - pulls[0], "progressive resistance near the limit");
  assert.ok((await strip.boundingBox()).x > start.x, "scale follows the elastic pull");
  assert.equal(await rail.locator("[data-preview] span").innerText(), "1.2");
  await page.mouse.move(center - 6, mid + 3);
  const pull = await lens.boundingBox();
  assert.ok(pull.x < rest.x && pull.y > rest.y, "initial drag moves the lens on both axes");
  assert.deepEqual(await strip.boundingBox(), start, "ruler waits for the initial pull");
  await page.mouse.up();
  assert.deepEqual(await lens.boundingBox(), rest, "short drag returns to centre");
  await page.mouse.move(center, mid);
  await page.mouse.down();
  await page.mouse.move(center - 100, mid, { steps: 8 });
  const end = await strip.boundingBox();
  assert.ok(end.x > start.x, "left drag brings the previous version into view");
  const nearEnd = await lens.boundingBox();
  const step = await rail.locator("a").first().evaluate(link => link.offsetWidth);
  await page.mouse.move(center - 2 * step - 8, mid, { steps: 8 });
  const over = await lens.boundingBox();
  assert.ok(over.x < nearEnd.x, "lens follows the continuous pull");
  assert.equal(await rail.locator("[data-preview] span").innerText(), "1.0");
  await page.mouse.move(center - step - 8, mid, { steps: 8 });
  assert.equal(await rail.locator("[data-preview] span").innerText(), "1.1");
  assert.equal(new URL(page.url()).pathname, "/docs/python/", "preview does not navigate");
  await page.mouse.up();
  await page.waitForURL("**/docs/1.1/python/");
  await page.mouse.move(center, mid);
  await page.mouse.down();
  await page.mouse.move(center + 100, mid, { steps: 8 });
  assert.equal(await rail.locator("[data-preview] span").innerText(), "1.2");
  await page.mouse.up();
  await page.waitForURL("**/docs/python/");
  await rail.locator("a").last().focus();
  await page.keyboard.press("ArrowLeft");
  assert.equal(await rail.locator("a:focus span").innerText(), "1.1");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await rail.locator("a:focus span").innerText(), "1.0");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/docs/1.0/python/");
  await page.click('.lang-btn[aria-controls="lang-menu"]');
  await page.click('#lang-menu a[lang="en-US"]');
  await page.waitForLoadState("load");
  assert.equal(new URL(page.url()).pathname, "/en/docs/1.0/python/");
  await page.keyboard.press("Control+k");
  const query = page.locator("[data-search-input]");
  const clear = page.locator("#site-search").getByRole("button", { name: "Clear search query", includeHidden: true });
  assert.equal(await clear.isVisible(), false);
  await query.fill("settings", { timeout: 4000 });
  await page.locator(".search-result").first().waitFor({ timeout: 5000 });
  const hits = await page
    .locator(".search-result")
    .evaluateAll((links) => links.map((link) => link.pathname));
  assert.ok(hits.every((url) => url.startsWith("/en/docs/1.0/python/")));
  await clear.click();
  assert.equal(await query.inputValue(), "");
  assert.ok(await query.evaluate(el => el.matches(":focus")));
  assert.equal(await clear.isVisible(), false);
  assert.equal(await page.locator(".search-result").count(), 0);
  assert.ok(await page.locator("[data-search-hint]").isVisible());
  await query.fill("settings", { timeout: 4000 });
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator(".search-result:focus").count(), 1);
  await page.goto(base + "/en/docs/1.0/python/api/?static=1");
  let fragments = 0;
  page.on("request", (request) => {
    if (request.url().includes("/fragment/")) fragments++;
  });
  await page.keyboard.press("Control+k");
  await query.fill("settings", { timeout: 4000 });
  await page.locator(".search-result").first().waitFor({ timeout: 2000 });
  assert.deepEqual(
    await page.locator(".search-result").evaluateAll((links) => links.map((link) => link.pathname)),
    hits,
  );
  assert.equal(fragments, 0);
  await page.goto(base + "/en/docs/1.0/python/api/#converter-from_po");
  const symbol = page.locator('[data-api-detail="converter-from_po"]');
  await symbol.waitFor({ state: "visible", timeout: 4000 });
  const directory = page.locator(".docs-sidebar-sticky > .docs-nav-pane .docs-nav");
  assert.deepEqual(await directory.locator("[data-directory]").evaluateAll(groups =>
    groups.map(group => group.dataset.directory)), ["python", "libraries"]);
  await directory.locator('[data-directory="libraries"] a[href="/en/docs/1.0/dotnet/"]').click();
  await page.waitForURL("**/en/docs/1.0/dotnet/");
  assert.deepEqual(await directory.locator("[data-directory]").evaluateAll(groups =>
    groups.map(group => group.dataset.directory)), ["dotnet", "libraries"]);
  assert.equal(await directory.locator(".docs-directory-back").getAttribute("href"), "/en/docs/1.0/");
  await page.keyboard.press("Control+k");
  await query.fill("settings");
  await page.locator(".search-result").first().waitFor({ timeout: 5000 });
  assert.ok(await page.locator(".search-result").evaluateAll(links =>
    links.every(link => link.pathname.startsWith("/en/docs/1.0/dotnet/"))));
  await page.goto(base + "/docs/getting-started/?static=1");
  const nav = page.locator(".docs-sidebar-sticky > .docs-nav-pane .docs-nav");
  const tracks = nav.locator(".vertical-track");
  assert.equal(await tracks.count(), await nav.locator(".docs-nav-group").count());
  assert.equal(await nav.locator(".vertical-track .vertical-track").count(), 0);
  const firstLens = tracks.first().locator(".track-lens");
  const original = await firstLens.boundingBox();
  await nav.locator("a").nth(1).hover();
  const hovered = await firstLens.boundingBox();
  assert.equal(original.x, hovered.x);
  assert.ok(hovered.y > original.y, "sidebar lens travels vertically");
  await page.mouse.move(2, 2);
  assert.deepEqual(await firstLens.boundingBox(), original);
  const tocTrack = page.locator(".docs-toc .vertical-track");
  for (const track of [tracks.first(), tocTrack]) {
    assert.ok(await track.evaluate(el => {
      const lens = Number(getComputedStyle(el.querySelector(".track-lens")).zIndex);
      const list = getComputedStyle(el.querySelector("ul, ol"));
      return Number(list.zIndex) > lens && list.filter === "none";
    }), "vertical menu labels stay above the lens when motion is disabled");
    const bounds = await track.boundingBox();
    const glass = await track.locator(".track-lens").boundingBox();
    assert.ok(glass.x <= bounds.x - 8 && glass.x + glass.width >= bounds.x + bounds.width + 8,
      "vertical lens extends beyond both rail edges");
  }
  await page.locator(".prose h2").nth(1).evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await tocTrack.locator("li:nth-child(2) a[aria-current=location]").waitFor();
  const active = await tocTrack.locator("a[aria-current]").boundingBox();
  const mark = await tocTrack.locator(".track-lens").boundingBox();
  assert.ok(Math.abs(active.y - mark.y) < 1, "right lens follows the active heading");
  await checkGlass(page);
  // The version rail exposes only the releases next to the current one.
  await rail.locator("a").nth(1).click();
  await page.waitForURL("**/docs/1.1/getting-started/");
  await rail.locator("a").first().click();
  await page.waitForURL("**/docs/1.0/");
  await context.close();
}

// A horizontal touch drag selects a version without interfering with vertical scrolling.
{
  const { context, page } = await newPage({
    locale: "en-US", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  const input = await context.newCDPSession(page);
  await page.goto(base + "/en/docs/python/");
  const touchAt = (type, x, y) => input.send("Input.dispatchTouchEvent", {
    type, touchPoints: type === "touchEnd" ? [] : [{ x, y }],
  });
  const swipe = async (from, to, y = 300) => {
    await touchAt("touchStart", from, y);
    await touchAt("touchMove", (from + to) / 2, y);
    await touchAt("touchMove", to, y);
    await touchAt("touchEnd");
  };
  const left = page.locator("#docs-navigation");
  const right = page.locator("#docs-outline");
  await swipe(285, 175);
  await right.waitFor();
  await swipe(170, 280);
  await right.waitFor({ state: "hidden" });
  await swipe(105, 215);
  await left.waitFor();
  await swipe(195, 85);
  await left.waitFor({ state: "hidden" });
  await page.locator(".mobile-nav [data-search-open]").tap();
  await page.locator("#site-search[open]").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(new URL(page.url()).pathname, "/en/docs/python/");
  await swipe(105, 215);
  const rail = page.locator("[data-version-rail]");
  const rect = await rail.boundingBox();
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  const touch = (type, dx = 0, dy = 0) => touchAt(type, x + dx, y + dy);
  await touch("touchStart");
  await touch("touchMove", -40);
  await touch("touchMove", -110);
  await rail.locator('a[data-preview][href="/en/docs/1.1/python/"]').waitFor({ timeout: 3000 });
  assert.equal(new URL(page.url()).pathname, "/en/docs/python/");
  await touch("touchEnd");
  await page.waitForURL("**/en/docs/1.1/python/", { timeout: 5000 });
  await swipe(105, 215);
  await left.locator(".lens-glass [data-drawer-close]").tap();
  await left.waitFor({ state: "hidden" });
  await touchAt("touchStart", 160, y);
  await touchAt("touchMove", 160, y - 40);
  await touchAt("touchMove", 160, y - 100);
  await touchAt("touchEnd");
  await page.waitForFunction(() => scrollY > 0, null, { timeout: 3000 });
  assert.equal(await page.locator(".docs-drawer[open]").count(), 0);
  assert.equal(new URL(page.url()).pathname, "/en/docs/1.1/python/");
  assert.equal(await rail.getAttribute("data-dragging"), null);
  await context.close();
}

await browser.close();
assert.deepEqual(errors, [], `browser errors: ${errors.join(" | ")}`);
console.log("browser interactions: ok");
