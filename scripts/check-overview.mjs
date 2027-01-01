import assert from "node:assert/strict";
import sharp from "sharp";
import { chromium } from "./browser.mjs";
import { readCatalogs } from "./catalogs.mjs";
import { LOCALES, localePath } from "../src/lib/locales.ts";

const origin = "http://127.0.0.1:" + (process.env.PORT ?? 4173);
const browser = await chromium.launch({ channel: "msedge", headless: true });
const errors = [];
async function open(locale, viewport, path = "/", touch = false) {
  const page = await browser.newPage({
    locale, viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1,
  });
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => {
    if (m.type() === "error") errors.push([page.url(),m.location().url,m.text()]);
  });
  page.setDefaultTimeout(6500);
  await page.goto(origin + path, {waitUntil:"commit"});
  return page;
}
const desktop = {width:1440,height:900};
const mobile = {width:390,height:844};

// Check the fonts that painted the glyphs. A successful font download alone
// doesn't tell us if the browser silently substituted an installed font.
async function checkSupplement(page, locale) {
  const face = locale === "ja-JP" ? "Japanese" : "Hangul";
  const text = readCatalogs(undefined, [locale]).flatMap(doc =>
    doc.groups.flatMap(group => group.entries.map(entry => entry.target ?? ""))).join("");
  const chars = [...new Set(text)].filter(char => char.codePointAt(0) > 127).join("");
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const probe = await page.evaluateHandle(async chars => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;inset:0;overflow:hidden;pointer-events:none";
    for (const tag of ["p","code"]) {
      const line = document.createElement(tag);
      line.textContent = chars;
      probe.append(line);
    }
    probe.id = "font-coverage";
    document.body.append(probe);
    probe.getBoundingClientRect();
    await document.fonts.ready;
    return probe;
  }, chars);
  try {
    const { root } = await client.send("DOM.getDocument");
    for (const tag of ["p","code"]) {
      const selector = "#font-coverage " + tag;
      const { nodeId } = await client.send("DOM.querySelector", {nodeId:root.nodeId, selector});
      const { fonts } = await client.send("CSS.getPlatformFontsForNode", {nodeId});
      const supplement = "CLIFF" + face + "-Regular";
      const allowed = ["SmileySans-Oblique", supplement, "JetBrainsMono-Regular"];
      assert.ok(fonts.some(font => font.postScriptName === supplement), locale + " " + tag);
      assert.ok(fonts.every(font => font.isCustomFont && allowed.includes(font.postScriptName)),
        locale + " " + tag + " uses a fallback: " + JSON.stringify(fonts));
    }
  } finally {
    await probe.evaluate(el => el.remove());
    await client.detach();
  }
}

// A declared filter can still sample an empty backdrop when a camera
// ancestor has its own opacity group. Test the pixels inside the pane.
async function checkRefraction(page) {
  const pane = page.locator(".film-glass");
  const { x, y, width, height } = await pane.boundingBox();
  const clip = { x: x + width * .16, y: y + height * .16, width: width * .68, height: height * .68 };
  const stripes = await page.addStyleTag({content: `
    .film-silk { background: repeating-linear-gradient(35deg, white 0 12px, black 13px 36px) !important }
    .film-silk i { display: none }
  `});
  const pixels = async () => sharp(await page.screenshot({clip})).greyscale().raw().toBuffer();
  const bent = await pixels();
  const reset = await page.addStyleTag({content: "#intro-film .film-glass::before { backdrop-filter: none !important }"});
  const straight = await pixels();
  const changed = bent.reduce((n, value, i) => n + (Math.abs(value - straight[i]) > 52), 0);
  assert.ok(changed / bent.length > .1, "the film lens must displace the moving background inside the pane");
  await reset.evaluate(el => el.remove());
  await stripes.evaluate(el => el.remove());
}

// Perspective changes the homogeneous divisor across a tilted plane.
// A rotation on its own leaves opposite edges parallel.
async function checkPerspective(plane, touch) {
  assert.ok(await plane.evaluate((el, touch) => {
    const style = getComputedStyle(el);
    const m = new DOMMatrix(style.transform);
    const variation = Math.abs(m.m14) * el.offsetWidth + Math.abs(m.m24) * el.offsetHeight;
    const scale = Number(style.scale);
    return variation > .001 && (touch ? scale === 1 : scale * devicePixelRatio <= 1.001);
  }, touch), "keep perspective and the expected backing scale on " + plane);
}

async function checkRestingNavigation(page) {
  // A pointer or focus transition can keep motion sampling active after close.
  const lens = page.locator(".site-head .head-nav .track-lens:not([data-glass-motion])");
  await lens.waitFor({ state: "attached" });
  assert.ok(await lens.evaluate(el => getComputedStyle(el, "::before").backdropFilter.includes("#cliff-lens-button")),
    "restore the resting navigation lens");
}

