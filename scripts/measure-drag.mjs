// Run against the dev server with motion enabled and a fixed pointer path.
import assert from "node:assert/strict";
import { chromium } from "./browser.mjs";

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1360, height: 920 }, reducedMotion: "no-preference" });
const steps = 27;

async function measureFrames(action, duration = 0) {
  const sample = await page.evaluateHandle(() => {
    const track = document.querySelector(".text-track");
    const positions = new Set();
    const times = [];
    const tick = now => {
      times.push(now);
      positions.add(new DOMMatrix(getComputedStyle(track).transform).m41);
      frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      return { times, positions: positions.size };
    };
  });
  await action();
  if (duration) await page.waitForTimeout(duration);
  const { times, positions } = await sample.evaluate(stop => stop());
  await sample.dispose();
  const gaps = times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b);
  assert.ok(gaps.length, "no animation frames");
  assert.ok(positions > times.length / 2, "the background must keep moving during interaction");
  const percentile = q => +gaps[Math.floor(gaps.length * q)].toFixed(1);
  return { frameP50ms: percentile(0.5), frameP95ms: percentile(0.95), longestMs: +gaps.at(-1).toFixed(1) };
}

async function measure(section) {
  const input = page.locator(`#${section} input[type=range]:enabled`).first();
  await input.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForTimeout(500);
  await input.evaluate(el => {
    el.valueAsNumber = Number(el.min) + (el.max - el.min) * 0.2;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const rail = await input.boundingBox();
  const thumb = await input.locator("..").locator(".slide-thumb").boundingBox();
  const x = t => rail.x + thumb.width / 2 + (rail.width - thumb.width) * t;
  const y = rail.y + rail.height / 2;
  await page.mouse.move(x(0.2), y);
  await page.waitForTimeout(500);
  await page.mouse.down();
  const press = performance.now();
  await page.mouse.move(x(0.26), y + 1);
  const firstMoveMs = Math.round(performance.now() - press);
  await page.mouse.move(x(0.29), y);
  let elapsed;
  const frames = await measureFrames(async () => {
    const start = performance.now();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x(0.29 + 0.54 * Math.sin(Math.PI * i / steps)), y + 4 * Math.sin(i * 0.45));
    }
    elapsed = performance.now() - start;
  });
  assert.ok(await input.evaluate(el => el.parentElement.hasAttribute("data-dragging")), "Drag did not start");
  await page.mouse.up();
  return { section, firstMoveMs, ...frames, msPerMove: +(elapsed / steps).toFixed(1) };
}

try {
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4321}/ui/?t=dark`, { waitUntil: "networkidle", timeout: 90000 });
  await page.addStyleTag({ content: "astro-dev-toolbar{display:none!important}" });
  const trigger = page.locator("#navigation .roomy .ui-dropdown");
  const menu = page.locator("#language-roomy");
  await trigger.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForTimeout(650);
  for (let i = 0; i < Number(process.env.RUNS ?? 3); i++) {
    const opening = await measureFrames(() => trigger.hover(), 460);
    await menu.waitFor({ state: "visible" });
    const slide = await measureFrames(() => menu.locator("a").last().hover(), 370);
    console.log(i ? "Repeat" : "First open", { opening, slide });
    await page.mouse.move(1, 1);
    await menu.waitFor({ state: "hidden" });
    await page.waitForTimeout(500);
  }
  for (let i = 0; i < Number(process.env.RUNS ?? 3); i++) {
    for (const section of ["optics", "forms"]) console.log(i + 1, await measure(section));
  }
} finally {
  await browser.close();
}
