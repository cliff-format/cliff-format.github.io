import { kitRoles } from "../lib/kit-roles";

const root = document.documentElement;
const film = document.querySelector<HTMLDialogElement>("[data-film]")!;
const pause = film.querySelector<HTMLButtonElement>("[data-pause]")!;
const replay = document.querySelector<HTMLButtonElement>("[data-replay]")!;
const product = document.querySelector<HTMLElement>(".launch .file-stage")!;
const sky = document.querySelector<HTMLElement>(".film-sky")!;
const tracks: Animation[] = [];
const duration = 60;
const editorExit = 56.24;
const out = "cubic-bezier(.16, .85, .27, 1)";
const sweep = "cubic-bezier(.7, 0, .23, 1)";
const drift = "ease-in-out";
const linear = "linear";
type Beat = [seconds: number, frame: Keyframe, easing?: string];

// Each track uses seconds from the same opening frame, including its delay.
// The browser interpolates the shots and keeps every layer on the same clock.
function track(target: Element | string, ...beats: Beat[]) {
  const element = typeof target === "string" ? document.querySelector(target)! : target;
  const start = beats[0][0];
  const length = beats[beats.length - 1][0] - start;
  const frames = beats.map(([time, frame, easing = out]) => ({
    ...frame, easing, offset: (time - start) / length,
  }));
  const animation = element.animate(frames, { delay: start * 1000, duration: length * 1000, fill: "both" });
  tracks.push(animation);
  return animation;
}

const pose = (transform: string, opacity = 1) => ({ transform, opacity });
// One quarter note is half a second. Hardware, text and camera share a clock.
const hold = "steps(1, end)";
const glide = "cubic-bezier(.35, .09, .28, 1)";
const rig = film.querySelector<HTMLElement>(".film-rig")!;
const stage = film.querySelector<HTMLElement>(".film-frame")!;
const lens = document.querySelector("#cliff-film-lens feDisplacementMap")!;
const blur = document.querySelector<SVGFEGaussianBlurElement>("#cliff-film-lens feGaussianBlur")!;

function lighting() {
  track(".film-silk", [0,{filter:"hue-rotate(7deg)"},drift],
    [8,{filter:"hue-rotate(36deg)"},drift], [14,{filter:"hue-rotate(0deg)"},drift],
    [20,{filter:"hue-rotate(20deg)"},drift], [26,{filter:"hue-rotate(-15deg)"},drift],
    [32,{filter:"hue-rotate(0deg)"},drift], [52,{filter:"hue-rotate(8deg)"},drift],
    [56,{filter:"hue-rotate(0deg)"}]);
  sky.querySelectorAll("i").forEach((layer,i) => {
    const path = [[0,-13,14],[4,1,-12],[8,11,-19],[14,-8,14],[20,9,11],[26,-7,-12],
      [32,5,-8],[40,-6,12],[48,6,-18],[52,4,-13],[56,12,20]];
    const frames: Beat[] = path.map(([s,dy,rot]) => {
      const offset = i === 1 ? -dy : dy;
      const light = s >= 56 ? .06 : s >= 32 && s < 52 ? .28 : .55;
      return [s, pose(`translateY(calc(${offset}% / var(--band))) rotate(${rot}deg) scale(1.14)`,light),drift];
    });
    track(layer,...frames);
  });
}

function opening() {
  onStage(".film-opening", 0, 8.25);
  track(".film-opening",
    [0, pose("perspective(148em) rotateY(-6deg)"), drift],
    [6.4, pose("perspective(148em) rotateY(4deg)"), glide],
    [8.25, pose("perspective(148em) rotateY(0deg) translateX(-20%) scale(.86)",0)]);
  track(".film-meaning", [0,pose("scale(1.16)"),glide], [2.5,pose("translateY(var(--key-y,0%)) scale(.5)")]);
  film.querySelectorAll(".film-context").forEach((pane,i) => {
    const at = i ? 3.48 : 1.48;
    track(pane,[at,pose(`perspective(85em) translateX(${i?42:-42}%) rotateY(${i?32:-32}deg)`,0),glide],
      [at+1.1,pose("none")]);
    track(pane.querySelector("strong")!,[at+.45,pose("translateY(.36em)",0)], [at+1.1,pose("none")]);
  });
  track(".film-context .record",[1.48,pose("rotate(0deg)"),linear],[8.25,pose("rotate(720deg)")]);
  track(".film-context .tonearm",[2,pose("rotate(0deg)"),glide],[3.25,pose("rotate(22deg)")]);
  track(".film-context .pixel-ship",[3.5,pose("translate(0px,0px)"),drift],
    [5.5,pose("translate(62px,-32px)"),drift],[8,pose("translate(10px,-5px)")]);
}