async function checkLandingLenses(page, touch, time) {
  const layers = await page.evaluate(() => {
    const visible = selector => getComputedStyle(document.querySelector(selector), "::before").visibility === "visible";
    return {
      file: visible(".file-glass"),
      buttons: visible(".launch-actions .lens-glass"),
      dock: visible(".site-head .track-lens"),
    };
  });
  assert.deepEqual(layers, {
    file: true,
    buttons: !touch || time > 59040,
    dock: !touch || time > 59400,
  }, "stagger only the refracting layers at " + time + " ms");
}

async function checkFilm(page, touch) {
  const dialog = page.locator("[data-film]");
  const pause = dialog.locator("[data-pause]");
  await pause.waitFor();
  if (await dialog.evaluate(el => el.matches(":lang(zh)"))) {
    const title = dialog.locator('[data-film-note="diff"] h2 span');
    assert.deepEqual(await title.allTextContents(), ["逐行写", "逐行审"]);
    assert.ok(await dialog.locator(".film-note, .film-delivery h2").evaluateAll(notes =>
      notes.every(note => !/[，。]/.test(note.textContent))));
  }
  if (touch) await pause.tap();
  else await page.keyboard.press("Space");
  await page.locator("[data-film][data-paused]").waitFor();
  const audio = dialog.locator("audio");
  assert.equal(await dialog.evaluate(el => el.getAnimations().find(a => a.id === "film-clock").effect.getTiming().duration), 60000);
  assert.ok(await audio.evaluate(el => el.paused));
  await page.waitForFunction(() => document.querySelector("[data-film] audio").readyState >= 1);
  assert.ok(await audio.evaluate(el => Math.abs(el.duration - 60) < .1), "score matches the full timeline");
  assert.equal(await dialog.locator(".film-progress, .film-controls .lens-glass").count(), 0);
  const controls = dialog.locator(".film-controls button");
  assert.equal(await controls.count(), 3);
  assert.ok(await controls.evaluateAll(buttons => buttons.every(el => {
    const style = getComputedStyle(el);
    return el.querySelector("svg") && !el.textContent.trim() && el.getAttribute("aria-label")?.trim() &&
      el.offsetWidth >= 44 && el.offsetHeight >= 44 && style.backgroundColor === "rgba(0, 0, 0, 0)" &&
      style.boxShadow === "none" && style.backdropFilter === "none";
  })), "keep plain playback icons with labeled, full-size targets");

  // Seek the paused Web Animations timeline without a test hook in production.
  async function seek(ms) {
    await page.evaluate(async time => {
      for (const a of document.getAnimations()) {
        if (a.constructor === Animation) a.currentTime = time;
      }
      await new Promise(requestAnimationFrame);
    }, ms);
  }
  async function onScreen(ms, selector) {
    await seek(ms);
    const shot = dialog.locator(selector);
    assert.ok(await shot.evaluate(el => {
      const box = el.getBoundingClientRect();
      return el.checkVisibility({opacityProperty:true, visibilityProperty:true}) && box.top >= 0 && box.bottom <= innerHeight &&
        box.left >= 0 && box.right <= innerWidth;
    }), selector + " at " + ms);
    return shot;
  }
  const brand = await onScreen(1700, ".film-brand img");
  assert.ok(await brand.evaluate(el => {
    const box = el.getBoundingClientRect();
    return box.left < innerWidth * .15 && box.top < innerHeight * .15 &&
      !el.closest(".lens-glass, a, button");
  }), "keep the film wordmark in the top left without adding a control");
  const player = await onScreen(3250,".film-context[data-scene=player] strong");
  assert.equal(await player.innerText(),"播放");
  await checkPerspective(dialog.locator(".film-opening"), touch);
  const game = await onScreen(5650,".film-context[data-scene=console] strong");
  assert.equal(await game.innerText(),"游玩");
  assert.ok(await player.isVisible(), "compare both translations side by side");
  assert.ok(await dialog.locator(".film-rig").evaluate(el => getComputedStyle(el).visibility === "hidden"));
  const target = await onScreen(9500, ".film-word");
  assert.equal(await target.innerText(),await game.textContent());
  const rig = dialog.locator(".film-rig");
  const size = () => rig.evaluate(el => [el.offsetWidth, el.offsetHeight, getComputedStyle(el).scale]);
  const initial = await size();
  const [backingWidth, , scale] = initial;
  if (touch) {
    assert.equal(Number(scale), 1, "avoid enlarged editor tiles on touch devices");
    assert.ok(backingWidth <= page.viewportSize().width, "keep the portrait editor within the CSS viewport");
  } else {
    const displayWidth = backingWidth * Number(scale) * await page.evaluate(() => devicePixelRatio);
    const minimum = Math.min(2.25 * displayWidth, 2048 - displayWidth / 8);
    assert.ok(backingWidth + 1 >= minimum, "retain the close-up text resolution");
    assert.ok(backingWidth <= Math.max(2048, displayWidth) + 1, "bound the extra raster work during zooms");
  }
  assert.ok(await rig.evaluate(el => {
    const lens = getComputedStyle(el.querySelector(".film-glass"), "::before");
    const pane = el.offsetWidth * Number(getComputedStyle(el).scale);
    const sampling = parseFloat(lens.width) * devicePixelRatio / pane;
    return Math.abs(sampling - Math.min(2, devicePixelRatio)) < .02 &&
      Math.abs(parseFloat(lens.width) * new DOMMatrix(lens.transform).a - el.offsetWidth) < 1;
  }), "scale only the soft refraction pass and keep it aligned with the editor");
  for (const ms of [9600, 10500]) {
    await onScreen(ms, ".film-word");
    assert.deepEqual(await size(), initial, "keep the editor backing size stable through the pullback");
  }
  // A blank tile can still pass DOM visibility and text checks.
  async function checkGreenText(line) {
    const clip = await line.boundingBox();
    const pixels = await sharp(await page.screenshot({clip})).removeAlpha().raw().toBuffer();
    let green = 0;
    for (let i = 0; i < pixels.length; i += 3) {
      if (pixels[i + 1] > 194 && pixels[i + 1] - pixels[i] > 42) green++;
    }
    assert.ok(green > pixels.length / 300, "paint the text for " + await line.innerText());
  }
  await checkGreenText(target);
  if (!touch) await checkRefraction(page);
  await seek(11400);
  await checkPerspective(rig, touch);
  await checkRefraction(page);
  const diff = await onScreen(11800,".film-diff");
  assert.match(await diff.innerText(),/status: translated[\s\S]+status: reviewed/);
  await checkGreenText(diff.locator("ins"));
  assert.ok(await dialog.locator(".film-match, .film-metric, .film-entry, .film-kit, .film-delivery").evaluateAll(pages =>
    pages.length === 5 && pages.every(el => getComputedStyle(el).visibility === "hidden")),
    "defer later pages during the Git shot");
  for (const [ms,n,text] of [[15800,0,"收件箱为空"],[17800,3,"3 封新邮件"],[19200,12,"12 封新邮件"]]) {
    const output = await onScreen(ms, '[data-mail="'+n+'"] strong');
    assert.equal(await output.innerText(),text);
  }
  for (const ms of [19200, 19440, 19800, 20000, 20300, 20550]) {
    await seek(ms);
    const gap = await dialog.evaluate(el => {
      // Measure the seam before perspective projects the tilted editor.
      const y = page => new DOMMatrixReadOnly(getComputedStyle(page).transform).m42;
      const mail = el.querySelector(".film-match");
      return y(el.querySelector(".film-entry")) - y(mail) - mail.offsetHeight;
    });
    assert.ok(Math.abs(gap) < 1, "separate the mail and width pages at " + ms);
  }
  const wide = await onScreen(22200, "[data-width=fail] code");
  assert.equal(await wide.innerText(), "8 / 4");
  const fits = await onScreen(24500, "[data-width=pass] code");
  assert.equal(await fits.innerText(), "4 / 4");
  assert.equal(await dialog.locator(".film-identity code").innerText(), "demo.inbox.mail.toolbar.reply");
  const metric = await onScreen(30200, ".film-metric h2");
  assert.match(await metric.innerText(), /22\.9%/);
  assert.deepEqual(await dialog.locator(".film-bars span").allTextContents(),["61,484","47,375"]);
  await onScreen(33900, ".film-kit h2");
  const glass = dialog.locator(".film-kit .lens-glass");
  assert.equal(await glass.count(),7);
  assert.ok(await glass.evaluateAll(els => els.every(el =>
    !el.querySelector(".lens-glass") && getComputedStyle(el,"::before").backdropFilter.includes("#cliff-"))));
  for (const [index,text] of ["快速开始","Fast launch","Fast launch","Quick start","installation.mdx"].entries()) {
    const ms = 34000 + index*4000;
    await onScreen(ms,'.film-kit .kit-head [data-phase="'+index+'"]');
    assert.equal(await rig.evaluate(el => getComputedStyle(el).visibility), "hidden", "keep the editor off the glass workbench");
    const output = await onScreen(ms,'.film-kit .resource:first-child .outputs[data-phase="'+index+'"]');
    assert.ok((await output.innerText()).includes(text));
    const japanese = await onScreen(ms,'.film-kit .resource:last-child .outputs[data-phase="'+index+'"]');
    assert.ok((await japanese.innerText()).includes(index ? "クイックスタート" : "快速开始"));
    if (!index) assert.deepEqual(await dialog.locator(".outputs:visible small").allTextContents(), ["source","source"]);
    assert.equal(await dialog.locator(".film-kit .outputs:visible").count(),2);
  }
  const sdk = await onScreen(53750, ".film-sdks");
  assert.deepEqual(await sdk.locator("p").allTextContents(),["JavaScript","Python",".NET"]);
  assert.ok(await sdk.evaluate(el => !!el.closest(".film-glass")), "keep the SDK logos on the editor pane");
  const lenses = page.locator(".film-glass, .file-glass");
  assert.equal(await lenses.count(), 2);
  assert.ok(await lenses.evaluateAll(nodes => nodes.every(el => el.matches(".lens-glass") &&
    el.querySelector(".lg-content[data-embedded] [data-glass-code]") &&
    getComputedStyle(el,"::before").backdropFilter.includes(el.matches(".film-glass") ? "#cliff-film-lens" : "#cliff-live-panel"))));
  for (const ms of [55560, 56000]) {
    await seek(ms);
    assert.equal(await rig.locator(".film-glass").evaluate(el =>
      getComputedStyle(el, "::before").opacity), "0", "avoid refracting the live file at " + ms);
  }
  const copy = page.locator(".launch-copy");
  assert.ok(await copy.isVisible(), "keep the localized introduction rendered behind the sky");
  assert.ok(await brand.evaluate(el => el.checkVisibility({ opacityProperty: true })), "keep the wordmark through the SDK shot");
  const pane = await rig.boundingBox();
  const landing = await page.locator(".file-stage").boundingBox();
  assert.ok(await page.locator(".file-excerpt").evaluate(el => {
    const lens = getComputedStyle(el.closest(".file-glass"), "::before");
    return el.checkVisibility({visibilityProperty:true}) && Number(getComputedStyle(el).zIndex) > Number(lens.zIndex);
  }), "the file's first and last lines stay above the refracting rim");
  for (const key of ["x", "y", "width", "height"]) {
    assert.ok(Math.abs(pane[key] - landing[key]) < 2, "align the glass with the live file on " + key);
  }
  const headerBrand = page.locator(".site-head .brand img:visible");
  const navLens = page.locator(".site-head .head-nav .track-lens");
  await seek(56900);
  assert.ok(await copy.isVisible(), "prepare the buttons before the sky fades");
  const navFilter = await navLens.evaluate(el => getComputedStyle(el, "::before").backdropFilter);
  assert.ok(navFilter.includes(touch ? "#cliff-live-button" : "#cliff-lens-button"));
  assert.ok(navFilter.includes("#cliff-aa-button"));
  assert.ok(await page.locator(".launch-actions .lg-frost").first().isVisible(), "keep the glass finish while moving");
  const start = await brand.boundingBox();
  for (const ms of [57400, 58100, 59100, 59600, 59900]) {
    await seek(ms);
    await checkLandingLenses(page, touch, ms);
    if (await headerBrand.isVisible()) {
      const header = await headerBrand.boundingBox();
      for (const key of ["x", "y", "width", "height"]) {
        assert.ok(Math.abs(start[key] - header[key]) < .5, "align the wordmarks on " + key + " at " + ms);
      }
    }
  }
  assert.ok(await brand.evaluate(el => !el.checkVisibility({ opacityProperty: true })), "hand off to the live wordmark");
  const file = page.locator(".file-body");
  const before = await file.boundingBox();
  await pause.click();
  await page.locator("[data-replay]:focus").waitFor();
  assert.ok(await dialog.isHidden());
  const after = await file.boundingBox();
  assert.ok(Math.abs(before.x-after.x) < 1 && Math.abs(before.y-after.y) < 1, "the file settles in place");
  await checkPerspective(file, touch);
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains("in-film")), false);
  await checkRestingNavigation(page);
  assert.ok(await audio.evaluate(el => el.paused));
}

