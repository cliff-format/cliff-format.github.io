import { createHighlight } from "../lib/lens-glass/highlight";
import { animateLabels } from "../lib/lens-glass/labels";

const lensCommitDelay = 185;
const resistPull = (distance: number, limit: number) => distance / (1 + Math.abs(distance) / limit);
const easePull = (t: number) => t + t * t * (1 - t);

interface LensGesture {
  capture: Element;
  move(dx: number, dy: number): void;
  release(dragged: boolean, event: PointerEvent): void;
  cancel(): void;
}

/** Capture the pointer and distinguish a lens pull from an ordinary click. */
function mountLensDrag(rail: HTMLElement, begin: (event: PointerEvent) => LensGesture | undefined) {
  let drag: { id: number; x: number; y: number; moved: boolean; gesture: LensGesture } | undefined;
  let suppressClick = false;
  const end = () => {
    const active = drag;
    drag = undefined;
    rail.removeAttribute("data-dragging");
    rail.removeAttribute("data-drag-armed");
    return active;
  };
  const cancel = () => {
    const active = end();
    if (!active) return false;
    suppressClick = active.moved;
    if (active.gesture.capture.hasPointerCapture(active.id)) active.gesture.capture.releasePointerCapture(active.id);
    active.gesture.cancel();
    return true;
  };
  rail.addEventListener("pointerdown", event => {
    if (drag || !event.isPrimary || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    suppressClick = false;
    const gesture = begin(event);
    if (!gesture) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, gesture };
    rail.setAttribute("data-drag-armed", "");
    gesture.capture.setPointerCapture(event.pointerId);
  });
  const pull = (event: PointerEvent) => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      rail.setAttribute("data-dragging", "");
    }
    drag.gesture.move(dx, dy);
  };
  rail.addEventListener("pointermove", pull);
  rail.addEventListener("pointerup", event => {
    if (event.pointerId !== drag?.id) return;
    pull(event);
    const active = end()!;
    suppressClick = active.moved;
    active.gesture.release(active.moved, event);
  });
  for (const name of ["lostpointercapture", "pointercancel"] as const) {
    rail.addEventListener(name, event => {
      if (event.pointerId === drag?.id) cancel();
    });
  }
  rail.addEventListener("dragstart", event => {
    if (drag) event.preventDefault();
  });
  rail.addEventListener("click", event => {
    if (!event.detail || !suppressClick) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  return cancel;
}

/** Move one highlight between targets without changing the selection on hover. */
const mountedTracks = new WeakSet<HTMLElement>();
export function mountTrack(track: HTMLElement): void {
  if (mountedTracks.has(track)) return;
  mountedTracks.add(track);
  const lens = track.querySelector<HTMLElement>(".track-lens");
  if (!lens) return;
  const segments = track.matches(".kit-segments");
  const recessed = segments && track.dataset.surface === "inset";
  const selector = segments ? "label" : "a";
  const links = [...track.querySelectorAll<HTMLElement>(selector)];
  const face = lens.querySelector<HTMLElement>(".lg-frost");
  if (!links.length || !face) return;
  let hovered: HTMLElement | null = null;
  let focused: HTMLElement | null = null;
  const list = track.querySelector<HTMLElement>(":scope.vertical-track > :is(ul, ol)");
  const grid = track.dataset.track === "grid";
  let handle: HTMLElement | null = null;
  let landing: HTMLElement | null = null;
  let commit = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const moveLabels = list && animateLabels(lens, list);
  // Match the CSS anchor's fractional dimensions on the first measurement
  // and when returning from a hover. Integer offsets can move the rim.
  const geometry = (item: HTMLElement, bounds = track.getBoundingClientRect()) => {
    const rect = item.getBoundingClientRect();
    return {
      item,
      x: rect.left - bounds.left - (recessed ? track.clientLeft : 0),
      y: list || grid ? rect.top - bounds.top : 0,
      w: rect.width,
      h: rect.height,
    };
  };
  // Keep the displacement map at a stable size until the horizontal slide ends.
  let baseWidth = 0;
  let targetWidth = 0;
  let fitFrame = 0;
  const fit = () => {
    fitFrame = 0;
    if (track.hasAttribute("data-dragging")) return;
    if (lens.getAnimations().some(a => a instanceof CSSTransition && a.transitionProperty === "scale")) return;
    baseWidth = targetWidth;
    lens.removeAttribute("data-stretch");
    lens.style.removeProperty("scale");
    lens.style.setProperty("--tab-w", baseWidth + "px");
  };
  if (!list && !grid) {
    const finish = (event: TransitionEvent) => {
      if (event.target === lens && event.propertyName === "scale") fit();
    };
    lens.addEventListener("transitionend", finish);
    lens.addEventListener("transitioncancel", finish);
  }
  const place = (tab: ReturnType<typeof geometry>, dx = 0, dy = 0, w = tab.w, h = tab.h) => {
    const left = list ? dx : tab.x + (tab.w - w) / 2 + dx;
    if (!list && !grid) {
      targetWidth = w + 4;
      if (!baseWidth || reduced.matches || !track.hasAttribute("data-lit")) baseWidth = targetWidth;
      if (targetWidth !== baseWidth || lens.hasAttribute("data-stretch")) {
        lens.setAttribute("data-stretch", "");
        lens.style.scale = targetWidth / baseWidth + " 1";
        if (!fitFrame && !track.hasAttribute("data-dragging")) fitFrame = requestAnimationFrame(fit);
      }
      w = baseWidth - 4;
    }
    lens.style.setProperty("--tab-x", left + "px");
    lens.style.setProperty("--tab-y", (tab.y + (list ? (tab.h - h) / 2 : 0) + dy) + "px");
    lens.style.setProperty("--tab-w", w + 4 + "px");
    lens.style.setProperty("--tab-h", h + "px");
  };
  const sync = () => {
    if (track.hasAttribute("data-drag-armed")) return;
    const item = landing ?? focused ?? hovered ?? track.querySelector<HTMLElement>(segments ? "label:has(:checked)" : "a[aria-current]:not([hidden])");
    if (item) {
      // Start on the target after a full fade. A quick reversal keeps moving.
      // The CSS anchor already occupies the initial selection. Switching
      // to measured coordinates must not animate from a zero translation.
      const slide = track.hasAttribute("data-ready") &&
        (track.hasAttribute("data-lit") || Number(getComputedStyle(face).opacity) > 0);
      const tab = geometry(item);
      track.toggleAttribute("data-slide", slide);
      place(tab);
    }
    if (handle !== item) {
      handle?.removeAttribute("data-lens-handle");
      if (links.length > 1) item?.setAttribute("data-lens-handle", "");
      handle = item;
    }
    track.toggleAttribute("data-lit", !!item);
  };

  // Keep the active row in view after a layout or section change. Hovering
  // and leaving the rail should never undo the reader's own scrolling.
  const scroller = list ? track.closest<HTMLElement>(".docs-nav, .article-toc") : null;
  const revealCurrent = () => {
    const active = track.querySelector("a[aria-current]:not([hidden])");
    if (!scroller || !active || track.hasAttribute("data-drag-armed") || scroller.scrollHeight <= scroller.clientHeight) return;
    const view = scroller.getBoundingClientRect();
    const row = active.getBoundingClientRect();
    if (row.top < view.top || row.bottom > view.bottom) {
      scroller.scrollTop += row.top - view.top - (view.height - row.height) / 2;
    }
  };
  const measure = () => {
    if (list) revealCurrent();
    sync();
  };
  const resize = new ResizeObserver(() => {
    measure();
    track.toggleAttribute("data-ready", true);
  });
  resize.observe(track);
  for (const link of links) {
    resize.observe(link);
    link.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch" || track.hasAttribute("data-drag-armed") || landing) return;
      track.removeAttribute("data-settling");
      focused = null;
      hovered = link;
      sync();
    });
    link.addEventListener("focusin", () => {
      if (link.matches(":focus-visible, :has(:focus-visible)")) {
        hovered = null;
        focused = link;
      }
      sync();
    });
    link.addEventListener("focusout", () => {
      focused = null;
      sync();
    });
  }
  if (segments) {
    track.addEventListener("change", event => {
      // A scroll-driven selection can change while the pointer rests on a label.
      if (!event.isTrusted && track.closest(".demo-stage")) hovered = null;
      sync();
    });
    track.querySelector("input")?.form?.addEventListener("reset", () => requestAnimationFrame(sync));
  }
  track.addEventListener("pointerleave", () => {
    hovered = null;
    sync();
  });
  const cancelDrag = mountLensDrag(track, event => {
    if (links.length < 2 || !handle || !track.hasAttribute("data-lit")) return;
    const box = lens.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (!box.width || !box.height || x < box.left || x > box.right || y < box.top || y > box.bottom) return;
    const capture = event.target instanceof Element ? event.target.closest(selector) ?? track : track;
    if (event.pointerType === "touch" && !capture.hasAttribute("data-lens-handle")) return;
    if (landing) {
      clearTimeout(commit);
      commit = 0;
      landing = null;
    }
    const bounds = track.getBoundingClientRect();
    const tabs = links.filter(item => !item.hidden).map(item => {
      const tab = geometry(item, bounds);
      return { ...tab, cx: tab.x + tab.w / 2, cy: tab.y + tab.h / 2 };
    });
    if (tabs.length < 2) return;
    // The recessed border sits outside the lens's positioning area.
    const originX = box.left + box.width / 2 - bounds.left - (recessed ? track.clientLeft : 0);
    const originY = box.top + box.height / 2 - bounds.top;
    const nearest = (cx: number, cy: number) => {
      const distance = (tab: typeof tabs[number]) => Math.hypot(list ? 0 : tab.cx - cx, list || grid ? tab.cy - cy : 0);
      return tabs.reduce((a, b) => distance(a) <= distance(b) ? a : b);
    };
    const start = nearest(originX, originY);
    const initial = start.item;
    const minX = Math.min(...tabs.map(tab => tab.cx));
    const maxX = Math.max(...tabs.map(tab => tab.cx));
    const minY = Math.min(...tabs.map(tab => tab.cy));
    const maxY = Math.max(...tabs.map(tab => tab.cy));
    const axis = list ? "cy" : "cx";
    const ordered = [...tabs].sort((a, b) => a[axis] - b[axis]);
    const rubber = (n: number, min: number, max: number) => {
      const stop = Math.min(max, Math.max(min, n));
      return recessed || reduced.matches ? stop : stop + resistPull(n - stop, Math.min(68, Math.max(16, (max - min) * .28)));
    };
    const settle = (item: HTMLElement) => {
      track.setAttribute("data-settling", "");
      place(geometry(item));
    };
    let selected = initial;
    const scrollStart = scroller?.scrollTop ?? 0;
    const view = scroller && scroller.scrollHeight > scroller.clientHeight ? scroller.getBoundingClientRect() : null;
    let previousX = originX, previousY = originY;
    const moveLens = (dx: number, dy: number) => {
      // Keep the lens under the pointer as rows scroll past it.
      if (scroller) dy += scroller.scrollTop - scrollStart;
      const cx = list ? originX + (reduced.matches ? 0 : resistPull(dx, 6)) : rubber(originX + dx, minX, maxX);
      const cy = view ? Math.max(minY, Math.min(maxY, originY + dy))
        : list || grid ? rubber(originY + dy, minY, maxY) : originY + (reduced.matches ? 0 : resistPull(dy, 6));
      const next = nearest(cx, cy);
      selected = next.item;
      const along = list ? cy : cx;
      const after = ordered.findIndex(tab => tab[axis] > along);
      const a = ordered[after < 0 ? ordered.length - 1 : Math.max(0, after - 1)];
      const b = ordered[after < 0 ? ordered.length - 1 : after];
      const span = b[axis] - a[axis];
      const fraction = span ? easePull((along - a[axis]) / span) : 0;
      const width = grid ? start.w : a.w + (b.w - a.w) * fraction;
      const height = grid ? start.h : a.h + (b.h - a.h) * fraction;
      place(next, list ? cx - originX : cx - next.cx, recessed ? 0 : cy - next.cy, width, height);
      if (cx !== previousX || cy !== previousY) moveLabels?.();
      previousX = cx;
      previousY = cy;
    };

    let frame = 0;
    let lastTime = 0;
    let dragX = 0, dragY = 0;
    const scroll = (now: number) => {
      frame = 0;
      if (!view || !scroller) return;
      const pointer = y + dragY;
      const band = Math.min(44, view.height / 3);
      const pull = Math.max(0, pointer - view.bottom + band) - Math.max(0, view.top + band - pointer);
      if (!pull) return;

      // Stop once the group's end row clears the scroll button.
      const limit = pull > 0
        ? Math.min(scroller.scrollHeight - scroller.clientHeight, Math.ceil(scrollStart + bounds.bottom - view.bottom + 24))
        : Math.max(0, Math.floor(scrollStart + bounds.top - view.top - 24));
      const before = scroller.scrollTop;
      const remaining = (limit - before) * Math.sign(pull);
      if (remaining <= 0.5) {
        moveLens(dragX, dragY);
        return;
      }
      const speed = Math.min(1, Math.abs(pull) / band) * 0.48;
      const step = Math.max(1, Math.min(50, now - lastTime) * speed);
      lastTime = now;
      // The fixed anchor follows scrollTop on the next paint. Measure the
      // lens and its labels together before moving the scrollport.
      const delta = Math.sign(pull) * Math.min(step, remaining);
      moveLens(dragX, dragY + delta);
      scroller.scrollTop = before + delta;
      if (scroller.scrollTop !== before) frame = requestAnimationFrame(scroll);
      else moveLens(dragX, dragY);
    };
    return {
      capture: segments && event.target instanceof HTMLInputElement ? event.target : capture,
      move(dx, dy) {
        moveLens(dx, dy);
        if (!view) return;
        dragX = dx;
        dragY = dy;
        if (!frame) {
          lastTime = performance.now();
          frame = requestAnimationFrame(scroll);
        }
      },
      release(dragged, event) {
        cancelAnimationFrame(frame);
        if (!dragged) {
          sync();
          return;
        }
        // Capture routes pointerup to the original link. Hit-test the actual drop point.
        const drop = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(selector);
        if (drop && links.includes(drop)) selected = drop;
        if (segments) {
          const input = selected.querySelector("input")!;
          hovered = null;
          focused = null;
          settle(selected);
          input.click();
          input.focus({ preventScroll: true });
          sync();
          return;
        }
        if (selected === initial) {
          settle(initial);
          return;
        }
        if (selected instanceof HTMLAnchorElement && selected.href === location.href) {
          hovered = selected;
          focused = null;
          settle(selected);
          sync();
          return;
        }
        landing = selected;
        settle(selected);
        const activate = () => {
          commit = 0;
          landing = null;
          hovered = selected;
          focused = null;
          selected.click();
          sync();
        };
        if (reduced.matches || document.documentElement.dataset.static) activate();
        else commit = window.setTimeout(activate, lensCommitDelay);
      },
      cancel() {
        cancelAnimationFrame(frame);
        settle(initial);
      },
    };
  });
  const resetDrag = () => {
    cancelDrag();
    clearTimeout(commit);
    commit = 0;
    landing = null;
    sync();
  };
  track.addEventListener("keydown", event => {
    if (event.key === "Escape" && (cancelDrag() || landing)) {
      event.preventDefault();
      resetDrag();
    }
  });
  addEventListener("pagehide", resetDrag);
  addEventListener("pageshow", event => { if (event.persisted) resetDrag(); });
  new MutationObserver(() => {
    if (list && !hovered && !focused) revealCurrent();
    sync();
  }).observe(track, { subtree: true, attributeFilter: ["aria-current"] });
}

