import sharp from "sharp";
import { blueIndex, glassIndex, refract, shapes, surface } from "./surface";

// B stores the local sample width. R and G stay available for the original
// displacement, including the single-sample comparison and moving labels.
const widthRange = 2.2;
const taps = [[-0.375, -0.125], [0.125, -0.375], [0.375, 0.125], [-0.125, 0.375]];

// Opposite taps keep each wavelength centered during motion. Reflect
// the second pair across the horizontal axis to sample both diagonals.
const motionTaps = [[-0.375, -0.17], [0.375, 0.17]];

export function sampleMatrices(scale: number, path: number, panel: boolean, moving: boolean) {
  const extent = widthRange * (panel && !moving ? 1.16 : 1) / scale;
  const grid = moving ? motionTaps : taps;
  return grid.map(([u, v]) => {
    const x = (path && !moving ? v : u) * extent;
    const y = (!path ? v : moving ? -v : u) * extent;
    return [1, 0, x, 0, 0, 0, 1, y, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0].join(" ");
  });
}

// Fixed-budget EWA over a rotated 2×2 grid. The footprint is J Jᵀ + I,
// where J maps an output pixel to the refracted backdrop. Opposite samples
// share a weight, so one byte stores the normalized share of the first pair.
function encodeField(offsets: ReturnType<typeof refract>[], size: number, scale: number, coverage: Buffer, path: number, fullWidthAt: number) {
  const pixels = Buffer.alloc(offsets.length * 3);
  const weights = Buffer.alloc(offsets.length);
  for (let i = 0; i < offsets.length; i++) {
    const x = i % size;
    const y = Math.floor(i / size);
    const left = offsets[x ? i - 1 : i];
    const right = offsets[x < size - 1 ? i + 1 : i];
    const top = offsets[y ? i - size : i];
    const bottom = offsets[y < size - 1 ? i + size : i];
    const sx = x === 0 || x === size - 1 ? 1 : 0.5;
    const sy = y === 0 || y === size - 1 ? 1 : 0.5;
    const xx = 1 + (right.dx - left.dx) * sx;
    const xy = (bottom.dx - top.dx) * sy;
    const yx = (left.dy - right.dy) * sx;
    const yy = 1 + (top.dy - bottom.dy) * sy;
    const a = 1 + xx * xx + xy * xy;
    const b = xx * yx + xy * yy;
    const c = 1 + yx * yx + yy * yy;
    const det = a * c - b * b;
    // Collapse the grid on the flat face. Bound its diameter by the
    // harmonic mean of the squared axes to keep samples inside the ellipse.
    // Resolve fractional shifts even where the Gaussian mask is black.
    // The sampled face becomes neutral once both offsets vanish.
    const shift = Math.hypot(offsets[i].dx, offsets[i].dy);
    const strength = Math.max(coverage[i] / 255, Math.min(1, shift / fullWidthAt));
    const width = Math.min(widthRange, Math.sqrt(2 * det / (a + c))) * Math.sqrt(strength);
    const weight = ([u, v]: number[]) => {
      const dx = (path ? v : u) * width;
      const dy = (path ? u : v) * width;
      const r2 = 4 * (c * dx * dx - 2 * b * dx * dy + a * dy * dy) / det;
      return Math.max(0, Math.exp(-2 * r2) - Math.exp(-2));
    };
    const first = weight(taps[0]);
    const second = weight(taps[1]);
    weights[i] = Math.round(255 * first / (first + second));
    pixels[3 * i] = Math.round(255 * (0.5 + offsets[i].dx / scale));
    pixels[3 * i + 1] = Math.round(255 * (0.5 - offsets[i].dy / scale));
    pixels[3 * i + 2] = Math.round(255 * width / widthRange);
  }
  return { pixels, weights };
}

