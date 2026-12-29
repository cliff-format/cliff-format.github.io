// Run against the development server. The production build excludes both routes.
import assert from "node:assert/strict";
import { chromium } from "./browser.mjs";
import { pathLocale } from "../src/lib/locales.ts";
import { readFile } from "node:fs/promises";
import { validate } from "@cliff-format/core";
import sharp from "sharp";

const base = `http://127.0.0.1:${process.env.PORT ?? 4321}`;
const browser = await chromium.launch({ channel: "msedge", headless: true });
const errors = [];

async function checkLensClearance(page) {
  const track = page.locator(".ref-index .vertical-track");
  const lens = track.locator(".track-lens");
  await page.locator("#cards").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  const row = track.locator('a[href="#cards"]');
  await row.hover();
  await lens.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const rail = await track.boundingBox();
  // The full chapter list can extend past the viewport on short displays.
  const scroller = page.locator(".ref-index .article-toc");
  const port = await scroller.boundingBox();
  const start = await scroller.evaluate(el => el.scrollTop);
  const rest = await lens.boundingBox();
  const x = rest.x + rest.width / 2, y = rest.y + rest.height / 2;
  // A bounding box alone still reports the full size of a clipped lens.
  const visible = () => lens.evaluate(el => new Promise(resolve => {
    const observer = new IntersectionObserver(([entry]) => {
      observer.disconnect();
      resolve(entry.intersectionRatio);
    });
    observer.observe(el);
  }));
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (const [left, top] of [[x - 85, y], [x, port.y], [x, port.y + port.height + 25]]) {
    await page.mouse.move(left, top, { steps: 3 });
    assert.ok(await visible() > 0.999, "the moving lens clears all four scrollport edges");
    const position = await track.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y: y + el.closest("nav").scrollTop, width, height };
    });
    assert.deepEqual(position, { ...rail, y: rail.y + start });
  }
  await page.mouse.move(x, port.y + port.height / 2);
  await scroller.evaluate((el, top) => { el.scrollTop = top; }, start);
  await page.mouse.move(x + 85, y);
  assert.ok(await visible() > 0.999);
  assert.ok((await lens.boundingBox()).x > rest.x + 4, "the lens can still pull past the acrylic");
  await page.mouse.up();
  assert.ok(await visible() > 0.999, "the lens remains visible on release");
  await lens.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  assert.deepEqual(await lens.boundingBox(), rest);
  await page.emulateMedia({ reducedMotion: "reduce" });
}

async function checkTabEdgeDrops(page) {
  const navigation = new URL("#navigation", page.url()).href;
  for (const [track, vertical] of [[".chapter-tabs", false], [".vertical-track", true]]) {
    await page.goto(navigation);
    const tabBar = page.locator(`.tab-directions ${track}`);
    const from = tabBar.locator('a[href="#navigation"]');
    const to = tabBar.locator('a[href="#cards"]');
    await from.hover();
    const a = await from.boundingBox();
    const b = await to.boundingBox();
    const start = vertical ? [a.x + a.width / 2, a.y + a.height - 8] : [a.x + a.width - 8, a.y + a.height / 2];
    const drop = vertical ? [start[0], b.y + 4] : [b.x + 4, start[1]];
    await page.mouse.move(...start);
    await page.mouse.down();
    await page.mouse.move(...drop);
    await page.mouse.up();
    await page.waitForURL(new URL("#cards", navigation).href);
    await tabBar.locator('a[href="#cards"][aria-current]').waitFor({ state: "attached" });
  }
}

async function checkStandaloneGlass(page) {
  const differences = await page.evaluate(() => {
    const material = el => {
      const pane = getComputedStyle(el);
      const frost = getComputedStyle(el.querySelector(":scope > .lg-frost"));
      return [pane.boxShadow, frost.boxShadow, frost.background].join("|");
    };
    const reference = material(document.querySelector("#actions .lens-glass.lg-btn"));
    // The optics demo has its own backdrop. Hidden lenses paint no shadow.
    return [...document.querySelectorAll(".lens-glass")]
      .filter(el => !el.closest("#optics") && el.getClientRects().length &&
        !el.matches("[data-track]:not([data-lit]) .track-lens, .dropdown:not([data-detached]) .lang-sheet"))
      .filter(el => material(el) !== reference)
      .map(el => el.className);
  });
  assert.deepEqual(differences, [], "standalone panes share the button material");
}

async function checkPopupGlass(page) {
  const result = await page.evaluate(() => {
    const finish = pane => {
      const layer = getComputedStyle(pane.querySelector(":scope > .lg-overlay-bg"));
      return [layer.backgroundColor, layer.backdropFilter, getComputedStyle(pane).backgroundColor];
    };
    const reference = finish(document.querySelector("#file-info > .lens-glass"));
    const button = document.querySelector("#actions .lg-btn:not(.lg-btn-brand)");
    const panes = document.querySelectorAll(".feedback-pane, .search-pane, .floating-glass");
    return {
      neutral: reference[0] === finish(button)[0],
      blurred: reference[1].includes("blur("),
      backed: reference[2] !== "rgba(0, 0, 0, 0)",
      differences: [...panes].filter(pane => finish(pane).join() !== reference.join())
        .map(pane => pane.parentElement.id || pane.parentElement.className),
    };
  });
  assert.deepEqual(result, { neutral: true, blurred: true, backed: true, differences: [] },
    "popups share the neutral glass tint, backdrop blur and base in both themes");
}

// The same glass tint can look washed out if the scrim stops at the pane.
async function checkLightDialog(page) {
  await page.locator('[commandfor="review-dialog"]').click();
  const dialog = page.locator("#review-dialog[open]");
  await checkLens(dialog.locator(".lens-glass").first());
  await page.mouse.move(1, 1);
  const sample = async style => {
    const image = await dialog.screenshot({ style, scale: "css", animations: "disabled", timeout: 30000 });
    const { data, info: { width, height } } = await sharp(image).greyscale().raw().toBuffer({ resolveWithObject: true });
    // The straight right edge and its padding stay clear of text in both locales.
    const end = (Math.floor(height / 2) + 1) * width;
    return { face: data[end - 18], rim: Math.min(...data.subarray(end - 5, end - 1)) };
  };
  const visible = await sample("");
  const clear = await sample("#review-dialog::backdrop { background: transparent !important; }");
  assert.ok(clear.face - visible.face >= 6, "the light dialog picks up the scrim");
  assert.ok(visible.face - visible.rim >= 14, "the curved edge stays distinct from the glass face");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
}

async function checkLightWellGlass(page) {
  const result = await page.evaluate(() => {
    const button = document.querySelector("#actions .lens-glass.lg-btn:not(.lg-btn-brand)");
    const tint = getComputedStyle(button.querySelector(".lg-overlay-bg")).backgroundColor;
    const shadow = getComputedStyle(button).boxShadow;
    const controls = document.querySelectorAll([
      ".lg-well-action:has(button:enabled)", "select:enabled + .lg-well-action",
      "#switch [data-recessed] > :enabled ~ .slide-thumb",
      "#slider [data-recessed] > :enabled ~ .slide-thumb", ".kit-thumb.lg-inset",
      ".kit-segments[data-surface] > .track-lens", ".kit-wheel > .clock-lens",
    ].join(", "));
    const reference = getComputedStyle(document.querySelector("#slider .lg-inset.slide-thumb > .lg-overlay-bg"));
    const differences = [...controls].filter(pane => {
      const face = getComputedStyle(pane.querySelector(":scope > .lg-overlay-bg"));
      return face.background !== reference.background || face.backdropFilter !== "none" ||
        !getComputedStyle(pane).boxShadow.includes(shadow);
    }).map(pane => pane.className);
    return { neutral: reference.backgroundImage.includes(tint),
      opaqueBase: reference.backgroundColor.startsWith("rgb("), differences };
  });
  assert.deepEqual(result, { neutral: true, opaqueBase: true, differences: [] },
    "light controls in recesses keep the glass finish over neutral and colored tracks");
}

async function checkRecesses(page) {
  const result = await page.evaluate(() => {
    const style = selector => getComputedStyle(document.querySelector(selector));
    const field = style("#forms .ui-field > input:enabled");
    const button = style("#actions .lg-btn.lg-inset:not(.lg-btn-brand) > .lg-frost");
    const ordinary = [
      ".ui-field > textarea:enabled", ".ui-field > select:enabled",
      ".search-field[data-surface=inset]", ".chip[data-surface=inset]",
    ];
    const interactive = ["#radio", "#checkbox", "#switch", "#slider"];
    const differences = [];
    for (const selector of ordinary) {
      const surface = style(selector);
      if (surface.backgroundColor !== field.backgroundColor || surface.boxShadow !== field.boxShadow ||
          surface.borderColor !== field.borderColor) differences.push(selector);
    }
    for (const selector of interactive) {
      const surface = style(selector + " input:enabled:not(:checked) ~ .lg-btn.lg-inset > .lg-frost");
      if (surface.backgroundColor !== field.backgroundColor || surface.boxShadow !== button.boxShadow)
        differences.push(selector);
    }
    return { differences, sharedFill: field.backgroundColor === button.backgroundColor,
      distinctWalls: field.boxShadow !== button.boxShadow && [button, field].every(s => s.boxShadow.includes("inset")) };
  });
  assert.deepEqual(result, { differences: [], sharedFill: true, distinctWalls: true });
  const input = page.locator("#forms .ui-field > input:enabled").first();
  const surfaces = page.locator("#forms :is(.ui-field-glass, .ui-field > input, .choice-tile, .slide-rail, .slide-thumb):not(:focus-within)");
  assert.ok(await surfaces.evaluateAll(items => items.length && items.every(el =>
    getComputedStyle(el).outlineStyle === "none" &&
    (!el.querySelector(".lg-frost") || getComputedStyle(el.querySelector(".lg-frost")).outlineStyle === "none"))),
    "resting controls share the glass and inset finishes without extra outlines");
  await input.click();
  await page.keyboard.press("End");
  assert.equal(await input.evaluate(el => getComputedStyle(el).outlineStyle), "none");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  assert.ok(await input.evaluate(el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle === "solid"));
}

