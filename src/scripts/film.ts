const root = document.documentElement;
const film = document.querySelector<HTMLDialogElement>("[data-film]")!;
const pause = film.querySelector<HTMLButtonElement>("[data-pause]")!;
const replay = document.querySelector<HTMLButtonElement>("[data-replay]")!;
const product = document.querySelector<HTMLElement>(".launch .file-stage")!;
const sky = document.querySelector<HTMLElement>(".film-sky")!;
const tracks: Animation[] = [];
const duration = 56;
const editorExit = 52.24;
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
// In Context has a 120 BPM pulse from 3.98 s until the sustained
// chord at 47.98 s. All tracks use the same time origin.
function lighting() {
  track(".film-silk",
    [0, { filter: "hue-rotate(0deg)" }], [2.6, { filter: "hue-rotate(0deg)" }, sweep],
    [3.15, { filter: "hue-rotate(46deg)" }], [8.65, { filter: "hue-rotate(46deg)" }, sweep],
    [10, { filter: "hue-rotate(-16deg)" }], [15.2, { filter: "hue-rotate(-16deg)" }, sweep],
    [16, { filter: "hue-rotate(83deg)" }], [18.18, { filter: "hue-rotate(83deg)" }, sweep],
    [19, { filter: "hue-rotate(0deg)" }], [20, { filter: "hue-rotate(8deg)" }, drift],
    [24.1, { filter: "hue-rotate(42deg)" }, drift], [27.28, { filter: "hue-rotate(56deg)" }, sweep],
    [28.55, { filter: "hue-rotate(-12deg)" }, drift], [35.5, { filter: "hue-rotate(10deg)" }, sweep],
    [36.62, { filter: "hue-rotate(80deg)" }, drift], [39.26, { filter: "hue-rotate(95deg)" }, sweep],
    [40.22, { filter: "hue-rotate(-22deg)" }, drift], [46.07, { filter: "hue-rotate(0deg)" }]);
  sky.querySelectorAll("i").forEach((layer, i) => {
    const d = i === 1 ? -1 : 1;
    const light = (y: number, angle: number, scale: number, opacity = 1) =>
      pose(`translateY(calc(${y * d}% / var(--band))) rotate(${angle}deg) scale(${scale})`, opacity);
    track(layer,
      [0, light(11, 9, 1.2, .46), drift],
      [2.7, light(0, 0, 1.04), sweep], [4, light(-10, -25, 1.12, .64), drift],
      [5.5, light(3, 6, 1.2), drift], [8.6, light(12, 16, 1.18), sweep],
      [10, light(-6, -15, 1.12, .62), drift], [12, light(4, -9, 1.16), drift],
      [15.2, light(10, 8, 1.2, .85), sweep], [16.5, light(6, 18, 1.07, .93), drift],
      [18.1, light(10, 21, 1.12), sweep], [20, light(2, 0, 1.16), drift],
      [22.5, light(-5, -6, 1.2), sweep], [24.38, light(9, 19, 1.22, .72), drift],
      [27.35, light(10, 25, 1.1, .63), sweep], [28.95, light(2, -9, 1.17), drift],
      [32, light(-5, 4, 1.26), sweep], [33.51, light(3, 11, 1.16), drift],
      [35.38, light(9, 14, 1.18), sweep], [36.53, light(-3, -9, 1.17, .7), drift],
      [39.06, light(8, 18, 1.12), sweep], [40.36, light(4, -12, 1.17, .8), drift],
      [42.31, light(-2, -15, 1.06), sweep], [43.3, light(5, 7, 1.24), drift],
      [46, light(9, 15, 1.16), drift], [48, light(2, 0, 1.16), drift],
      [50.5, light(-4, -6, 1.22), sweep], [52, light(13, 24, 1.28, .04), drift],
      [duration, light(13, 24, 1.28, 0)]);
  });
}