function camera() {
  const shot = (x:string, yaw:number, size:number|string, y="var(--desk-y)") =>
    ({transform:`perspective(78em) translate(${x},${y}) rotateY(${yaw}deg) scale(${size})`});
  const file = shot("0%",0,"var(--file-x),var(--file-y)","0%");
  const center = (yaw:number) => shot("0%",yaw,"var(--chart)","0%");
  // Keep the empty lens out of the Kit shot as the editor changes sides.
  track(rig, [0, { visibility: "hidden" }, hold], [7.1, { visibility: "visible" }, hold],
    [32.5, { visibility: "hidden" }, hold], [51.25, { visibility: "visible" }, hold],
    [editorExit, { visibility: "hidden" }]);
  track(rig,
    [7.1,shot("180%",-24,.76),glide],[8.35,shot("var(--desk)",-8,.97),drift],
    [13.34,shot("var(--desk)",-2,1),glide],[14.65,shot("var(--review)",7,.98),drift],
    [19.34,shot("var(--review)",3,1),glide],[20.65,shot("var(--desk)",-6,.98),drift],
    [25.45,shot("var(--desk)",-2,1),glide],[26.55,center(4),drift],
    [31.3,center(-3),glide],[32.5,shot("-185%",-16,.72,"0%"),hold],
    [51.25,shot("180%",-14,.86,"0%"),glide],[52.44,center(3),drift],
    [54.8,center(-2),sweep],[55.98,file],[duration,file]);
}

function note(id:string, start:number, end:number) {
  const el = film.querySelector(`[data-film-note="${id}"]`)!;
  onStage(el,start,end);
  track(el,[start,pose("translateY(2em)",0),glide],[start+.76,pose("none")],
    [end-.63,pose("none"),drift],[end,pose("translateY(-2em)",0)]);
  track(el.querySelector("p")!,[start+.86,pose("translateY(.8em)",0)],[start+1.55,pose("none")]);
}

function editor() {
  note("diff",7.8,13.75);
  note("branch",14.27,19.72);
  note("width",20.27,25.9);
  turnPages([".film-diff",".film-match",".film-entry"],[[13.44,14.56],[19.44,20.56],[25.44,26.5]],7);
  track(".film-word",[8.5,{color:"#fcffff"}],[9.2,{color:"#85ffc3"}]);
  track(".film-lines del",[9.62,{clipPath:"inset(0 100% 0 0)"}],[10.25,{clipPath:"inset(0)"}]);
  track(".film-lines ins",[10.46,pose("translateY(-.5em)",0)],[11.16,pose("none")]);
  track(".film-branches i",[14.5,pose("scaleX(.1)",0)],[15.12,pose("none")],
    [16.72,pose("none"),glide],[17.22,pose("translateY(100%)")]);
  film.querySelectorAll("[data-mail]").forEach((message,i) => {
    const start=[14.25,16.97,18.46][i];
    const end=[16.97,18.46,20.45][i];
    onStage(message,start,end);
    track(message,[start,pose("translateY(.6em)",0)],[start+.38,pose("none")],
      [end-.3,pose("none")],[end,pose("translateY(-.4em)",0)]);
  });
  track(".film-mail svg",[16.76,pose("none")],[17.08,pose("rotate(-9deg) scale(1.12)")],[17.68,pose("none")]);
  track(".film-ruler span",[20.4,{clipPath:"inset(0 100% 0 0)"}],[21.3,{clipPath:"inset(0)"}]);
  film.querySelectorAll(".film-ruler b").forEach((glyph,i) => {
    const start=20.43+i*.14;
    const frames: Beat[]=[[start,pose("translateY(-.34em)",0)],[start+.48,pose("none")]];
    if(i>=2) frames.push([22.74+(3-i)*.12,pose("none"),glide],[23.4,pose("translateY(-.65em)",0)]);
    track(glyph,...frames);
  });
  track(".film-ruler",[23.32,pose("none"),glide],[24.07,pose("translateX(25%)")]);
  film.querySelectorAll(".film-ruler i:nth-child(n+5)").forEach(cell =>
    track(cell,[23.08,{opacity:1}],[23.5,{opacity:0}]));
  track("[data-width=fail]",[21.12,pose("translateY(.5em)",0)],[21.52,pose("none")],
    [22.96,pose("none")],[23.34,pose("translateY(-.4em)",0)]);
  track("[data-width=pass]",[23.37,pose("translateY(.55em)",0)],[24,pose("none")]);
}

