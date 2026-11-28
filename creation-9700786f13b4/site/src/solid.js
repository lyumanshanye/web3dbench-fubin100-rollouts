import * as THREE from 'three';
import earcut from 'earcut';
import {
  ARC_CENTER,
  ARC_RADIUS,
  ARC_SEGMENTS,
  EXTRUDE_DISTANCE,
  HOLE_CENTERS,
  HOLE_RADIUS,
  HOLE_SEGMENTS,
  X0,
  X1,
  Y0,
  Y1,
} from './profile.js';

export const HOLE_COUNT = HOLE_CENTERS.length;
export { ARC_SEGMENTS, EXTRUDE_DISTANCE, HOLE_SEGMENTS, HOLE_CENTERS };

const H = EXTRUDE_DISTANCE;
const R = HOLE_RADIUS;
const HS = HOLE_SEGMENTS;

export const HOLE_AREA = (HS / 2) * R * R * Math.sin((2 * Math.PI) / HS);
export const BITE_AREA =
  (ARC_SEGMENTS / 2) * ARC_RADIUS * ARC_RADIUS * Math.sin(Math.PI / (2 * ARC_SEGMENTS));

const Q = (v) => Math.round(v * 1e12) / 1e12;

export function ringArea(ring) {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return s / 2;
}

export function plateArea(hidden = []) {
  return (X1 - X0) * (Y1 - Y0) - BITE_AREA - (HOLE_COUNT - hidden.length) * HOLE_AREA;
}

export function holeCircle(index, segments = HS) {
  const [cx, cy] = HOLE_CENTERS[index];
  return Array.from({ length: segments }, (_, i) => {
    const a = (2 * Math.PI * i) / segments;
    return [Q(cx + R * Math.cos(a)), Q(cy + R * Math.sin(a))];
  });
}

export function arcLoop(segments = ARC_SEGMENTS) {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = (Math.PI / 2) * (i / segments);
    return [Q(ARC_CENTER[0] - ARC_RADIUS * Math.cos(t)), Q(ARC_CENTER[1] + ARC_RADIUS * Math.sin(t))];
  });
}

export function rect(x0, y0, x1, y1) {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

export function earclip(outer, holes = []) {
  const flat = [];
  for (const [x, y] of outer) flat.push(x, y);
  const starts = [];
  for (const h of holes) {
    starts.push(flat.length / 2);
    for (const [x, y] of h) flat.push(x, y);
  }
  const idx = earcut(flat, starts, 2);
  const tris = [];
  for (let i = 0; i < idx.length; i += 3) {
    tris.push([
      [flat[idx[i] * 2], flat[idx[i] * 2 + 1]],
      [flat[idx[i + 1] * 2], flat[idx[i + 1] * 2 + 1]],
      [flat[idx[i + 2] * 2], flat[idx[i + 2] * 2 + 1]],
    ]);
  }
  return tris;
}

export function fan(ring) {
  if (ringArea(ring) < 0) ring = ring.slice().reverse();
  const tris = [];
  for (let i = 1; i + 1 < ring.length; i++) tris.push([ring[0], ring[i], ring[i + 1]]);
  return tris;
}

/** Split a closed ring by y=value into closed sub-loops. */
function splitByY(ring, value) {
  const below = [];
  const above = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % n];
    const py = Q(p[1] - value);
    const qy = Q(q[1] - value);
    if (py === 0 && qy === 0) continue;
    if (py === 0) {
      if (qy > 0) above.push([[p[0], value], q]);
      continue;
    }
    if (qy === 0) {
      if (py > 0) above.push([p, [q[0], value]]);
      continue;
    }
    if ((py < 0) === (qy < 0)) {
      (py < 0 ? below : above).push([p, q]);
      continue;
    }
    const t = py / (py - qy);
    const mid = [Q(p[0] + (q[0] - p[0]) * t), value];
    if (py < 0) {
      below.push([p, mid]);
      above.push([mid, q]);
    } else {
      above.push([p, mid]);
      below.push([mid, q]);
    }
  }
  return { below: stitch(below), above: stitch(above) };
}