// Keep both destinations as ordinary links for keyboard users and no-script visits.
function mountVersionAxis(rail: HTMLElement): void {
  const links = [...rail.querySelectorAll("a")];
  const current = links.findIndex(link => link.hasAttribute("aria-current"));
  if (links.length < 2 || current < 0) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = current;
  let commit = 0;

  const preview = (position: number, x = 0, y = 0, carry = 0) => {
    rail.style.setProperty("--position", String(position));
    rail.style.setProperty("--pull-x", x + "px");
    rail.style.setProperty("--pull-y", y + "px");
    rail.style.setProperty("--carry", carry + "px");
    selected = Math.round(position);
    links.forEach((link, i) => link.toggleAttribute("data-preview", i === selected));
  };
  const reset = () => {
    clearTimeout(commit);
    commit = 0;
    cancelDrag();
    preview(current);
  };
  const cancelDrag = mountLensDrag(rail, event => {
    const width = rail.clientWidth;
    if (!width || commit) return;
    const step = links[current].offsetWidth;
    if (!step) return;
    const limit = Math.min(68, width * 0.28);
    return {
      capture: (event.target as Element).closest("a") ?? rail,
      move(dx, dy) {
        // Give the lens a short lead before pulling the scale into the next tick.
        const delta = Math.sign(dx) * Math.max(0, Math.abs(dx) - 8);
        const position = Math.max(0, Math.min(links.length - 1, current + delta / step));
        if (reduced.matches) preview(position);
        else preview(position, resistPull(dx, limit), resistPull(dy, 6), resistPull(delta, limit));
      },
      release() {
        const target = selected;
        preview(target);
        if (target === current) return;
        const navigate = () => location.assign(links[target].href);
        if (reduced.matches || document.documentElement.dataset.static) navigate();
        else commit = window.setTimeout(navigate, lensCommitDelay);
      },
      cancel() { preview(current); },
    };
  });
  rail.addEventListener("click", event => {
    if (commit ||
        (!event.metaKey && !event.ctrlKey && !event.shiftKey && links[current].contains(event.target as Node))) {
      event.preventDefault();
    }
  });
  rail.addEventListener("keydown", event => {
    if (event.key === "Escape" && (cancelDrag() || commit)) {
      event.preventDefault();
      reset();
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    links[index + (event.key === "ArrowLeft" ? -1 : 1)]?.focus();
  });
  addEventListener("pageshow", reset);
  addEventListener("pagehide", reset);
  reset();
}

function mountFieldFocus(): void {
  // Browsers can match :focus-visible on a text field even after a mouse click.
  const root = document.documentElement;
  document.addEventListener("pointerdown", () => root.toggleAttribute("data-pointer-focus", true), true);
  document.addEventListener("keydown", event => {
    // Typing in a clicked field keeps its focus treatment until keyboard navigation.
    if (event.key === "Tab" || !(event.target instanceof Element && event.target.matches("input, textarea, select"))) {
      root.removeAttribute("data-pointer-focus");
    }
  }, true);
}

function mountGlassHighlights(): void {
  if (document.documentElement.dataset.static) return;
  const motion = matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)");
  const solid = matchMedia("(prefers-reduced-transparency: reduce)");
  const template = document.querySelector<HTMLTemplateElement>("#glass-highlight")!;
  type Light = ReturnType<typeof createHighlight>;
  // The current pane and the previous pane fading out share two buffers.
  const pool: Light[] = [];
  let light: Light | undefined;
  function activate(pane: Element | null) {
    if (light?.layer.parentElement === pane) return;
    light?.layer.removeAttribute("data-active");
    if (!pane) {
      light = undefined;
      return;
    }
    const previous = pool.find(item => item.layer.parentElement === pane);
    if (!previous && pool.length < 2) pool.push(createHighlight(template));
    light = previous ?? pool.find(item => item !== light)!;
    light.attach(pane);
  }
  const hostSelector = ":is(.lens-glass, .lg-inset):not(.track-lens), .select-picker-options, [data-track], [data-version-rail]";
  let surface: Element | null = null;
  let arrow: Element | null = null;
  let x = 0, y = 0, frame = 0;

  const position = () => {
    frame = 0;
    // The native select receives pointer events over both the field and its arrow.
    const bounds = arrow?.getBoundingClientRect();
    const next = bounds && x >= bounds.left && x < bounds.right && y >= bounds.top && y < bounds.bottom
      ? arrow : surface;
    activate(next);
    if (!light) return;
    const { layer } = light;
    const rect = layer.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Undo the hover scale before positioning the light in the pane.
    const width = layer.offsetWidth;
    const height = layer.offsetHeight;
    const localX = (x - rect.left) * width / rect.width;
    const localY = (y - rect.top) * height / rect.height;
    // A navigation lens can slide under a stationary pointer.
    if (next?.getAnimations().some(a => a instanceof CSSTransition &&
          ["translate", "transform", "scale", "width", "height"].includes(a.transitionProperty))) schedule();
    light.draw(localX, localY, width, height);
    layer.toggleAttribute("data-active", true);
  };
  const schedule = () => {
    if ((surface || arrow || light) && !frame) frame = requestAnimationFrame(position);
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    x = event.clientX;
    y = event.clientY;
    schedule();
  };
  const leave = () => {
    activate(null);
    surface = null;
    arrow = null;
  };

  document.addEventListener("pointerover", event => {
    if (!motion.matches || solid.matches || event.pointerType === "touch" || !(event.target instanceof Element)) return;
    // Only the innermost control lights up. Tracks receive input for their lens.
    const dropdown = event.target.closest(".dropdown");
    const openMenu = dropdown?.querySelector(":scope > .lang-menu:popover-open");
    // Route options and triggers to the surface that is actually visible.
    const menuGlass = dropdown?.hasAttribute("data-detached") && openMenu?.contains(event.target)
      ? openMenu.querySelector(":scope > .lang-sheet")
      : dropdown?.querySelector(":scope > .dropdown-pane");
    // Native inputs cover their glass siblings for hit testing.
    const control = event.target.closest(".choice-key, .ui-slide");
    const host = control
      ? control.querySelector(":scope > :enabled ~ :is(.choice-tile, .slide-thumb)")
      : menuGlass ?? event.target.closest(hostSelector);
    surface = !host || host.querySelector(":scope > .lg-content > :disabled") ? null
      : host.matches(".lens-glass, .lg-inset, .select-picker-options") ? host
      : host.querySelector(":scope > .track-lens");
    arrow = event.target.matches("select:enabled")
      ? event.target.nextElementSibling?.closest(".select-glass") ?? null
      : null;
    move(event);
  }, { passive: true });
  document.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("pointerout", event => {
    if (!event.relatedTarget && event.pointerType !== "touch") leave();
  });
  document.addEventListener("pointercancel", leave);
  addEventListener("blur", leave);
  addEventListener("pagehide", leave);
  addEventListener("scroll", schedule, { capture: true, passive: true });
  addEventListener("resize", schedule);
  motion.addEventListener("change", leave);
  solid.addEventListener("change", leave);
}

