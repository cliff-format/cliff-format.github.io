import assert from "node:assert/strict";
import sharp from "sharp";
import { chromium } from "./browser.mjs";
import { pathLocale } from "../src/lib/locales.ts";

// A clipped backdrop can render black even when the green filter is active.
async function checkRatingColors(group, score) {
  const count = await group.locator("label").count();
  const { data, info } = await sharp(await group.screenshot()).removeAlpha().raw().toBuffer({resolveWithObject:true});
  for (let i = 0; i < count; i++) {
    const x = Math.floor(info.width * (i + .5) / count);
    const start = (Math.floor(info.height / 2) * info.width + x) * 3;
    const [r,g,b] = data.subarray(start, start + 3);
    assert.equal(g > Math.max(r,b) + 30, i < score, "rating star " + (i + 1));
  }
}

const browser = await chromium.launch({ channel:"msedge", headless:true });
const base = "http://127.0.0.1:" + (process.env.PORT ?? 4321);
const errors = [];
try {
  for (const [width, path, theme] of [[1360,"/ui/","dark"], [360,"/en/ui/","light"]]) {
    const mobile = width < 600;
    const page = await browser.newPage({
      locale: pathLocale(path), viewport: { width, height: 920 }, reducedMotion: "reduce", hasTouch: mobile,
    });
    page.setDefaultTimeout(12000);
    page.on("pageerror", err => errors.push(err.message));
    await page.goto(base + path + "?t=" + theme + "#inputs", {waitUntil:"networkidle",timeout:60000});
    await page.addStyleTag({content:"astro-dev-toolbar {display:none!important}"});
    const el = selector => page.locator(selector);
    const press = async target => mobile ? target.tap() : target.click();
    const click = async selector => press(el(selector));
    const sample = name => el('[data-example-source="'+name+'"] .ref-demo');
    const drag = async (target, dx) => {
      await target.scrollIntoViewIfNeeded();
      const box = await target.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y, {steps:4});
      await page.mouse.up();
    };
    assert.equal(await el(".lens-glass .lens-glass").count(),0);
    assert.equal(await el('[data-surface=inset] [data-surface=inset]').count(),0);
    assert.equal(await el(".ref-cursor:not(:has(.ref-cursor-pane.lens-glass))").count(),0);
    assert.equal(await el(".kit-accordion > .lens-glass").count(),3);
    assert.equal(await el(".kit-pages > .lens-glass").count(),3);
    const tree = sample("Tree").locator(".kit-tree");
    assert.equal(await tree.locator(".vertical-track").count(),2);
    assert.equal(await tree.locator("summary .tree-branch.lens-glass").count(),2);
    assert.deepEqual(await tree.locator(".tree-count").allTextContents(),["3","2"]);
    assert.equal(await el(".pager-limit [aria-disabled=true]").count(),2);
    assert.equal(await el(".pager-limit :is(a,button)").count(),0);
    assert.equal(await el(".kit-color .slide-thumb").count(),3);
    assert.ok(await el(".color-point").evaluate(n=>n.offsetWidth === n.offsetHeight && n.offsetWidth > 0));
    assert.ok(await sample("Placeholder").locator(".skeleton-bar").evaluateAll(bars=>bars.length === 6 &&
      bars.every(bar=>Math.abs(parseFloat(getComputedStyle(bar).borderRadius) - bar.offsetHeight * 20/44) < .01)));
    assert.equal(await el(".kit-calendar .calendar-today.lg-inset").count(),2);
    assert.equal(await sample("Stars").locator(".star-glass.lens-glass").count(),5);
    assert.equal(await sample("Stars").locator(".star-well").count(),5);
    assert.ok(await el("#checkbox :checked + .choice-tile").evaluateAll(tiles =>
      tiles.length === 2 && tiles.every(tile => getComputedStyle(tile,"::after").content === "none")));
    assert.equal(await el(".ref-example").count(),73);
    const spills = await el(".ref-demo,.ref-caption,.ref-title").evaluateAll(items =>
      items.filter(n=>n.scrollWidth>n.clientWidth+15).map(n=>n.parentElement.dataset.exampleSource));
    assert.deepEqual(spills,[]);
    for (const section of ["inputs","pickers","structure","overlays","display-kit","variants"]) {
      assert.ok(await el("#"+section+" .ref-example").count());
    }
    for (const side of ["standalone","inset"]) {
      const control = selector => el('#inputs [data-placement="'+side+'"] '+selector);
      const action = side === "inset" ? ".lg-well-action" : ".lg-btn.lg-inset";
      assert.equal(await control(".kit-number "+action).count(),2);
      assert.equal(await control(".kit-password "+action+" .password-eye").count(),1);
      if (!mobile) {
        const segments = control(".kit-segments");
        await segments.locator("label").first().hover();
        assert.ok(await segments.locator("label").first().evaluate(n=>n.hasAttribute("data-lens-handle")));
        assert.ok(await segments.locator("input").nth(1).isChecked());
        await page.mouse.move(0,0);
        assert.ok(await segments.locator("label").nth(1).evaluate(n=>n.hasAttribute("data-lens-handle")));
      }
      await press(control(".kit-segments label").last());
      assert.ok(await control(".kit-segments input").last().isChecked());
      if (!mobile) {
        const group = control(".kit-segments");
        const options = group.locator("label");
        const distance = (await options.first().boundingBox()).x - (await options.last().boundingBox()).x;
        await drag(options.last(),distance);
        assert.ok(await group.locator("input").first().isChecked());
        await drag(control(".kit-thumb").first(),42);
        assert.ok(Number(await control(".kit-range input").first().inputValue()) > 25);
      }
      await press(control('[data-delta="1"]'));
      assert.equal(await control(".kit-number input").last().inputValue(),"3");
      await press(control(".kit-password button"));
      assert.equal(await control(".kit-password input").getAttribute("type"),"text");
      await press(control(".kit-password button"));
      await control(".kit-range input").first().press("End");
      assert.equal(await control(".kit-range output").innerText(),"80 – 80");
      await control(".kit-range input").first().press("Home");
      await press(control(".kit-rating label").nth(1));
      assert.ok(await control(".kit-rating input").nth(1).isChecked());
      await checkRatingColors(control(".kit-rating"),2);
      if (side === "inset") {
        assert.deepEqual(await control(".star-well").evaluateAll(stars=>stars.map(star=>
          [star,star.parentElement].every(n=>getComputedStyle(n).filter === "none"))),[true,true,false,false,false]);
      }
    }
    await el(".kit-file input").setInputFiles({name:"test.cliff",mimeType:"text/plain",buffer:Buffer.from("CLIFF 1.2")});
    assert.equal(await el(".kit-file output").innerText(),"test.cliff");
    await click(".kit-file button");
    assert.equal(await el(".kit-file output").textContent(),"");
    const combo = el(".kit-combo [role=combobox]");
    await combo.fill("eng");
    await combo.press("ArrowDown");
    await el(".kit-combo .kit-options[data-recess-visible]").waitFor();
    await combo.press("Enter");
    assert.equal(await combo.inputValue(),"English");
    await press(combo);
    await press(el(".kit-combo:not([data-multiple]) [data-value]").first());
    assert.equal(await combo.inputValue(),await el(".kit-combo:not([data-multiple]) [data-value]").first().getAttribute("data-value"));
    await click(".kit-combo[data-multiple] button[popovertarget]");
    const multi = el(".kit-options[aria-multiselectable]");
    assert.equal(await multi.getAttribute("data-menu-recess"),null);
    assert.ok(await multi.locator("[aria-selected=true]").evaluateAll(([a,b]) =>
      !!getComputedStyle(a).getPropertyValue("--below") && !!getComputedStyle(b).getPropertyValue("--above")));
    await click(".kit-combo[data-multiple] [data-value=CSV]");
    assert.equal(await el(".kit-combo input[type=hidden]:enabled").count(),3);
    await page.keyboard.press("Escape");
    console.log(width,"inputs passed");
    await click(".kit-date button[popovertarget]");
    await click('.kit-date [data-month="1"]');
    await click('.kit-date [data-date="2027-01-04"]');
    assert.equal(await el(".kit-date input").inputValue(),"2027-01-04");
    await click(".kit-time button[popovertarget]");
    if (!mobile) {
      const minutes = el(".kit-wheel").last();
      const thumb = await minutes.locator(".clock-lens").boundingBox();
      const x = thumb.x + thumb.width / 2, y = thumb.y + thumb.height / 2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x,y+thumb.height*2,{steps:4});
      await page.waitForFunction(() => Number(document.querySelector('[data-part="1"][data-preview]')?.value) > 33);
      await page.mouse.up();
      assert.ok(await minutes.evaluate(wheel => {
        const selected = wheel.querySelector("[aria-pressed=true]");
        return Number(selected.value)>33 && Math.abs(selected.getBoundingClientRect().top -
          wheel.querySelector(".clock-lens").getBoundingClientRect().top)<2;
      }));
    }
    await click('.kit-time [data-part="0"][value="15"]');
    await click('.kit-time [data-part="1"][value="45"]');
    await click(".kit-time button[data-dismiss]");
    assert.equal(await el(".kit-time input").inputValue(),"15:45");
    const day = sample("Calendar").locator(".kit-days [tabindex='0']");
    await day.press("ArrowRight");
    await day.press("Enter");
    assert.equal(await day.getAttribute("aria-pressed"),"true");
    await el(".kit-color-value input").fill("#FF0000");
    await el(".kit-color > .ui-slide > input").fill("120");
    assert.equal(await el(".kit-color-value input").inputValue(),"#00FF00");
    console.log(width,"pickers passed");
    await press(el(".kit-pages button").last());
    assert.equal(await el(".page-example output").innerText(),"04 / 12");
    for (const side of ["standalone", "inset"]) {
      const steps = el(`[data-example-source="Workflow"] [data-placement="${side}"] .kit-steps`);
      assert.equal(await steps.locator(".step-marker.lens-glass").count(), side === "standalone" ? 3 : 0);
      const choices = steps.locator("button");
      assert.equal(await choices.nth(1).getAttribute("aria-current"), "step");
      await press(choices.last());
      assert.equal(await choices.last().getAttribute("aria-current"),"step");
      assert.ok(await choices.evaluateAll(buttons => buttons.every((button, index) => {
        const marker = button.firstElementChild;
        const visible = marker.querySelector(button.hasAttribute("data-complete") ? ".ico" : ".step-number");
        const box = marker.getBoundingClientRect();
        const icon = visible.getBoundingClientRect();
        const line = getComputedStyle(button, "::before");
        return Math.abs(icon.x + icon.width / 2 - box.x - box.width / 2) < 0.1 &&
          Math.abs(icon.y + icon.height / 2 - box.y - box.height / 2) < 0.1 &&
          (!index || parseFloat(line.top) + parseFloat(line.height) / 2 === box.height / 2);
      })), "step icons, numbers and connectors share the marker center");
    }
    const branch = tree.locator("summary").last();
    await press(branch);
    assert.equal(await tree.locator("details[open]").count(),1);
    await branch.press("ArrowDown");
    assert.ok(await tree.locator('a[href="#pickers"]').evaluate(n=>n === document.activeElement));
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowRight");
    assert.equal(await tree.locator("details[open]").count(),2);
    await page.keyboard.press("ArrowRight");
    assert.ok(await tree.locator("a").first().evaluate(n=>n === document.activeElement));
    if (!mobile) {
      const last = tree.locator("a").last();
      await last.hover();
      assert.ok(await last.evaluate(n=>{
        const lens = n.closest(".vertical-track").querySelector(".track-lens");
        return n.hasAttribute("data-lens-handle") &&
          Math.abs(lens.getBoundingClientRect().top - n.getBoundingClientRect().top) < 1;
      }));
    }
    await press(el(".kit-accordion summary").nth(1));
    assert.equal(await el(".kit-accordion details[open]").count(),1);
    const divider = el(".kit-split [role=separator]");
    await divider.press("ArrowRight");
    assert.equal(await divider.getAttribute("aria-valuenow"),"45");
    if (!mobile) {
      await divider.hover();
      const cursor = await divider.evaluate(el => getComputedStyle(el).cursor);
      assert.match(cursor, /\/cursors\/col-resize\.svg"\) 12 12/);
      const box = await divider.boundingBox();
      await page.mouse.down();
      await page.mouse.move(box.x + 120, box.y + box.height / 2);
      assert.equal(await page.evaluate(() => getComputedStyle(document.body).cursor), cursor);
      await page.mouse.up();
      assert.ok(Number(await divider.getAttribute("aria-valuenow")) > 45);
      assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).cursor), cursor);
      assert.match(await el(".color-plane").evaluate(n=>getComputedStyle(n).cursor), /\/cursors\/crosshair\.svg/);
    }
    await click('[popovertarget="file-info"]');
    await click("#file-info [data-dismiss]");
    const menu = el(".kit-context [popovertarget]");
    if (mobile) await menu.tap();
    else await menu.click({button:"right"});
    if (!mobile) {
      await el(".kit-context [data-dismiss]").last().hover();
      await el(".kit-context [data-recess-visible]").waitFor();
    }
    await press(el(".kit-context [data-dismiss]").first());
    assert.equal(await el(".context-example output").innerText(),mobile?"Source":"原文");
    for (const side of ["left","right"]) {
      await click('[commandfor="drawer-'+side+'"][command=show-modal]');
      await click('#drawer-'+side+' [command=close]');
    }
    for (const side of ["standalone","inset"]) {
      const tags = sample("People").locator('[data-placement="'+side+'"]');
      await press(tags.locator(".kit-tag button"));
      assert.ok(await tags.locator(".kit-tag").last().isHidden());
      await press(tags.locator(".restore-tag"));
      assert.ok(await tags.locator(".kit-tag").last().isVisible());
    }
    const required = el("#input-examples input[required]");
    await required.fill("changed");
    await click('[commandfor="reset-example"][command=show-modal]');
    await click('#reset-example [value=confirm]');
    assert.equal(await required.inputValue(),"");
    await press(el(".kit-group button").first());
    assert.equal(await el(".kit-group button").first().getAttribute("aria-pressed"),"false");
    await click(".kit-split-button [popovertarget]");
    const options = el(".kit-split-button .kit-options");
    await options.locator("a").first().waitFor();
    if (!mobile) {
      await page.keyboard.press("Tab");
      assert.ok(await options.locator("a").first().evaluate(n=>n.matches(":focus-visible")));
      assert.ok(await options.evaluate(n=>n.hasAttribute("data-recess-visible") &&
        parseFloat(n.style.getPropertyValue("--menu-recess-y")) === 0));
      await options.locator("a").last().hover();
      assert.ok(await options.evaluate(n=>parseFloat(n.style.getPropertyValue("--menu-recess-y")) ===
        n.lastElementChild.offsetTop));
    }
    await page.keyboard.press("Escape");
    const sliders = sample("SliderStates");
    assert.equal(await sliders.locator(".slide-rail[data-ticks]").count(),1);
    assert.ok(await sliders.locator(".slide-rail[data-ticks]").evaluate(rail=>{
      const ticks = getComputedStyle(rail,"::after");
      return rail.style.getPropertyValue("--tick-step") === "10%" &&
        ticks.maskImage !== "none" && ticks.clipPath === "inset(0px 2px)";
    }));
    await sliders.locator("input[step]").press("ArrowRight");
    assert.equal(await sliders.locator("output").last().innerText(),"50");
    assert.ok(await el("[data-mixed]").evaluate(n=>n.indeterminate));
    await click("[data-theme-preview]");
    assert.equal(await el("html").getAttribute("data-theme"),mobile?"dark":"light");
    if (!mobile) {
      assert.match(await divider.evaluate(el => getComputedStyle(el).cursor), /\/cursors\/light\/col-resize\.svg/);
      const nav = el(".ref-demo .docs-nav");
      const group = nav.locator(".vertical-track").nth(1);
      await page.emulateMedia({reducedMotion:"no-preference"});
      await nav.evaluate(n => { n.scrollIntoView({ block:"center", behavior:"instant" }); n.scrollTop = 0; });
      const port = await nav.boundingBox();
      const first = await group.locator("a").first().boundingBox();
      const x = first.x + first.width / 2;
      await page.mouse.move(x, first.y + first.height / 2);
      await page.mouse.down();
      await page.mouse.move(x, port.y + port.height - 2, { steps:4 });
      await page.waitForFunction(n => n.scrollTop > 0 &&
        n.querySelector("[data-dragging]")?.getBoundingClientRect().bottom <= n.getBoundingClientRect().bottom - 23,
        await nav.elementHandle());
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.ok(await group.evaluate(n => {
        const nav = n.closest("nav");
        const glow = getComputedStyle(nav.parentElement, "::after");
        const label = n.querySelector("li:last-child .track-label");
        const filter = label.style.filter.match(/#[-\w]+/)?.[0];
        const image = document.querySelector(filter + " feImage");
        const lens = n.querySelector(".track-lens").getBoundingClientRect();
        const end = n.querySelector("li:last-child a").getBoundingClientRect();
        return nav.dataset.scrollEdges.includes("bottom") && glow.content !== "none" &&
          Number(glow.zIndex) > Number(getComputedStyle(n).zIndex) &&
          Math.abs(lens.top - end.top) < 1 && image &&
          Math.abs(image.y.baseVal.value + label.getBoundingClientRect().top - lens.top) < 1;
      }), "the lens stops at the last row of its group while the bottom hint stays visible");
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await page.emulateMedia({reducedMotion:"reduce"});
      await nav.evaluate(n => { n.scrollTop = n.scrollHeight - n.clientHeight - 1; });
      await nav.locator('..').locator('[data-scroll-toward=down][aria-disabled=false]').waitFor();
      await nav.evaluate(n => { n.scrollTop = n.scrollHeight; });
      await nav.locator('..').locator('[data-scroll-toward=down][aria-disabled=true]').waitFor({ state:"attached" });
    }
    assert.ok(await el(".kit-horizontal-scroll + .prose-scrollbar").isVisible());
    console.log(width,"navigation, layout, overlays and states passed");
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