async function checkNotFound(page, code) {
  const prefix = localePath(code);
  await page.goto(origin + prefix + (code === "zh-CN" ? "404.html" : "404/"));
  const section = page.locator(".not-found");
  assert.equal(await page.locator("#language-suggestion").count(), 0);
  assert.equal(await section.locator(".lede p").count(), 2);
  assert.deepEqual(await section.locator(".actions a").evaluateAll(links => links.map(a => a.pathname)),
    [prefix, prefix + "docs/"]);
  for (const width of [1266, 320]) {
    await page.setViewportSize({ width, height:830 });
    await page.evaluate(() => document.fonts.ready);
    const metrics = await section.evaluate(el => {
      const title = el.querySelector("h1").getBoundingClientRect();
      const search = el.querySelector(".search-glass").getBoundingClientRect();
      return {
        centerX: title.left + title.width / 2,
        centerY: (title.top + search.bottom) / 2,
        overflow: document.documentElement.scrollWidth - innerWidth,
        lines: [...el.querySelectorAll(".lede p")].map(p =>
          Math.round(p.offsetHeight / parseFloat(getComputedStyle(p).lineHeight))),
      };
    });
    assert.ok(Math.abs(metrics.centerX - width / 2) < 1 && metrics.overflow <= 1, code + " 404 layout");
    if (width === 1266) assert.ok(Math.abs(metrics.centerY - 415) < 1, code + " 404 vertical alignment");
    if (width === 1266 || code === "zh-CN") assert.deepEqual(metrics.lines, [1, 1], code + " 404 copy");
  }
  await section.locator("[data-search-open]").click();
  await page.locator("#site-search:modal").waitFor();
}