function compare() {
  for(const el of [".film-bars",".film-metric"]) {
    onStage(el,25.93,32.5);
    track(el,[25.93,pose("translateY(2.5em)",0),glide],[26.7,pose("none")]);
  }
  rig.querySelectorAll<HTMLElement>(".film-bars > div").forEach((row,i) => {
    const start=26.48+i*.5;
    const extent=row.style.getPropertyValue("--extent");
    row.style.transform=`translateY(${i?-2.06:-4.18}em)`;
    track(row.querySelector("i")!,[start,pose("scale(0,.62)"),glide],
      [start+1.12,pose(`scale(${extent},.62)`)]);
    track(row.querySelector("span")!,[start+.4,pose("translateX(-1em)",0)],[start+1.2,pose("none")]);
  });
  track(".film-measure",[28.36,pose("none")],[28.94,pose("translateY(-1em)",0)]);
  track(".film-saving",[28.84,pose("translateY(.55em) scale(.95)",0)],[29.52,pose("none")]);
}

// Keep layout available for the camera, but paint only the current shot and
// its incoming layers. Opacity alone can retain tiles for the entire film.
function onStage(target: Element | string, enter: number, exit = duration) {
  const beats: Beat[] = [];
  if (enter > 0) beats.push([0, { visibility: "hidden" }, hold]);
  beats.push([enter, { visibility: "visible" }, hold]);
  if (exit < duration) beats.push([exit, { visibility: "hidden" }]);
  track(target, ...beats);
}

// Refresh the camera after a late font load or orientation change.
function frameScene() {
  if (!film.open) return;
  // Never resize the text backing layer during a dolly. In particular a
  // mid-shot font-size change can expose unpainted tiles in Chromium.
  const style = getComputedStyle(rig);
  const unit = parseFloat(style.fontSize) * (parseFloat(style.scale) || 1);
  // Keep the editor at CSS size on touch devices, including close-ups.
  // On desktop, use spare resolution up to 2048 px for the camera push.
  const ratio = Math.max(1, devicePixelRatio);
  const nativeSize = film.hasAttribute("data-native-size");
  const pixels = 26 * unit * ratio;
  const oversampling = Math.floor(2048 / pixels * 8) / 8;
  const density = nativeSize ? 1 : ratio * Math.max(1, Math.min(2.25, oversampling));
  rig.style.setProperty("--density", String(density));
  // The soft backdrop needs at most two samples per CSS pixel. Keep the
  // displacement and blur in screen units, independent of the text layer.
  const stretch = Math.max(1, ratio / 2);
  rig.style.setProperty("--lens-scale", String(density * stretch));
  const bend = String(Math.round(15.4 * unit * .38 / stretch));
  const sigma = Math.fround(.8 / stretch);
  // Reassigning a filter attribute invalidates the whole surface.
  if (lens.getAttribute("scale") !== bend) lens.setAttribute("scale", bend);
  if (blur.stdDeviationX.baseVal !== sigma) blur.setStdDeviation(sigma, sigma);
  frameFile(density);
}

