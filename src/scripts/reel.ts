// Dwell around each stop, then blend continuously into the next scene.
export function scenePosition(progress: number, count: number) {
  const p = Math.max(0, Math.min(count - 1, progress * count - .5));
  const i = Math.floor(p);
  const t = p - i;
  return i + t * t * (3 - 2 * t);
}

export function createReel(stage: HTMLElement, seek: (index: number) => void, animated: () => boolean, motion: MediaQueryList) {
  const viewport = stage.querySelector<HTMLElement>(".delivery")!;
  const slides = [...viewport.querySelectorAll<HTMLElement>(".step")];
  const tabs = [...stage.querySelectorAll<HTMLInputElement>('.transport input[type="radio"]')];
  const back = stage.querySelector<HTMLButtonElement>("[data-back]")!;
  const next = stage.querySelector<HTMLButtonElement>("[data-forward]")!;
  let selected = -1;
  function select(index: number) {
    if (selected === index) return;
    selected = index;
    back.disabled = !index;
    next.disabled = index === slides.length - 1;
    tabs.forEach((tab,i) => {
      if (index === i && !tab.checked) {
        tab.checked = true;
        tab.dispatchEvent(new Event("change", { bubbles: true }));
      }
      slides[i].toggleAttribute("data-current", i === index);
    });
  }
  function go(index: number) {
    if (index < 0 || index >= slides.length) return;
    if (animated()) {
      seek(index);
    } else {
      viewport.scrollLeft = slides[index].offsetLeft - slides[0].offsetLeft;
      select(index);
    }
  }
  back.addEventListener("click", () => go(selected - 1));
  next.addEventListener("click", () => go(selected + 1));
  tabs.forEach((tab,i) => tab.addEventListener("input", () => go(i)));
  // Preserve the selected slide when the sticky reel becomes a native scroller.
  motion.addEventListener("change", () => {
    viewport.scrollLeft = animated() ? 0 : slides[selected].offsetLeft - slides[0].offsetLeft;
  });
  stage.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = selected + (event.key === "ArrowRight" ? 1 : -1);
    tabs[index]?.focus({preventScroll:true});
    go(index);
  });
  // The native horizontal scroller stays available without animation or JavaScript.
  viewport.addEventListener("scroll", () => {
    if (!animated()) select(Math.round(viewport.scrollLeft / (slides[1].offsetLeft - slides[0].offsetLeft)));
  }, {passive:true});
  let start: {x:number; y:number} | undefined;
  viewport.addEventListener("pointerdown",event => {
    if (!animated() || !event.isPrimary || event.button) return;
    start = {x:event.clientX, y:event.clientY};
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener("pointerup",event => {
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > Math.max(35, Math.abs(event.clientY - start.y))) go(selected + (dx < 0 ? 1 : -1));
    start = undefined;
  });
  viewport.addEventListener("pointercancel", () => start = undefined);
  select(0);
  return (position: number) => {
    const x = scenePosition(position,slides.length);
    select(Math.round(x));
    viewport.style.setProperty("--slide",x.toFixed(4));
  };
}
