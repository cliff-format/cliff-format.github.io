// Exercise each pinned stage at its actual scroll coordinates in both directions.
import assert from "node:assert/strict";
import sharp from "sharp";
import { chromium } from "./browser.mjs";

const origin = "http://127.0.0.1:" + (process.env.PORT ?? 4173);
const browser = await chromium.launch({channel:"msedge"});
const failures = [];

async function checkChineseCopy(page) {
  const paragraphs = await page.evaluate(() => {
    const range = document.createRange();
    const selector = ".tour-title p, .product-copy > p:not(.section-index), .field-notes p, .readings p, .compare-caption p + p, .scene-copy p";
    return [...document.querySelectorAll(selector)].map(p => {
      const rows = new Map();
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const text = walker.currentNode;
        for (let i=0;i<text.length;i++) {
          range.setStart(text,i);
          range.setEnd(text,i+1);
          const rect = range.getBoundingClientRect();
          if (rect.width) rows.set(rect.top,(rows.get(rect.top) ?? "") + text.data[i]);
        }
      }
      return [p.closest("section").id,[...rows.values()]];
    });
  });
  for (const [id,lines] of paragraphs) {
    assert.ok(lines.every(line => !/^[。，、；：！？）》”]/.test(line.trim())),id+" "+lines);
    if (lines.length>1) assert.ok(lines.at(-1).replace(/[\s\p{P}]/gu,"").length>3,id+" "+lines);
    if (id==="checks") assert.ok(lines.length===3 && lines.every(line => line.endsWith("。")),lines.join("|"));
  }
}

async function checkStructureScroll(page) {
  const structure = page.locator("#structure");
  await page.waitForFunction(() => Math.abs(document.querySelector("#structure").getBoundingClientRect().top)<=.5);
  await structure.locator(".product-copy").evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const file = structure.locator(".file-blocks");
  const box = await file.boundingBox();
  const start = await page.evaluate(() => scrollY);
  const input = await page.context().newCDPSession(page);
  // A tap while the code is still coasting stops the fling instead of selecting a tab.
  await file.evaluate(el => el.addEventListener("scrollend", () => el.dataset.settled = "", {once:true}));
  for (const [i,dy] of [0,24,48,72].entries()) {
    await input.send("Input.dispatchTouchEvent", {
      type:i ? "touchMove" : "touchStart",
      touchPoints:[{x:box.x+box.width/2,y:box.y+box.height-20-dy}],
    });
  }
  await input.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await input.detach();
  await structure.locator(".file-blocks[data-settled]").waitFor({timeout:5000});
  assert.ok(await file.evaluate(el => el.scrollTop>10));
  assert.equal(await page.evaluate(() => scrollY),start,"Swiping the code should leave the chapter in place");
  for (const index of [2,1,0]) {
    await structure.locator("input").nth(index).tap();
    await page.waitForFunction(index => {
      const file = document.querySelector(".file-blocks");
      const pane = file.getBoundingClientRect();
      const block = file.children[index].getBoundingClientRect();
      return block.top>=pane.top-1 && block.bottom<=pane.bottom+1;
    }, index, {timeout:3000});
    assert.ok(await structure.locator("details").nth(index).evaluate(el => el.open));
    assert.ok(Math.abs((await file.boundingBox()).y - box.y)<1,"Keep the file header still");
  }
}

