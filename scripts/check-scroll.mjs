// Exercise each pinned stage at its actual scroll coordinates in both directions.
import assert from "node:assert/strict";
import sharp from "sharp";
import { chromium } from "./browser.mjs";

const origin = "http://127.0.0.1:" + (process.env.PORT ?? 4173);
const browser = await chromium.launch({channel:"msedge"});
const failures = [];
try {
  for (const [width,height] of [[1440,900],[390,844],[320,650]]) {
    const page = await browser.newPage({
      viewport:{width,height}, locale:"zh-CN", hasTouch:width<600, isMobile:width<600,
    });
    page.on("pageerror", e => failures.push(e.message));
    await page.goto(origin + "/#top");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForSelector(".demo-stage[data-step]");
    const stages = page.locator(".demo-track");
    assert.equal(await stages.count(), 9);
    const compare = page.locator("#compare");
    const pane = compare.locator(".card-pane").first();
    await pane.and(page.locator("[data-glass-offscreen]")).waitFor({ state: "visible" });
    assert.equal(await pane.evaluate(el => getComputedStyle(el, "::before").content), "none",
      "suspend the distant filter while keeping the panel visible");
    for (const track of await stages.all()) {
      const id = await track.getAttribute("id");
      const n = Number(await track.getAttribute("data-steps"));
      for (let step=0; step<2*n-1; step++) {
        const index = Math.min(step, 2*n-2-step);
        const state = await track.evaluate(async (track, index) => {
          const stage = track.firstElementChild;
          const top = parseFloat(getComputedStyle(stage).top);
          const distance = track.offsetHeight - stage.offsetHeight;
          const delta = track.getBoundingClientRect().top - top;
          scrollBy({top:delta+distance*(index+.5)/Number(track.dataset.steps),behavior:"instant"});
          for(let frame=0;frame<16;frame++) {
            await new Promise(requestAnimationFrame);
            if (frame>=2 && Number(stage.dataset.step)===index) break;
          }
          const controls = [...stage.querySelectorAll("input, details, .step")];
          const selected = controls.findIndex(c => c.matches(":checked, [open], [data-current]"));
          const bar = stage.querySelector(".kit-segments");
          const rect = bar?.getBoundingClientRect();
          return {
            selected, distance, drift:Math.abs(stage.getBoundingClientRect().top-top),
            visible: !rect || (rect.top>=66 && rect.bottom<=innerHeight-(innerWidth<=600?80:0)),
          };
        },index);
        if (state.distance<=0 || state.drift>2 || state.selected!==index || !state.visible) {
          failures.push({width,id,index,state});
        }
      }
    }
    // The two chapters share an edge, but neither owns the gap between pins.
    for (const [id, delta, expected] of [
      ["inbox",-24,["inbox"]], ["inbox",96,[]], ["checks",-24,[]],
      ["checks",24,["checks"]], ["checks",-24,[]], ["inbox",-24,["inbox"]],
    ]) {
      await page.locator("#"+id).evaluate((track,delta) => {
        const stage = track.firstElementChild;
        const end = track.id==="inbox" ? track.offsetHeight-stage.offsetHeight : 0;
        const top = track.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top);
        scrollBy({top:top+end+delta,behavior:"instant"});
      },delta);
      await page.waitForFunction(ids => [...document.querySelectorAll(".demo-progress")].every(meter =>
        Number(getComputedStyle(meter).opacity) === Number(ids.includes(meter.closest(".demo-track").id))
      ), expected, {timeout:2500});
    }
    await compare.evaluate(track=>track.scrollIntoView({behavior:"instant"}));
    const radio = compare.locator("input").last();
    await radio.check();
    await page.waitForTimeout(480);
    assert.ok(await pane.evaluate(el => {
      const lens = getComputedStyle(el, "::before");
      return lens.content !== "none" && lens.backdropFilter.includes("#cliff-live-panel");
    }), "restore the panel lens before it scrolls into view");
    assert.ok(await radio.isChecked());
    assert.ok(await compare.locator('[data-panel="xlf"]').isVisible());
    if (width >= 390) {
      // Sample the same point in each segment while the last one is half full.
      const meter = compare.locator(".demo-progress");
      const points = await meter.evaluate(el => [...el.children].map(part => {
        const rect = part.getBoundingClientRect();
        return Math.round(rect.left - el.getBoundingClientRect().left + rect.width / 4);
      }));
      const {data,info} = await sharp(await meter.screenshot()).removeAlpha().raw().toBuffer({resolveWithObject:true});
      const blues = points.map(x => data[(Math.floor(info.height/2)*info.width+x)*info.channels+2]);
      assert.ok(blues.every((blue,i) => !i || blue > blues[i-1]), "continuous gradient: " + blues);
    }
    const sizes = await compare.locator(".kit-segments").evaluate(bar => {
      const lens = bar.querySelector(".track-lens").getBoundingClientRect();
      const label = bar.querySelector("label:has(:checked)").getBoundingClientRect();
      const pads = [...bar.querySelectorAll("label")].map(label=>{
        const range = document.createRange();
        range.selectNodeContents(label.querySelector("span"));
        return (label.getBoundingClientRect().width - range.getBoundingClientRect().width)/2;
      });
      return {pads, lip:(lens.height-bar.offsetHeight)/2, extra:lens.width-label.width};
    });
    assert.ok(sizes.pads.every(p=>p>=19.5), JSON.stringify(sizes));
    assert.ok(Math.abs(sizes.extra-4)<1 && sizes.lip===(width<=600?8:10),JSON.stringify(sizes));
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector(".demo-stage")).position!=="sticky");
    await compare.locator("input").first().check();
    assert.ok(await compare.locator('[data-panel="cliff"]').isVisible());
    await page.close();
  }
  assert.deepEqual(failures,[]);
  console.log("Scroll stages, progress fades and gradient, reverse scrolling, manual selection, tab geometry and reduced motion passed.");
} finally {
  await browser.close();
}