// Use a shared motion curve at both sides of a seam. Adjacent pages
// move together inside the glass, so two code samples never overlap.
function turnPages(selectors: string[], turns: [number, number][], enter: number) {
  selectors.forEach((selector, i) => {
    // Give the next page time to rasterize just before it slides into view.
    onStage(selector, i ? turns[i - 1][0] - .5 : enter, turns[i][1]);
    const frames: Beat[] = [];
    if (i > 0) {
      const [start, end] = turns[i - 1];
      frames.push([start, { transform: "translateY(100%)" }, sweep], [end, { transform: "none" }]);
    }
    // A separate backwards-filled exit would override the incoming transform.
    const [start, end] = turns[i];
    frames.push([start, { transform: "none" }, i === selectors.length - 1 ? glide : sweep],
      [end, { transform: "translateY(-100%)" }]);
    track(selector, ...frames);
  });
}

// Four seconds per handoff. The file changes one beat after the signal arrives.
function kitSequence() {
  const scene = film.querySelector(".film-kit")!;
  const start = 31.98;
  onStage(scene,31.37,52.26);
  track(scene,[31.37,pose("translateX(18%) scale(.91)",0),glide],
    [32.7,pose("none")],[51.26,pose("none"),glide],[52.26,pose("translateX(-26%) scale(.9)",0)]);
  scene.querySelectorAll("[data-phase]").forEach(layer=>{
    const i=Number(layer.getAttribute("data-phase"));
    const at=start+i*4;
    const output=layer.classList.contains("outputs");
    const time=i===0?31.37:at+(output?1:0);
    onStage(layer,time,i===4?52.26:at+4+(output?1:0));
    if(layer.matches("g")){
      layer.querySelectorAll("path:not(.packet)").forEach((path,k)=>{
        const begin=at+Math.min(2,k)*.22;
        track(path,[begin,{strokeDasharray:"1",strokeDashoffset:1},glide],
          [begin+.72,{strokeDasharray:"1",strokeDashoffset:0}]);
      });
      layer.querySelectorAll(".packet").forEach((path,k)=>{
        const t=at+Math.min(k,2)*.22;
        const frames:Beat[]=[];
        for (const beat of [t,t+1.75]) frames.push([beat,{strokeDashoffset:.07},glide],
          [beat+1.65,{strokeDashoffset:-1},hold]);
        track(path,...frames);
      });
    }else{
      if(output){
        const paper=layer.querySelector(".paper")!;
        track(paper,[time,pose("translateY(8%) rotate(-10deg)"),glide],[time+.64,pose("none")]);
      }
      track(layer,[time,pose("translateY(.35em)",0)],[time+.53,pose("none")]);
    }
  });
  track(scene.querySelector(".resource")!,
    [41,{"--lane":"var(--mint)"},hold],[41.01,{"--lane":"var(--issue)"},hold],[45,{"--lane":"var(--mint)"}]);
  scene.querySelectorAll(".resource").forEach((file,j) => {
    const beats:Beat[]=[];
    for(const at of [33,37,41,45,49]) {
      if(j && at===45)continue;
      beats.push([at-.15,pose("none"),glide],[at+.18,pose("translateY(-3%)"),drift],[at+.76,pose("none")]);
    }
    track(file,...beats);
  });
  scene.querySelectorAll<HTMLElement>("[data-role]").forEach(node=>{
    const role=node.dataset.role!;
    if(role==="reviewer")track(node,[40,{ "--signal":"#ffc37e" },hold],[44,{ "--signal":"#c8b3ff" }]);
    const active=(i:number)=>kitRoles[i].includes(role);
    const frames:Beat[]=[];
    const colors:Beat[]=[];
    const lift:Beat[]=[];
    for(let i=0;i<kitRoles.length;i++){
      const at=start+i*4;
      const color=i===2?"#ffc37e":role==="translator"?"#8ae2ff":"#7fffc4";
      colors.push([at,{color:active(i)?color:"#effaff"},hold]);
      frames.push([at,{opacity:active(i)?1:.35},hold]);
      lift.push([at,pose("none"),drift],[at+1.65,pose(active(i)?"translateY(-15%)":"none"),drift]);
    }
    track(node.querySelector(".agent-name")!,...colors);
    track(node.querySelector(".plinth i")!,...frames);
    track(node.querySelector(".emblem")!,...lift);
  });
}

