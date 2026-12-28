import assert from "node:assert/strict";
import { renderReflection } from "../src/lib/lens-glass/highlight.ts";
import { blueIndex, glassIndex, refract, rimCoverage, shapes, surface, surfaceGrid } from "../src/lib/lens-glass/surface.ts";

for (const shape of Object.values(shapes)) {
  const radius = shape.profile.radius * shape.travel;
  const at = (x, y) => surface(shape, x, y);
  const mask = (x, y) => rimCoverage(shape, x, y);
  const grid = surfaceGrid(shape, 13);
  assert.deepEqual(grid(12, 9), at(12 / 13, 9 / 13));
  assert.equal(mask(0, 0), 0);
  assert.equal(mask(0.2, -0.2), 0);
  const edge = mask(1, 0);
  assert.ok(edge > 0.5 && edge > mask(0.75, 0));
  // A symmetric corner has zero slope across its diagonal. A hard
  // nearest-edge switch would give opposing, nonzero one-sided slopes.
  for (const v of [0.45, 0.6, 0.75, 0.9]) {
    const h = 1e-5;
    const mid = mask(v, v);
    for (const step of [-h, h]) {
      const slope = (mask(v + step, v - step) - mid) / step;
      assert.ok(Math.abs(slope) < 0.001, "smooth coverage across corner diagonals");
    }
  }
  for (const [x, y] of [[0.8, 0.3], [0.55, 0.95], [0.98, 0.98]]) {
    const coverage = mask(x, y);
    assert.ok(coverage > 0 && coverage <= 1);
    assert.ok(Math.abs(coverage - mask(-y, x)) < 1e-10);
  }
  const band = shape === shapes.panel ? 16 : shape.rim * 10 / shapes.button.rim;
  const weight = distance => mask(1 - distance / shape.rim, 0);
  assert.ok(weight(band * 0.15) > .8);
  assert.ok(weight(band * 0.75) < .1);
  assert.equal(weight(band + .1), 0);
  assert.equal(at(0, 0).nz, 1);
  assert.ok(Math.acos(at(0.25, 0).nz) < 0.07, "the middle quarter stays nearly flat");
  assert.ok(Math.acos(at(1, 0).nz) > 1.5, "the rim is almost vertical");
  // Along the centre line, d(nx)/dx gives the magnitude of the profile curvature.
  const curvature = x => (at(x, 0).nx - at(x - 1e-5, 0).nx) / (1e-5 * radius);
  assert.ok(curvature(0.999) > 3 * curvature(0.9), "curvature rises sharply at the lip");
  assert.ok(at(1, 1).height > 0, "the corner clears the backdrop");
  for (const x of [-0.99, -0.75, 0, 0.25, 0.55, 0.95]) {
    for (const y of [-0.98, -0.1, 0, 0.4, 0.92]) {
      const point = at(x, y);
      const { nx, ny, nz, height } = point;
      assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-12);
      // Check the analytic normal against independent height differences.
      const step = 0.000001;
      const dzdx = (at(x + step, y).height - at(x - step, y).height) / (2 * step * radius);
      const dzdy = (at(x, y + step).height - at(x, y - step).height) / (2 * step * radius);
      assert.ok(Math.hypot(nx + nz * dzdx, ny + nz * dzdy) < 1e-7);
      const divergence = (at(x + step, y).nx - at(x - step, y).nx
        + at(x, y + step).ny - at(x, y - step).ny) / (2 * step);
      assert.ok(Math.abs(point.divergence - divergence) < 1e-6, "curvature follows the normal field");
      for (const index of [glassIndex, blueIndex]) {
        const { dx, dy } = refract(point, index);
        assert.ok(dx * x <= 0 && dy * y <= 0);
        // Recover the angle from the intersection and verify Snell's law.
        const incident = Math.acos(nz);
        const transmitted = incident - Math.atan2(Math.hypot(dx, dy), height);
        assert.ok(Math.abs(Math.sin(incident) - index * Math.sin(transmitted)) < 1e-10);
      }
    }
  }
}

// Scan from the edge into the face. A second reflection leaves a dark
// trough between the outer rim and the pointer, even on a solid backdrop.
for (const density of [1, 1.25, 2]) {
  const width = 128 * density;
  const image = { width, data: new Uint8ClampedArray(width * width * 4) };
  const panes = [
    ["small", 32, 32], ["small", 34, 20], ["button", 126, 46], ["button", 84, 44],
    ["wide", 375, 48], ["wide", 345, 36], ["panel", 284, 112], ["panel", 416, 92],
    ["panel", 320, 60], ["panel", 218, 84],
  ];
  for (const [name, w, h] of panes) {
    const y = h / 2;
    const limit = Math.min(shapes[name].rim + 7, 36, w / 2);
    for (let x = 0; x <= limit; x += 0.5) {
      const { left, top } = renderReflection(image, name, w, h, x, y);
      const row = Math.floor((y - top) * density);
      const line = [];
      for (let col = 0; col < width; col++) {
        const u = left + (col + 0.5) / density;
        if (u >= 0 && u < Math.min(42, w / 2)) line.push(image.data[4 * (row * width + col) + 3]);
      }
      const peak = line.indexOf(Math.max(...line));
      assert.ok(line[peak] > 0);
      for (const side of [line.slice(0, peak + 1).reverse(), line.slice(peak)]) {
        let low = side[0];
        for (const alpha of side) {
          assert.ok(alpha <= low + 2, `second peak on ${name} ${w}×${h} at ${x}px and ${density}×`);
          low = Math.min(low, alpha);
        }
      }
    }
  }
}
console.log("Glass surface, refraction and reflection: ok");