const glide = "cubic-bezier(.35, .09, .28, 1)";
const easeIn = "cubic-bezier(.66, .02, .88, .48)";
const hold = "steps(1, end)";
const rig = film.querySelector<HTMLElement>(".film-rig")!;
const stage = film.querySelector<HTMLElement>(".film-frame")!;
const lens = document.querySelector("#cliff-film-lens feDisplacementMap")!;
const blur = document.querySelector<SVGFEGaussianBlurElement>("#cliff-film-lens feGaussianBlur")!;

// Keep layout available for the camera, but paint only the current shot and
// its incoming layers. Opacity alone can retain tiles for the entire film.
function onStage(target: Element | string, enter: number, exit = duration) {
  const beats: Beat[] = [];
  if (enter > 0) beats.push([0, { visibility: "hidden" }, hold]);
  beats.push([enter, { visibility: "visible" }, hold]);
  if (exit < duration) beats.push([exit, { visibility: "hidden" }]);
  track(target, ...beats);
}

// Work in untransformed coordinates. The same point drives the camera and
// the cursor, even when a font loads late or the phone changes orientation.
function frameScene() {
  if (!film.open) return;
  const intro = film.querySelector<HTMLElement>(".film-opening")!;
  const word = intro.querySelector<HTMLElement>(".film-words [data-scene=console]")!;
  function pin(parent: HTMLElement, el: HTMLElement, name: string, leftEdge = false) {
    let x = (leftEdge ? 0 : el.offsetWidth / 2) - parent.offsetWidth / 2;
    let y = (el.offsetHeight - parent.offsetHeight) / 2;
    for (let p = el; p && p !== parent; p = p.offsetParent as HTMLElement) {
      x += p.offsetLeft;
      y += p.offsetTop;
    }
    const unit = parseFloat(getComputedStyle(parent).fontSize);
    parent.style.setProperty("--" + name + "-x", x / unit + "em");
    parent.style.setProperty("--" + name + "-y", y / unit + "em");
  }
  // Never resize the text backing layer during a dolly. In particular a
  // mid-shot font-size change can expose unpainted tiles in Chromium.
  const style = getComputedStyle(rig);
  const unit = parseFloat(style.fontSize) * (parseFloat(style.scale) || 1);
  // Keep the editor at CSS size on touch devices, including close-ups.
  // On desktop, use spare resolution up to 2048 px for the camera push.
  const ratio = Math.max(1, devicePixelRatio);
  const nativeSize = film.hasAttribute("data-native-size");
  const planeDensity = nativeSize ? 1 : ratio;
  const pixels = 26 * unit * ratio;
  const oversampling = Math.floor(2048 / pixels * 8) / 8;
  const density = nativeSize ? 1 : ratio * Math.max(1, Math.min(2.25, oversampling));
  rig.style.setProperty("--density", String(density));
  pin(intro, word, "word");
  pin(rig, rig.querySelector(".film-word")!, "target");
  pin(rig, rig.querySelector(".film-repair strong")!, "brace", true);
  const wordSize = parseFloat(getComputedStyle(word).fontSize) / planeDensity;
  intro.style.setProperty("--handoff", String(2.2 * unit / wordSize));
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

function opening() {
  onStage(".film-opening", 0, 4.6);
  const towards = (x: number, yaw: number, roll: number, zoom: number) =>
    `perspective(140em) translate(${x}em, 0em) rotateY(${yaw}deg) rotateZ(${roll}deg) scale(${zoom}) translate(0px, 0px)`;
  const centered = (scale: string) =>
    `perspective(140em) translate(0em, 0em) rotateY(0deg) rotateZ(0deg) scale(${scale}) translate(calc(-1 * var(--word-x)), calc(-1 * var(--word-y)))`;
  track(".film-opening",
    [0, pose("var(--opening)"), glide], [1.06, pose(towards(1, -6, 1.2, .96)), drift],
    [2.55, pose(towards(-1, 4, -.6, 1.045)), sweep], [2.79, pose(towards(-1, -5, 1, .96)), glide],
    [3.38, pose(towards(-2, -4, .7, .99)), sweep],
    [3.98, pose(centered("1.16")), glide],
    [4.45, pose(centered("var(--handoff)")), linear],
    [4.55, pose(centered("var(--handoff)"), 0)]);
  // Crossfade the two glyph fills without repainting the zoomed text on every frame.
  track(".film-ink", [3.45, { opacity: 0 }], [3.99, { opacity: 1 }]);
  track(".film-meaning .ico",
    [.48, { clipPath: "inset(0 100% 0 0)" }], [1, { clipPath: "inset(0)" }]);
  for (const row of [".film-words", ".film-context"]) {
    track(row + " [data-scene=player]",
      [.68, pose("translateY(34%) rotateX(-32deg)", 0)], [1.12, pose("none")],
      [2.54, pose("none"), easeIn], [2.79, pose("translateY(-55%) rotateX(58deg)", 0)]);
    track(row + " [data-scene=console]",
      [2.69, pose("translateY(60%) rotateX(-58deg)", 0)], [3.03, pose("none")]);
  }
  for (const el of [".film-key", ".film-context", ".film-meaning .ico"]) {
    track(el, [3.43, { opacity: 1 }, drift], [3.88, { opacity: 0 }]);
  }
}

// Animate only the transform on ancestors of the lens. Even an opacity
// track holding at 1 can isolate the panel from the moving backdrop.
function camera() {
  const shot = (scale: number | string, x: string, y: string, yaw: number, roll: number,
    focus = "0px, 0px", pitch = 0) => ({
    transform: `perspective(72em) translate(${x}, ${y}) rotateX(${pitch}deg) rotateY(${yaw}deg) rotateZ(${roll}deg) scale(${scale}) translate(${focus})`,
  });
  const focus = (point: string) =>
    `calc(-1 * var(--${point}-x)), calc(-1 * var(--${point}-y))`;
  const onBar = "calc(-1 * var(--bar-x)), -4.11em";
  const desk = (scale: number, yaw: number, roll: number) =>
    shot(scale, "var(--desk)", "var(--desk-y)", yaw, roll);
  const chart = (yaw: number, roll: number) => shot("var(--chart)", "0%", "0%", yaw, roll);
  const check = (scale: number, yaw: number, roll: number) =>
    shot(scale, "var(--review)", "var(--desk-y)", yaw, roll);
  // On a portrait display the pane already spans most of the viewport.
  // Keep both inherited entries and all eight width cells readable.
  const push = (extra: number, yaw: number, roll: number, y: number) =>
    shot(`calc(1 + ${extra} * var(--push))`, "0%", "0%", yaw, roll, `0em, calc(-${y}em * var(--push))`);
  const macro = shot(2.2, "0%", "0%", 0, 0, focus("target"));
  const file = shot("var(--file-x), var(--file-y)", "0%", "0%", 0, 0);
  track(rig,
    [4.55, macro, glide],
    [5.14, shot(1.48, "3%", "0%", -15, 3, "2em, -2.5em", 4), glide],
    [5.91, desk(.97, -8, 1.1), drift],
    [6.54, desk(1.02, -4, -.5), drift],
    [7.81, desk(.99, 5, -1.6), sweep],
    [8.48, shot(2.04, "0%", "0%", -13, -5, "1.7em, -5.4em", -9), glide],
    [9.89, chart(8, 1.6), drift],
    [11.41, chart(-3, -.7), sweep],
    [12.01, shot("calc(var(--chart) * 1.09)", "0%", "4%", 0, 0, "0px, 1.25em")],
    [12.68, chart(0, 0), drift],
    [14.29, chart(-4, -1), sweep],
    [15.23, shot(2.3, "0%", "0%", 10, 3, onBar, -5), glide],
    [16.56, check(1, 8, -1.6), drift],
    [17.49, check(.98, 4, -.4), sweep],
    [18.22, shot(2.2, "13%", "0%", -8, -2.5, focus("brace")), glide],
    [18.87, check(1.02, -4, 1), drift],
    [19.44, check(.99, -7, 1.6), sweep],
    [19.98, push(.44, 3, -1.5, 0), glide],
    [21.22, desk(1, -7, 1.3), drift],
    [23.45, desk(1.01, 2, -.45), sweep],
    [24.32, push(.62, -6, -.8, 4.05), drift],
    [27.22, push(.79, 4, .65, 4.15), sweep],
    [27.84, shot(2.17, "0%", "0%", -8, 1.5, "7.75em, -3.5em"), glide],
    [28.49, shot(1.32, "0%", "0%", 0, 0, "2em, 2.8em"), glide],
    [29.26, check(1, 8, -1.3), drift],
    [31.8, check(1.02, 2, -.3), sweep],
    [32.49, push(.36, -7, 1.5, 1.98), glide],
    [33.56, check(.99, -4, .7), drift],
    [35.19, check(1.01, -7, .8), sweep],
    [35.79, shot(2.05, "0%", "0%", 8, -2, "-6.08em, -2.84em"), glide],
    [36.38, shot(1.27, "0%", "0%", 0, -.5, "0em, 1.8em"), glide],
    [37.02, desk(.98, -7, 1), drift],
    [38.88, desk(1.025, -2, .25), sweep],
    [39.35, push(.52, 4, -1, .8), glide],
    [40.33, desk(1, 5, -.8), drift],
    [41.61, desk(.99, 7, -.7), sweep],
    [42.25, push(.38, -5, -1.1, 1.25), glide],
    [43.41, check(.98, 7, -1.25), drift],
    [45.98, check(1.025, 0, 0), drift],
    [47.1, check(1, -5, .9), sweep],
    [47.98, chart(3, -.6), drift],
    [50.39, chart(-2, .5), sweep],
    // Hold the transform until the pane is covered. Finishing it while
    // visible makes Chromium rasterize the editor again at its final size.
    [51.67, file], [duration, file]);
  onStage(rig, 0, editorExit);
}

function edit() {
  // Fade each surface independently. Animating an inherited property
  // here would invalidate all the high-resolution text on every frame.
  // One 8-bit alpha step primes the lens and its bevel before the close-up.
  const primed = .005;
  const reveal: Beat[] = [
    [4.19, { opacity: primed }, drift], [4.86, { opacity: 1 }],
    [51.1, { opacity: 1 }, drift], [51.74, { opacity: 0 }],
  ];
  track(".film-shadow", ...reveal);
  if (root.hasAttribute("data-refraction") && window.KeyframeEffect && "pseudoElement" in KeyframeEffect.prototype) {
    // End refraction before the live file enters the backdrop. Otherwise
    // the wordmark and code are sampled a second time during the dissolve.
    const refraction = track(".film-glass", reveal[0], reveal[1],
      [50.65, { opacity: 1 }, drift], [51.14, { opacity: 0 }]);
    (refraction.effect as KeyframeEffect).pseudoElement = "::before";
  }
  track(".film-glass > .lg-overlay-bg", ...reveal);
  track(".film-glass > .lg-frost", ...reveal);
  // Hold the matching word in both layers for a few frames. This keeps
  // a readable target through the cut even if a layer takes a frame to paint.
  onStage(".film-diff", 0, 8.55);
  track(".film-diff",
    [4.33, { opacity: primed }, drift], [4.49, { opacity: 1 }],
    [8, { opacity: 1 }, drift], [8.49, { opacity: 0 }]);
  rig.querySelectorAll(".film-diff .film-bar, .film-diff .film-lines > :not(.film-target, ins), .film-target > span").forEach(el =>
    track(el, [4.49, { opacity: 0 }], [4.92, { opacity: 1 }]));
  track(".film-edit h2",
    [5.32, pose("translateX(-15%) rotateY(25deg)", 0)], [5.9, pose("none")],
    [7.8, pose("none"), glide], [8.2, pose("translate(-42%, -40%) scale(1.16)", 0)]);
  track(".film-edit p", [6.41, pose("translateY(.7em)", 0)], [6.97, pose("none")],
    [7.83, pose("none"), glide], [8.17, pose("translate(-38%, -45%)", 0)]);
  track(".film-pointer",
    [4.91, pose("translate(11em, -6em) rotate(18deg)", 0), glide],
    [5.52, pose("translate(2em, -1.35em) rotate(-6deg)")], [5.89, pose("none")],
    [6, pose("scale(.7)")], [6.23, pose("scale(1.04)"), glide],
    [6.84, pose("translate(4.5em, 1.4em) rotate(12deg)", 0)]);
  track(".film-diff del", [6, { color: "#b3d5ff" }], [6.2, { color: "#ffb5b9" }]);
  track(".film-diff ins", [6.21, { clipPath: "inset(0 100% 0 0)" }, "steps(18)"],
    [6.5, { clipPath: "inset(0)" }]);
  track(".film-command", [6, { transform: "translateX(-12ch)" }], [6.42, { transform: "none" }]);
  film.querySelectorAll(".film-diff .film-bar > span, .film-diff del > span").forEach(el =>
    track(el, [6, { opacity: 0 }], [6.32, { opacity: 1 }]));
}

function compare() {
  onStage(".film-bars", 0, 15.5);
  onStage(".film-metric", 8.5, 15.5);
  rig.querySelectorAll<HTMLElement>(".film-bars > div").forEach((row, i) => {
    const start = i ? 6.21 : 6;
    const beat = i ? 10.48 : 9.48;
    const color = i ? "#61ffc2" : "#cbe4f5";
    const stripe = i ? "#10d888" : "#ff3858";
    const full = "translateX(-2em) scale(1.18182, 1)";
    const extent = row.style.getPropertyValue("--extent");
    track(row,
      [8.4 + .1 * i, { transform: "none" }, sweep],
      [9.56 + .1 * i, { transform: `translateY(${i ? -2.06 : -4.18}em)` }]);
    track(row.querySelector("i")!,
      [start, { ...pose(full, 0), backgroundColor: stripe }],
      [start + .28, { ...pose(full, .3), backgroundColor: stripe }],
      [8.37 + .1 * i, { ...pose(full, .3), backgroundColor: stripe }, sweep],
      [9.14 + .1 * i, { ...pose("translateX(0em) scale(.09, .58)"), backgroundColor: color }, glide],
      [beat + .54, { ...pose(`translateX(0em) scale(${extent}, .58)`), backgroundColor: color }]);
    track(row.querySelector("b")!, [9.06 + i * .34, pose("translateY(70%)", 0)], [beat, pose("none")]);
    track(row.querySelector("span")!, [beat - .25, pose("translateX(-1.5em)", 0)], [beat + .38, pose("none")]);
  });
  track(".film-measure", [8.85, pose("translateY(120%)", 0)], [9.64, pose("none")],
    [11.28, pose("none"), easeIn], [11.72, pose("translateY(-130%)", 0)]);
  track(".film-metric > p", [9.47, pose("translateY(.85em)", 0)], [10.04, pose("none")]);
  track(".film-saving", [11.45, pose("translateY(60%) scale(.84)", 0), glide],
    [12.01, pose("scale(1.05)")], [12.47, pose("none")]);
  for (const el of [".film-bars", ".film-metric"]) {
    track(el, [15.1, pose("none"), drift], [15.47, pose("none", 0)]);
  }
}

function validate() {
  onStage(".film-caret", 10.5, 18.8);
  track(".film-review", [15.4, { opacity: 0 }], [16.16, { opacity: 1 }]);
  // The end of the shorter bar becomes the insertion point in welcome.cliff.
  const atBar = (height: number, opacity = 1) => pose(`translate(var(--bar-x), 4.11em) scaleY(${height})`, opacity);
  const atBrace = (opacity = 1, shift = "0em") => pose(
    `translate(calc(var(--brace-x) + ${shift}), var(--brace-y)) scaleY(1)`, opacity);
  track(".film-caret",
    [10.87, atBar(.01, 0)], [11.17, atBar(.86)],
    [11.52, pose("translate(var(--bar-x), 2.34em) scaleY(3.55)", .72)],
    [12.23, atBar(.88, .72)], [14.56, atBar(.88, .72), glide],
    [15.36, atBar(1.24), glide], [16.14, atBrace()],
    [16.55, atBrace(.28)], [17, atBrace()], [17.45, atBrace(.2)], [17.94, atBrace()],
    [18.25, atBrace(), hold], [18.26, atBrace(1, ".7em")], [18.69, atBrace(0, ".7em")]);
  track(".film-validation h2",
    [15.94, pose("translateX(40%) rotateY(-35deg)", 0)], [16.64, pose("none")],
    [17.5, pose("none"), glide], [17.9, pose("translateX(45%) scale(1.18)", 0)],
    [18.46, pose("translateX(25%)", 0)], [18.93, pose("none")],
    [19.16, pose("none"), easeIn], [19.51, pose("translateX(25%) scale(.94)", 0)]);
  track(".film-report p:first-child",
    [16.19, pose("translateY(.7em)", 0)], [16.53, pose("none")],
    [18.18, pose("none")], [18.26, pose("translateY(-.65em)", 0)]);
  track(".film-repair", [16.08, { backgroundColor: "transparent" }],
    [16.5, { backgroundColor: "#ff335433" }], [18.25, { backgroundColor: "#ff335433" }, hold],
    [18.26, { backgroundColor: "#44ffc085" }], [18.73, { backgroundColor: "#18e98f29" }]);
  track(".film-repair strong",
    [18.25, { width: "0ch", opacity: 0 }, hold], [18.26, { width: "1ch", opacity: 1 }]);
  track(".film-scan", [18.25, pose("translateX(-65%)"), drift], [18.92, pose("translateX(65%)")]);
  track(".film-report p:last-child", [18.26, pose("translateY(.7em)", 0)], [18.62, pose("none")]);
}

function notes(name: string, start: number, end: number, direction: number, push?: number) {
  const panel = film.querySelector('[data-film-note="' + name + '"]')!;
  for (const [index, part] of [...panel.children].entries()) {
    const away = pose(`translateX(${38 * direction}%)`, 0);
    const movement: Beat[] = [[start + .14 * index, away], [start + .63 + .14 * index, pose("none")]];
    if (push) movement.push([push - .64, pose("none"), glide], [push - .25, away],
      [push + .34, away], [push + .9, pose("none")]);
    track(part, ...movement, [end - .48, pose("none"), glide], [end, away]);
  }
}

// Keep one message on screen as the selected MF2 branch and its output change.
function mailbox() {
  notes("branch", 20.73, 23.98, -1);
  track(".film-match .film-bar b", [20, { color: "#fff" }], [21.1, { color: "#85ffca" }]);
  track(".film-branches i", [21, pose("scaleX(.1)", 0)], [21.5, pose("none")],
    [23.09, pose("none"), sweep], [23.37, pose("translateY(100%)")]);
  const counts = [21.38, 23.24, 25.54];
  film.querySelectorAll("[data-mail]").forEach((output, i) => {
    const start = counts[i];
    const end = counts[i + 1] ?? 28.67;
    track(output, [start - .1, pose("translateY(26%)", 0)], [start + .27, pose("none")],
      [end - .18, pose("none"), easeIn], [end + .02, pose("translateY(-28%)", 0)]);
  });
  track(".film-mail svg",
    [21, pose("translateX(-25%) rotate(-12deg)", 0)], [21.6, pose("none")],
    [23.08, pose("none")], [23.26, pose("rotate(-9deg) scale(1.14)")], [23.69, pose("none")],
    [25.46, pose("none")], [25.63, pose("rotate(6deg) scale(1.09)")], [26, pose("none")]);
}

function inheritance() {
  notes("inherit", 28.82, 35.48, 1, 32.49);
  film.querySelectorAll(".film-tree > code > span").forEach((line, i) => {
    const start = 28.24 + i * .78;
    track(line, [start, pose("translateX(-7%)", 0)], [start + .61, pose("none")]);
  });
  track(".film-fork", [30.37, { clipPath: "inset(0 50% 100%)" }, glide], [30.99, { clipPath: "inset(0)" }]);
  film.querySelectorAll(".film-commands > div").forEach((item,i) => {
    const start = 30.78 + i * .24;
    track(item, [start, pose("translateY(-32%)", 0)], [start + .67, pose("none")]);
    track(item.lastElementChild!, [31.86, pose("translateY(-1em)", 0)], [32.52, pose("none")]);
  });
  track('[data-command="reply"] code:first-child', [34.21, { color: "#99eeff" }], [34.99, { color: "#8cffc5" }]);
  track(".film-tree .film-rules", [32.46, { opacity: .62 }], [33.61, { opacity: 1 }]);
}

function fitAndRelease() {
  notes("width", 36.62, 42.02, -1, 39.35);
  notes("stages", 42.95, 47.43, 1);
  track(".film-ruler span", [36.93, { clipPath:"inset(0 100% 0 0)" }], [37.77, { clipPath:"inset(0)" }]);
  film.querySelectorAll(".film-ruler b").forEach((glyph, i) => {
    const start = 37.03 + i * .21;
    const beats: Beat[] = [[start, pose("translateY(-45%)", 0)], [start + .35, pose("none")]];
    if (i >= 2) {
      const cut = 39.12 + (3 - i) * .13;
      beats.push([cut, pose("none"), easeIn], [cut + .19, pose("translateY(-45%) scale(.78)", 0)]);
    }
    track(glyph, ...beats);
  });
  track(".film-ruler", [39.58, pose("none")], [40.5, pose("translateX(25%)")]);
  film.querySelectorAll(".film-ruler i:nth-child(n+5)").forEach(cell =>
    track(cell, [39.48, {opacity: 1}], [39.9, {opacity: 0}]));
  track("[data-width=fail]", [37.85, pose("translateY(.4em)", 0)], [38.19, pose("none")],
    [39.17, pose("none")], [39.39, pose("translateY(-.4em)", 0)]);
  track("[data-width=pass]", [39.44, pose("translateY(.4em)", 0)], [39.9, pose("none")]);

  track(".film-text > span", [43.57, pose("translateX(1.78em)")], [44.07, pose("none")]);
  track(".film-text strong", [43.75, pose("translateX(-40%)", 0)], [44.09, pose("none")]);
  track(".film-text .ico", [43.66, pose("scaleX(.2)", 0)], [44, pose("none")]);
  const beats = [42.99, 44, 45, 46];
  const rail: Beat[] = [];
  film.querySelectorAll("[data-stage]").forEach((label, i) => {
    const t = beats[i];
    rail.push([t - .45, { scale: Math.max(0, i - 1) / 3 + " 1" }, glide], [t, { scale: i / 3 + " 1" }]);
    track(label, [t - .17, {color:"#a3b1c4"}], [t, {color:"#86ffcb"}]);
    const status = film.querySelectorAll(".film-stages code span")[i];
    const frames: Beat[] = [[t - .12, pose("translateY(.7em)", 0)], [t + .12, pose("none")]];
    if (i + 1 < beats.length) frames.push([beats[i+1] - .17, pose("none")], [beats[i+1], pose("translateY(-.7em)", 0)]);
    track(status, ...frames);
  });
  track(".film-rail i", ...rail);
}

// Use a shared motion curve at both sides of a seam. Adjacent pages
// move together inside the glass, so two code samples never overlap.
function turnPages(selectors: string[], turns: [number, number][], enter: number, exit: number) {
  selectors.forEach((selector, i) => {
    // Give the next page time to rasterize just before it slides into view.
    onStage(selector, i ? turns[i - 1][0] - .5 : enter, turns[i]?.[1] ?? exit);
    const frames: Beat[] = [];
    if (i > 0) {
      const [start, end] = turns[i - 1];
      frames.push([start, { transform: "translateY(100%)" }, sweep], [end, { transform: "none" }]);
    }
    if (i < turns.length) {
      const [start, end] = turns[i];
      frames.push([start, { transform: "none" }, sweep], [end, { transform: "translateY(-100%)" }]);
    }
    track(selector, ...frames);
  });
}

function deliver() {
  turnPages([".film-review", ".film-match", ".film-tree", ".film-entry", ".film-delivery"],
    [[19.54, 20.53], [27.78, 28.72], [35.65, 36.58], [47.07, 48.1]], 14.9, 51.8);
  turnPages([".film-width", ".film-stages"], [[41.83, 42.79]], 35.15, 48.1);
  track(".film-delivery h2", [47.52, pose("translateY(.6em)", .001)], [47.98, pose("none")],
    [50.14, pose("none"), easeIn], [50.65, pose("translateY(-1.3em)", 0)]);
  // The pane changes aspect ratio as it becomes the file. Counter the
  // vertical squeeze so the marks keep their proportions until they exit.
  track(".film-sdks", [50.39, { transform: "none" }, sweep],
    [51.67, { transform: "scaleY(var(--file-aspect))" }]);
  film.querySelectorAll(".film-sdks > div").forEach((item, i) => {
    const start = 47.72 + i * .23;
    track(item.querySelector("p")!, [50.6, { opacity: 1 }, drift], [51, { opacity: 0 }]);
    track(item,
      [start, pose("translateY(1.45em) scale(.84)", 0)], [start + .56, pose("none")],
      [50.59 + i * .055, pose("none"), drift],
      [51.01 + i * .055, pose(`translate(${(1 - i) * 18}%, -5%) scale(.74)`, .88), drift],
      [51.29 + i * .055, pose(`translate(${(1 - i) * 36}%, -5%) scale(.42)`, 0)]);
  });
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
  onStage(".launch", 49.8);
  onStage(".backdrop", 51.9);
  // Prepare the button lenses after the file takes over, before the sky fades.
  onStage(".launch-copy", editorExit);
  onStage(".site-head", 52.5);
  revealLenses(".launch-copy .lens-glass", 55.04);
  revealLenses(".site-head :is(.track-lens, .mobile-more)", 55.4);
  const centered = "translateY(var(--film-lift))";
  // Keep both surfaces composited behind the film. Exact zero or one can
  // let Chromium discard the covered tiles until the first frame of the fade.
  track(product, [51.14, { opacity: .001 }, drift], [51.58, { opacity: 1 }]);
  track(product,
    [51.98, { transform: centered }, glide], [55.02, { transform: "translateY(0px)" }]);
  // Uncover the two halves as the corresponding SDK marks leave.
  track(".file-brand", [51.26, pose("translateX(-5%)", .001)], [51.62, pose("none")]);
  track(".file-excerpt", [51.4, pose("translateX(4%)", .001)], [51.77, pose("none")]);
  // Return to the live pointer-controlled tilt without changing the DOM.
  track(".file-body", [51.98, { transform: "none" }, drift], [54.78, {}]);
  track(".file-glint", [51, pose("translateX(-62%)")], [52.03, pose("translateX(60%)"), drift],
    [54.95, pose("translateX(-32%)")]);
  track(sky, [52.91, { opacity: .999 }, drift], [55.36, { opacity: 0 }]);
  document.querySelectorAll(".launch-copy > *").forEach((part, index) => {
    const begin = 52.96 + index * .14;
    track(part, [begin, { translate: "0 2.4rem" }], [begin + 1.65, { translate: "0 0" }]);
  });
  // Reveal the stationary header logo when the sky is clear. The light
  // theme needs its dark lettering and controls as soon as the sky brightens.
  const light = root.dataset.theme === "light";
  const reveal = light ? 54.08 : 55.36;
  track(".film-brand", [reveal - .38, { opacity: 1 }, drift], [reveal, { opacity: 0 }]);
  if (light) track(".film-controls", [53.86, { color: "#fff" }, drift], [54.05, { color: "#151617" }]);
  document.querySelectorAll(".head-row :is(.head-nav, .head-tools, .mobile-more)").forEach(part => {
    track(part, [53.46, { translate: "0 -1.2rem" }], [55.4, { translate: "0 0" }]);
  });
  track(".film-controls",
    [53.42, { translate: "0 0" }, drift],
    [54.32, { translate: "0 calc(-1.35 * var(--dock-height, 0px))" }]);
  track(".film-controls", [55.55, { opacity: 1 }], [duration, { opacity: 0 }]);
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
  edit();
  compare();
  validate();
  mailbox();
  inheritance();
  fitAndRelease();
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
