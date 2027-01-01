import { createReel, scenePosition } from "./reel";
const root = document.documentElement;
const motion = matchMedia("(prefers-reduced-motion: no-preference) and (forced-colors: none)");
const animate = () => motion.matches && !root.dataset.static;
const launch = document.querySelector<HTMLElement>(".launch")!;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function createDemo(track: HTMLElement) {
  const stage = track.querySelector<HTMLElement>(".demo-stage")!;
  const controls = track.id === "lifecycle" ? [] : [...stage.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  const notes = [...stage.querySelectorAll("details")];
  const scroller = stage.querySelector<HTMLElement>(".file-blocks");
  const reel = track.id === "lifecycle" ? createReel(stage,seek,animate,motion) : null;
  const panels = stage.querySelectorAll<HTMLElement>("[data-panel]");
  const outputs = stage.querySelectorAll<HTMLElement>("[data-output]");
  const examples = stage.querySelectorAll<HTMLElement>("[data-code-scene]");
  const preview = stage.querySelector<HTMLElement>(".scene-preview");
  const readings = stage.querySelectorAll<HTMLElement>("[data-reading]");
  const units = stage.querySelectorAll<HTMLElement>("[data-unit]");
  const bars = [...stage.querySelectorAll(".benchmark li")].map(row => ({
    bar:row.querySelector("i")!, values:row.querySelectorAll<HTMLElement>("[data-percent]"),
  }));
  const count = Number(track.dataset.steps);
  const meter = stage.querySelector<HTMLElement>(".demo-progress");
  let current = -1;
  let pinnedTop = 0;
  let distance = 0;

  function revealBlock(behavior: ScrollBehavior) {
    if (!scroller || scroller.scrollHeight <= scroller.clientHeight) return;
    const block = scroller.children[current] as HTMLElement;
    const inset = Math.max(12, (scroller.clientHeight - block.offsetHeight) / 2);
    scroller.scrollTo({top:block.offsetTop - inset, behavior});
  }

  if (scroller) {
    let previousHeight = 0;
    new ResizeObserver(() => {
      const height = scroller.clientHeight;
      if (height < previousHeight && current >= 0) {
        const block = scroller.children[current] as HTMLElement;
        const top = block.offsetTop - scroller.scrollTop;
        const bottom = top + block.offsetHeight;
        // Follow a visible selection as the toolbar returns, but don't undo a manual scroll.
        if (top >= 0 && bottom <= previousHeight + 1 && bottom > height) {
          revealBlock("instant");
        }
      }
      previousHeight = height;
    }).observe(scroller);
  }

  function show(index: number) {
    if (current === index) return;
    const reverse = index < current;
    current = index;
    stage.dataset.step = String(index);
    stage.style.setProperty("--direction", reverse ? "-1" : "1");
    const radio = controls[index];
    if (radio && !radio.checked) {
      const hasFocus = controls.some(option => option === document.activeElement);
      radio.checked = true;
      if (hasFocus) radio.focus({preventScroll:true});
      // Only refresh the shared lens. An input event would also seek the page.
      radio.dispatchEvent(new Event("change", {bubbles:true}));
    }
    if (notes.length) notes[index].open = true;

    revealBlock(animate() ? "smooth" : "instant");
    if (preview) preview.dataset.scene = outputs[index].dataset.output;
    outputs.forEach((item,i) => {
      item.hidden = false;
      item.setAttribute("aria-hidden", String(i !== index));
    });
    for (const group of [examples,units]) {
      group.forEach((item,i) => item.hidden = i !== index);
    }
    // Stack variants in one grid area so the tallest one reserves the space.
    for (const group of [panels,readings]) {
      group.forEach((item,i) => {
        item.hidden = false;
        item.setAttribute("aria-hidden", String(i !== index));
      });
    }
    for (const {bar,values} of bars) {
      values.forEach((value,i) => value.hidden = i !== index);
      bar.style.width = values[index].dataset.percent + "%";
    }
  }

  // Seek to the middle of a step so a small scroll doesn't undo a direct choice.
  function seek(index: number) {
    show(index);
    if (!animate() || !distance) return;
    const top = track.getBoundingClientRect().top - pinnedTop;
    window.scrollBy({top: top + (index + .5) * distance / count, behavior:reel ? "smooth" : "instant"});
  }
  controls.forEach((radio,i) => radio.addEventListener("input", () => seek(i)));
  notes.forEach((note,i) => note.querySelector("summary")!.addEventListener("click", event => {
    if (!animate() || !distance) return;
    event.preventDefault();
    seek(i);
  }));

  // Timed examples use the same controls but have no scroll travel.
  if (track.classList.contains("auto-track")) {
    show(0);
    return;
  }

  // Keep the interactive part below the chapter bar when the entire stage is too tall.
  const focal = stage.querySelector<HTMLElement>(".kit-segments, .field-notes, .delivery")!;
  function measure() {
    const box = stage.getBoundingClientRect();
    // Only the spacer defines scroll travel. The card can grow as browser chrome retracts.
    distance = parseFloat(getComputedStyle(track, "::after").height) || 0;
    // Keep the device wipe aligned with the boundary between the full-page backdrops.
    if (preview) {
      const output = outputs[0].parentElement!;
      const bounds = output.getBoundingClientRect();
      output.style.setProperty("--wipe-top", (bounds.top - box.top) + "px");
      output.style.setProperty("--wipe-bottom", (box.bottom - bounds.top - outputs[0].offsetHeight) + "px");
      output.style.setProperty("--wipe-height",box.height + "px");
    }
    const space = innerHeight - box.height;
    // Ignore entrance transforms while measuring the resting position.
    let offset = 0;
    for (let el: HTMLElement | null = focal; el && el !== stage; el = el.offsetParent as HTMLElement | null) {
      offset += el.offsetTop;
    }
    const room = Math.max(0, offset - 88);
    // Center stages that don't use the full viewport.
    pinnedTop = space > 0 ? space / 2 : Math.max(space, -room);
    stage.style.setProperty("--pin-top", pinnedTop + "px");
    schedule();
  }
  const resize = new ResizeObserver(measure);
  if (preview) resize.observe(preview);
  resize.observe(stage);
  resize.observe(track);

  let lastApproach = "";
  let lastPosition = -1;
  motion.addEventListener("change", () => { lastPosition = -1; });
  function render(top: number) {
    const approach = clamp((top - pinnedTop) / innerHeight).toFixed(3);
    if (approach !== lastApproach) {
      stage.style.setProperty("--approach", approach);
      lastApproach = approach;
    }
    if (distance <= 0) return;
    const travel = pinnedTop - top;
    // Fragment navigation rounds fractional chapter offsets to a scroll pixel.
    stage.toggleAttribute("data-pinned", travel >= -0.5 && travel <= distance + 0.5);
    const position = clamp(travel / distance);
    const index = Math.min(count - 1, Math.floor(position * count));
    if (position === lastPosition && current === index) return;
    lastPosition = position;
    reel?.(position);
    if (preview) stage.style.setProperty("--scene",scenePosition(position,count).toFixed(4));
    show(index);
    meter?.style.setProperty("--position", (position * count).toFixed(3));
  }
  if (preview) show(0);
  return {track, measure, render};
}

let frame = 0;
function schedule() {
  if (!frame) frame = requestAnimationFrame(update);
}
const demos = [...document.querySelectorAll<HTMLElement>(".demo-track, .auto-track")].map(createDemo).filter(demo => demo !== undefined);
function update() {
  frame = 0;
  if (!animate()) return;
  const hero = launch.getBoundingClientRect();
  const offsets = demos.map(demo => demo.track.getBoundingClientRect().top);
  launch.style.setProperty("--depth", clamp(-hero.top / hero.height).toFixed(3));
  demos.forEach((demo,i) => demo.render(offsets[i]));
}
addEventListener("scroll", schedule, {passive:true});
addEventListener("pageshow", schedule);
addEventListener("resize", () => demos.forEach(demo => demo.measure()));
motion.addEventListener("change", schedule);
launch.addEventListener("pointermove", event => {
  if (!animate() || event.pointerType !== "mouse") return;
  launch.style.setProperty("--turn", ((event.clientX / innerWidth - .5) * 7) + "deg");
  launch.style.setProperty("--lean", ((event.clientY / innerHeight - .5) * -6) + "deg");
});
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    entry.target.toggleAttribute("data-visible",entry.isIntersecting);
    if (entry.isIntersecting && entry.target.hasAttribute("data-reveal")) observer.unobserve(entry.target);
  }
}, { threshold: .06 });
document.querySelectorAll(".launch, .tour, [data-reveal]").forEach(element => observer.observe(element));
schedule();
export {};