function deliver(){
  onStage(".film-delivery",51.1,55.98);
  track(".film-delivery h2",[51.7,pose("translateY(.7em)",0)],[52.44,pose("none")],
    [54.8,pose("none"),drift],[55.55,pose("translateY(-1em)",0)]);
  track(".film-sdks",[54.8,pose("none"),sweep],[55.98,pose("scaleY(var(--file-aspect))")]);
  film.querySelectorAll(".film-sdks > div").forEach((item,i)=>{
    const at=51.96+i*.25;
    track(item,[at,pose("translateY(1.8em) scale(.7)",0),glide],[at+.66,pose("none")],
      [54.8,pose("none"),drift],[55.74,pose(`translateX(${(1-i)*40}%) scale(.48)`,0)]);
  });
  for(const child of rig.querySelectorAll(".film-shadow, .lg-frost, .lg-overlay-bg")){
    track(child,[55.52,{opacity:1}],[56.17,{opacity:0}]);
  }
}

// Both panes meet front-on at the center of the film. Measure their layout
// boxes rather than their projected bounds, including on orientation changes.
function frameFile(density: number) {
  const center = stage.offsetTop + stage.offsetHeight / 2;
  const lift = center - product.offsetTop - product.offsetHeight / 2;
  product.style.setProperty("--film-lift", lift + "px");
  const x = product.offsetWidth * density / rig.offsetWidth;
  const y = product.offsetHeight * density / rig.offsetHeight;
  rig.style.setProperty("--file-x", String(x));
  rig.style.setProperty("--file-y", String(y));
  rig.style.setProperty("--file-aspect", String(x / y));
}

// Only the background displacement lives on ::before. Leave the glass tint,
// highlights and text in place while the file moves across the fading sky.
function revealLenses(selector: string, start: number) {
  if (!film.hasAttribute("data-native-size") || !root.hasAttribute("data-refraction") ||
      typeof KeyframeEffect === "undefined" || !("pseudoElement" in KeyframeEffect.prototype)) return;
  document.querySelectorAll(selector).forEach(pane => {
    tracks.push(pane.animate([
      { visibility: "hidden", opacity: 0 },
      { visibility: "visible", opacity: 1 },
    ], { pseudoElement: "::before", delay: start * 1000, duration: 360, fill: "backwards", easing: drift }));
  });
}