async function checkCompareBar(page) {
  const panel = page.locator('#compare [data-panel="cliff"]');
  await page.locator("#compare [data-pinned]").waitFor();
  await panel.waitFor({state:"visible"});
  const surface = await page.locator(".file-map .snippet-bar").evaluate(bar => getComputedStyle(bar).backgroundColor);
  const bar = await panel.evaluate(el => {
    const header = el.querySelector(".snippet-bar");
    const style = getComputedStyle(header);
    el.scrollTop = el.scrollHeight;
    return {
      top:header.getBoundingClientRect().top - el.getBoundingClientRect().top,
      background:style.backgroundColor,
      blur:style.backdropFilter,
      mask:getComputedStyle(el).maskImage,
    };
  });
  assert.ok(Math.abs(bar.top)<1, "Keep the file bar pinned above long code");
  assert.equal(bar.background,surface);
  assert.match(bar.blur,/blur\(/);
  assert.equal(bar.mask,"none","Let Edge blur the code behind the file bar");
}

async function checkPhoneChapters(page) {
  await page.setViewportSize({width:400,height:691});
  await page.goto(origin+"/?t=dark#structure");
  await page.evaluate(() => document.fonts.ready);
  await checkStructureScroll(page);
  // Hold the small viewport steady as the Edge toolbar retracts.
  await page.addStyleTag({content:`
    .home-mode { --small-viewport:691px !important; }
    .launch { height:691px; min-height:691px !important; }
    .demo-stage * { animation:none !important; }
  `});
  // Remove perspective while grouping glyphs by their exact screen Y coordinate.
  const flat = await page.addStyleTag({content:".reel .step {transform:none !important}"});
  await checkChineseCopy(page);
  await flat.evaluate(el=>el.remove());
  for (const track of await page.locator(".demo-track").all()) {
    const id = await track.getAttribute("id");
    const index = Number(await track.getAttribute("data-steps"))-1;
    await track.evaluate((t,index) => {
      const stride = parseFloat(getComputedStyle(t,"::after").height)/Number(t.dataset.steps);
      scrollBy({top:t.getBoundingClientRect().top+stride*(index+.5),behavior:"instant"});
    },index);
    await track.locator(`[data-pinned][data-step="${index}"]`).waitFor({timeout:5000});
    if (id==="lifecycle") {
      const current = track.locator(".step[data-current]");
      for (const height of [691,821,691]) {
        await page.setViewportSize({width:400,height});
        await page.waitForFunction(() => document.querySelectorAll(".transport input")[3].checked);
        const slide = await current.boundingBox();
        assert.ok(Math.abs(slide.x + slide.width / 2 - 200) < 2);
      }
      continue;
    }
    let before = await track.boundingBox();
    const card = track.locator(".ui-card, .mail-stage, .review-notes .field-notes").first();
    const original = await card.boundingBox();
    for (const height of [691,821,691]) {
      await page.setViewportSize({width:400,height});
      await page.waitForFunction(id => {
        const stage = document.querySelector("#"+id+" [data-pinned]");
        return stage && Math.abs(stage.getBoundingClientRect().top - (innerHeight-stage.offsetHeight)/2)<1;
      }, id, {timeout:5000});
      const bounds = await track.boundingBox();
      const pane = await card.boundingBox();
      assert.ok(Math.abs(bounds.y-before.y)<1 && Math.abs(bounds.height-before.height)<1,
        `${id} should keep its scroll anchor and travel`);
      assert.equal(await track.locator(".demo-stage").getAttribute("data-step"),String(index));
      if (id==="structure") {
        assert.ok(Math.abs(pane.height-original.height-(height-691))<1);
        assert.ok(Math.abs(pane.y-original.y)<1);
        if (height===821) {
          // Selecting a block in the larger pane must survive the next shrink.
          await track.locator("input").first().tap();
          await page.waitForFunction(() => document.querySelector(".file-blocks").scrollTop===0);
          await track.locator("input").last().tap();
          before = await track.boundingBox();
        }
        await page.waitForFunction(() => {
          const file = document.querySelector(".file-blocks");
          return file.scrollHeight - file.scrollTop - file.clientHeight <= 1;
        }, null, {timeout:3000});
      }
      if (["context","compare","tokens"].includes(id) && height===821) assert.ok(pane.height>original.height);
      const gaps = await track.evaluate(t => {
        const top = document.querySelector(".chapter-dock .track-lens").getBoundingClientRect().bottom;
        const bottom = document.querySelector(".mobile-nav .track-lens").getBoundingClientRect().top;
        const title = t.querySelector(".section-index")?.getBoundingClientRect();
        return [(title?.height ? title.top : t.querySelector("h2").getBoundingClientRect().top) - top,
          bottom - t.querySelector(".demo-progress").getBoundingClientRect().bottom];
      });
      assert.ok(Math.min(...gaps) >= 10 && Math.abs(gaps[0]-gaps[1]) < 16,
        `Center ${id} between the navigation bars at ${height}px: ${gaps}`);
    }
  }
}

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
    assert.equal(await stages.count(), 5);
    assert.equal(await page.locator(".auto-switch").count(), 4);
    assert.equal(await page.locator(".auto-track .demo-progress, #lifecycle .demo-progress").count(), 0);
    assert.equal(await page.locator(".demo-track .demo-progress").count(), 4);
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
          const controls = [...stage.querySelectorAll("input, details, .step")].filter(el=>el.offsetWidth);
          const selected = controls.findIndex(c => c.matches(":checked, [open], [data-current]"));
          const bar = stage.querySelector(".kit-segments");
          const rect = bar?.offsetWidth ? bar.getBoundingClientRect() : null;
          return {
            selected, distance, drift:Math.abs(stage.getBoundingClientRect().top-top),
            visible: !rect || (rect.top>=66 && rect.bottom<=innerHeight-(innerWidth<=600?80:0)),
          };
        },index);
        if (width<=600) assert.ok(state.distance/n <= height*(["context","lifecycle"].includes(id) ? .35 : .25)+1, `${id} pins too long`);
        if (state.distance<=0 || state.drift>2 || state.selected!==index || !state.visible) {
          failures.push({width,id,index,state});
        }
      }
    }
    // Free-scrolling examples between the two pins have no fixed progress bar.
    for (const [id, delta, expected] of [
      ["structure",-24,["structure"]], ["structure",96,[]], ["checks",-24,[]],
      ["checks",24,["checks"]], ["checks",-24,[]], ["structure",-24,["structure"]],
    ]) {
      await page.locator("#"+id).evaluate((track,delta) => {
        const stage = track.firstElementChild;
        const end = track.id==="structure" ? track.offsetHeight-stage.offsetHeight : 0;
        const top = track.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top);
        scrollBy({top:top+end+delta,behavior:"instant"});
      },delta);
      await page.waitForFunction(ids => [...document.querySelectorAll(".demo-track .demo-progress")].every(meter =>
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
    if (width === 1440) {
      const slide = page.locator("#lifecycle .step[data-current]");
      await page.locator(".transport input").nth(1).click();
      await page.waitForFunction(() => Number(document.querySelector(".delivery").style.getPropertyValue("--slide")) === 1);
      assert.match(await slide.innerText(), /translated/);
      await page.locator(".transport input").nth(1).press("ArrowRight");
      await page.waitForFunction(() => Number(document.querySelector(".delivery").style.getPropertyValue("--slide")) === 2);
      assert.match(await slide.innerText(), /reviewed/);
      const kit = page.locator("#translation-kit");
      await kit.evaluate(el => el.scrollIntoView({behavior:"instant", block:"center"}));
      await kit.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
      const y = await page.evaluate(() => scrollY);
      await kit.locator('input[value="02"]:checked').waitFor({timeout:8500});
      assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) <= 1, "The Kit can play without advancing the page");
      await kit.locator("input").nth(3).check();
      await kit.locator(".auto-switch[data-stopped]").waitFor();
      await kit.locator(".auto-switch").click();
      await kit.locator(".auto-switch:not([data-stopped])").waitFor();
    }
    await page.emulateMedia({reducedMotion:"reduce"});
    assert.equal(await page.locator(".auto-switch:visible").count(),0);
    await page.locator(".transport input").nth(3).click();
    await page.waitForFunction(() => {
      const slide = document.querySelector("#lifecycle .step[data-current]").getBoundingClientRect();
      return Math.abs(slide.left + slide.width/2 - innerWidth/2) < 2;
    },null,{timeout:3000});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector(".demo-stage")).position!=="sticky");
    await compare.locator("input").first().check();
    assert.ok(await compare.locator('[data-panel="cliff"]').isVisible());
    await page.close();
  }
  const phone = await browser.newPage({
    viewport:{width:360,height:640}, locale:"zh-CN", hasTouch:true, isMobile:true,
  });
  phone.on("pageerror", e => failures.push(e.message));
  await phone.goto(origin+"/#compare");
  await phone.evaluate(() => document.fonts.ready);
  await checkCompareBar(phone);
  await checkPhoneChapters(phone);
  await phone.close();
  assert.deepEqual(failures,[]);
  console.log("Scroll stages, progress fades and gradient, reverse scrolling, manual selection, tab geometry and reduced motion passed.");
} finally {
  await browser.close();
}
