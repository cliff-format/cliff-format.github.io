const scrollAreas = [
  ".docs-nav",
  ".article-toc",
  ".prose pre",
  "[data-prose-scroll]",
  "[data-scroll-sample]",
  ".search-body",
  ".lang-list",
  ".sheet-body",
  ".diff-body",
  ".icu-panel",
  ".sample-file pre",
  ".tour-stage [data-code-scene]",
  ".anatomy .file-blocks",
  ".compare-pane [data-panel]",
  ".review-notes .field-notes",
  ".benchmark ol",
  ".demo-stage .flow-track",
].join(", ");

const directions = {
  up: { edge: "top", step: -1 },
  down: { edge: "bottom", step: 1 },
} as const;

export function initScrollEdges(root: ParentNode = document): void {
  // Read all scrollports together. Reading scrollWidth inside closed details
  // forces the browser to lay out the hidden code examples.
  type Measure = () => (() => void) | undefined;
  const pending = new Set<Measure>();
  function flush() {
    const changes = Array.from(pending, measure => measure());
    pending.clear();
    for (const apply of changes) apply?.();
  }
  function enqueue(measure: Measure) {
    if (!pending.size) requestAnimationFrame(flush);
    pending.add(measure);
  }
  const initial: Measure[] = [];
  const sizes = new WeakMap<Element, Measure>();
  const resize = new ResizeObserver(entries => {
    for (const entry of entries) {
      const measure = sizes.get(entry.target);
      if (measure && entry.contentRect.width) pending.add(measure);
    }
    // Layout is already available here. Waiting for the next animation
    // frame would paint a resized code block with the old scroll range.
    if (pending.size) flush();
  });
  const watch = (el: Element, measure: Measure) => {
    sizes.set(el, measure);
    resize.observe(el);
  };

  for (const area of root.querySelectorAll<HTMLElement>(scrollAreas)) {
    area.dataset.scrollEdges = "";
    const frame = area.closest(".scroll-edge-frame");
    const sibling = area.nextElementSibling;
    const bar = sibling instanceof HTMLElement && sibling.matches(".prose-scrollbar") ? sibling : null;
    const barContent = bar?.querySelector<HTMLElement>(":scope > div");
    if (bar) {
      area.setAttribute("data-scroll-proxied", "");
      let position = 0;
      const sync = (source: HTMLElement, target: HTMLElement) => {
        if (source.scrollLeft === position) return;
        position = source.scrollLeft;
        target.scrollLeft = position;
      };
      area.addEventListener("scroll", () => sync(area, bar), { passive: true });
      bar.addEventListener("scroll", () => sync(bar, area), { passive: true });
    }
    const buttons = [...(frame?.querySelectorAll<HTMLButtonElement>("[data-scroll-toward]") ?? [])];
    for (const button of buttons) {
      const { step } = directions[button.dataset.scrollToward as keyof typeof directions];
      button.addEventListener("click", () => {
        if (button.getAttribute("aria-disabled") === "true") return;
        area.scrollBy({
          top: step * area.clientHeight * 0.75,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      });
    }
    const needsTabStop = !area.hasAttribute("tabindex") &&
      !area.querySelector("a[href], button, input, select, textarea, summary, [tabindex]");
    const measure: Measure = () => {
      if (area.closest("details:not([open]), dialog:not([open]), [hidden]")) return;
      const width = area.clientWidth;
      if (!width) return;
      const maxX = area.scrollWidth - width;
      // Preserve the content width through a viewport resize. A percentage
      // plus the old overflow would follow the viewport until observation.
      const barSize = (bar?.clientWidth || width) + maxX;
      const maxY = area.scrollHeight - area.clientHeight;
      const rtl = getComputedStyle(area).direction === "rtl";
      const left = area.scrollLeft;
      const x = rtl ? maxX + left : left;
      const y = area.scrollTop;
      const edges: string[] = [];
      if (y > 0.5) edges.push("top");
      if (maxY - y > 0.5) edges.push("bottom");
      if (x > 1) edges.push("left");
      if (maxX - x > 1) edges.push("right");
      const value = edges.join(" ");

      return () => {
        if (bar && barContent) {
          bar.hidden = maxX <= 1;
          if (maxX > 1) {
            const direction = rtl ? "rtl" : "ltr";
            if (bar.dir !== direction) bar.dir = direction;
            const size = `${barSize}px`;
            if (barContent.style.width !== size) {
              barContent.style.width = size;
              bar.scrollLeft = left;
            }
          }
        }
        if (value !== area.dataset.scrollEdges) area.dataset.scrollEdges = value;
        for (const button of buttons) {
          const { edge } = directions[button.dataset.scrollToward as keyof typeof directions];
          button.hidden = maxY <= 1;
          button.setAttribute("aria-disabled", String(!edges.includes(edge)));
        }
        if (needsTabStop) {
          if (value) area.tabIndex = 0;
          else area.removeAttribute("tabindex");
        }
      };
    };
    const schedule = () => enqueue(measure);
    watch(area, measure);
    if (bar) watch(bar, measure);
    for (const child of area.children) watch(child, measure);
    new MutationObserver(schedule).observe(area, { childList: true, characterData: true, subtree: true });
    area.addEventListener("scroll", schedule, { passive: true });
    initial.push(measure);
  }
  void document.fonts.ready.then(() => initial.forEach(enqueue));
}
