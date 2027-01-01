// Run against an Astro production preview. Start a fresh browser for each sample.
import assert from "node:assert/strict";
import { chromium } from "./browser.mjs";

const port = process.env.PORT ?? 4173;
const runs = Number(process.env.RUNS ?? 3);
const phone = process.env.MOBILE === "1";
const display = phone
  ? { viewport: { width: 400, height: 690 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }
  : { viewport: { width: 1920, height: 1006 } };

for (let run = 1; run <= runs; run++) {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage({ locale: "zh-CN", ...display });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => {
      // Read the clock without forcing style or layout in the measured frames.
      let clock, previous;
      const frames = [];
      function sample(stamp) {
        clock ??= document.querySelector("[data-film]")?.getAnimations().find(a => a.id === "film-clock");
        const time = Number(clock?.currentTime);
        if (time > 0) {
          // Include a late first frame, but keep startup separate from playback.
          previous ??= stamp - time;
          frames.push({ time, gap: stamp - previous });
          previous = stamp;
          if (time >= 12000) {
            window.filmFrames = frames;
            return;
          }
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await page.goto(`http://127.0.0.1:${port}/?t=dark`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.filmFrames, undefined, { polling: 250 });
    assert.deepEqual(errors, []);
    const frames = await page.evaluate(() => window.filmFrames);
    console.log(`Run ${run} first frame: ${frames[0].gap.toFixed(1)} ms after playback started`);
    for (const [shot, start, end] of [["opening", 0, 4000], ["devices", 4000, 8000], ["Git", 8000, 12000]]) {
      const samples = frames.filter(f => f.time >= start && f.time < end).sort((a, b) => a.gap - b.gap);
      assert.ok(samples.length, "Missing animation frames in " + shot);
      const p95 = samples[Math.ceil(samples.length * .95) - 1];
      const peak = samples.at(-1);
      console.log(`Run ${run} ${shot}: p95 ${p95.gap.toFixed(1)} ms, max ${peak.gap.toFixed(1)} ms at ${(peak.time / 1000).toFixed(2)} s`);
    }
  } finally {
    await browser.close();
  }
}