function stitch(segs) {
  const loops = [];
  let left = segs;
  while (left.length) {
    const loop = [left[0][0], left[0][1]];
    left = left.slice(1);
    while (true) {
      const end = loop[loop.length - 1];
      const at = left.findIndex(([a]) => a[0] === end[0] && a[1] === end[1]);
      if (at < 0) break;
      loop.push(left[at][1]);
      left = left.slice(0, at).concat(left.slice(at + 1));
    }
    loops.push(loop);
  }
  return loops;
}

function strip(ring, y0, y1) {
  const pieces = [];
  for (const top of splitByY(ring, y1).below) pieces.push(...splitByY(top, y0).above);
  return pieces;
}

/**
 * Plate cap triangulation:
 *   outer boundary = square + concave arc bite + (optionally) hole circles.
 *   * Below the holes and above the holes: simple rectangle strips.
 *   * Each hole's own 5mm y-band: earcut of the hollow rectangle, with all
 *     holes whose circles intersect the band (at most two) as holes.
 *   * The arc bite lives in the bottom band; its band is split at the arc
 *     start/end y-levels and at the 45-degree point, and each sub-strip is
 *     a convex region that gets fanned.
 */
export function capTriangles(hidden = []) {
  const tris = [];
  const push = (a, b, c) => {
    if (ringArea([a, b, c]) <= 1e-16) return;
    tris.push([a, b, c]);
  };
  const pushList = (list) => {
    for (const t of list) push(t[0], t[1], t[2]);
  };
  const activeHoles = HOLE_CENTERS
    .map((_, i) => i)
    .filter((i) => !hidden.includes(i));

  // Plain material outside the three hole rows.
  pushList(fan(rect(X0, -0.0175, X1, -0.0125)));
  pushList(fan(rect(X0, -0.0125, X1, -0.005)));
  pushList(fan(rect(X0, -0.005, X1, 0.005)));
  pushList(fan(rect(X0, 0.005, X1, 0.0125)));
  pushList(fan(rect(X0, 0.0125, X1, 0.0175)));
  pushList(fan(rect(X0, 0.0175, X1, 0.0225)));
  pushList(fan(rect(X0, 0.0225, X1, Y1)));

  // The bite band (y -0.03..-0.01, x 0.01..0.03). Below the 45-degree
  // level the material is the flank left of the arc; above it the material
  // is the top-left brim. The two flanks are simple polygons bounded by
  // x=0.01 and the chord/arc.
  pushList(fan(rect(X0, Y0, 0.01, -0.01)));
  const yMid = Q(ARC_CENTER[1] + ARC_RADIUS * Math.sin(Math.PI / 4));
  const lowerArc = arcLoop().filter(([x, y]) => Q(y) >= Q(Y0) && Q(y) <= yMid);
  const upperArc = arcLoop().filter(([x, y]) => Q(y) >= yMid && Q(y) <= Q(-0.01));
  const lowerFlank = [[0.01, -0.03], [0.03, -0.03], ...lowerArc];
  pushList(fan(lowerFlank.reverse()));
  const upperFlank = [[0.01, yMid], [0.01, -0.01], ...upperArc];
  pushList(fan(upperFlank));

  // Hole bands: subtract each active hole's local disc pieces and add the
  // disc pieces back. The disc pieces are bounded by hole arcs, and their
  // horizontal chords (not in the cap) become interior walls.
  const holeBandList = [
    { y0: -0.0225, y1: -0.0175 },
    { y0: -0.0025, y1: 0.0025 },
    { y0: 0.0175, y1: 0.0225 },
  ];
  for (const { y0, y1 } of holeBandList) {
    const localHoles = [];
    const holeTris = [];
    for (const i of activeHoles) {
      const cy = HOLE_CENTERS[i][1];
      if (cy <= y0 + 1e-12 || cy >= y1 - 1e-12) continue;
      for (const part of strip(holeCircle(i), y0, y1)) {
        if (part.length < 3) continue;
        if (ringArea(part) < 0) {
          localHoles.push(part);
          holeTris.push(...fan(part));
        }
      }
    }
    if (localHoles.length) {
      pushList(earclip(rect(X0, y0, X1, y1), localHoles));
      pushList(holeTris);
    } else {
      pushList(fan(rect(X0, y0, X1, y1)));
    }
  }
  return { tris };
}

void H;
void HS;