function land() {
  addEventListener("resize", frameScene);
  film.addEventListener("cliff:film-resize", frameScene);
  onStage(product, 54.4);
  onStage(".backdrop", 55.9);
  onStage(".site-head", 56.5);
  revealLenses(".launch-copy .lens-glass", 59.04);
  revealLenses(".site-head :is(.track-lens, .mobile-more)", 59.4);
  const centered = "translateY(var(--film-lift))";
  // Retire the camera lens before it can refract the live file underneath.
  track(".film-glass", [55, { "--film-refraction": "1" }, hold],
    [55.37, { "--film-refraction": "0" }]);
  // Keep both surfaces composited behind the film. Exact zero or one can
  // let Chromium discard the covered tiles until the first frame of the fade.
  track(product, [55.37, { opacity: .001 }, drift], [55.93, { opacity: 1 }]);
  track(product,
    [55.98, { transform: centered }, glide], [59.02, { transform: "translateY(0px)" }]);
  // Uncover the two halves as the corresponding SDK marks leave.
  track(".file-brand", [55.48, pose("translateX(-5%)", .001)], [55.94, pose("none")]);
  track(".file-excerpt", [55.56, pose("translateX(4%)", .001)], [56.05, pose("none")]);
  // Return to the live pointer-controlled tilt without changing the DOM.
  track(".file-body", [55.98, { transform: "none" }, drift], [58.78, {}]);
  track(".file-glint", [55, pose("translateX(-62%)")], [56.03, pose("translateX(60%)"), drift],
    [58.95, pose("translateX(-32%)")]);
  track(sky, [56.91, { opacity: .999 }, drift], [59.36, { opacity: 0 }]);
  document.querySelectorAll(".launch-copy > *").forEach((part, index) => {
    const begin = 56.96 + index * .14;
    track(part, [begin, { translate: "0 2.4rem" }], [begin + 1.65, { translate: "0 0" }]);
  });
  // Reveal the stationary header logo when the sky is clear. The light
  // theme needs its dark lettering and controls as soon as the sky brightens.
  const light = root.dataset.theme === "light";
  const reveal = light ? 58.08 : 59.36;
  track(".film-brand", [reveal - .38, { opacity: 1 }, drift], [reveal, { opacity: 0 }]);
  if (light) track(".film-controls", [57.86, { color: "#fff" }, drift], [58.05, { color: "#151617" }]);
  document.querySelectorAll(".head-row :is(.head-nav, .head-tools, .mobile-more)").forEach(part => {
    track(part, [57.46, { translate: "0 -1.2rem" }], [59.4, { translate: "0 0" }]);
  });
  track(".film-controls",
    [57.42, { translate: "0 0" }, drift],
    [58.32, { translate: "0 calc(-1.35 * var(--dock-height, 0px))" }]);
  track(".film-controls", [59.55, { opacity: 1 }], [duration, { opacity: 0 }]);
}

const music = film.querySelector("audio")!;
const sound = film.querySelector<HTMLButtonElement>("[data-sound]")!;
let clock: Animation;
let mutedByUser = false;
let aligning = false;
let preparing = false;

function setSound(on: boolean) {
  film.toggleAttribute("data-sound-on", on);
  sound.setAttribute("aria-label", (on ? sound.dataset.offLabel : sound.dataset.onLabel)!);
}

// Normal playback uses the browser timeline. Correct significant drift
// on the picture only. Never seek the score to correct a late frame.
function alignMusic() {
  if (!film.open || music.paused || music.seeking || music.readyState < 3 ||
      document.hidden || clock.pending || clock.playState !== "running") return;
  const time = music.currentTime * 1000;
  const delta = time - Number(clock.currentTime);
  // Compensate for output latency once audio has started. After that,
  // ignore sub-frame clock jitter and timing noise during paint stalls.
  const threshold = aligning ? 28 : 120;
  aligning = false;
  if (Math.abs(delta) < threshold) return;
  for (const animation of tracks) {
    if (animation.playState === "running") animation.currentTime = time;
  }
}

function syncPlayback() {
  if (!film.open || !tracks.length) return;
  const paused = film.hasAttribute("data-paused");
  const stopped = paused || document.hidden;
  pause.setAttribute("aria-label", (paused ? pause.dataset.resumeLabel : pause.dataset.pauseLabel)!);
  if (preparing) {
    // Rebase all tracks together, including when a control is used early.
    preparing = false;
    const origin = document.timeline.currentTime;
    for (const animation of tracks) animation.startTime = origin;
  }
  const silent = stopped || !film.hasAttribute("data-sound-on");
  for (const animation of tracks) {
    if (animation.playState === "finished") continue;
    if (stopped) animation.pause();
    else if (animation.playState === "paused") animation.play();
  }
  if (silent) {
    music.pause();
  } else if (music.paused && !music.error) {
    aligning = true;
    const position = Number(clock.currentTime) / 1000;
    if (Math.abs(music.currentTime - position) > .025) music.currentTime = position;
    music.play().catch(error => {
      if (error.name !== "AbortError") setSound(false);
    });
  }
}

