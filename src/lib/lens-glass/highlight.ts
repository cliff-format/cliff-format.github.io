import { glassIndex, shapes, surface, surfaceGrid } from "./surface.ts";

type Profile = keyof typeof shapes;
const fields = new Map<Profile, { values: Float32Array; sample: ReturnType<typeof surfaceGrid> }>();
const radius = 64;
const maxScale = 2;
const columns = new Int16Array(2 * radius * maxScale);
const reflectance = ((glassIndex - 1) / (glassIndex + 1)) ** 2;
const cube = (t: number) => t * t * t;

// Sample a single quadrant at half-pixel intervals. At 1× the sample centers
// coincide with those of the refraction map. Fill only the texels we visit.
function fieldFor(name: Profile) {
  let field = fields.get(name);
  if (!field) {
    const size = 2 * shapes[name].rim + 1;
    field = { values: new Float32Array(size * size * 5), sample: surfaceGrid(shapes[name], size) };
    fields.set(name, field);
  }
  return field;
}

// Fold the nine slices around the flat center. A short pane contracts both
// axes together, exactly like the SVG field. The sign restores orientation.
function coordinate(p: number, length: number, scale: number, size: number) {
  const d = Math.min(p, length - p);
  return Math.sign(p - length / 2) * Math.max(0, Math.min(size - 1, size - d * scale));
}

const nearest = (p: number) => Math.sign(p) * Math.round(Math.abs(p));

/** Paint a square light patch and return its origin in the pane's CSS pixels. */
export function renderReflection(image: Pick<ImageData, "width" | "data">, profile: Profile,
  w: number, h: number, x: number, y: number) {
  const step = 2 * radius / image.width;
  const left = Math.round(x / step) * step - radius;
  const top = Math.round(y / step) * step - radius;
  const shape = shapes[profile];
  const { values: field, sample } = fieldFor(profile);
  const size = shape.rim * 2 + 1;
  const rim = Math.max(1, Math.floor(Math.min(shape.rim, w / 2, h / 2)));
  const scale = shape.rim * 2 / rim;
  const focus = rim * rim * 0.25;
  const target = surface(shape, coordinate(x, w, scale, size) / size, coordinate(y, h, scale, size) / size);
  // Fade the extra rim light as the pointer reaches the flat face.
  // The response falls to half at a normal tilt of about 17 degrees.
  const rimLight = 1 - target.nz ** 16;
  const { data, width } = image;
  const start = Math.max(0, Math.ceil(-left / step - 0.5));
  const end = Math.min(width, Math.ceil((w - left) / step - 0.5));
  data.fill(0);
  for (let col = start; col < end; col++) {
    columns[col] = nearest(coordinate(left + (col + 0.5) * step, w, scale, size));
  }
  for (let row = 0; row < width; row++) {
    const v = top + (row + 0.5) * step;
    if (v < 0 || v >= h) continue;
    const iy = nearest(coordinate(v, h, scale, size));
    const base = Math.abs(iy) * size;
    const dy = v - y;
    for (let col = start; col < end; col++) {
      const u = left + (col + 0.5) * step;
      const dx = u - x;
      const r2 = dx * dx + dy * dy;
      if (r2 >= radius * radius) continue;

      const ix = columns[col];
      const i = (base + Math.abs(ix)) * 5;
      if (!field[i + 2]) {
        const n = sample(Math.abs(ix), Math.abs(iy));
        field[i] = n.nx;
        field[i + 1] = n.ny;
        field[i + 2] = n.nz;
        field[i + 3] = n.coverage;
        // Schlick reflectance for the same air-to-glass interface as the lens.
        field[i + 4] = reflectance + (1 - reflectance) * (1 - n.nz) ** 5;
      }
      const nx = ix < 0 ? -field[i] : field[i];
      const ny = iy < 0 ? -field[i + 1] : field[i + 1];
      const nz = field[i + 2];
      const coverage = field[i + 3] * rimLight;

      // Reflect an area light aimed at the pointer. Its half-vector is
      // the normal under the pointer. All falloffs share that direction.
      const alignment = nx * target.nx + ny * target.ny + nz * target.nz;
      const distance = r2 + focus * (1 - alignment);
      const across = dx * nx + dy * ny;
      const spread = across * across;
      const halo = cube(Math.max(0, 1 - distance / (radius * radius)));
      const spot = cube(Math.max(0, 1 - (distance + 2 * spread) / (30 * 30)));
      const glint = cube(Math.max(0, 1 - (distance + 4 * spread) / (18 * 18)));
      const response = (0.075 + 0.08 * coverage * (2 - target.nz)) * halo
        + (0.07 + 0.18 * coverage + 0.16 * (1 - nz)) * spot
        + (0.12 * coverage + field[i + 4]) * glint;
      const j = (row * width + col) * 4;
      // White light on every material. Only its intensity varies.
      data[j] = data[j + 1] = data[j + 2] = 255;
      data[j + 3] = 255 * response;
    }
  }
  return { left, top };
}

export function createHighlight(template: HTMLTemplateElement) {
  const layer = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  const canvas = layer.querySelector("canvas")!;
  const context = canvas.getContext("2d");
  if (!context) layer.setAttribute("data-fallback", "");
  const diameter = 2 * radius;
  canvas.style.width = canvas.style.height = diameter + "px";
  let image: ImageData | undefined;
  let profile: Profile = "button";
  let lastX = NaN, lastY = NaN, lastWidth = 0, lastHeight = 0;

  function attach(pane: Element) {
    lastX = NaN;
    if (layer.parentElement !== pane) pane.append(layer);
    const name = getComputedStyle(layer).getPropertyValue("--lg-profile").trim();
    profile = Object.hasOwn(shapes, name) ? name as Profile : "button";
  }

  function draw(x: number, y: number, width: number, height: number) {
    const pixels = Math.round(diameter * Math.max(1, Math.min(maxScale, devicePixelRatio)));
    // A fixed toolbar can receive scroll events without moving under the pointer.
    if (image?.width === pixels && lastX === x && lastY === y && lastWidth === width && lastHeight === height) return;
    if (!context) {
      canvas.style.translate = (x - radius) + "px " + (y - radius) + "px";
      return;
    }
    if (image?.width !== pixels) {
      canvas.width = canvas.height = pixels;
      image = context.createImageData(pixels, pixels);
    }
    const { left, top } = renderReflection(image, profile, width, height, x, y);
    canvas.style.translate = left + "px " + top + "px";
    context.putImageData(image, 0, 0);
    lastX = x;
    lastY = y;
    lastWidth = width;
    lastHeight = height;
  }
  return { layer, attach, draw };
}