// Hold back only the below-the-fold CSS. Autoplay and the skip control
// must still be ready, and replay must reuse the decoded homepage assets.
async function checkWarmup() {
  const page = await browser.newPage({ locale: "zh-CN", viewport: desktop });
  const gate = Promise.withResolvers();
  const requests = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/\/(?:chapters(?:\.[\w-]+)?\.css|SmileySans-.+\.woff2)$/.test(path)) requests.push(path);
  });
  await page.route(/\/chapters(?:\.[\w-]+)?\.css/, async route => {
    await gate.promise;
    await route.continue();
  });
  try {
    await page.goto(origin + "/", {waitUntil: "commit"});
    await page.locator("[data-film]:modal [data-pause]").waitFor({timeout: 7500});
    assert.equal(await page.locator("link[data-chapters]").getAttribute("media"), "print");
    await page.locator("[data-pause]").click();
    gate.resolve();
    await page.waitForFunction(() => {
      const styles = document.querySelector("link[data-chapters]");
      return styles.media === "all" && styles.sheet && getComputedStyle(document.querySelector(".scene-preview")).display === "grid"
        && ["Smiley Sans", "JetBrains Mono", "Field Sans"].every(name => document.fonts.check('400 1em "' + name + '"'))
        && [...document.querySelectorAll(".file-brand img, .film-sdks img")].every(img => img.complete && img.naturalWidth);
    });
    await page.locator("[data-skip]").click();
    await page.locator("[data-replay]:focus").click();
    await page.locator("[data-film]:modal [data-pause]").waitFor();
    assert.equal(requests.filter(path => path.endsWith(".css")).length, 1);
    assert.equal(requests.filter(path => path.endsWith(".woff2")).length, 1);
  } finally {
    gate.resolve();
    await page.close();
  }
}

