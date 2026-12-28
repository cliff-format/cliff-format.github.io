// Run with the local dev server. Keep the SVG, viewport and optical fields fixed.
import { chromium, median } from "./browser.mjs";
import sharp from "sharp";

const base = `http://127.0.0.1:${process.env.PORT ?? 4321}`;
const browser = await chromium.launch({ channel: "msedge", headless: true });
const clip = { x: 87, y: 56, width: 288, height: 112 };
const shifts = [-37, -16, 0, 12, 34];

async function sample(page, shift) {
  await page.locator(".art").evaluate((el, x) => el.style.transform = `translateX(${x}px)`, shift);
  return sharp(await page.screenshot({ clip })).resize(clip.width, clip.height).removeAlpha().raw().toBuffer();
}

async function animate(page, frames) {
  return page.evaluate(async count => {
    const art = document.querySelector(".art");
    const start = await new Promise(requestAnimationFrame);
    let end;
    for (let i = 0; i < count; i++) {
      art.style.transform = `translateX(${i % 48 - 24}px)`;
      end = await new Promise(requestAnimationFrame);
    }
    return (end - start) / count;
  }, frames);
}

try {
  const ui = await browser.newPage({ reducedMotion: "reduce" });
  await ui.goto(base + "/ui/?t=dark", { waitUntil: "networkidle", timeout: 60000 });
  const { art, filter, motion, live, raw, gaussian } = await ui.evaluate(() => ({
    art: document.querySelector("[data-glass-after] .compare-art svg").outerHTML,
    filter: document.querySelector("#cliff-lens-panel").outerHTML,
    raw: document.querySelector("#cliff-raw-panel").outerHTML,
    motion: document.querySelector("#cliff-motion-panel").outerHTML,
    live: document.querySelector("#cliff-live-panel").outerHTML,
    gaussian: document.querySelector("#cliff-aa-panel").outerHTML,
  }));
  await ui.close();
  const scene = async (dpr, post = "", rays = filter) => {
    const page = await browser.newPage({ viewport: { width: 462, height: 304 }, deviceScaleFactor: dpr });
    await page.setContent(`<style>
      body { margin:0; overflow:hidden; }
      .art { position:absolute; inset:0 -96px; background:linear-gradient(115deg,#063931,#132132 56%,#32286a); }
      .art svg { width:100%; height:100%; }
      .glass { position:absolute; left:87px; top:56px; width:288px; height:112px; backdrop-filter:url(#cliff-lens-panel); }
      </style><svg width="0" height="0"><defs>${rays}${post}</defs></svg><div class="art">${art}</div><div class="glass"></div>`);
    return page;
  };
  // Render the same ray maps at 6× without either reconstruction or tap offsets.
  const reference = await scene(6, "", raw.replace("cliff-raw-panel", "cliff-lens-panel"));
  const targets = [];
  for (const x of shifts) targets.push(await sample(reference, x));
  await reference.close();

  const page = await scene(1, gaussian);
  const setPasses = (enabled, source = filter) => page.evaluate(({ filter, enabled }) => {
    const copy = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${filter}</svg>`, "image/svg+xml");
    document.querySelector("filter").innerHTML = copy.querySelector("filter").innerHTML;
    document.querySelector(".glass").style.backdropFilter = "url(#cliff-lens-panel)" +
      (enabled ? " url(#cliff-aa-panel)" : "");
  }, { filter: source, enabled });

  // Compare horizontal second differences along the nearly horizontal
  // lines. This measures staircase error separately from overall sharpness.
  const difference = (rgb, i) => rgb[i - 3] - 2 * rgb[i] + rgb[i + 3];
  const modes = [["still", filter], ["moving", motion], ["live", live]];
  for (const [mode, source] of modes) {
    for (const enabled of [false, true]) await measure(mode, source, enabled);
  }
  async function measure(mode, source, enabled) {
    await setPasses(enabled, source);
    let total = 0, edge = 0, steps = 0, samples = 0;
    for (const [j, shift] of shifts.entries()) {
      const image = await sample(page, shift);
      for (let i = 0; i < image.length; i++) {
        const x = Math.floor(i / 3) % clip.width, y = Math.floor(i / (3 * clip.width));
        const squared = (image[i] - targets[j][i]) ** 2;
        total += squared;
        if (x >= 82 && x < 210 && y >= 76 && y < 110) {
          edge += squared;
          steps += (difference(image, i) - difference(targets[j], i)) ** 2;
          samples++;
        }
      }
    }
    console.log({ mode, enabled, rmse: Math.sqrt(total / (shifts.length * targets[0].length)),
      lowerRim: Math.sqrt(edge / samples), stepError: Math.sqrt(steps / samples) });
  }
  for (const [label, source] of modes) {
    const runs = [[], []];
    for (const mode of [0, 1, 1, 0, 1, 0, 0, 1, 0, 1]) {
      await setPasses(Boolean(mode), source);
      await animate(page, 12);
      runs[mode].push(await animate(page, 72));
    }
    console.log(label, "median frame interval (ms), without and with Gaussian rim",
      runs.map(median));
  }
} finally {
  await browser.close();
}
