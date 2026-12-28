// Run against the production preview after Pagefind has built the index.
import assert from "node:assert/strict";
import { chromium } from "./browser.mjs";
import { LOCALES, LOCALE_PREFIX } from "../src/lib/locales.ts";

const origin = "http://127.0.0.1:" + (process.env.PORT ?? 4173);
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const locale of LOCALES) {
    const prefix = LOCALE_PREFIX[locale] ? "/" + LOCALE_PREFIX[locale] : "";
    const page = await browser.newPage({ locale, reducedMotion: "reduce" });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const route = "/docs/javascript/api/core/parse/";
    await page.goto(origin + prefix + route);
    assert.equal(await page.locator("html").getAttribute("lang"), locale);
    assert.equal(await page.locator("html").getAttribute("dir"), locale === "ar" ? "rtl" : "ltr");
    assert.equal(await page.locator("#lang-menu a[lang]").count(), LOCALES.length);
    for (const code of LOCALES) {
      const path = LOCALE_PREFIX[code] ? "/" + LOCALE_PREFIX[code] : "";
      const link = page.locator('#lang-menu a[lang="' + code + '"]');
      assert.equal(await link.evaluate(a => a.pathname), path + route);
    }
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 1, locale + " API page overflow at " + width + ": " + overflow);
      const tabs = await page.locator(".code-group > .kit-segments").first().evaluate(track => ({
        fits: track.offsetWidth <= track.parentElement.clientWidth + 1,
        wrapped: [...track.querySelectorAll("label span")].some(span => {
          const style = getComputedStyle(span);
          const height = span.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
          return height > parseFloat(style.lineHeight) + 1;
        }),
      }));
      assert.ok(tabs.fits, locale + " code tabs overflow at " + width);
      if (width === 1440) assert.ok(!tabs.wrapped, locale + " desktop code tabs wrap");
    }
    const purpose = await page.locator("[data-api-purpose]").innerText();
    assert.ok(await page.locator("pre span").count() > 0, locale + " highlighted code");
    const plain = await browser.newPage({ locale, javaScriptEnabled: false });
    await plain.goto(origin + prefix + route);
    assert.ok((await plain.locator("article").innerText()).includes(purpose), locale + " static description");
    assert.ok(await plain.locator("pre").first().isVisible(), locale + " static example");
    await plain.close();
    await page.keyboard.press("Control+k");
    await page.locator("#site-search input").fill("parse");
    const results = page.locator("[data-search-results] a");
    await results.first().waitFor();
    const paths = await results.evaluateAll(links => links.map(link => link.pathname));
    assert.ok(paths.every(path => path.startsWith(prefix + "/docs/javascript/")), locale + " search scope");
    await page.goto(origin + prefix + "/docs/1.1/getting-started/");
    assert.equal(await page.locator("article").count(), 1);
    assert.equal(await page.locator("article .code-group .prose-code").count(), 3, locale + " install commands");
    await page.goto(origin + prefix + "/docs/1.0/javascript/api/core/");
    const symbol = page.locator('article a[href="' + prefix + '/docs/1.0/javascript/api/core/parse/"]').first();
    await symbol.click();
    await page.waitForURL(origin + prefix + "/docs/1.0/javascript/api/core/parse/");
    assert.ok(await page.locator("[data-api-purpose]").isVisible());
    assert.deepEqual(errors, [], locale);
    await page.close();
    console.log(locale, "language switcher, layout, static content and search ok");
  }
} finally {
  await browser.close();
}