// A media event can run between frames while the animation clock still
// carries the previous paint timestamp. Compare both on the next frame.
function scheduleSync() {
  if (!music.paused && !document.hidden) requestAnimationFrame(alignMusic);
}
music.addEventListener("playing", scheduleSync);
music.addEventListener("timeupdate", scheduleSync);
music.addEventListener("error", () => {
  setSound(false);
  film.setAttribute("data-no-audio", "");
});
sound.addEventListener("click", () => {
  mutedByUser = film.hasAttribute("data-sound-on");
  setSound(!mutedByUser);
  syncPlayback();
});

// Use the same font faces and image elements as the overview. The browser
// can reuse their data on replay without a second cache or duplicate requests.
let warmed = false;
function warmOverview() {
  if (warmed) return;
  warmed = true;
  const decode = () => {
    void document.fonts.load('400 1em "Field Sans"').catch(() => {});
    for (const img of document.querySelectorAll<HTMLImageElement>(".film-sdks img, .file-brand img")) {
      void img.decode().catch(() => {});
    }
  };
  if (window.requestIdleCallback) window.requestIdleCallback(decode, { timeout: 1500 });
  else setTimeout(decode, 200);
}

// Allow a cold autoplay to paint its first frame. A click should start
// the music immediately while the browser still recognizes the gesture.
function startPlayback(deferStart: boolean) {
  setSound(!mutedByUser && !music.error);
  if (!deferStart || document.hidden) return syncPlayback();
  const openingClock = clock;
  preparing = true;
  // Backwards fill shows the first pose while the animations stay active.
  // Pausing here would make the browser recreate layers on the first beat.
  for (const animation of tracks) animation.currentTime = -duration * 1000;
  let frames = 0;
  // A slow first paint can leave high-density tiles queued after the
  // fourth frame. Give that work one short window before starting the
  // shared clock. Gestures and a responsive compositor skip this wait.
  const settleMs = 125;
  const started = performance.now();
  let settleUntil = 0;
  function ready() {
    if (!film.open || clock !== openingClock || !preparing) return;
    const now = performance.now();
    frames++;
    if (frames === 4 && now - started > settleMs) settleUntil = now + settleMs;
    if (frames < 4 || now < settleUntil) requestAnimationFrame(ready);
    else syncPlayback();
  }
  requestAnimationFrame(ready);
}

function play(deferStart = false) {
  root.classList.add("in-film", "film-running");
  window.scrollTo({ top: 0, behavior: "instant" });
  if (!film.open) film.showModal();
  film.focus({ preventScroll: true });
  frameScene();
  void document.fonts.ready.then(frameScene);
  lighting();
  opening();
  camera();
  editor();
  compare();
  kitSequence();
  deliver();
  land();
  // A timing-only track keeps the score in sync without painting a progress bar.
  clock = track(film, [0, {}], [duration, {}]);
  clock.id = "film-clock";
  clock.onfinish = () => film.close();
  music.preload = "auto";
  startPlayback(deferStart);
  warmOverview();
}

// Clear the visibility tracks before the inline close handler restores focus.
film.addEventListener("close", () => {
  preparing = false;
  music.pause();
  for (const animation of tracks) animation.cancel();
  tracks.length = 0;
  removeEventListener("resize", frameScene);
  film.removeEventListener("cliff:film-resize", frameScene);
  product.style.removeProperty("--film-lift");
  film.removeAttribute("data-paused");
  root.classList.remove("film-running");
}, { capture: true });
pause.addEventListener("click", () => {
  film.toggleAttribute("data-paused");
  syncPlayback();
});
film.addEventListener("keydown", event => {
  if (event.code === "Space" && event.target === film) {
    event.preventDefault();
    if (!event.repeat) pause.click();
  }
});
document.addEventListener("visibilitychange", syncPlayback);
addEventListener("pagehide", () => { if (film.open) film.close(); });
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", event => {
  if (event.matches && film.open) film.close();
});
if (typeof film.showModal === "function" && typeof film.animate === "function") {
  replay.addEventListener("click", () => play());
  if (film.open) play(!navigator.userActivation?.isActive);
  else if (root.hasAttribute("data-intro-pending")) film.addEventListener("cliff:film-open", () => play(), { once: true });
} else {
  replay.closest<HTMLElement>(".replay")!.hidden = true;
}
export {};
