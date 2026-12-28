// Each reference lens spans [-1, 1] on both axes. The backdrop lies at z = 0.
// Limit the slope on small controls so adjacent rays don't cross at the corners.
// The physical half-width of the reference lens is radius × travel in CSS pixels.
const compact = { exponent: 3.35, corner: 0.87, base: 0.06, radius: 11.2 };
const broad = { exponent: 4.7, corner: 0.92, base: 0.04, radius: 10.4 };
export const shapes = {
  small:  { rim: 12, travel: 3.8, profile: compact },
  button: { rim: 24, travel: 7, profile: compact },
  wide:   { rim: 20, travel: 7, profile: compact },
  panel:  { rim: 54, travel: 12, profile: broad },
};

export const glassIndex = 1.5;
export const blueIndex = 1.58;
const rise = 0.42;
const edge = 0.99999;
const roll = 1 / 1.4;

type Shape = typeof shapes.panel;

// Fade the signed distance to each pair of edges independently. The
// quintic has zero first and second derivatives at both ends.
function edgeWeight(position: number, panel: boolean) {
  const distance = 1 - Math.abs(position);
  // The blend reaches black 16 CSS px from a panel edge, or 10 px
  // from a button edge. Shrink it with the nine-slice field.
  const t = Math.max(0, 1 - distance / (panel ? 16 / shapes.panel.rim : 10 / shapes.button.rim));
  return t * t * t * (10 - 15 * t + 6 * t * t);
}

function profile(shape: Shape, position: number) {
  const { exponent } = shape.profile;
  const u = Math.abs(position);
  const remaining = 1 - edge * u ** exponent;
  const rate = edge * exponent * u ** (exponent - 1);
  const slope = rate * roll * remaining ** (roll - 1);
  const second = u === 0 ? 0 : slope * ((exponent - 1) / u + (1 - roll) * rate / remaining);
  return {
    drop: 1 - remaining ** roll, slope: Math.sign(position) * slope, second,
    weight: edgeWeight(position, shape.profile === broad),
  };
}

type Axis = ReturnType<typeof profile>;

function combine(shape: Shape, u: Axis, v: Axis) {
  const { corner, base, radius } = shape.profile;
  const z = base + rise * (1 - u.drop - v.drop + corner * u.drop * v.drop);
  const a = rise * (1 - corner * v.drop);
  const b = rise * (1 - corner * u.drop);
  const sx = a * u.slope;
  const sy = b * v.slope;
  const nz = 1 / Math.sqrt(1 + sx * sx + sy * sy);

  // Twice the mean curvature is the divergence of the unit normal.
  // Include the mixed derivative where the two shoulders meet.
  const cross = -rise * corner * u.slope * v.slope;
  const divergence = ((1 + sy * sy) * a * u.second + (1 + sx * sx) * b * v.second
    - 2 * sx * sy * cross) * nz * nz * nz;
  const bend = Math.abs(divergence);
  const rim = 1 - (1 - u.weight) * (1 - v.weight);
  const coverage = rim * bend / (bend + (shape.profile === broad ? 0.18 : 0.38));
  return { height: z * radius * shape.travel, nx: sx * nz, ny: sy * nz, nz, divergence, coverage };
}

/** Evaluate the surface with +Y up and +Z toward the viewer. */
export function surface(shape: Shape, x: number, y: number) {
  return combine(shape, profile(shape, x), profile(shape, y));
}

/** Sample the blend mask without exposing the field's encoding. */
export function rimCoverage(shape: Shape, x: number, y: number) {
  return surface(shape, x, y).coverage;
}

/** Reuse each axis sample across rows and columns of the positive quadrant. */
export function surfaceGrid(shape: Shape, size: number) {
  const axis = Array.from({ length: size }, (_, i) => profile(shape, i / size));
  return (x: number, y: number) => combine(shape, axis[x], axis[y]);
}

/** Refract an orthographic ray (0, 0, -1) from air into glass and intersect z = 0. */
export function refract({ height, nx, ny, nz }: ReturnType<typeof surface>, index: number) {
  const eta = 1 / index;
  const cosT = Math.sqrt(1 - eta ** 2 * (1 - nz ** 2));
  const bend = cosT - eta * nz;
  const distance = height / (eta + bend * nz);
  return { dx: -distance * bend * nx, dy: -distance * bend * ny };
}