async function checkLens(pane) {
  // Scrolling the pane into view can switch filters between two browser calls.
  const state = await pane.page().waitForFunction(el => {
    if (el.hasAttribute("data-glass-motion")) return false;
    return {
      filter: getComputedStyle(el, "::before").backdropFilter,
      live: !document.documentElement.hasAttribute("data-static") && matchMedia("(prefers-reduced-motion: no-preference)").matches,
      wide: el.matches(".vertical-track > .track-lens, .search-glass"),
    };
  }, await pane.elementHandle());
  const { filter, live, wide } = await state.jsonValue();
  await state.dispose();
  if (live && wide) assert.match(filter, /#cliff-live-wide.*#cliff-aa-wide/);
  else assert.match(filter, /#cliff-lens-(small|button|wide|panel).*#cliff-aa-\1/, "the lens uses its own rim mask");
}

async function checkPolishedGlass(page) {
  const section = page.locator("#optics");
  const lenses = await section.locator(".compare-pair .lens-glass:not(.lg-btn)").evaluateAll(els => els.map(el => {
    const style = getComputedStyle(el.querySelector(".lg-frost"));
    return { halo: [style.boxShadow, style.backgroundImage, getComputedStyle(el).boxShadow],
      filter: getComputedStyle(el, "::before").backdropFilter };
  }));
  assert.deepEqual(lenses[0].halo, lenses[1].halo, "both samples keep the rim and shadow");
  assert.equal(lenses[0].filter, "none");
  assert.match(lenses[1].filter, /#cliff-lens-panel/);
  const maps = await page.locator("filter[id^=cliff-lens-], #cliff-live-panel-background").evaluateAll(filters => filters.flatMap(filter => {
    const scales = [...new Set([...filter.querySelectorAll("feDisplacementMap")].map(el => el.scale.baseVal))];
    return [...filter.querySelectorAll('feImage[result^="field"]')].map((image, path) => ({
      id: filter.id,
      url: image.getAttribute("href"),
      fit: image.getAttribute("preserveAspectRatio"),
      scale: scales[path],
    }));
  }));
  assert.equal(maps.length, 8, "one small field, one live rim and two fields per dispersive lens");
  assert.equal(new Set(maps.map(map => map.url)).size, maps.length);
  for (const { id, url, scale, fit } of maps) {
    assert.equal(fit, "none");
    const [w, h] = {
      "cliff-lens-small": [18, 18], "cliff-lens-button": [44, 44],
      "cliff-lens-wide": [40, 40], "cliff-lens-panel": [108, 108],
      "cliff-live-panel-background": [54, 54],
    }[id];
    const svg = Buffer.from(url.split(",")[1], "base64").toString();
    const png = svg.match(/data:image\/png;base64,([^"]+)/)[1];
    const { data, info: { width, height } } = await sharp(Buffer.from(png, "base64"))
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(width, height, "both axes share the same curvature");
    const unit = scale / 255;
    const row = 4 * width;
    const mid = Math.floor(height / 2) * row;
    const footprint = Array.from({ length: width }, (_, x) => data[mid + 4 * x + 2]);
    assert.deepEqual(footprint, [...footprint].reverse(), "the sampling width is symmetric");
    assert.equal(footprint[Math.floor(width / 2)], 0, "the grid collapses on the flat face");
    assert.ok(Math.max(...footprint) > 100 && footprint[0] > 40, "the sampling width follows local distortion");
    const left = Array.from({ length: Math.ceil(width / 10) }, (_, i) => data[mid + 4 * i]);
    const right = left.map((_, i) => data[mid + row - 4 * (i + 1)]);
    assert.ok(left.every(v => v > 180) && right.every(v => v < 75), "both edges bend inwards");
    assert.ok(Math.max(...left) > 230 && Math.min(...right) < 25, "strong bend near both edges");
    assert.ok(Math.max(...left) - left[0] > 8 && right[0] - Math.min(...right) > 8,
      "the thinner outer lip stretches the backdrop past the peak displacement");
    assert.ok(Math.abs(data[mid + 4 * Math.floor(width / 2)] - 128) < 6, "neutral centre");
    for (let y = 1; y < height; y++) {
      for (let x = 1; x < width; x++) {
        const i = y * row + 4 * x;
        const xx = w / width + (data[i] - data[i - 4]) * unit;
        const yy = h / height + (data[i + 1] - data[i + 1 - row]) * unit;
        const xy = (data[i] - data[i - row]) * unit;
        const yx = (data[i + 1] - data[i - 3]) * unit;
        assert.ok(xx > 0 && yy > 0 && xx * yy > xy * yx, id + " must not fold the grid");
      }
    }
  }
}

// Isolate the blur on a high-contrast texture. With the same source in
// both branches, only the first 16 pixels of each edge may change.
async function checkGaussianRim(page) {
  const probe = await page.evaluateHandle(() => {
    const pane = document.createElement("div");
    pane.style.cssText = "position:fixed;left:20px;top:20px;z-index:9999;width:288px;height:112px;" +
      "background:repeating-linear-gradient(90deg,#000 0 2px,#fff 2px 4px)";
    const lens = document.createElement("div");
    lens.style.cssText = "position:absolute;inset:0;backdrop-filter:url(#cliff-aa-panel)";
    pane.append(lens);
    document.body.append(pane);
    return pane;
  });
  try {
    const read = async () => sharp(await probe.screenshot()).greyscale().raw().toBuffer();
    let image = await read();
    const contrast = y => Math.abs(image[y * 288 + 121] - image[y * 288 + 122]);
    const edge = contrast(5);
    assert.ok(edge < 170 && edge > 50, "Gaussian blur attenuates the rim");
    assert.ok(edge < contrast(8) && contrast(8) < contrast(12) && contrast(12) < contrast(16));
    assert.ok(contrast(16) >= 252 && contrast(56) >= 252, "the face stays sharp");
    for (let y = 0; y < 36; y++) assert.ok(Math.abs(contrast(y) - contrast(111 - y)) < 4);
    for (const [mode, name] of [["lens", "panel"], ["motion", "panel"], ["live", "panel"], ["live", "panel-background"]]) {
      await probe.evaluate((el, { mode, name }) => {
        const style = el.firstElementChild.style;
        const half = name === "panel-background";
        style.width = style.height = half ? "50%" : "100%";
        style.transformOrigin = "top left";
        style.transform = half ? "scale(2)" : "none";
        style.backdropFilter = `url(#cliff-${mode}-${name}) url(#cliff-aa-${name})`;
      }, { mode, name });
      image = await read();
      assert.ok(contrast(56) >= 252 && contrast(5) < 170, `${mode}-${name} preserves centre detail and smooths the rim`);
    }
  } finally {
    await probe.evaluate(el => el.remove());
    await probe.dispose();
  }
}

async function checkFace(section) {
  const pane = section.locator("[data-glass-after] .lens-glass:not(.lg-btn)");
  // Compare the middle half of the backdrop without touching the rim.
  const sample = async style => sharp(await pane.screenshot({ animations: "disabled", style }))
    .greyscale().raw().toBuffer({ resolveWithObject: true });
  const { data, info: { width, height } } = await sample("");
  const flat = await sample("#optics [data-glass-after] .lens-glass::before { backdrop-filter: none !important; }");
  let changed = 0;
  for (let y = Math.floor(height / 4); y < 3 * height / 4; y++) {
    for (let x = Math.floor(width / 4); x < 3 * width / 4; x++) {
      const i = y * width + x;
      if (Math.abs(data[i] - flat.data[i]) > 5) changed++;
    }
  }
  assert.ok(changed > width * height * 0.005, "shallow face refracts the grid inside the rim");
}

// On a plain dark background the white rim should fade once, even when
// refraction is active. Average the straight edges to ignore corner pixels.
async function checkCalloutEdges(page) {
  const pane = page.locator("#reading .doc-callout--warning .lens-glass");
  await pane.scrollIntoViewIfNeeded();
  await checkLens(pane);
  const capture = (style = "") => pane.screenshot({
    animations: "disabled",
    scale: "css",
    style: ".doc-callout--warning { background: #151515 !important; }" + style,
  });
  const image = await capture();
  // The orange strip follows the first half of each 24 px corner.
  const rgb = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const orange = (x, y, pixels = rgb.data) => {
    const i = (y * rgb.info.width + x) * 3;
    return pixels[i] - pixels[i + 2];
  };
  const middle = Math.floor(rgb.info.height / 2);
  assert.ok(orange(2, middle) > 80, "the strip remains visible on the glass");
  const flat = await capture(".doc-callout--warning .lens-glass::before { backdrop-filter: none !important; }");
  const pixels = await sharp(flat).removeAlpha().raw().toBuffer();
  assert.ok(Math.abs(orange(2, middle) - orange(2, middle, pixels)) < 5, "refraction leaves the strip intact");
  for (const y of [6, rgb.info.height - 7]) {
    assert.ok(orange(6, y) > orange(6, middle) + 45, "the strip curves with the glass");
    assert.ok(orange(13, y) < 30, "the strip fades halfway around the corner");
  }
  const { data, info: { width, height } } = await sharp(image).greyscale().raw().toBuffer({ resolveWithObject: true });
  for (const side of ["top", "bottom"]) {
    const rows = Array.from({ length: 16 }, (_, y) => {
      const start = width * (side === "top" ? y : height - 1 - y);
      const row = data.subarray(start + Math.floor(width / 4), start + Math.floor(3 * width / 4));
      return row.reduce((sum, n) => sum + n, 0) / row.length;
    });
    const peak = Math.max(...rows.slice(0, 3));
    assert.ok(peak > rows.at(-1) + 12, side + " retains the white glow");
    let low = peak;
    for (const value of rows.slice(rows.indexOf(peak))) {
      low = Math.min(low, value);
      assert.ok(value <= low + 2, side + " has a second bright band");
    }
  }
}

// Verify that both sides of the scaled lens bend a moving grid, including
// at fractional pixel ratios. Compare identical frames with refraction off.
async function checkBentGrid(section, sides = [0, 1]) {
  const pane = section.locator("[data-glass-after] .lens-glass:not(.lg-btn)");
  const capture = async style => sharp(await pane.screenshot({ animations: "disabled", style, timeout: 30000 }))
    .greyscale().raw().toBuffer({ resolveWithObject: true });
  const { data, info: { width, height } } = await capture("");
  const flat = await capture("#optics .lens-glass::before { backdrop-filter: none !important; }");
  for (const side of sides) {
    let changed = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width * 0.2; x++) {
        const i = y * width + (side ? width - x - 1 : x);
        if (Math.abs(data[i] - flat.data[i]) > 12) changed++;
      }
    }
    assert.ok(changed > width * height * 0.003, "the lens bends the grid on side " + side);
  }
}

// Read the live displacement channels without the tint, lettering or rounded clip.
async function checkRimSymmetry(page) {
  const probe = await page.evaluateHandle(() => {
    const filter = document.querySelector("#cliff-lens-panel").cloneNode(true);
    filter.id = "test-glass-field";
    filter.replaceChildren(filter.querySelector("feImage"));
    document.querySelector("#cliff-lens-panel").after(filter);
    const pane = document.createElement("div");
    pane.style.cssText = "position:fixed;left:20px;top:20px;z-index:9999;backdrop-filter:url(#test-glass-field)";
    document.body.append(pane);
    return pane;
  });
  try {
    for (const [width, height] of [[288, 112], [352, 112], [120, 220], [213, 49]]) {
      await probe.evaluate((el, [w, h]) => {
        el.style.width = w + "px";
        el.style.height = h + "px";
      }, [width, height]);
      const pixels = await sharp(await probe.screenshot()).removeAlpha().raw().toBuffer();
      const value = (x, y, channel) => pixels[(y * width + x) * 3 + channel];
      const x = Math.floor(width / 2), y = Math.floor(height / 2);
      assert.ok(value(3, y, 0) > 220 && value(3, 3, 0) > 130, "the side and corner both render");
      for (let i = 0; i < Math.min(x, y, 54); i++) {
        const offsets = [value(i, y, 0), 255 - value(width - 1 - i, y, 0),
          value(x, i, 1), 255 - value(x, height - 1 - i, 1)];
        assert.ok(Math.max(...offsets) - Math.min(...offsets) <= 2,
          `asymmetric displacement at ${i}px on ${width}×${height}: ${offsets}`);
      }
    }
    // Fractional layout puts the lower corner clip between device pixels.
    // The side's horizontal displacement must stay constant across that join.
    await probe.evaluate(el => {
      el.style.width = "456.375px";
      el.style.height = "142.375px";
    });
    const { data, info } = await sharp(await probe.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (const x of [6, 16, info.width - 17, info.width - 7]) {
      const red = y => data[(y * info.width + x) * info.channels];
      for (const join of [54, info.height - 54]) {
        for (let y = join - 3; y <= join + 3; y++) {
          assert.ok(Math.abs(red(y) - red(y + 1)) <= 2, `side seam at (${x}, ${y})`);
        }
      }
    }
  } finally {
    await probe.evaluate(el => { el.remove(); document.querySelector("#test-glass-field").remove(); });
  }
}

// The switches and the wider range thumb share a displacement map. A gap
// between slices duplicates the end of the green fill on the empty side.
async function checkSliderFill(section) {
  const thumb = section.locator(".ui-slider .slide-thumb");
  const { data, info: { width, height } } = await sharp(await thumb.screenshot({ animations: "disabled" }))
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const green = (x, y) => {
    const i = (y * width + x) * 3;
    return data[i + 1] - Math.max(data[i], data[i + 2]);
  };
  assert.ok(green(Math.floor(width / 4), Math.floor(height / 2)) > 40, "the thumb transmits the fill");
  for (let y = 0; y < height; y++) {
    for (let x = Math.ceil(width * 0.56); x < width; x++) {
      assert.ok(green(x, y) < 40, `stray green fill at (${x}, ${y}) in the ${width}×${height} thumb`);
    }
  }
}

async function checkMotionSampling(page, section) {
  const thumb = section.locator(".ui-slider .slide-thumb");
  await thumb.scrollIntoViewIfNeeded();
  const box = await thumb.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  try {
    await page.mouse.move(x + 16, y, { steps: 3 });
    assert.match(await thumb.evaluate(el => getComputedStyle(el, "::before").backdropFilter),
      /#cliff-motion-small.*#cliff-aa-small/);
    assert.equal(await page.locator("#actions [data-glass-motion]").count(), 0, "offscreen panes keep their filters");
    assert.match(await section.locator("[data-glass-after] .lens-glass:not(.lg-btn)").evaluate(
      el => getComputedStyle(el, "::before").backdropFilter), /#cliff-lens-panel.*#cliff-aa-panel/);
    await checkSliderFill(section);
    await checkBentGrid(section);
    assert.equal(await thumb.getAttribute("data-glass-motion"), "", "holding a drag keeps sampling stable");
  } finally {
    await page.mouse.up();
  }
  await page.waitForFunction(() => !document.querySelector("[data-glass-motion]"));
  await checkLens(thumb);
}

// A backdrop filter can have a valid computed value yet fail to paint under
// an ancestor clip. Check pixels as well as the mounted graph.
async function checkComparison(page) {
  const section = page.locator("#optics");
  assert.equal(await section.locator(".compare-art > svg").count(), 2);
  assert.equal(await section.locator(".compare-art canvas").count(), 0);
  await section.scrollIntoViewIfNeeded();
  await checkLens(section.locator("[data-glass-after] .lg-btn"));
  await checkSliderFill(section);
  await checkPolishedGlass(page);
  if (await page.evaluate(() => devicePixelRatio === 1 && document.documentElement.lang.startsWith("zh"))) {
    await checkRimSymmetry(page);
    await checkGaussianRim(page);
  }
  const shift = section.locator("input[type=range]");
  await section.locator('[value="plain"]').check();
  assert.ok(await shift.isDisabled());
  for (const button of await section.locator(".lg-btn-brand").all()) {
    const { channels } = await sharp(await button.screenshot()).stats();
    assert.ok(channels[1].mean > channels[0].mean + 90, "brand glass transmits green");
  }
  await section.locator('[value="grid"]').check();
  await checkMotionSampling(page, section);
  await checkFace(section);
  await checkBentGrid(section);
  await shift.fill("11");
  await page.waitForFunction(() => {
    const art = [...document.querySelectorAll(".compare-art")];
    return art.length === 2 && art.every(el => new DOMMatrix(getComputedStyle(el).transform).e === 11);
  });
  await checkBentGrid(section);
  const zoom = section.locator('[name="zoom"]');
  const aa = section.locator('[name="aa"]');
  await aa.check();
  await page.waitForFunction(() => !document.querySelector("[data-glass-motion]"));
  const [raw, aaFilter] = await section.locator(".compare-pair .lens-glass:not(.lg-btn)").evaluateAll(
    panes => panes.map(el => getComputedStyle(el, "::before").backdropFilter));
  assert.match(raw, /#cliff-raw-panel/);
  assert.doesNotMatch(raw, /#cliff-aa-/);
  assert.match(aaFilter, /#cliff-lens-panel.*#cliff-aa-panel/);
  for (const [name, sigma] of [["panel", 0.72], ["panel-background", 0.36], ["small", 0.72], ["wide", 0.72], ["button", 0.72]]) {
    const deviation = await page.locator(`#cliff-aa-${name} feGaussianBlur`).evaluate(node =>
      [node.stdDeviationX.baseVal * devicePixelRatio, node.stdDeviationY.baseVal * devicePixelRatio]);
    assert.ok(deviation.every(value => Math.abs(value - sigma) < 1e-6));
  }
  const paths = id => page.locator(id).evaluate(filter => ({
    maps: [...filter.querySelectorAll('feImage[result^="field"]')].map(image => image.getAttribute("href")),
    scales: [...filter.querySelectorAll("feDisplacementMap")].map(step => step.scale.baseVal),
    kernels: [...filter.querySelectorAll('feColorMatrix[result="offset"]')].map(el => el.getAttribute("values").split(" ").map(Number)),
  }));
  const reference = await paths("#cliff-raw-panel");
  for (const name of ["button", "wide"]) {
    const full = await paths("#cliff-lens-" + name);
    const live = await paths("#cliff-live-" + name);
    assert.deepEqual(live, { maps: [full.maps[0]], scales: [full.scales[0]], kernels: [] });
  }
  const smooth = await paths("#cliff-lens-panel");
  assert.deepEqual(smooth.maps, reference.maps);
  assert.deepEqual(smooth.scales, reference.scales.flatMap(scale => Array(4).fill(scale)));
  const motion = await paths("#cliff-motion-panel");
  assert.deepEqual(motion.maps, reference.maps);
  assert.deepEqual(motion.scales, reference.scales.flatMap(scale => [scale, scale]));
  assert.equal(motion.kernels.length, 4);
  const live = await paths("#cliff-live-panel");
  assert.deepEqual(live.maps, [reference.maps[0]]);
  assert.deepEqual(live.scales, motion.scales.slice(0, 2));
  assert.deepEqual(live.kernels, motion.kernels.slice(0, 2));
  const rim = await paths("#cliff-live-panel-background");
  assert.deepEqual(rim.scales, live.scales.map(scale => scale / 2));
  assert.deepEqual(rim.kernels, live.kernels, "the enlarged rim keeps the same sample spacing");
  for (const i of [0, 2]) {
    for (const axis of [2, 7]) {
      assert.notEqual(motion.kernels[i][axis], 0);
      assert.equal(motion.kernels[i][axis], -motion.kernels[i + 1][axis]);
    }
  }
  assert.equal(await page.locator('#cliff-motion-panel feImage[result="ewa"]').count(), 0);
  assert.deepEqual(await paths("#cliff-motion-button"), await paths("#cliff-raw-button"));
  assert.equal(reference.kernels.length, 0);
  assert.equal(smooth.kernels.length, 8);
  assert.equal(await page.locator("filter[id^=cliff-] feConvolveMatrix").count(), 0);
  const weights = await page.locator('#cliff-lens-panel feImage[result="ewa"]').evaluateAll(
    nodes => nodes.map(node => node.getAttribute("href")));
  assert.equal(weights.length, 1);
  const svg = Buffer.from(weights[0].split(",")[1], "base64").toString();
  const png = svg.match(/data:image\/png;base64,([^"]+)/)[1];
  const shares = sharp(Buffer.from(png, "base64"));
  for (const channel of [0, 1]) {
    const data = await shares.clone().extractChannel(channel).raw().toBuffer();
    assert.ok(Math.abs(data[Math.floor(data.length / 2)] - 127.5) <= 0.5, "equal pair weights on a flat face");
    assert.ok(Math.min(...data) < 100 && Math.max(...data) > 150, "rotating the ellipse changes the preferred pair");
  }
  for (const start of [0, 4]) {
    const taps = smooth.kernels.slice(start, start + 4);
    assert.ok(taps.every(matrix => matrix[4] === 0 && matrix[9] === 0));
    for (const channel of [2, 7]) {
      assert.ok(taps.every(matrix => matrix[channel] !== 0));
      assert.ok(Math.abs(taps.reduce((sum, matrix) => sum + matrix[channel], 0)) < 1e-9,
        "the adaptive footprint keeps the ray centered");
    }
  }
  const normals = section.locator(".compare-maps button").first();
  const curvature = section.locator(".compare-maps button").last();
  await normals.click();
  assert.equal(await normals.getAttribute("aria-pressed"), "true");
  assert.ok(await aa.isDisabled());
  assert.equal(await section.locator("[data-glass-normal] .compare-scene[inert]").count(), 1);
  const maps = await section.locator("[data-glass-normal] .lens-glass").evaluateAll(
    panes => panes.map(el => getComputedStyle(el, "::after").backgroundImage));
  assert.equal(new Set(maps).size, 2, "panel and button show distinct normals");
  for (const map of maps) assert.match(map, /data:image\/svg\+xml/);
  await checkBentGrid(section);
  await curvature.click();
  assert.equal(await normals.getAttribute("aria-pressed"), "false");
  assert.equal(await curvature.getAttribute("aria-pressed"), "true");
  assert.ok(await aa.isDisabled());
  const preview = section.locator("[data-glass-curvature] .compare-scene[inert]");
  for (const pane of await preview.locator(".lens-glass").all()) {
    const { data, info } = await sharp(await pane.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const row = Math.floor(info.height / 2) * info.width * info.channels;
    const pixel = x => data[row + x * info.channels];
    assert.equal(pixel(Math.floor(info.width / 2)), 0, "the centre receives no extra filtering");
    assert.ok(pixel(2) > 60 && pixel(info.width - 3) > 60, "both rims show the curvature mask");
  }
  await zoom.check();
  const panel = preview.locator(".lens-glass:not(.lg-btn)");
  const { data, info } = await sharp(await panel.screenshot()).greyscale().raw().toBuffer({ resolveWithObject: true });
  const ratio = await page.evaluate(() => devicePixelRatio);
  const side = info.width - Math.round(6 * ratio);
  const middle = Math.floor(info.height / 2);
  const column = Array.from({ length: 2 * Math.ceil(7 * ratio) + 1 }, (_, i) =>
    data[(middle + i - Math.ceil(7 * ratio)) * info.width + side]);
  assert.ok(Math.min(...column) > 100 && Math.max(...column) - Math.min(...column) <= 3,
    "zoomed SDF weights stay continuous at both right-hand joins");
  await curvature.click();
  assert.ok(await aa.isEnabled() && await aa.isChecked());
  assert.equal(await section.locator("[data-glass-raw] .compare-scene:not([inert])").count(), 1);
  assert.equal(await section.locator(".compare-pair .lg-btn:visible").count(), 0);
  await zoom.uncheck();
  await aa.uncheck();
  await section.locator('[value="wave"]').check();
}

async function checkFeedback(page) {
  const group = page.locator("#notifications");
  const tip = group.locator("#tip-theme");
  const trigger = group.locator('[aria-describedby="tip-theme"]');
  await trigger.hover();
  await tip.waitFor();
  await page.keyboard.press("Escape");
  await tip.waitFor({ state: "hidden" });
  await trigger.focus();
  await tip.waitFor();
  await page.keyboard.press("Tab");
  await tip.waitFor({ state: "hidden" });
  await page.keyboard.press("Escape");

  for (const tone of ["info", "success", "warning", "error"]) {
    await group.locator(`.actions button[popovertarget="toast-${tone}"]:visible`).click();
    await group.locator(`#toast-${tone}:popover-open`).waitFor();
    assert.equal(await group.locator(".ui-toast:popover-open").count(), 1);
  }
  await group.locator(".ui-toast:popover-open button").click();
  assert.equal(await group.locator(".ui-toast:popover-open").count(), 0);
  const open = group.locator('[commandfor="export-dialog"]');
  const dialog = group.locator("#export-dialog");
  for (const result of ["confirm", "cancel", "escape"]) {
    await open.click();
    await dialog.locator('[value="cancel"]:focus').waitFor();
    if (result === "escape") await page.keyboard.press("Escape");
    else await dialog.locator(`[value="${result}"]`).click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await dialog.evaluate(el => el.returnValue), result === "confirm" ? "confirm" : "cancel");
    assert.ok(await open.evaluate(el => el.matches(":focus")));
  }
  assert.equal(await group.locator(".ui-spinner[role=status]").count(), 6);
  for (const placement of ["standalone", "inset"]) {
    const rails = group.locator(`[data-placement="${placement}"] [role=progressbar]`);
    assert.deepEqual(await rails.evaluateAll(els => els.map(el => [
      el.getAttribute("aria-valuenow"), el.getAttribute("aria-valuemax"),
      el.closest(".ui-progress").hasAttribute("data-recessed"),
    ])), [["16", "25"], ["100", "100"], [null, "100"]].map(pair => [...pair, placement === "inset"]));
  }
}

async function checkMarkdown(page) {
  const steps = page.locator('[data-example-source="Walkthrough"] .ref-demo ol > li');
  assert.equal(await steps.count(), 3);
  assert.equal(await steps.locator(":scope > .prose-step > .lens-glass.kit-inline").count(), 3);
  assert.deepEqual(await steps.evaluateAll(items => items.map(item =>
    getComputedStyle(item, "::after").content !== "none")), [true, true, false]);
  const group = steps.first().locator(".code-group");
  const radios = group.getByRole("radio");
  const active = group.locator(".prose-code:visible");
  assert.equal(await radios.count(), 3);
  await radios.first().focus();
  await page.keyboard.press("ArrowRight");
  assert.ok(await radios.nth(1).isChecked());
  assert.equal(await active.locator("pre code").textContent(), "npm install @cliff-format/core");
  await group.locator("label").last().click();
  await active.locator(".code-copy").click();
  assert.equal(await page.evaluate(() => window.copied), "yarn add @cliff-format/core");
  await group.locator("label").first().click();
  assert.equal(await steps.nth(1).locator(".code-title").textContent(), "player.mjs");
  const tree = page.locator("#reading .file-tree");
  assert.deepEqual(await tree.evaluate(el => [
    getComputedStyle(el.querySelector(".lg-content[data-embedded]")).zIndex,
    getComputedStyle(el.querySelector("[data-glass-code]")).zIndex,
    getComputedStyle(el, "::before").zIndex,
    getComputedStyle(el.querySelector(".tree-title")).zIndex,
  ]), ["auto", "auto", "1", "3"], "file tree entries sit below the lens and the title above it");
  const folder = tree.locator("details details").first();
  const toggle = folder.locator("summary");
  await toggle.click();
  assert.ok(await folder.locator("ul").isHidden());
  assert.ok(await tree.locator("details details").last().locator("ul").isVisible());
  await toggle.press("Enter");
  assert.ok(await folder.locator("ul").isVisible());
}

async function checkReadingPanes(page) {
  const reading = page.locator("#reading .ref-demo");
  const quote = reading.locator("blockquote .lg-frost");
  assert.ok(await quote.evaluate(el => {
    const accent = getComputedStyle(document.querySelector(".ref-layers dt")).color;
    const edge = getComputedStyle(el, "::before");
    return edge.boxShadow.includes(accent + " 0px 0px 0px 4px inset") && edge.opacity === "1";
  }), "quotes use the theme accent at full strength above the lens");
  const insets = await reading.locator("tr > :first-child").evaluateAll(cells =>
    cells.map(cell => getComputedStyle(cell).paddingInlineStart));
  assert.deepEqual(insets, ["32px", "32px"], "the first column clears the rim and aligns with the header");
  await page.mouse.move(0, 0);
  const panes = page.locator('[data-example-source="Prose"] .ref-demo .prose-scroll-pane');
  assert.equal(await panes.count(), 2);
  for (const pane of await panes.all()) {
    await pane.scrollIntoViewIfNeeded();
    await checkLens(pane.locator(".lens-glass").or(pane.and(page.locator(".lens-glass"))).first());
    // Wide tables extend beyond the scrollport. Sample only the visible pane
    // so neighboring examples cannot affect the median brightness.
    const image = await pane.screenshot({ scale: "css" });
    const box = await pane.boundingBox();
    const shade = async section => {
      const rect = await section.boundingBox();
      const pixels = await sharp(image).extract({
        left: 0, top: Math.round(rect.y - box.y),
        width: Math.floor(box.width), height: Math.floor(rect.height),
      }).greyscale().raw().toBuffer();
      return pixels.sort()[Math.floor(pixels.length / 2)];
    };
    const head = await shade(pane.locator(".code-toolbar, thead"));
    const body = await shade(pane.locator("pre, tbody"));
    assert.ok(head - body > 10, `the header (${head}) should be lighter than the body (${body})`);
    const bar = pane.locator(".prose-scrollbar");
    await bar.waitFor({ state: "visible" });
    const end = await bar.evaluate(el => el.scrollWidth - el.clientWidth);
    assert.ok(end > 0);
    const content = pane.locator("[data-prose-scroll]");
    await bar.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    await page.waitForFunction(({ el, end }) => el.scrollLeft === end, { el: await content.elementHandle(), end });
    await content.evaluate(el => { el.scrollLeft = 0; });
    await page.waitForFunction(el => el.scrollLeft === 0, await bar.elementHandle());
  }
}

async function checkSpecimens(page) {
  const reading = page.locator("#reading .ref-demo");
  const cliff = reading.locator('pre[data-language="cliff"]');
  const source = await readFile(new URL("../public/examples/player.cliff", import.meta.url), "utf8");
  const demo = await cliff.locator("code").textContent();
  assert.ok(demo.startsWith(source.trimEnd().replaceAll("\r", "")));
  assert.deepEqual(validate(demo), []);
  assert.ok(demo.endsWith(JSON.stringify(await reading.locator("tbody td:last-child").textContent())));
  await checkReadingPanes(page);
  assert.ok(await cliff.locator(".line > span").evaluateAll(tokens =>
    new Set(tokens.map(el => getComputedStyle(el).color)).size >= 5));
  const tones = await reading.locator(".prose-note").evaluateAll(notes =>
    notes.map(note => getComputedStyle(note.querySelector(".lg-frost"), "::before").boxShadow));
  assert.equal(tones.length, 6);
  assert.equal(new Set(tones).size, 6);
  assert.ok(tones.every(tone => tone.includes("inset")));

  // Use a flat backdrop so a pixel change can only come from the lettering.
  async function changedPixels(target, pane, inset = 0) {
    await target.scrollIntoViewIfNeeded();
    await checkLens(pane.locator(".lens-glass").or(pane.and(page.locator(".lens-glass"))).first());
    const ink = async style => sharp(await target.screenshot({
      animations: "allow",
      style: `
        .lens-glass:not(.track-lens) > .lg-overlay-bg, [data-track], .version-rail {
          background: black !important;
        }
        .lg-frost { visibility: hidden !important; }
      ` + style,
    })).greyscale().raw().toBuffer({ resolveWithObject: true });
    const { data: glass, info: { width } } = await ink("");
    // Keep the same compositing layer and subpixel position in both captures.
    const { data: plain } = await ink(`
      .lens-glass::before { backdrop-filter: brightness(1) !important; }
      .vertical-track .track-label { filter: brightness(1) !important; }
    `);
    // Allow for minor changes in antialiasing.
    return glass.filter((v, i) =>
      i % width >= inset && i % width < width - inset && Math.abs(v - plain[i]) > 25).length;
  }
  const tabs = page.locator('[data-example-source="Tabs"] .ui-tabs');
  const tab = tabs.locator("a").first();
  await tab.hover();
  assert.ok(await changedPixels(tab, tabs) > 20, "glass refracts horizontal acrylic labels");
  const rail = page.locator('#patterns [data-placement="standalone"] .version-rail');
  assert.ok(await changedPixels(rail.locator("a[aria-current] span"), rail) > 20, "glass refracts version labels");
  const menu = page.locator("#patterns .docs-nav .vertical-track:visible").first();
  for (const track of [menu, page.locator(".ref-index .vertical-track"), page.locator("#navigation .vertical-track"),
    page.locator(".kit-tree .vertical-track").first()]) {
    const row = track.locator("a").first();
    const next = track.locator("a").nth(1);
    await row.hover();
    // Exclude the lens overhang and both edges of the acrylic.
    assert.equal(await changedPixels(row, track, 24), 0, "labels stay sharp with reduced motion");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // Pause the slide on the first frame, even on slow test machines.
    await track.locator(".track-lens").evaluate(lens => {
      lens.addEventListener("transitionrun", function freeze(event) {
        if (event.target !== lens || event.propertyName !== "translate") return;
        lens.removeEventListener("transitionrun", freeze);
        for (const a of lens.getAnimations()) a.pause();
      });
    });
    await next.hover();
    const moving = track.locator(".track-lens[data-moving]");
    await moving.waitFor();
    await row.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const seek = progress => moving.evaluate(async (lens, t) => {
      for (const a of lens.getAnimations()) a.currentTime = a.effect.getTiming().duration * t;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const layers = lens.querySelectorAll(".lg-overlay-bg, .lg-frost");
      if (getComputedStyle(lens, "::before").opacity !== "1") throw new Error("The lens must remain visible");
      if ([...layers].some(layer => getComputedStyle(layer).opacity !== "1")) {
        throw new Error("The acrylic must stay at full refraction throughout the slide");
      }
      const list = lens.parentElement.querySelector("ul, ol");
      if ([...list.querySelectorAll("a")].some(a => getComputedStyle(a).opacity !== "1" ||
          getComputedStyle(a, "::before").content !== "none")) throw new Error("Only one copy of each label");
      if ([list, ...list.querySelectorAll("a, .ico")].some(el => getComputedStyle(el).filter !== "none")) {
        throw new Error("Only text may refract");
      }
      const label = list.querySelector(".track-label[style*='url']");
      if (!label) throw new Error("Missing moving label");
      const id = /#([\w-]+)/.exec(label.style.filter)[1];
      const graph = document.getElementById(id);
      const samples = graph.querySelectorAll("feDisplacementMap");
      if (samples.length !== 1) throw new Error("Sample the original text once");
      const y = lens.getBoundingClientRect().top - label.getBoundingClientRect().top;
      if ([...graph.querySelectorAll("feImage")].some(image => Math.abs(image.y.baseVal.value - y) > 0.1)) {
        throw new Error("The label field must travel with the lens");
      }
      return samples[0].scale.baseVal;
    }, progress);
    await page.waitForFunction(el => {
      const id = el.querySelector(".track-label").style.filter.match(/#[\w-]+/)?.[0];
      return id && document.querySelector(id + " feDisplacementMap").scale.baseVal === 14;
    }, await track.elementHandle());
    const peak = await seek(0.12);
    assert.ok(peak > 0);
    assert.ok(await changedPixels(row, track, 24) > 20, "the moving lens refracts vertical labels");
    assert.equal(await track.getByRole("link", { name: await row.textContent(), exact: true }).count(), 1,
      "the refracted text does not duplicate the link's accessible name");
    assert.equal(await seek(0.3), peak);
    if (await track.locator("a").count() > 2) {
      assert.equal(await changedPixels(track.locator("a").nth(2), track, 24), 0, "uncovered labels stay sharp");
    }
    assert.equal(await seek(0.96), peak, "refraction holds through the slide");
    assert.ok(await changedPixels(next, track, 24) > 20, "the arriving label still refracts");
    const recovery = await moving.evaluate(async lens => {
      const label = lens.parentElement.querySelector("li:nth-child(2) .track-label");
      const graph = document.querySelector(label.style.filter.match(/#[\w-]+/)[0]);
      const bend = graph.querySelector("feDisplacementMap");
      const slide = lens.getAnimations().find(a => a.transitionProperty === "translate");
      slide.play();
      await slide.finished;
      const start = performance.now();
      const samples = [];
      while (lens.hasAttribute("data-moving") && performance.now() - start < 1500) {
        samples.push(bend.scale.baseVal);
        await new Promise(requestAnimationFrame);
      }
      return { elapsed: performance.now() - start, samples };
    });
    assert.ok(recovery.elapsed >= 75 && recovery.elapsed < 220,
      `text eases back over 100 ms after landing (observed ${recovery.elapsed.toFixed(1)} ms)`);
    assert.ok(recovery.samples.some(value => value > 0 && value < peak) &&
      recovery.samples.every((value, i, values) => !i || value <= values[i-1]), "recovery never rebounds");
    await moving.waitFor({ state: "detached" });
    assert.equal(await changedPixels(next, track, 24), 0, "labels return to the surface at rest");
    await page.emulateMedia({ reducedMotion: "reduce" });
  }
  const code = page.locator('[data-example-source="Prose"] .ref-demo .prose-code');
  const token = cliff.locator(".line").nth(1).locator("span").first();
  const codeScroll = code.locator("[data-prose-scroll]");
  assert.equal(await changedPixels(token, code), 0, "embedded code stays sharp on the flat face");
  await codeScroll.evaluate((el, token) => {
    el.scrollLeft += token.getBoundingClientRect().left - el.getBoundingClientRect().left - 10;
  }, await token.elementHandle());
  assert.ok(await changedPixels(token, code) > 20, "the same token refracts at the rim");
  await codeScroll.evaluate(el => { el.scrollLeft = 0; });
  assert.equal(await changedPixels(code.locator(".code-language"), code), 0, "the toolbar stays sharp");
  const table = reading.locator(".prose-scroll-pane:has(table)");
  // Put the second column under the curved rim. The centre is deliberately
  // flat and can leave the entire short word "Play" at its original position.
  const tableScroll = table.locator("[data-prose-scroll]");
  await tableScroll.evaluate(el => { el.scrollLeft = el.querySelector("th").getBoundingClientRect().width; });
  for (const cell of ["th", "td"]) {
    assert.ok(await changedPixels(table.locator(cell).nth(1), table) > 20, "glass refracts " + cell + " text");
  }
  await tableScroll.evaluate(el => { el.scrollLeft = 0; });
  await page.waitForFunction(el => el.scrollLeft === 0, await table.locator(".prose-scrollbar").elementHandle());
  assert.equal(await changedPixels(table.locator(".prose-scrollbar"), table, 24), 0, "the scrollbar stays sharp");
  const embedded = page.locator('[data-example-source="Form"] [data-placement="inset"]');
  assert.equal(await changedPixels(embedded.locator(".ui-field > span").first(), embedded), 0, "field labels stay sharp");
  for (const placement of ["standalone", "inset"]) {
    const sample = page.locator(`#forms [data-placement="${placement}"] .ref-sample`);
    assert.ok(await sample.locator('input[type="radio"]').first().isChecked());
    await checkForm(page, sample);
  }
}

async function checkHorizontalLenses(page) {
  // Keep the pointer off the rail when focusing a link scrolls it into view.
  await page.mouse.move(1, 1);
  await page.keyboard.press("Tab");
  const rails = page.locator(".head-nav:visible, .ref-sample .ui-tabs");
  assert.equal(await rails.count(), 3);
  for (const rail of await rails.all()) {
    for (const link of await rail.locator("a").all()) {
      await link.focus();
      await link.evaluate(async item => {
        const lens = item.parentElement.querySelector(".track-lens");
        await Promise.all(lens.getAnimations().map(animation => animation.finished));
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
      await page.waitForFunction(el => !el.parentElement.querySelector(".track-lens").hasAttribute("data-glass-motion"),
        await link.elementHandle());
      const geometry = await link.evaluate(item => {
        const lens = item.parentElement.querySelector(".track-lens");
        const rect = lens.getBoundingClientRect();
        const tab = item.getBoundingClientRect();
        if (!item.matches(":focus-visible")) throw new Error("Expected keyboard focus on " + item.textContent);
        const map = getComputedStyle(lens, "::before").backdropFilter;
        const radius = parseFloat(getComputedStyle(lens).borderTopLeftRadius);
        return {
          width: Math.abs(rect.width - tab.width - 4),
          x: Math.abs(rect.left + rect.width / 2 - tab.left - tab.width / 2),
          y: Math.abs(rect.top + rect.height / 2 - tab.top - tab.height / 2),
          unscaled: Math.abs(rect.width - lens.offsetWidth) < 1,
          matched: map.includes("#cliff-lens-button") && radius > 0 && rect.height >= radius * 2,
        };
      });
      assert.ok(geometry.unscaled && geometry.matched && geometry.width < 1 && geometry.x < 1 && geometry.y < 1,
        "the tab lens fits the focused link without compressing its corners " + JSON.stringify(geometry));
    }
    await rail.locator("a").last().blur();
  }
}

async function checkMenuModes(page, animate) {
  const menus = page.locator("#navigation .menu-modes .dropdown");
  assert.equal(await menus.count(), 2);
  if (animate) {
    await page.mouse.move(1, 1);
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
  for (const [index, group] of (await menus.all()).entries()) {
    const button = group.locator(".ui-dropdown");
    const pane = group.locator(".dropdown-pane");
    const tint = surface => surface.locator(":scope > .lg-overlay-bg").evaluate(el => getComputedStyle(el).backgroundColor);
    const closedTint = await tint(pane);
    const list = group.locator(".lang-menu:popover-open");
    const expands = index === 0;
    if (animate && expands) {
      // Finish scrolling before keyboard focus starts the width transition.
      await button.scrollIntoViewIfNeeded();
      await pane.evaluate(el => {
        el.addEventListener("transitionrun", function sample(event) {
          if (event.target !== el || event.propertyName !== "width") return;
          el.removeEventListener("transitionrun", sample);
          for (const motion of el.getAnimations()) {
            motion.pause();
            motion.currentTime = motion.effect.getTiming().duration / 2;
          }
        });
      });
    }
    await button.press("Enter");
    await list.locator("[aria-current]:focus").waitFor();
    if (animate && expands) {
      await page.waitForFunction(el => el.getAnimations().some(a => a.playState === "paused"), await pane.elementHandle());
      const mid = await pane.boundingBox();
      const start = await button.boundingBox();
      const options = await list.boundingBox();
      assert.ok(mid.width > start.width && mid.width < options.width &&
        mid.height > start.height && mid.height < start.height + options.height,
        "the glass grows in both directions during the transition");
      await pane.evaluate(el => el.getAnimations().forEach(a => a.play()));
    }
    await pane.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    // Keyboard focus can still be scrolling the page. Compare all three
    // rectangles in one frame so they share the same viewport origin.
    const [anchor, glass, options] = await group.evaluate(el =>
      [".ui-dropdown", ".dropdown-pane", ".lang-menu:popover-open"].map(selector => {
        const { x, y, width, height } = el.querySelector(selector).getBoundingClientRect();
        return { x, y, width, height };
      }));
    assert.equal(await group.getAttribute("data-detached") !== null, !expands);
    const paintsOwnGlass = await group.locator(".lang-sheet").evaluate(sheet =>
      getComputedStyle(sheet, "::before").display !== "none" ||
      [...sheet.children].some(layer => !layer.classList.contains("lg-content") && getComputedStyle(layer).display !== "none"));
    assert.equal(paintsOwnGlass, !expands, "only the outer menu pane paints the glass");
    const surface = expands ? pane : list.locator(".lang-sheet");
    assert.equal(await tint(surface), closedTint, "opening a menu keeps the trigger's glass tint");
    assert.ok(options.x >= 0 && options.x + options.width <= page.viewportSize().width);
    if (expands) {
      assert.ok(Math.abs(anchor.x + anchor.width - glass.x - glass.width) < 1);
      assert.ok(Math.abs(options.x - glass.x) < 1 && options.width === glass.width);
      assert.equal(glass.height, anchor.height + options.height);
    } else {
      assert.deepEqual(glass, anchor);
      assert.ok(options.y > anchor.y + anchor.height);
      assert.equal(await list.evaluate(el => getComputedStyle(el).clipPath), "none",
        "the detached popover leaves the page backdrop available to its glass");
    }
    if (animate) {
      await list.locator("[aria-current]").hover();
      await surface.locator(":scope > .lg-highlight[data-active]").waitFor({ state: "visible" });
    }
    await page.keyboard.press("Escape");
    await list.waitFor({ state: "hidden" });
    assert.equal(await button.getAttribute("aria-expanded"), "false");
  }
  if (animate) await page.emulateMedia({ reducedMotion: "reduce" });
}

async function checkThumbPull(page, sample, thumb, rest) {
  const input = sample.locator("input").first();
  const rail = await input.boundingBox();
  const state = () => input.evaluate(el => el.type === "range" ? el.value : el.checked);
  const original = await state();
  const x = rest.x + rest.width / 2;
  const y = rest.y + rest.height / 2;
  const unchangedSize = async () => {
    const box = await thumb.boundingBox();
    assert.ok(Math.abs(box.width - rest.width) < 0.01 && Math.abs(box.height - rest.height) < 0.01,
      "pressing and dragging never resize the glass");
    return box;
  };
  await page.mouse.down();
  await thumb.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  await unchangedSize();
  for (const dy of [-24, 24]) {
    await page.mouse.move(x, y + dy);
    const box = await unchangedSize();
    const pull = (box.y - rest.y) * Math.sign(dy);
    assert.ok(pull > 1 && pull <= 6 && Math.abs(box.x - rest.x) < 1);
    assert.equal(await state(), original, "vertical pulls preserve the value");
  }
  await page.mouse.move(rail.x - 20, y);
  const left = rail.x - (await unchangedSize()).x;
  await page.mouse.move(rail.x + rail.width + 20, y);
  const right = (await unchangedSize()).x + rest.width - rail.x - rail.width;
  assert.ok(left > 1 && left <= 6 && right > 1 && right <= 6, "both ends resist overtravel");
  await page.mouse.move(x, y - 24);
  await page.mouse.up();
  await thumb.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const settled = await unchangedSize();
  assert.ok(Math.abs(settled.y - rest.y) < 0.1 && Math.abs(settled.x - rest.x) < 1);
  assert.equal(await state(), original);
}

async function checkInsetSegmentDrag(page) {
  const track = page.locator('.kit-segments[data-surface="inset"]');
  const lens = track.locator(".track-lens");
  await track.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await track.locator("label").nth(1).hover();
  await lens.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const { x, y, width, height } = await track.boundingBox();
  const rest = await lens.boundingBox();
  await page.mouse.down();
  for (const side of [-1, 1]) {
    const left = side < 0;
    await page.mouse.move(left ? x - 24 : x + width + 24, y + height / 2 - side * 80);
    const box = await lens.boundingBox();
    const gap = left ? box.x - x : x + width - box.x - box.width;
    assert.ok(gap >= 3 && gap <= 5, "the lens stops inside the end of its recess");
    assert.ok(Math.abs(box.y - rest.y) < .1, "diagonal pulls keep the inset lens centered");
    assert.ok(await track.locator("input").nth(1).isChecked(), "dragging previews the selection");
  }
  await page.mouse.up();
  assert.ok(await track.locator("input").last().isChecked(), "release selects the nearest segment");
}

async function checkGlassHighlight(page) {
  const card = page.locator('[data-example-source="Panel"] .card-pane');
  const light = card.locator(":scope > .lg-highlight");
  await card.hover();
  assert.equal(await light.isVisible(), false, "reduced motion disables the pointer highlight");
  await page.mouse.move(1, 1);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  async function sample(x, y, pane = card) {
    await pane.hover({ position: { x, y } });
    const active = pane.locator(":scope > .lg-highlight[data-active]");
    await active.waitFor();
    return active.evaluate(async (el, { x, y }) => {
      await new Promise(requestAnimationFrame);
      const canvas = el.querySelector("canvas");
      const style = getComputedStyle(canvas);
      const [left, top = 0] = style.translate.split(" ").map(parseFloat);
      const { data, width } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
      const density = width / canvas.offsetWidth;
      const alpha = (u, v) => data[4 * (Math.floor((v - top) * density) * width + Math.floor((u - left) * density)) + 3];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] && (data[i] !== 255 || data[i + 1] !== 255 || data[i + 2] !== 255)) {
          throw new Error("Pointer light must be white in " + document.documentElement.dataset.theme + " mode");
        }
      }
      return {
        profile: getComputedStyle(el).getPropertyValue("--lg-profile").trim(),
        aligned: style.animationName === "none" && Math.abs(left + canvas.offsetWidth / 2 - x) < 2
          && Math.abs(top + canvas.offsetHeight / 2 - y) < 2,
        size: canvas.offsetWidth,
        peak: alpha(x, y),
        across: Array.from({ length: 36 }, (_, i) => alpha(x < 64 ? i + 0.5 : el.offsetWidth - i - 0.5, y)),
        down: Array.from({ length: 22 }, (_, i) => alpha(x, i + 0.5)),
      };
    }, { x, y });
  }
  const { width, height } = await card.boundingBox();
  const middle = Math.floor(height / 2);
  const face = await sample(144, middle);
  const top = await sample(144, 2);
  const side = await sample(2, middle);
  const right = await sample(width - 2, middle);
  const corner = await sample(10, 10);
  for (const point of [face, top, side, right, corner]) {
    assert.ok(point.aligned && point.peak > 0, "the reflection follows the pointer in pane coordinates");
    assert.equal(point.profile, "panel");
  }
  assert.ok(top.peak > face.peak * 1.5, "the bent edge catches more light than the center");
  for (let i = 0; i < 20; i++) {
    assert.ok(Math.abs(top.down[i] - side.across[i]) < 8, "the glint rotates with the normal");
    assert.ok(Math.abs(right.across[i] - side.across[i]) < 8, "opposite edges mirror the same curve");
  }
  function singlePeak(samples) {
    const peak = samples.indexOf(Math.max(...samples));
    // A single area source must not leave a dark stripe between the rim
    // and the reflected spot. Allow two alpha levels for rounding.
    return samples.every((value, i) => !i || (i <= peak
      ? value >= samples[i - 1] - 2 : value <= samples[i - 1] + 2));
  }
  assert.ok([top.down, side.across, right.across].every(singlePeak), "the rim and face form one reflection");
  assert.ok(singlePeak((await sample(28, middle)).across), "moving onto the face leaves no second rim peak");
  assert.ok(corner.peak > face.peak, "a curved corner catches light on both axes");
  await page.evaluate(() => document.documentElement.dataset.theme = "light");
  try {
    const onLight = await sample(2, middle);
    assert.deepEqual(onLight.across, side.across, "both themes use the same white light and intensity");
  } finally {
    await page.evaluate(() => document.documentElement.dataset.theme = "dark");
  }
  const size = face.size;
  await page.mouse.move(1, 1);
  await light.waitFor({ state: "hidden" });
  const button = page.locator('#actions [data-placement="inset"] .lg-btn').first();
  const inner = await sample(15, 22, button);
  assert.ok(inner.peak > 0 && singlePeak(inner.across), "a short button reflects a single light");
  const inset = button.locator(":scope > .lg-highlight[data-active]");
  await inset.waitFor();
  assert.equal(await inset.locator("canvas").evaluate(el => el.offsetWidth), size);
  assert.equal(await page.locator(".lg-highlight[data-active]").count(), 1, "inset buttons take over from the card");
  await page.mouse.down();
  try {
    assert.equal(await inset.isVisible(), false, "press hides the pointer highlight");
    assert.equal(await button.locator(":scope > .lg-overlay-bg").evaluate(el =>
      getComputedStyle(el, "::after").opacity), "0", "press clears the hover fill immediately");
  } finally {
    await page.mouse.move(1, 1);
    await page.mouse.up();
  }
  for (const placement of ["standalone", "inset"]) {
    const field = page.locator(`#forms [data-placement="${placement}"] .ui-field:has(select)`).first();
    const select = field.locator("select");
    await select.hover();
    const box = await field.locator(".select-glass").boundingBox();
    const glow = field.locator(".select-glass > .lg-highlight[data-active]");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await glow.waitFor();
    await select.hover();
    await glow.waitFor({ state: "detached" });
    for (const name of ["radio", "checkbox", "switch", "slider"]) {
      const sample = page.locator(`#${name} [data-placement="${placement}"]`);
      const surface = sample.locator(".choice-tile, .slide-thumb").first();
      await page.mouse.move(1, 1);
      await surface.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const rect = await surface.boundingBox();
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await surface.locator(":scope > .lg-highlight[data-active]").waitFor();
      assert.deepEqual(await surface.boundingBox(), rect, name + " highlights without moving");
      assert.equal(await surface.evaluate(el => getComputedStyle(el).scale), "none");
      if (placement === "inset" && (name === "radio" || name === "checkbox")) {
        for (const key of await sample.locator(".choice-key:has(:enabled)").all()) {
          await key.hover();
          const glow = key.locator(".lg-highlight[data-active]");
          await glow.waitFor();
          const empty = await key.locator('input[type="radio"]:not(:checked)').count();
          const target = key.locator(empty ? ".choice-tile" : ".choice-mark");
          assert.deepEqual(await glow.boundingBox(), await target.boundingBox(), name + " lights the visible surface");
          assert.ok(await glow.evaluate(el => {
            const content = el.parentElement.querySelector(".lg-content");
            return Number(getComputedStyle(el).zIndex) > Number(getComputedStyle(content).zIndex);
          }), name + " draws the highlight above the tinted glass");
        }
      }
      if (name === "switch" || name === "slider") await checkThumbPull(page, sample, surface, rect);
      await sample.locator("input:disabled").hover();
      assert.equal(await sample.locator(".lg-highlight[data-active]").count(), 0);
    }
  }
  await checkInsetSegmentDrag(page);
  assert.ok(await page.locator(".lg-highlight canvas").count() <= 2, "reuse the active and fading buffers");
  await page.emulateMedia({ reducedMotion: "reduce" });
}

async function checkButtonWells(page) {
  const card = page.locator("#actions .card-pane").first();
  await card.scrollIntoViewIfNeeded();
  await checkLens(card);
  // Scrolling a card into view can start a sampling switch after the first paint.
  const filter = async () => {
    const graph = await page.waitForFunction(el => {
      const id = /#(cliff-lens-[\w-]+)/.exec(getComputedStyle(el, "::before").backdropFilter)?.[1];
      return id && document.getElementById(id).innerHTML;
    }, await card.elementHandle());
    return graph.jsonValue();
  };
  const original = await filter();
  assert.ok(!original.includes("feFuncA"), "the card has no per-button displacement layers");

  for (const button of await card.locator(".lg-btn.lg-inset").all()) {
    const state = () => button.evaluate(el => {
      const frost = el.querySelector(".lg-frost");
      const tint = el.querySelector(".lg-overlay-bg");
      return [getComputedStyle(frost).opacity, getComputedStyle(tint, "::after").opacity,
        getComputedStyle(frost, "::after").opacity, getComputedStyle(tint).backgroundColor];
    });
    const [, , , fill] = await state();
    const brand = await button.evaluate(el => el.classList.contains("lg-btn-brand"));
    if (brand) {
      const [r, g, b] = fill.match(/\d+/g).map(Number);
      assert.ok(g > r && g > b, "brand buttons retain a green fill");
    }
    assert.ok(await button.evaluate(el => {
      const frost = getComputedStyle(el.querySelector(".lg-frost"));
      const fill = el.classList.contains("lg-btn-brand")
        ? getComputedStyle(el.querySelector(".lg-overlay-bg")).backgroundColor : frost.backgroundColor;
      const alpha = Number(fill.match(/rgba\(.+, ([\d.]+)\)/)?.[1]);
      return alpha > 0 && alpha < 1 && frost.borderTopWidth === "0px"
        && frost.boxShadow.includes("inset") && getComputedStyle(el).scale === "none"
        && [...el.children].every(layer => getComputedStyle(layer).backdropFilter === "none");
    }), "recessed buttons use translucent fills and inner shadows without a border or backdrop filter");
    assert.deepEqual(await state(), ["1", "0", "0", fill]);
    await button.hover();
    assert.deepEqual(await state(), ["0", "1", "0", fill]);
    await page.mouse.down();
    assert.deepEqual(await state(), ["1", "0", "1", fill], "press deepens the recess without a tint");
    assert.equal(await button.locator(".btn__label").evaluate(el => getComputedStyle(el).translate), "none",
      "reduced motion keeps the label still");
    await page.mouse.move(1, 1);
    await page.mouse.up();
    assert.deepEqual(await state(), ["1", "0", "0", fill]);
  }
  assert.equal(await filter(), original, "button interaction leaves the card filter unchanged");
  const standaloneDisabled = page.locator("#actions .lens-glass.lg-btn:has(.btn:disabled)");
  assert.equal(await standaloneDisabled.count(), 2);
  for (const button of await standaloneDisabled.all()) {
    assert.ok(await button.evaluate(el => {
      const grain = getComputedStyle(el.querySelector(".lg-frost"), "::before");
      const tint = getComputedStyle(el.querySelector(".lg-overlay-bg"));
      return grain.backgroundImage.includes("feTurbulence") && Number(grain.opacity) < 0.1
        && tint.backdropFilter.includes("blur(");
    }), "standalone disabled buttons diffuse the background with subtle grain");
  }

  const insetDisabled = page.locator("#actions .lg-inset.lg-btn:has(.btn:disabled)");
  assert.equal(await insetDisabled.count(), 2);
  for (const button of await insetDisabled.all()) {
    assert.ok(await button.evaluate(el => {
      const frost = el.querySelector(".lg-frost");
      const rim = getComputedStyle(frost);
      const tint = getComputedStyle(el.querySelector(".lg-overlay-bg"));
      return rim.borderTopWidth === "1px" && rim.boxShadow === "none"
        && rim.backgroundColor === "rgba(0, 0, 0, 0)" && tint.backgroundColor === "rgba(0, 0, 0, 0)"
        && tint.backdropFilter === "none" && getComputedStyle(frost, "::before").backgroundImage === "none"
        && el.querySelector(".btn").disabled;
    }), "inset disabled buttons have an etched outline and a clear center");
  }
  assert.ok(await page.evaluate(() => {
    const input = document.querySelector('#forms [data-placement="standalone"] input:disabled');
    const field = input.closest(".ui-field-glass");
    const button = document.querySelector("#actions .lens-glass.lg-btn:has(.btn:disabled)");
    const frost = pane => getComputedStyle(pane.querySelector(":scope > .lg-frost"), "::before");
    const tint = pane => getComputedStyle(pane.querySelector(":scope > .lg-overlay-bg"));
    return frost(field).backgroundImage === frost(button).backgroundImage
      && frost(field).opacity === frost(button).opacity
      && tint(field).backgroundColor === tint(button).backgroundColor
      && tint(field).backdropFilter === tint(button).backdropFilter;
  }), "standalone disabled fields and buttons share the frosted finish");
  assert.ok(await page.evaluate(() => {
    const input = getComputedStyle(document.querySelector('#forms [data-placement="inset"] input:disabled'));
    const button = getComputedStyle(document.querySelector("#actions .lg-inset.lg-btn:has(.btn:disabled) > .lg-frost"));
    return ["backgroundColor", "boxShadow", "borderTopColor", "borderBottomColor", "borderTopWidth"]
      .every(prop => input[prop] === button[prop]);
  }), "inset disabled fields and buttons share the etched outline");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const action = page.locator("#actions .lg-inset .btn:has(.ico)[data-tone=brand]");
  await action.hover();
  const measure = () => action.evaluate(el => {
    const top = node => node.getBoundingClientRect().top;
    const label = el.querySelector(".btn__label");
    return [top(el), top(label), top(el.querySelector(".ico"))];
  });
  const rest = await measure();
  // Freeze in the browser. The 120 ms press can finish before the next
  // Playwright round trip on a busy renderer.
  const label = await action.locator(".btn__label").elementHandle();
  const halfway = async change => {
    await label.evaluate(el => {
      el.addEventListener("transitionrun", function freeze(event) {
        if (event.target !== el || event.propertyName !== "translate") return;
        el.removeEventListener("transitionrun", freeze);
        el.getAnimations().find(a => a.transitionProperty === "translate")?.pause();
      });
    });
    await change();
    await page.waitForFunction(el => el.getAnimations().some(a =>
      a.transitionProperty === "translate" && a.playState === "paused"), label);
    return label.evaluate(el => {
      const motion = el.getAnimations().find(a => a.transitionProperty === "translate");
      motion.currentTime = motion.effect.getTiming().duration / 2;
      const y = el.getBoundingClientRect().top;
      motion.finish();
      return y;
    });
  };
  const middle = await halfway(() => page.mouse.down());
  const down = await measure();
  assert.deepEqual(down.map((n, i) => n - rest[i]), [0, 1.5, 1.5], "only the icon and text sink");
  assert.ok(rest[1] < middle && middle < down[1]);
  const returning = await halfway(async () => {
    await page.mouse.move(1, 1);
    await page.mouse.up();
  });
  assert.ok(returning < down[1]);
  assert.deepEqual(await measure(), rest);
  await page.emulateMedia({ reducedMotion: "reduce" });
}

async function checkPlacements(page) {
  for (const placement of ["standalone", "inset"]) {
    const buttons = page.locator(`#actions [data-placement="${placement}"]`);
    assert.deepEqual(await buttons.locator(".button-sizes .btn").evaluateAll(nodes => nodes.map(el =>
      [el.dataset.size, el.dataset.tone, el.offsetHeight])),
      [["md", "neutral", 44], ["md", "brand", 44], ["lg", "neutral", 48], ["lg", "brand", 48]]);
    const icon = buttons.locator(".btn[data-icon-only]:enabled");
    assert.ok(await icon.getAttribute("aria-label"));
    assert.ok(await icon.evaluate(el => el.offsetWidth === el.offsetHeight));
    for (const disabled of await buttons.locator(".btn:disabled").all()) {
      assert.ok(await disabled.isVisible());
    }
  }
  const directions = page.locator("#navigation .tab-directions nav");
  assert.ok(await page.locator("#navigation .tab-directions [role=note]").isVisible());
  const links = ["#actions", "#navigation", "#cards"];
  assert.deepEqual(await directions.evaluateAll(navs => navs.map(nav =>
    [...nav.querySelectorAll("a")].map(a => a.getAttribute("href")))), [links, links]);
  assert.deepEqual(await page.locator("#patterns [data-example-source]").evaluateAll(nodes =>
    nodes.map(el => el.dataset.exampleSource)),
    ["BlogTools", "Docs", "Copy", "Command", "Post", "Sdk", "Cta", "ExampleFile", "Shell", "Outline"]);
  const standalone = page.locator(".ref-example:has(.ref-restriction)");
  assert.deepEqual(await standalone.evaluateAll(groups => groups.map(group => group.dataset.exampleSource)),
    ["Tabs", "Menu", "Breadcrumbs", "Pager", "Trigger", "Panel", "BlogTools", "Docs", "Sdk"]);
  const warning = (await page.locator("html").getAttribute("lang")).startsWith("zh")
    ? "禁止卡片嵌套" : "Do not nest in cards";
  for (const example of await standalone.all()) {
    assert.equal(await example.locator("[data-placement]").count(), 1);
    assert.ok(await example.locator('[data-placement="standalone"] .ref-sample').isVisible());
    assert.equal(await example.locator(".ref-restriction").innerText(), warning);
    assert.ok(await example.locator(".ref-restriction .ico").isVisible());
    assert.equal(await example.locator(".ref-demo .lg-inset, .ref-demo .lens-glass .lens-glass").count(), 0);
  }
  const pairs = await page.locator(".ref-placements").evaluateAll(groups => groups.map(group => {
    const samples = [...group.querySelectorAll(".ref-sample")];
    const placements = samples.map(sample => {
      const placement = getComputedStyle(sample).getPropertyValue("--control-placement").trim();
      const controls = [...sample.querySelectorAll("[data-glass-control]")];
      return {
        placement,
        count: controls.length,
        shared: controls.every(control =>
          control.matches(control.parentElement.closest(".lens-glass") ? ".lg-inset" : ".lens-glass")),
      };
    });
    return { name: group.closest("[data-example-source]").dataset.exampleSource, placements };
  }));
  assert.equal(pairs.length, 23);
  const standalonePanes = { Form: 3, Select: 1, Search: 1, Card: 4, Command: 1, Numbers: 2, Password: 1, Progress: 3, Stars: 5 };
  for (const { name, placements: pair } of pairs) {
    assert.deepEqual(pair.map(item => item.placement), ["standalone", "inset"]);
    const wells = { Switches: 3, Sliders: 2, Range: 1 };
    assert.equal(pair[0].count - pair[1].count, (standalonePanes[name] ?? 0) - (wells[name] ?? 0), name + " panes");
    assert.ok(pair.every(item => item.shared));
  }
  const nav = page.locator("#navigation");
  await checkMenuModes(page, true);
  const dialog = page.locator("[data-search-dialog][open]");
  await nav.locator("[data-search-open]").click();
  await dialog.waitFor();
  await page.keyboard.press("Escape");
  for (const placement of ["standalone", "inset"]) {
    const sample = page.locator(`[data-example-source="Search"] [data-placement="${placement}"]`);
    const search = sample.locator("[data-search-input]");
    const searchSize = () => sample.locator(".search-field").evaluate(el => {
      const { width, height } = el.getBoundingClientRect();
      return { width, height };
    });
    const emptySize = await searchSize();
    await search.fill("CLIFF");
    const clearSurface = sample.locator(".search-clear-glass.lg-inset");
    assert.ok(await clearSurface.isVisible());
    assert.equal(await clearSurface.evaluate(el => el.classList.contains("lg-btn")), placement === "standalone",
      "the clear button uses a recess only on a standalone search field");
    assert.ok(await clearSurface.evaluate(el => {
      const button = el.getBoundingClientRect();
      const field = el.closest(".search-field").getBoundingClientRect();
      const top = button.top - field.top;
      const bottom = field.bottom - button.bottom;
      const right = field.right - button.right;
      return Math.abs(top - bottom) < 0.25 && Math.abs(top - right) < 0.25;
    }), "the clear button has equal top, bottom, and right gaps");
    assert.deepEqual(await searchSize(), emptySize, "the clear button does not resize the search field");
    await search.press("Enter");
    assert.equal(await dialog.locator("[data-search-input]").inputValue(), "CLIFF");
    await dialog.locator("[data-search-clear]").click();
    assert.equal(await search.inputValue(), "CLIFF");
    await page.keyboard.press("Escape");
    await sample.locator("[data-search-clear]").click();
    assert.equal(await search.inputValue(), "");
    assert.ok(await sample.locator(".search-clear-glass").isHidden());
    assert.deepEqual(await searchSize(), emptySize, "clearing preserves the search field size");
  }
}

async function checkCursorEdges(page) {
  const result = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const light = document.documentElement.dataset.theme === "light";
    const urls = new Set();
    const failures = [];
    for (const img of document.querySelectorAll("#cursors img")) {
      const state = img.closest("[data-cursor]").dataset.cursor;
      const url = light ? img.src.replace("/cursors/", "/cursors/light/") : img.src;
      const registered = getComputedStyle(document.documentElement).getPropertyValue("--cursor-" + state);
      if (!registered.includes(new URL(url).pathname)) failures.push(state);
      const preview = img.closest(".ref-cursor").querySelector(".ref-cursor-preview");
      if (!getComputedStyle(img).content.includes(url) ||
        (preview && !getComputedStyle(preview).cursor.includes(url))) failures.push(url);
      urls.add(url);
    }
    for (const url of urls) {
      const icon = new Image();
      icon.src = url;
      await icon.decode();
      const { width, height } = icon;
      context.clearRect(0, 0, width, height);
      context.drawImage(icon, 0, 0);
      const rgba = context.getImageData(0, 0, width, height).data;
      const alpha = rgba.filter((_, i) => i % 4 === 3);
      const translucent = alpha.some(a => a > 0 && a < 255);
      if (!alpha.includes(255) || !alpha.includes(0) || translucent === light) failures.push(url);
    }
    return { count: urls.size, failures };
  });
  assert.equal(result.count, 34);
  assert.deepEqual(result.failures, [], "only dark cursors have translucent edges");

  const disabled = page.locator(":is(#actions, #forms) :is(button, input, select, textarea):disabled");
  const preview = page.locator('[data-cursor="not-allowed"] .ref-cursor-preview');
  const cursor = await preview.evaluate(el => getComputedStyle(el).cursor);
  assert.match(cursor, /\/cursors\/(?:light\/)?not-allowed\.svg"\) 12 12/);
  assert.ok(await disabled.evaluateAll((controls, cursor) => controls.length > 0 && controls.every(el => {
    const host = el.closest("label, .lg-btn");
    return [el, host].every(node => node && getComputedStyle(node).cursor === cursor &&
      getComputedStyle(node).pointerEvents !== "none");
  }), cursor), "disabled controls and labels use the catalog's not-allowed cursor");
}

async function checkChoiceFinishes(page) {
  const result = await page.locator("#forms").evaluate(forms => {
    const finish = pane => {
      const frost = pane.querySelector(":scope > .lg-frost");
      const rim = getComputedStyle(frost);
      const tint = getComputedStyle(pane.querySelector(":scope > .lg-overlay-bg"));
      const grain = getComputedStyle(frost, "::before");
      const top = rim.borderTopWidth === "0px" ? "none" : rim.borderTop;
      const bottom = rim.borderBottomWidth === "0px" ? "none" : rim.borderBottom;
      return [rim.backgroundColor, rim.boxShadow, top, bottom,
        tint.backgroundColor, tint.backdropFilter, grain.backgroundImage, grain.opacity].join("|");
    };
    const disabled = [...forms.querySelectorAll(":is(.choice-key, .ui-slide) > :disabled ~ [data-glass-control]")];
    const matching = disabled.every(pane => {
      const placement = pane.closest("[data-placement]").dataset.placement;
      const button = document.querySelector(`#actions [data-placement="${placement}"] .lg-btn:has(.btn:disabled)`);
      return finish(pane) === finish(button);
    });
    const tool = document.querySelector("#actions .lg-btn:has(.btn[data-size=md])");
    const reference = getComputedStyle(tool);
    const ratio = parseFloat(reference.borderTopLeftRadius) / tool.offsetHeight;
    const rectangles = [...forms.querySelectorAll(".choice-tile, .choice-mark, .slide-thumb, .slide-well, .slide-rail")]
      .filter(el => el.offsetHeight > 1)
      .every(el => {
        const style = getComputedStyle(el);
        const radius = parseFloat(style.borderTopLeftRadius);
        return style.cornerShape === reference.cornerShape && radius < el.offsetHeight / 2 &&
          Math.abs(radius - el.offsetHeight * ratio) < 0.01;
      });
    const line = forms.querySelector('[data-recessed][data-slide-kind="range"] > :enabled ~ .slide-rail');
    const flat = [getComputedStyle(line), getComputedStyle(line, "::before")]
      .every(style => style.backgroundImage === "none" && style.boxShadow === "none");
    const acrylic = ["switch", "range"].every(kind => {
      const selector = `[data-placement="standalone"] [data-slide-kind="${kind}"]`;
      const rail = forms.querySelector(selector + " > :disabled ~ .slide-rail");
      const active = forms.querySelector(selector + " > :enabled ~ .slide-rail");
      const style = getComputedStyle(rail);
      return style.background === getComputedStyle(active).background &&
        style.boxShadow === getComputedStyle(active).boxShadow &&
        style.backdropFilter === "none" && getComputedStyle(rail, "::after").content === "none" &&
        (kind !== "range" || parseFloat(getComputedStyle(rail, "::before").width) > 0);
    });
    const brand = document.querySelector("#actions .lg-btn-brand > .lg-overlay-bg");
    const filter = getComputedStyle(brand).backdropFilter;
    const choices = [...forms.querySelectorAll(".choice-key")].every(key => {
      const input = key.querySelector("input");
      const tile = key.querySelector(".choice-tile");
      const mark = key.querySelector(".choice-mark");
      const radio = input.type === "radio";
      if (tile.matches(".lens-glass")) {
        if (mark || key.querySelectorAll("[data-glass-root]").length !== 1) return false;
        const frame = getComputedStyle(key, "::before");
        if (radio) {
          const fill = input.disabled ? "rgb(136, 136, 136)" : "rgba(0, 0, 0, 0)";
          if (frame.borderTopStyle !== "solid" || frame.backgroundColor !== fill ||
            frame.boxShadow !== "none" || frame.backdropFilter !== "none" || tile.offsetWidth >= key.offsetWidth ||
            getComputedStyle(tile).opacity !== (input.checked ? "1" : "0")) return false;
        } else if (tile.offsetWidth !== key.offsetWidth || frame.content !== "none") return false;
      } else if (!mark || mark.childElementCount || mark.offsetWidth >= key.offsetWidth ||
        getComputedStyle(mark).opacity !== (radio && !input.checked ? "0" : "1")) return false;
      const style = getComputedStyle(mark ?? tile.querySelector(".lg-overlay-bg"));
      if (input.disabled) return !style.backdropFilter.includes("#cliff-green-");
      if (!input.checked) return style.backdropFilter === "none";
      return style.opacity === "1" && style.backgroundColor === "rgba(0, 0, 0, 0)" &&
        style.backdropFilter === filter && filter.includes("#cliff-green-" + document.documentElement.dataset.theme);
    });
    return { count: disabled.length, matching, rectangles, flat, acrylic, choices };
  });
  assert.deepEqual(result, { count: 10, matching: true, rectangles: true, flat: true, acrylic: true, choices: true });
}

async function checkForm(page, form) {
  assert.equal(await form.locator(".ui-field:not(:has(select)) .select-glass").count(), 0);
  assert.equal(await form.locator("select[data-select-field] + .select-glass").count(), 1);
  const field = form.locator("select");
  await field.click();
  const custom = await field.evaluate(el => getComputedStyle(el).appearance === "base-select");
  const track = field.locator(".select-picker-options[data-recess-visible]");
  if (custom) {
    await track.waitFor({ state: "visible" });
    assert.ok(await field.evaluate(el => {
      const glass = getComputedStyle(el, "::picker(select)");
      return glass.backdropFilter.includes("#cliff-lens-panel") &&
        glass.positionTryOrder === "normal" &&
        !el.querySelector("[data-glass-root]");
    }), "the native picker uses the shared glass without mounting another pane");
  }
  await page.keyboard.press("ArrowDown");
  if (custom) {
    assert.ok(await track.evaluate(el => {
      const active = el.querySelector("option:focus");
      if (!active) return false;
      const offset = active.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - el.clientTop;
      return Math.abs(parseFloat(el.style.getPropertyValue("--menu-recess-y")) - offset) < 1;
    }), "the recess follows the keyboard-focused option");
  }
  await page.keyboard.press("Enter");
  assert.equal(await field.inputValue(), "translated");
  const languages = form.locator('input[type="radio"]');
  await languages.first().press("ArrowRight");
  assert.ok(await languages.nth(1).isChecked());
  assert.ok(!await languages.first().isChecked());
  assert.ok(await languages.last().isDisabled());
  const boxes = form.locator('input[type="checkbox"]:not([role="switch"])');
  await boxes.nth(1).click();
  assert.ok(await boxes.first().isChecked() && await boxes.nth(1).isChecked());
  assert.ok(await boxes.last().isDisabled());
  // The next theme's recess check needs an enabled, unchecked sample.
  await boxes.nth(1).uncheck();

  const switches = form.locator('[role="switch"]');
  assert.ok(await switches.last().isDisabled());
  const toggle = switches.first();
  await toggle.press("Space");
  assert.ok(!await toggle.isChecked());
  await toggle.evaluate(el => el.addEventListener("change", () => el.dataset.changes = String(Number(el.dataset.changes ?? 0) + 1)));
  const drag = async (input, fraction) => {
    await input.scrollIntoViewIfNeeded();
    const thumb = input.locator("..").locator(".slide-thumb");
    const { x, y, width, height } = await thumb.boundingBox();
    const rail = await input.boundingBox();
    const target = rail.x + width / 2 + (rail.width - width) * fraction;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(target, y + height / 2, { steps: 5 });
    const position = await thumb.boundingBox();
    assert.ok(Math.abs(position.x + width / 2 - target) < 3, "glass follows the pointer");
    await page.mouse.up();
  };
  await drag(toggle, 0.75);
  assert.ok(await toggle.isChecked());
  await drag(toggle, 0.65);
  assert.ok(await toggle.isChecked());
  await drag(toggle, 0);
  assert.ok(!await toggle.isChecked());
  assert.equal(await toggle.getAttribute("data-changes"), "2");
  await toggle.click();
  assert.ok(await toggle.isChecked());

  const slider = form.locator('input[type="range"]:enabled');
  await drag(slider, 0.25);
  assert.ok(Math.abs(Number(await slider.inputValue()) - 25) <= 1);
  await slider.press("End");
  assert.equal(await slider.inputValue(), "100");
  await slider.press("Home");
  assert.equal(await slider.inputValue(), "0");
  assert.ok(await form.locator('input[type="range"]').last().isDisabled());
  const area = form.locator("textarea");
  await area.scrollIntoViewIfNeeded();
  const grip = form.locator(".textarea-resizer[data-resize-ready]");
  assert.match(await grip.evaluate(el => getComputedStyle(el).cursor), /\/cursors\/(?:light\/)?resize\.svg/);
  const rect = await area.boundingBox();
  await page.mouse.move(rect.x + rect.width - 8, rect.y + rect.height - 8);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width - 8, rect.y + rect.height + 30, { steps: 5 });
  await page.mouse.up();
  const resized = await area.boundingBox();
  assert.ok(resized.height > rect.height, "the resize grip is draggable");
  assert.equal(resized.width, rect.width, "the resize grip only changes height");
}

try {
  // Astro builds the development index lazily. Check it separately from the dialog.
  const index = await fetch(base + "/pagefind/pagefind-entry.json", { signal: AbortSignal.timeout(300_000) });
  assert.ok(index.ok, "Pagefind index returned HTTP " + index.status);
  assert.ok((await index.json()).languages, "Pagefind index includes language metadata");
  for (const route of ["/ui/", "/en/ui/"]) {
    const page = await browser.newPage({ locale: pathLocale(route), reducedMotion: "reduce" });
    page.setDefaultTimeout(8000);
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => {
      navigator.clipboard.writeText = async text => { window.copied = text; };
    });
    assert.equal((await page.goto(base + route + "?t=dark", { waitUntil: "networkidle", timeout: 30000 })).status(), 200);
    await page.evaluate(() => document.fonts.ready);
    const cdp = await page.context().newCDPSession(page);
    if (route === "/ui/") {
      // Check the glyphs the first visit actually painted, before warming the cache.
      const faces = await page.evaluate(async () =>
        (await document.fonts.load('16px "Smiley Sans"', "控件规范")).map(face => face.status));
      assert.deepEqual(faces, ["loaded"]);
      await cdp.send("DOM.enable");
      await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument");
      const { nodeIds } = await cdp.send("DOM.querySelectorAll", {
        nodeId: root.nodeId, selector: ".compare-controls label, .ref-layers dd",
      });
      assert.ok(nodeIds.length > 0);
      for (const nodeId of nodeIds) {
        const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
        assert.deepEqual(fonts.map(font => font.postScriptName), ["SmileySans-Oblique"],
          "Chinese UI labels should use the original Smiley Sans throughout.");
      }
      await cdp.send("CSS.disable");
      await cdp.send("DOM.disable");
    }
    // The dev toolbar has its own headings and can cover the mobile outline button.
    await page.addStyleTag({ content: "astro-dev-toolbar { display: none !important; }" });
    assert.equal(await page.locator(":light(h1)").count(), 1);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth), "none");
    assert.equal(await page.locator(".kit-split > div").first().evaluate(el =>
      getComputedStyle(el, "::-webkit-scrollbar").width), "0px");
    assert.equal(await page.locator(".lens-glass .lens-glass").count(), 0);
    assert.deepEqual(await page.locator(".ref-group").evaluateAll(groups => groups.map(el => el.id)),
      ["actions", "navigation", "forms", "cards", "reading", "notifications",
        "inputs", "pickers", "structure", "overlays", "display-kit", "variants",
        "patterns", "tokens", "type", "cursors", "optics"]);
    if (route === "/ui/") await checkCursorEdges(page);
    await checkStandaloneGlass(page);
    await checkPopupGlass(page);
    await checkRecesses(page);
    await checkGlassHighlight(page);
    await checkPlacements(page);
    await checkLensClearance(page);
    await checkTabEdgeDrops(page);
    await checkButtonWells(page);
    await checkChoiceFinishes(page);
    await checkFeedback(page);
    await checkMarkdown(page);
    await checkSpecimens(page);
    const metaSize = page.locator(".ref-size").filter({ hasText: "--fs-meta" }).locator("output");
    await metaSize.filter({ hasText: /^15\.00px$/ }).waitFor();
    const override = await page.addStyleTag({ content: ":root { --fs-meta: 1rem; }" });
    await metaSize.filter({ hasText: /^16\.00px$/ }).waitFor();
    await override.evaluate(style => style.remove());
    await metaSize.filter({ hasText: /^15\.00px$/ }).waitFor();
    const ranges = await page.locator(".ref-size small:not(:empty)").allTextContents();
    assert.deepEqual(ranges, ["40–72px", "32–40px", "32–40px", "24–30px"]);
    await checkCalloutEdges(page);
    await checkComparison(page);
    const examples = await page.locator("[data-example-source]").all();
    assert.ok(examples.length >= 16);
    for (const example of examples) {
      const name = await example.getAttribute("data-example-source");
      const locale = await example.getAttribute("data-markdown");
      const file = locale ? `${locale}/${name}.mdx` : `${name}.astro`;
      const source = await readFile(new URL(`../src/dev/examples/${file}`, import.meta.url), "utf8");
      const snippet = await example.locator(":scope > details pre code").textContent();
      assert.equal(snippet, source.trim().replaceAll("\r", ""), name + " shows the rendered example's source");
    }
    const first = examples[0].locator("details");
    await first.locator("summary").click();
    await first.locator(".code-copy").click();
    assert.equal(await page.evaluate(() => window.copied), await first.locator("code").textContent());
    await first.locator("summary").click();
    const tile = page.locator(".ref-icons button").first();
    assert.equal(await tile.locator(".copy-done").count(), 0);
    await tile.locator("code").click();
    await tile.locator(".copy-done").waitFor();
    assert.ok(await tile.locator(".copy-idle").isHidden());
    assert.match(await page.evaluate(() => window.copied), /^<Icon name="\w+" \/>$/);
    await page.locator("[data-theme-toggle]:visible").click();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
    await checkPopupGlass(page);
    await checkLightWellGlass(page);
    await checkLightDialog(page);
    if (route === "/ui/") await checkCursorEdges(page);
    await checkStandaloneGlass(page);
    await checkRecesses(page);
    await checkReadingPanes(page);
    await checkChoiceFinishes(page);
    await checkPolishedGlass(page);
    await page.locator(".ref-optics [data-search-open]").click();
    await page.locator("dialog[open] [data-search-input]").fill("CLIFF");
    await page.locator("#search-results a").first().waitFor({ timeout: 30000 });
    await page.keyboard.press("Escape");
    await page.locator("[data-search-dialog]").waitFor({ state: "hidden" });
    await page.locator('[data-example-source="ExampleFile"] a[download]').waitFor();
    for (const width of [1440, 1354, 1120, 900, 820, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      // The track's ResizeObserver measures the new row before the next paint.
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
      const offCenter = await page.locator(".ref-standalone .ref-sample > :visible").evaluateAll(controls =>
        controls.filter(control => {
          const sample = control.parentElement.getBoundingClientRect();
          const box = control.getBoundingClientRect();
          return Math.abs(box.left + box.right - sample.left - sample.right) > 2;
        }).map(control => control.className));
      assert.deepEqual(offCenter, [], route + " standalone controls centered at " + width);
      assert.ok(await page.locator(".tab-directions .chapter-tabs a").evaluateAll(links =>
        links.every(link => {
          const style = getComputedStyle(link);
          return parseFloat(style.paddingLeft) >= 20 && parseFloat(style.paddingRight) >= 20 &&
            link.scrollWidth <= link.clientWidth + 1 && link.offsetHeight === 44;
        })), route + " tab labels clear the refracting edges at " + width);
      const tags = await page.locator(".ref-sample .tag-filter").evaluateAll(rails => rails.map(rail => {
        const rows = new Map();
        for (const item of rail.querySelectorAll("a")) rows.set(item.offsetTop, (rows.get(item.offsetTop) ?? 0) + 1);
        return [...rows.values()];
      }));
      assert.ok(tags.flat().every(count => count > 1), route + " isolated tag at " + width + " " + JSON.stringify(tags));
      if (width === 1354 || width === 390) await checkHorizontalLenses(page);
      if (width === 320) await checkMenuModes(page, false);
      assert.ok(await page.locator("#reading .ref-demo :is(.prose-code, .file-tree):visible").evaluateAll(panes =>
        panes.some(pane => pane.querySelector("[data-terminal]")) && panes.every(pane => {
          const lens = getComputedStyle(pane, "::before");
          return lens.opacity === "1" && lens.backdropFilter.includes("#cliff-lens-panel");
        })), route + " terminal commands, regular code, and file trees share the full lens at " + width);
      assert.equal(await page.locator('[data-example-source="Prose"] .ref-demo .prose-scrollbar:visible').count(), 2,
        route + " shows both horizontal scrollbars at " + width);
      const heading = Math.min(40, Math.max(32, width * 0.029));
      assert.equal(await page.locator('.ref-size output[data-size="heading"]').textContent(), heading.toFixed(2) + "px");
      assert.ok((await page.locator(".ref-size output").allTextContents()).every(size => /^\d+\.\d{2}px$/.test(size)));
      const nav = await page.locator(".head-nav .nav-tab:visible").evaluateAll(links => links.map(link => ({
        size: parseFloat(getComputedStyle(link).fontSize),
        fits: link.scrollWidth <= link.clientWidth + 1 && link.scrollHeight <= link.clientHeight + 1,
      })));
      assert.equal(nav.length, 3);
      assert.equal(await page.locator(".mobile-more:visible").count(), width <= 600 ? 1 : 0);
      assert.equal(await page.locator(".mobile-nav :is([commandfor], [data-search-open])").count(), 0);
      assert.ok(nav.every(link => link.size === 16 && link.fits), route + " navigation at " + width);
      for (const selector of [
        ".docs-nav-title", ".docs-nav-link", ".toc-title", ".toc-item a", ".drawer-heading",
        ".ref-caption code", ".ref-example summary", ".docs-search-kbd", ".post-meta", ".tag-list",
      ]) {
        const size = await page.locator(selector).first().evaluate(el => getComputedStyle(el).fontSize);
        assert.equal(size, "15px", route + " " + selector + " at " + width);
      }
      for (const selector of ["body", "#actions .btn", ".ui-field input", ".search-field input"]) {
        const size = await page.locator(selector).first().evaluate(el => getComputedStyle(el).fontSize);
        assert.equal(size, "16px", route + " " + selector + " at " + width);
      }
      const spills = await page.locator(".ref-demo, .ref-caption, .ref-title, .ref-radii, .compare-controls").evaluateAll(
        els => els.filter(el => el.scrollWidth > el.clientWidth + 15).map(el => el.parentElement.dataset.exampleSource));
      assert.deepEqual(spills, [], route + " at " + width);
    }
    for (const [id, x, end] of [["docs-navigation", 16, 156], ["docs-outline", 304, 164]]) {
      await page.mouse.move(x, 300);
      await page.mouse.down();
      await page.mouse.move(end, 300, { steps: 5 });
      await page.mouse.up();
      await page.locator(`#${id}[open] nav`).first().waitFor();
      await page.keyboard.press("Escape");
    }
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await page.waitForFunction(() => [...document.querySelectorAll(".lens-glass")].every(pane =>
      getComputedStyle(pane, "::before").backdropFilter === "none" &&
      getComputedStyle(pane.querySelector(".lg-overlay-bg")).backdropFilter === "none"));
    assert.ok(await page.locator(".compare-fallback").isVisible());
    assert.ok(await page.locator(".choice-key :enabled:checked + .choice-tile :is(.choice-mark, .lg-overlay-bg)")
      .evaluateAll(layers => layers.length > 0 && layers.every(layer => getComputedStyle(layer).backdropFilter === "none")));
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "forced-colors", value: "active" }],
    });
    assert.equal(await page.locator("#checkbox input").first().evaluate(el => getComputedStyle(el).opacity), "1");
    assert.ok(await page.locator(".lens-glass").evaluateAll(panes =>
      panes.every(el => getComputedStyle(el, "::before").backdropFilter === "none")));
    await cdp.send("Emulation.setEmulatedMedia", { features: [] });
    await checkLens(page.locator(".ref-optics .lens-glass"));
    await checkChoiceFinishes(page);
    await page.close();
  }
  // Check the live lens at fractional and high pixel densities.
  for (const [width, dpr] of [[1015, 1.25], [1035, 2]]) {
    const page = await browser.newPage({
      locale: "zh-CN", viewport: { width, height: 1020 }, deviceScaleFactor: dpr, reducedMotion: "reduce",
    });
    await page.goto(base + "/ui/?t=dark", { waitUntil: "networkidle" });
    await checkCalloutEdges(page);
    const section = page.locator("#optics");
    await section.scrollIntoViewIfNeeded();
    await section.locator('[data-glass-after] .tool').waitFor();
    await section.locator('[value="grid"]').check();
    await section.locator('[type="range"]').fill("-6");
    await checkBentGrid(section);
    // The magnifier clips everything except the top right of the pane.
    await section.locator('[name="zoom"]').check();
    await checkBentGrid(section, [1]);
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("UI reference: ok");
} finally {
  await browser.close();
}