try {
  await checkWarmup();
  for (const code of LOCALES) {
    const page = await open(code === "ar" ? "ar-EG" : code, desktop, "/?t=light");
    if (code !== "zh-CN") {
      const suggestion = page.locator("#language-suggestion:modal");
      await suggestion.waitFor();
      assert.equal(page.url(), origin + "/?t=light");
      assert.equal(await suggestion.getAttribute("lang"), code);
      assert.equal(await suggestion.getAttribute("dir"), code === "ar" ? "rtl" : "ltr");
      assert.equal(await page.locator("[data-film]:modal").count(), 0);
      assert.equal(await page.evaluate(() => localStorage.getItem("cliff-film-v1")), null);
      await page.setViewportSize({ width:320, height:640 });
      assert.ok(await suggestion.evaluate(el => {
        const body = el.querySelector(".ui-dialog-body");
        return getComputedStyle(el, "::backdrop").backdropFilter !== "none" &&
          body.scrollWidth <= body.clientWidth + 1 && body.scrollHeight <= body.clientHeight + 1;
      }), code + " language dialog fits on mobile");
      await suggestion.locator('[value="confirm"]').click();
    }
    await page.waitForURL(origin + localePath(code) + "?t=light");
    const dialog = page.locator("[data-film]:modal");
    await dialog.waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"),code);
    assert.equal(await page.locator("#lang-menu a").count(),10);
    assert.equal(await page.locator("#mobile-lang-menu a").count(),10);
    await dialog.locator("[data-pause]").waitFor();
    assert.ok(await page.locator("main h1, .launch-copy > p, #context .tour-title > p").evaluateAll(nodes =>
      nodes.length === 3 && nodes.every(node => node.checkVisibility({ visibilityProperty: true, opacityProperty: true }))),
      code + " keeps the localized text rendered during autoplay");
    for (const [width,height] of [[1440,800],[1024,640],[390,844],[600,360]]) {
      await page.setViewportSize({width,height});
      const bounds = await dialog.boundingBox();
      assert.deepEqual(bounds, { x:0, y:0, width, height });
      const skip = await dialog.locator("[data-skip]").boundingBox();
      assert.ok(skip.x > 0 && skip.y > 0 && skip.x + skip.width <= width && skip.y + skip.height <= height);
    }
    await dialog.locator("[data-skip]").click();
    await page.locator("[data-replay]:focus").waitFor();
    await page.reload();
    assert.equal(await dialog.count(),0);
    await page.evaluate(() => document.fonts.ready);
    if (code === "ja-JP" || code === "ko-KR") await checkSupplement(page, code);
    if (code === "ar") {
      const previews = await page.locator(".compare-source pre").evaluateAll(blocks =>
        blocks.map(block => {
          const style = getComputedStyle(block);
          const lens = getComputedStyle(block.closest(".card-pane"), "::before");
          return style.direction === "ltr" && Number(style.zIndex) > (Number(lens.zIndex) || 0);
        }));
      assert.equal(previews.length, 4);
      assert.ok(previews.every(Boolean), "Arabic format examples stay above the refraction layer");
    }
    // Measure the resting layout, without the offscreen entrance translation.
    await page.addStyleTag({content: ".demo-stage { --approach: 0 !important; }"});
    for (const width of [1440,820,620,390,375,320]) {
      await page.setViewportSize({width,height:width===375 ? 667 : 840});
      const issues = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        const failures = [];
        for (const section of document.querySelectorAll(".launch, .demo-stage, .review-notes, .quality, .kit-story, .sdk-story")) {
          if (section.offsetHeight < innerHeight - 1)
            failures.push(["short chapter", section.id || section.parentElement.id || section.className, section.offsetHeight]);
        }
        if (document.querySelectorAll(".sdk-strip .docs-quick-card.lens-glass a").length !== 3)
          failures.push(["missing SDK cards"]);
        if (innerWidth <= 600) {
          for (const tool of document.querySelectorAll(".auto-tool")) {
            const box = tool.getBoundingClientRect();
            const stage = tool.closest(".demo-stage, .kit-story").getBoundingClientRect();
            if (box.width && (box.width > 36 || box.height > 36 || stage.bottom - box.bottom < 76))
              failures.push(["mobile playback control", tool.closest("section").id]);
          }
        }
        const ui = parseFloat(getComputedStyle(document.documentElement).fontSize);
        for (const el of document.querySelectorAll(".nav-tab, .chapter-tabs a, .kit-segments label, .launch-actions .btn")) {
          if (el.offsetWidth && parseFloat(getComputedStyle(el).fontSize) < ui) failures.push(["small control", el.textContent]);
        }
        for (const el of document.querySelectorAll(".head-nav, .nav-tab, .chapter-tabs, .launch h1, .sdk-strip, .snippet, .kit-segments, .benchmark, .launch-actions, .product-copy, .file-map, .mail-stage, .width-lab, .compare-pane, .quality ul, .review-notes, .transport, .auto-controls, .kit-controls, .kit-example")) {
          const box = el.getBoundingClientRect();
          if (box.width && (box.left < -1 || box.right > innerWidth+1 || el.scrollWidth > el.clientWidth+2))
            failures.push([el.className,Math.round(box.left),Math.round(box.right),el.scrollWidth]);
        }
        const names = Array.from(document.querySelectorAll(".kit-preview .agent-name"), el => el.getBoundingClientRect());
        for (const wire of document.querySelectorAll(".kit-preview .wires > path")) {
          const matrix = wire.getScreenCTM();
          const length = wire.getTotalLength();
          for (let d = 0; d <= length; d += 2) {
            const {x,y} = wire.getPointAtLength(d).matrixTransform(matrix);
            if (names.some(box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)) {
              failures.push(["wire crosses label", wire.getAttribute("d")]);
              break;
            }
          }
        }
        if (document.documentElement.scrollWidth > innerWidth) failures.push("viewport");
        return failures;
      });
      if (issues.length) errors.push([code, width, issues]);
    }
    await checkNotFound(page, code);
    await page.close();
  }

  for (const touch of [false, true]) {
    const page = await open(touch ? "ja-JP" : "zh-CN", touch ? mobile : desktop, touch ? "/ja/" : "/", touch);
    const dialog = page.locator("[data-film]");
    const pause = dialog.locator("[data-pause]");
    await checkFilm(page, touch);
    await page.click("[data-replay]");
    await pause.waitFor();
    await page.waitForFunction(() => {
      const audio = document.querySelector("[data-film] audio");
      return !audio.paused && audio.currentTime > .1;
    });
    const sound = dialog.locator("[data-sound]");
    await sound.click();
    assert.ok(await dialog.locator("audio").evaluate(el => el.paused));
    await sound.click();
    await page.waitForFunction(() => {
      const audio = document.querySelector("[data-film] audio");
      const clock = document.querySelector("[data-film]").getAnimations().find(a => a.id === "film-clock");
      return !audio.paused && Math.abs(audio.currentTime - clock.currentTime / 1000) < .22;
    });
    await pause.click();
    assert.ok(await dialog.locator("audio").evaluate(el => el.paused));
    await page.keyboard.press("Escape");
    await page.locator("[data-replay]:focus").waitFor();
    await checkRestingNavigation(page);
    assert.ok(await dialog.locator("audio").evaluate(el => el.paused));
    await page.click("[data-replay]");
    await pause.waitFor();
    assert.equal(await page.evaluate(() => scrollY), 0);
    await dialog.locator("[data-skip]").click();
    await page.locator("[data-replay]:focus").waitFor();
    await checkRestingNavigation(page);
    await page.reload();
    assert.ok(await dialog.isHidden());
    await page.goto(origin+"/fr/");
    assert.ok(await dialog.isHidden());
    await page.click("[data-lang-close]");
    await page.locator('input[name="play-context"]').nth(2).check();
    await page.locator('[data-output="theater"][aria-hidden="false"]').waitFor();
    await page.check('input[name="play-format"][value="mf1"]');
    assert.equal(await page.locator('[data-example-format="mf1"] p').innerText(),"Hello, CLIFF");
    await page.check('input[name="play-format"][value="mf2"]');
    assert.equal(await page.locator('[data-example-format="mf2"] p').innerText(),"Hello, CLIFF");
    if (touch) await page.locator('input[name="play-structure"]').last().check();
    else await page.locator(".anatomy summary").last().click();
    assert.ok(await page.locator(".anatomy details p").last().isVisible());
    assert.equal(await page.locator(".anatomy details[open]").count(),1);
    assert.equal(await page.locator("#review .review-code[data-surface=inset] .astro-code").count(),4);
    const contours = await page.locator(".reel .contour").evaluateAll(items =>
      items.map(item => item.querySelector("path").getAttribute("d")));
    assert.equal(new Set(contours).size, 4);
    assert.equal(await page.locator(".file-map .full-id").innerText(), "demo.inbox.mail.toolbar.reply");
    for (const [index,text] of ["收件箱为空","3 封新邮件","12 封新邮件"].entries()) {
      await page.locator('input[name="play-count"]').nth(index).check();
      assert.equal(await page.locator(".mail-preview p:visible").innerText(),text);
    }
    for (const [index,expected] of ["8 / 4","4 / 4"].entries()) {
      await page.locator('input[name="play-width"]').nth(index).check();
      assert.equal(await page.locator(".width-sample p:visible code").innerText(),expected);
    }
    for (const [index,ext] of ["cliff","json","po","xlf"].entries()) {
      await page.locator('input[name="play-export"]').nth(index).check();
      const panel = page.locator(".compare-pane [data-panel]:visible");
      assert.equal(await panel.getAttribute("data-panel"),ext);
      assert.equal(await panel.locator("mark").innerText(),"回复");
      const colors = await panel.locator("pre.astro-code code span").evaluateAll(tokens =>
        new Set(tokens.map(token => getComputedStyle(token).color)).size);
      assert.ok(colors >= 3, ext + " keeps its syntax highlighting");
    }
    for (const [index,expected] of [[1,24198],[2,2464],[3,20],[0,47375]]) {
      await page.locator('input[name="play-metric"]').nth(index).check();
      assert.ok(await page.locator("[data-reading]").nth(index).isVisible());
      const label = await page.locator(".benchmark li:first-child [data-percent]:visible").innerText();
      assert.equal(Number(label.replace(/\D/g,"")),expected);
      if (index === 2) {
        const widths = await page.locator(".benchmark li i").evaluateAll(bars => bars.map(bar => bar.style.width));
        assert.deepEqual(widths.slice(0,3), ["92.8%", "82.8%", "4.6%"]);
      }
    }
    assert.deepEqual(await page.locator(".kit-story .outputs[data-active] b").allTextContents(), ["快速开始","快速开始"]);
    for (const index of [1, 2, 3, 4, 0]) {
      await page.locator('input[name="kit-step"]').nth(index).check();
      const steps = page.locator(".kit-controls .step-choice");
      assert.equal(await steps.nth(index).getAttribute("aria-current"), "step");
      assert.equal(await page.locator(".kit-controls [data-complete] .lg-btn-brand").count(), index);
      const result = page.locator(".kit-story .outputs[data-active]");
      assert.equal(await result.count(), 2);
      if (index === 3 || index === 4) assert.deepEqual(await result.locator("b").allTextContents(), ["Quick start","クイックスタート"]);
      assert.equal(await result.first().getAttribute("data-phase"), String(index));
      assert.equal(await page.locator(".kit-controls .step-notes p:not([hidden])").count(), 1);
    }
    if (!touch) {
      await page.click('.launch-actions a');
      await page.waitForURL(origin+"/fr/docs/getting-started/");
      assert.equal(await page.locator('#lang-menu [lang="fr-FR"]').getAttribute("hreflang"),"fr-FR");
      await page.click("a.brand");
      await page.waitForURL(origin+"/fr/");
    }
    await page.close();
  }

  for (const action of ["keep", "close", "escape"]) {
    const visit = await open("en-GB", mobile, "/", true);
    const prompt = visit.locator("#language-suggestion:modal");
    await prompt.waitFor();
    if (action === "escape") await visit.keyboard.press("Escape");
    else await prompt.locator(action === "keep" ? '[value="cancel"]' : "[data-lang-close]").tap();
    await visit.locator("[data-film]:modal [data-pause]").waitFor();
    if (action !== "escape") await visit.waitForFunction(() => !document.querySelector("[data-film] audio").paused);
    assert.equal(await visit.evaluate(() => localStorage.getItem("cliff-locale")), action === "keep" ? "zh-CN" : null);
    await visit.reload();
    assert.equal(visit.url(), origin + "/");
    assert.ok(await visit.locator("#language-suggestion").isHidden());
    assert.ok(await visit.locator("[data-film]").isHidden());
    await visit.close();
  }

  const blocked = await browser.newPage({ locale:"zh-CN", viewport:desktop });
  await blocked.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.dataset.blocked) return play.call(this);
      this.dataset.blocked = "true";
      return Promise.reject(new DOMException("Autoplay blocked", "NotAllowedError"));
    };
  });
  await blocked.goto(origin + "/");
  await blocked.locator('[data-film]:modal:not([data-sound-on]) audio[data-blocked]').waitFor({state:"attached"});
  await blocked.click("[data-sound]");
  await blocked.waitForFunction(() => !document.querySelector("[data-film] audio").paused);
  await blocked.close();

  const page = await open("en-GB",desktop,"/?t=dark#context");
  await page.click('#language-suggestion [value="confirm"]');
  await page.waitForURL(origin+"/en/?t=dark#context");
  assert.equal(await page.locator("dialog:modal").count(),0);
  // Let the native hash navigation finish before returning to the header.
  await page.waitForFunction(() => document.getElementById("context").getBoundingClientRect().top < innerHeight * .2);
  await page.evaluate(() => window.scrollTo({top: 0, behavior: "instant"}));
  await page.locator(".lang-btn:visible").click();
  await page.locator('#lang-menu [lang="ko-KR"]').click();
  await page.waitForURL(origin+"/ko/?t=dark#context");
  await page.goto(origin+"/#context");
  await page.locator('#language-suggestion[lang="ko-KR"]').waitFor();
  assert.equal(page.url(), origin+"/#context");
  await page.goto(origin+"/fr/docs/1.0/python/?t=light#example");
  await page.locator('#language-suggestion[lang="ko-KR"] [value="confirm"]').click();
  await page.waitForURL(origin+"/ko/docs/1.0/python/?t=light#example");
  await page.goto(origin+"/?t=light",{waitUntil:"commit"});
  await page.waitForURL(origin+"/ko/?t=light");
  await page.locator("[data-skip]").click();
  await page.goto(origin+"/",{waitUntil:"commit"});
  await page.waitForURL(origin+"/ko/");
  assert.ok(await page.locator("[data-film]").isHidden());
  await page.locator(".lang-btn:visible").click();
  await page.locator('#lang-menu [lang="zh-CN"]').click();
  await page.waitForURL(origin+"/");
  assert.equal(await page.locator("html").getAttribute("lang"),"zh-CN");
  await page.close();
  for (const path of ["/?static=1", "/#structure", "/#context", "/#checks", "/#compare", "/#tokens", "/#translation-kit"]) {
    const anchored = await open("zh-CN",mobile,path);
    await anchored.waitForLoadState("load");
    assert.ok(await anchored.locator("[data-film]").isHidden());
    assert.equal(await anchored.evaluate(() => localStorage.getItem("cliff-film-v1")),null);
    await anchored.close();
  }
  const reduced = await browser.newPage({ locale:"zh-CN", reducedMotion:"reduce" });
  await reduced.goto(origin + "/");
  assert.ok(await reduced.locator("[data-film]").isHidden());
  await reduced.click("[data-replay]");
  await reduced.locator("[data-film]:modal").waitFor();
  await reduced.keyboard.press("Escape");
  await reduced.locator("[data-replay]:focus").waitFor();
  await reduced.close();
  assert.deepEqual(errors,[]);
  console.log("Overview, language selection, 404 pages, playback, keyboard and mobile interactions passed.");
} finally {
  await browser.close();
}
