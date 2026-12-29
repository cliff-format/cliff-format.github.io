export function initGlassMotion() {
  const solid = matchMedia("(forced-colors: active), (prefers-reduced-transparency: reduce)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const preview = document.documentElement.hasAttribute("data-static");
  let active = false;
  let pointer: number | undefined;
  let timer = 0;
  let until = 0;
  let lastScroll = -Infinity;
  let scrolling = false;

  // Mutating a shared filter invalidates every pane, including offscreen ones.
  const visible = new Set<Element>();
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      target.toggleAttribute("data-glass-motion", isIntersecting && active);
    }
  }, { rootMargin: "100px" });
  function observePanes() {
    restore();
    observer.disconnect();
    visible.clear();
    if (solid.matches) return;
    // Only these controls still switch filters while the background drifts.
    const selector = preview || reduced.matches
      ? ".lens-glass"
      : ".lens-glass:is(:not(.vertical-track) > .track-lens, .slide-thumb, :has(select))";
    document.querySelectorAll(selector).forEach(el => observer.observe(el));
  }
  function switchSampling(moving: boolean) {
    if (moving === active || (moving && solid.matches)) return;
    active = moving;
    for (const el of visible) el.toggleAttribute("data-glass-motion", moving);
  }

  function restore() {
    pointer = undefined;
    scrolling = false;
    lastScroll = -Infinity;
    clearTimeout(timer);
    timer = until = 0;
    switchSampling(false);
  }
  function settle() {
    timer = 0;
    if (pointer !== undefined) return;
    const remaining = until - performance.now();
    if (remaining > 0) timer = window.setTimeout(settle, remaining);
    else restore();
  }
  function moving(duration = 160) {
    switchSampling(true);
    until = Math.max(until, performance.now() + duration);
    if (!timer && pointer === undefined) timer = window.setTimeout(settle, duration);
  }

  // Skip one-off jumps to anchors and programmatic focus changes.
  document.addEventListener("scroll", event => {
    if (scrolling || event.timeStamp - lastScroll < 120) {
      scrolling = true;
      moving();
    }
    lastScroll = event.timeStamp;
  }, { capture: true, passive: true });
  window.addEventListener("pagehide", restore);
  window.addEventListener("blur", restore);
  solid.addEventListener("change", observePanes);
  reduced.addEventListener("change", observePanes);
  observePanes();

  // Static previews still benefit from the motion filter during a scroll.
  if (preview) return;
  // Keep distant panels out of the compositor. Restore the lens ahead of
  // the scroll without hiding the panel, its text or its controls.
  const nearby = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      target.toggleAttribute("data-glass-offscreen", !isIntersecting);
    }
  }, { rootMargin: "800px 0px" });
  document.querySelectorAll(
    ".lens-glass:is(.card-pane, .glass-card, .prose-pane, .prose-note, .foot-backdrop):not(dialog *, [popover] *)",
  ).forEach(el => nearby.observe(el));

  const readingSize = new ResizeObserver(entries => {
    for (const { target, contentRect: { width, height } } of entries) {
      target.toggleAttribute("data-large-reading-pane", Math.min(width, height) >= 112 && width * height >= 56000);
    }
  });
  document.querySelectorAll(".prose-pane:has(> [data-embedded])").forEach(el => readingSize.observe(el));

  // Native range inputs can delegate capture to their internal thumb.
  // Follow the capture events so slow frames never interrupt a drag.
  const dragTargets = "[data-drag-armed], .color-plane, .kit-wheel, .kit-split [role=separator], .textarea-resizer";
  document.addEventListener("gotpointercapture", event => {
    if (!event.buttons || !event.isPrimary || pointer !== undefined || !(event.target instanceof Element)) return;
    if (!event.target.closest(dragTargets)) return;
    pointer = event.pointerId;
    switchSampling(true);
  });
  document.addEventListener("lostpointercapture", event => {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
    moving();
  });
  document.addEventListener("input", event => {
    if (event.target instanceof HTMLInputElement && event.target.type === "range") moving();
  });
  // Prepare the visible panes during the hover delay, before the menu
  // starts changing size. Keyboard and touch opens go through beforetoggle.
  document.querySelectorAll<HTMLElement>(".ui-dropdown").forEach(trigger => {
    trigger.addEventListener("pointerenter", event => {
      if (!reduced.matches && event.pointerType !== "touch") moving(450);
    });
  });
  document.addEventListener("beforetoggle", event => {
    if (!reduced.matches && event.target instanceof Element && event.target.matches(".lang-menu")) moving(380);
  }, true);
  document.addEventListener("transitionrun", event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.matches(".lang-list, .lang-menu, .dropdown-pane, .search-glass") &&
        ["translate", "width", "height"].includes(event.propertyName)) moving(380);
    else if (target.matches(".lens-glass, .track-lens, .slide-thumb, .version-strip") &&
        ["translate", "transform", "scale"].includes(event.propertyName)) moving(450);
  });
}