// An SVG image without a viewBox lays out in the actual filter viewport.
// Stretch the neutral centre row and column, never the curved shoulders.
function fitRim(png: Buffer, rim: number) {
  const size = 2 * rim + 1;
  // Leave an unbroken centre pixel when the short side has an odd length.
  const r = `round(down,min(${rim}px,50vw,50vh),1px)`;
  // A shared feImage can reuse a calculated strip width from a narrower
  // control during motion. Stretch each strip across the full viewport.
  // Clip the horizontal pair in viewport coordinates, leaving 2px under
  // the corners so fractional edges blend with the matching displacement.
  const inset = `max(0px,${r} - 2px)`;
  const cuts = (length: string) => [
    { start: rim, span: 1, pos: "0%", length: "100%" },
    { start: 0, span: rim, pos: "0%", length: r },
    { start: rim + 1, span: rim, pos: `calc(${length} - ${r})`, length: r },
  ];
  const slices = cuts("100vh").flatMap(y => cuts("100vw").map(x => {
    const slice = `<svg x="${x.pos}" y="${y.pos}" width="${x.length}" height="${y.length}"
      viewBox="${x.start} ${y.start} ${x.span} ${y.span}" preserveAspectRatio="none"><use href="#map"/></svg>`;
    return x.span === 1 && y.span !== 1
      ? `<g style="clip-path:inset(0 ${inset}) view-box">${slice}</g>`
      : slice;
  }));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">
    <defs><image id="map" width="${size}" height="${size}" href="data:image/png;base64,${png.toString("base64")}"/></defs>
    ${slices.join("")}
  </svg>`;
  return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
}

async function makeField(name: keyof typeof shapes, density = 1) {
  const shape = shapes[name];
  const rim = shape.rim * density;
  const travel = shape.travel * density;
  const size = 2 * rim + 1;
  const normals = import.meta.env.DEV && density === 1 && (name === "panel" || name === "button") ? Buffer.alloc(size * size * 3) : undefined;
  const coverage = Buffer.alloc(size * size);
  const points: ReturnType<typeof surface>[] = [];

  for (let row = 0; row < size; row++) {
    const y = 1 - (2 * row + 1) / size;
    for (let col = 0; col < size; col++) {
      const x = (2 * col + 1) / size - 1;
      const point = surface(shape, x, y);
      coverage[points.length] = Math.round(255 * point.coverage);
      points.push(point);
      const i = 3 * (row * size + col);
      if (normals) {
        normals[i] = Math.round(127.5 * (1 + point.nx));
        normals[i + 1] = Math.round(127.5 * (1 + point.ny));
        normals[i + 2] = Math.round(127.5 * (1 + point.nz));
      }
    }
  }

  async function mapUrl(data: Buffer, channels: 3 | 1 = 3) {
    const image = await sharp(data, { raw: { width: size, height: size, channels } })
      .toColourspace(channels === 1 ? "b-w" : "srgb")
      .png({ adaptiveFiltering: true, compressionLevel: 9 }).toBuffer();
    return fitRim(image, rim);
  }
  const paths = [{ index: glassIndex, scale: 2 * travel }];
  if (density === 1 && name !== "small") paths.push({ index: blueIndex, scale: 2 * travel + 2.4 });
  // Red and green store independent pair weights for the two wavelengths.
  // Both paths read one nine-slice texture at the same scale.
  const shares = Buffer.alloc(points.length * 3);
  const rays = paths.map(({ index, scale }, path) => {
    const offsets = points.map(point => {
      const { dx, dy } = refract(point, index);
      return { dx: dx * density, dy: dy * density };
    });
    if (offsets.some(({ dx, dy }) => Math.max(Math.abs(dx), Math.abs(dy)) > scale / 2)) {
      throw new RangeError(`Displacement exceeds the ${name} field`);
    }
    const fullWidthAt = name === "panel" && density === 1 ? 0.75 : 1.5;
    const { pixels, weights } = encodeField(offsets, size, scale, coverage, path, fullWidthAt);
    for (let i = 0; i < weights.length; i++) shares[3 * i + path] = weights[i];
    return { pixels, scale };
  });
  return {
    name: density === 1 ? name : "panel-background",
    density,
    curvature: await mapUrl(coverage, 1),
    pairWeight: density === 1 ? await mapUrl(shares) : undefined,
    paths: await Promise.all(rays.map(async ({ pixels, scale }) => ({ url: await mapUrl(pixels), scale }))),
    normal: normals && await mapUrl(normals),
  };
}

// Astro evaluates this module once for all pages in a build.
export const fields = await Promise.all([
  ...(Object.keys(shapes) as (keyof typeof shapes)[]).map(name => makeField(name)),
  makeField("panel", 0.5),
]);

// Thousands of API pages use identical displacement maps. Let the browser
// cache those assets across navigations instead of repeating the base64 data.
export const sharedMaps = new Map<string, string>();
for (const field of fields) {
  sharedMaps.set(field.curvature, field.name + "-curvature");
  if (field.pairWeight) sharedMaps.set(field.pairWeight, field.name + "-weights");
  field.paths.forEach((path, index) => sharedMaps.set(path.url, field.name + "-" + index));
}
