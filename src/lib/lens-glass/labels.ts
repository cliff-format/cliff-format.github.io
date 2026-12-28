// Give each label its own sampling origin so icons and focus rings stay still.
const filters = new WeakMap<HTMLElement, NonNullable<ReturnType<typeof createLens>>>();
const labelFadeMs = 100;
const solid = matchMedia("(forced-colors: active), (prefers-reduced-transparency: reduce), (prefers-reduced-motion: reduce)");
let nextId = 0;

function createLens() {
  const source = document.querySelector<SVGFEImageElement>("#cliff-lens-wide feImage");
  if (!source) return;
  const svg = "http://www.w3.org/2000/svg";
  const filter = document.createElementNS(svg, "filter");
  filter.id = "moving-labels-" + ++nextId;
  filter.setAttribute("color-interpolation-filters", "sRGB");
  filter.setAttribute("filterUnits", "userSpaceOnUse");
  filter.setAttribute("x", "-12");
  filter.setAttribute("y", "-12");
  // Use absolute units. A percentage would resolve against the zero-size SVG.
  filter.setAttribute("width", "0");
  filter.setAttribute("height", "0");
  const neutral = document.createElementNS(svg, "feFlood");
  neutral.setAttribute("flood-color", "#808080");
  neutral.setAttribute("result", "neutral");
  const image = source.cloneNode() as SVGFEImageElement;
  image.setAttribute("result", "field");
  for (const dimension of ["x", "y", "width", "height"]) image.setAttribute(dimension, "0");
  const merge = document.createElementNS(svg, "feMerge");
  for (const input of ["neutral", "field"]) {
    const layer = document.createElementNS(svg, "feMergeNode");
    layer.setAttribute("in", input);
    merge.append(layer);
  }
  // Smooth the displacement at the rim before sampling the original text.
  const edge = document.createElementNS(svg, "feGaussianBlur");
  edge.setAttribute("stdDeviation", "3");
  edge.setAttribute("edgeMode", "duplicate");
  edge.setAttribute("result", "mask");
  const bend = document.createElementNS(svg, "feDisplacementMap");
  bend.setAttribute("in", "SourceGraphic");
  bend.setAttribute("in2", "mask");
  bend.setAttribute("xChannelSelector", "R");
  bend.setAttribute("yChannelSelector", "G");
  // Smooth the displaced glyph's alpha as well as its color. Keep the
  // original glyph on a single layer throughout the transition.
  const smooth = document.createElementNS(svg, "feConvolveMatrix");
  smooth.setAttribute("order", "3");
  smooth.setAttribute("kernelMatrix", "0 1 0 1 20 1 0 1 0");
  filter.append(neutral, image, merge, edge, bend, smooth);
  source.closest("defs")!.append(filter);
  return { filter, image, bend, center: smooth.kernelMatrix.baseVal.getItem(4) };
}

function refractLabel(label: HTMLElement, rect: DOMRect, box: DOMRect, strength: number) {
  let lens = filters.get(label);
  if (!lens) {
    lens = createLens();
    if (!lens) return;
    filters.set(label, lens);
  }
  const { filter, image, bend, center } = lens;
  if (!label.style.filter) label.style.filter = `url(#${filter.id})`;
  setLength(filter.width, rect.width + 24);
  setLength(filter.height, rect.height + 24);
  setLength(image.x, box.left - rect.left);
  setLength(image.y, box.top - rect.top);
  setLength(image.width, box.width);
  setLength(image.height, box.height);
  const scale = Math.fround(14 * strength);
  if (bend.scale.baseVal !== scale) bend.scale.baseVal = scale;
  // The default divisor is the sum of the weights. Fade the four neighbours
  // out with the displacement, leaving the text sharp on the last frame.
  const weight = Math.round(24 / Math.max(0.01, strength)) - 4;
  if (center.value !== weight) center.value = weight;
}

// SVG stores lengths as floats. Avoid invalidating the filter for unchanged values.
function setLength(length: SVGAnimatedLength, value: number) {
  if (length.baseVal.value !== Math.fround(value)) length.baseVal.value = value;
}

/** Keep the original text under the moving lens. Only relax it after the slide ends. */
export function animateLabels(lens: HTMLElement, list: HTMLElement) {
  const labels = [...list.querySelectorAll<HTMLElement>(".track-label")];
  const outline = list.closest("[data-article-toc]");
  let slide: CSSTransition | undefined;
  let frame = 0;
  let last = 0;
  let dragUntil = 0;
  let progress = 0;
  let wasMoving = false;

  const update = (now: number) => {
    frame = 0;
    const elapsed = Math.max(0, now - last);
    last = now;
    const inMotion = slide?.playState === "running" || slide?.playState === "paused" || now < dragUntil;
    // A reversal continues from the current strength, including during recovery.
    // Don't charge the final moving frame against the fade after landing.
    if (inMotion || !wasMoving) {
      progress = Math.max(0, Math.min(1, progress + (inMotion ? elapsed : -elapsed) / labelFadeMs));
    }
    wasMoving = inMotion;
    const visible = lens.parentElement?.hasAttribute("data-lit") ? 1 : Number(getComputedStyle(lens, "::before").opacity);
    if ((!inMotion && !progress) || solid.matches || !visible || !lens.offsetWidth ||
        !document.documentElement.hasAttribute("data-refraction")) {
      progress = 0;
      for (const label of labels) label.style.removeProperty("filter");
      lens.removeAttribute("data-moving");
      slide = undefined;
      return;
    }
    const strength = visible * progress * progress * (3 - 2 * progress);
    const box = lens.getBoundingClientRect();
    const bounds = labels.map(label => label.getBoundingClientRect());
    labels.forEach((label, index) => {
      const rect = bounds[index];
      if (rect.bottom < box.top - 8 || rect.top > box.bottom + 8) {
        label.style.removeProperty("filter");
        return;
      }
      refractLabel(label, rect, box, strength);
    });
    frame = requestAnimationFrame(update);
  };
  const start = () => {
    if (frame || solid.matches) return;
    last = performance.now();
    lens.setAttribute("data-moving", "");
    frame = requestAnimationFrame(update);
  };
  lens.addEventListener("transitionrun", event => {
    if (event.target !== lens || event.propertyName !== "translate") return;
    // Let the compositor slide the reading marker as sections change. Only
    // sample individual labels when the reader interacts with the outline.
    if (outline && !outline.matches(":hover, :focus-within") && !lens.parentElement?.hasAttribute("data-settling")) return;
    slide = lens.getAnimations().find((a): a is CSSTransition =>
      a instanceof CSSTransition && a.transitionProperty === "translate");
    start();
  });
  return () => {
    // Bridge gaps between pointer events, but let a stationary drag settle.
    dragUntil = performance.now() + 80;
    start();
  };
}
