import {
  ARC_SEGMENTS,
  HOLE_CENTERS,
  HOLE_SEGMENTS,
  outerLoop,
  holeRing,
} from './profile.js';

/** Closed bars/cells of the plate. Each cell is a CCW polygon. */

function area2([a, b, c]) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function ringArea(ring) {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return s / 2;
}

const ccw = (r) => (ringArea(r) < 0 ? r.slice().reverse() : r);

function clipsInside(poly, clip) {
  // Sutherland-Hodgman; clip is a CCW polygon.
  const region = ccw(clip);
  let out = poly.slice();
  for (let i = 0; i < region.length && out.length; i++) {
    const a = region[i];
    const b = region[(i + 1) % region.length];
    const next = [];
    for (let k = 0; k < out.length; k++) {
      const p = out[k];
      const q = out[(k + 1) % out.length];
      const dp = area2([a, b, p]);
      const dq = area2([a, b, q]);
      if (dp >= -1e-15) next.push(p);
      if ((dp > 1e-15 && dq < -1e-15) || (dp < -1e-15 && dq > 1e-15)) {
        const t = dp / (dp - dq);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    out = next;
  }
  return out;
}

function clipOutside(poly, ring) {
  // Keep the part of `poly` outside the convex `ring`.
  const r = ccw(ring);
  let out = poly.slice();
  for (let i = 0; i < r.length && out.length; i++) {
    const a = r[i];
    const b = r[(i + 1) % r.length];
    const next = [];
    for (let k = 0; k < out.length; k++) {
      const p = out[k];
      const q = out[(k + 1) % out.length];
      const dp = area2([a, b, p]);
      const dq = area2([a, b, q]);
      if (dp <= 1e-15) next.push(p);
      if ((dp > 1e-15 && dq < -1e-15) || (dp < -1e-15 && dq > 1e-15)) {
        const t = dp / (dp - dq);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    out = next;
  }
  return out;
}

/** Polar sector polygon of the square minus the inscribed disc. */
export function discSectors(cx, cy, r) {
  // n circle vertices, plus the 4 square corners; each sector is the wedge
  // from the hole centre, clipped to the square, with the inner arc removed.
  const n = 32;
  const ring = Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const sectors = [];
  return { ring, sectors };
}

export function buildPlateCells() {
  void ARC_SEGMENTS;
  void HOLE_CENTERS;
  void HOLE_SEGMENTS;
  void outerLoop;
  void holeRing;
  void clipsInside;
  void clipOutside;
  return [];
}