function mountSlideTicks(rail: HTMLElement): void {
  const input = rail.parentElement!.querySelector<HTMLInputElement>('input[type="range"][step]');
  if (!input) return;
  const step = Number(input.step);
  const span = Number(input.max || 100) - Number(input.min || 0);
  if (!(step > 0 && step <= span)) return;
  // Without a minimum, the native range uses its initial value as the step base.
  const base = input.min ? 0 : Number(input.defaultValue || 0);
  const offset = ((base % step) + step) % step;
  rail.style.setProperty("--tick-start", offset / span * 100 + "%");
  rail.style.setProperty("--tick-step", step / span * 100 + "%");
  rail.setAttribute("data-ticks", "");
}

function mountSlide(track: HTMLElement): void {
  const input = track.querySelector("input")!;
  const range = input.type === "range";
  if (range) {
    const sync = () => {
      const min = Number(input.min || 0);
      const max = Number(input.max || 100);
      const ratio = max > min ? (input.valueAsNumber - min) / (max - min) : 0;
      track.style.setProperty("--position", String(ratio));
    };
    input.addEventListener("input", sync);
    input.addEventListener("change", sync);
    input.form?.addEventListener("reset", () => requestAnimationFrame(sync));
    addEventListener("pageshow", sync);
    sync();
  }

  const thumb = track.querySelector<HTMLElement>(".slide-thumb")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const reset = () => {
    thumb.style.removeProperty("--pull-x");
    thumb.style.removeProperty("--pull-y");
    if (!range) track.style.removeProperty("--position");
    track.removeAttribute("data-on");
  };
  const cancel = mountLensDrag(track, event => {
    if (event.target !== input || input.matches(":disabled")) return;
    const travel = input.clientWidth - thumb.offsetWidth;
    if (travel <= 0) return;
    const box = thumb.getBoundingClientRect();
    const rail = input.getBoundingClientRect();
    const clamp = (x: number) => Math.max(0, Math.min(travel, x));
    // A track click centers the range thumb. Grabbing the glass keeps the grip offset.
    const start = range && (event.clientX < box.left || event.clientX > box.right)
      ? clamp(event.clientX - rail.left - box.width / 2)
      : box.left - rail.left;
    // Keep half of the 4 px inset clear, even on a diagonal pull.
    const limit = track.hasAttribute("data-recessed") ? 2 : 6;
    let position = start / travel;
    return {
      capture: input,
      move(dx, dy) {
        const x = start + dx;
        const bounded = clamp(x);
        // Native ranges own the value. Elastic travel affects only the glass.
        if (!range) {
          position = bounded / travel;
          track.style.setProperty("--position", String(position));
          track.toggleAttribute("data-on", position >= 0.5);
        }
        if (!reduced.matches) {
          thumb.style.setProperty("--pull-x", resistPull(x - bounded, limit) + "px");
          thumb.style.setProperty("--pull-y", resistPull(dy, limit) + "px");
        }
      },
      release(dragged) {
        reset();
        // Native activation fires input and change once, only on a state change.
        if (!range && dragged && input.checked !== (position >= 0.5)) input.click();
      },
      cancel: reset,
    };
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Escape" && cancel()) event.preventDefault();
  });
  addEventListener("blur", cancel);
  addEventListener("pagehide", cancel);
}

export function initControls(): void {
  mountFieldFocus();
  document.querySelectorAll<HTMLElement>(".ui-slide:not([data-recessed]) > .slide-rail").forEach(mountSlideTicks);
  document.querySelectorAll<HTMLElement>("[data-slide-kind]").forEach(mountSlide);
  document.querySelectorAll<HTMLElement>("[data-version-rail]").forEach(mountVersionAxis);
  document.querySelectorAll<HTMLElement>("[data-track]").forEach(mountTrack);
  mountGlassHighlights();
}
