// Check rendered backdrops that static contrast checkers cannot resolve.
import assert from "node:assert/strict";
import sharp from "sharp";
import { chromium } from "./browser.mjs";

const base = "http://127.0.0.1:" + (process.env.PORT ?? 4321);
const browser = await chromium.launch({ channel: "msedge", headless: true });

function luminance(channels) {
  const [r, g, b] = channels.map(value => value / 255)
    .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}

function contrast([r, g, b, alpha], bg) {
  const a = luminance([r, g, b].map((c, i) => bg[i] + (c - bg[i]) * alpha / 255));
  const bgl = luminance(bg);
  return (Math.max(a, bgl) + .05) / (Math.min(a, bgl) + .05);
}

// The glyphs are transparent in this screenshot. Keep the real layers,
// shadows, SVG filters, code backgrounds and currentColor decorations.
function samples(scope) {
  const ctx = document.createElement("canvas").getContext("2d");
  const rgba = color => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data);
  };
  const result = [];
  const add = (label, box, color, min) => {
    const { x, y, width, height } = box;
    if (x < 0 || y < 80 || x + width > innerWidth || y + height > innerHeight || !width || !height) return;
    const ink = rgba(color);
    if (ink[3]) result.push({ label, x, y, width, height, ink, min });
  };
  const range = document.createRange();
  for (const el of scope.querySelectorAll("*")) {
    if (!(el instanceof HTMLElement) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
        el.closest(":disabled, [aria-disabled=true], [aria-hidden=true], .sr-only, .visually-hidden, button.disabled")) continue;
    const css = getComputedStyle(el);
    if (el.matches("input:not([type]), input[type=text], input[type=search], input[type=number], textarea")) {
      const box = el.getBoundingClientRect();
      const text = el.value || el.placeholder;
      if (!text) continue;
      const area = { x: box.x + 20, y: box.y + 12, width: Math.min(box.width - 60, 105), height: 20 };
      add(text, area, el.value ? css.color : getComputedStyle(el, "::placeholder").color, 4.5);
      if (el.matches(":focus-visible")) {
        const field = el.closest(".ui-field-glass, .search-field-glass, .search-field") ?? el;
        const focus = getComputedStyle(field);
        if (focus.outlineStyle === "none" || parseFloat(focus.outlineWidth) < 2) throw new Error("Missing focus ring");
        const rect = field.getBoundingClientRect();
        add("keyboard focus", { x: rect.x - 10, y: rect.y + 12, width: 3, height: 16 }, focus.outlineColor, 3);
      }
    }
    if (el.matches("select, option, textarea")) continue;
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) {
        // Clip long lines to the visible part of a scrolling table or code block.
        const clip = el.closest("[data-prose-scroll]")?.getBoundingClientRect();
        const x = Math.max(box.left, clip?.left ?? 0);
        const width = Math.min(box.right, clip?.right ?? innerWidth) - x;
        if (width > 0) add(node.textContent.trim().slice(0, 32),
          { x, y: box.y, width, height: box.height }, css.color, parseFloat(css.fontSize) >= 24 ? 3 : 4.5);
      }
    }
  }
  return result;
}

async function check(theme) {
  const page = await browser.newPage({ locale: "zh-CN", viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await page.goto(base + "/ui/?static=1&t=" + theme);
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: `
    astro-dev-toolbar { display: none !important }
    .ref-example *, .ref-example ::placeholder {
      -webkit-text-fill-color: transparent !important;
      text-shadow: none !important;
      caret-color: transparent !important;
    }` });
  const failures = [];
  let minimum = Infinity;
  let count = 0;
  for (const name of ["Actions", "Form", "Checkboxes", "Sliders", "Search", "Status", "Prose",
    "Segments", "Numbers", "Pages", "People", "ButtonSets", "Validation"]) {
    const example = page.locator('[data-example-source="' + name + '"]');
    await example.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    if (name === "Form") await example.locator(".ui-field input:enabled").first().focus();
    if (name === "Search") await example.locator('[data-placement="inset"] input').first().focus();
    const items = await example.evaluate(samples);
    if (name === "Form" || name === "Search") assert.ok(items.some(item => item.label === "keyboard focus"));
    const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (const item of items) {
      let ratio = Infinity;
      for (const dx of [.15, .35, .5, .65, .85]) {
        for (const dy of [.3, .5, .7]) {
          const i = 3 * (Math.floor(item.y + dy * item.height) * info.width + Math.floor(item.x + dx * item.width));
          ratio = Math.min(ratio, contrast(item.ink, Array.from(data.subarray(i, i + 3))));
        }
      }
      if (ratio < item.min) failures.push({ name, ...item, ratio });
      if (item.min === 4.5) minimum = Math.min(minimum, ratio);
      count++;
    }
  }
  await page.close();
  console.log(theme, count, "regions, lowest normal text ratio", minimum.toFixed(2));
  assert.ok(count > 90, "expected visible controls and text");
  return failures.map(({ name, label, ink, ratio, x, y }) =>
    [theme, name, label, ink.join(","), ratio.toFixed(2), Math.round(x), Math.round(y)].join(" "));
}

try {
  const failures = [...await check("dark"), ...await check("light")];
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
