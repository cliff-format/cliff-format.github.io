// Check horizontal overflow and footer geometry across viewports.
import { chromium } from "./browser.mjs";

const browser = await chromium.launch({ channel: "msedge", headless: true });
const widths = [390, 768, 1024, 1280, 1440, 1920];
const rows = [];
for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4174}/?t=dark&static=1`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const row = await page.evaluate(() => {
    const footer = document.querySelector("footer");
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth,
      footerHeight: Math.round(footer.getBoundingClientRect().height),
      footerLeft: Math.round(footer.querySelector(".wrap").getBoundingClientRect().left),
    };
  });
  rows.push({ width, ...row, errors });
  await page.close();
}
console.log(JSON.stringify(rows, null, 1));
await browser.close();
