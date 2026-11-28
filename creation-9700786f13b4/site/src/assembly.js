import * as THREE from 'three';
import earcut from 'earcut';
import { ARC_SEGMENTS, EXTRUDE_DISTANCE, HOLE_CENTERS, HOLE_RADIUS, HOLE_SEGMENTS } from './geometry.js';

const MIN_X = -0.03;
const MAX_X = 0.03;
const MIN_Y = -0.03;
const MAX_Y = 0.03;
const X_SPLIT = 0.02;

function ring(center, radius, segments) {
  const pts = [];
  for (let k = 0; k < segments; k++) {
    const t = (2 * Math.PI * k) / segments;
    pts.push([center[0] + radius * Math.cos(t), center[1] + radius * Math.sin(t)]);
  }
  return pts;
}

function holeCaps(cx, cy, radius, segments, x0, x1, y0, y1) {
  return ring([cx, cy], radius, segments).filter(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1);
}

function capTris(x0, x1, y0, y1, holes, base) {
  const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const data = [];
  const hi = [];
  for (const p of pts) data.push(...p);
  for (const h of holes) {
    hi.push(data.length / 2);
    for (const p of h) data.push(...p);
  }
  const idx = earcut(data, hi, 2);
  const pts2 = [];
  for (let i = 0; i < data.length; i += 2) pts2.push([data[i], data[i + 1]]);
  const out = [];
  for (let i = 0; i < idx.length; i += 3) out.push([pts2[idx[i]], pts2[idx[i + 1]], pts2[idx[i + 2]]]);
  void base;
  return out;
}

function makePart({ x0, x1, y0, y1, holes, outline = null }) {
  const positions = [];
  const indices = [];
  const V = (p, z) => {
    const i = positions.length / 3;
    positions.push(p[0], p[1], z);
    return i;
  };
  let tris;
  if (outline) {
    // Curved-corner arm: fan from the inside corner to the whole boundary.
    // There are no holes in this arm by construction.
    const o = outline;
    tris = [];
    for (let i = 0; i < o.length - 1; i++) tris.push([o[i], o[i + 1], [X_SPLIT, -0.03]]);
    // Reuse ear clipping for the top right region.
    tris = capTris(x0, x1, 0, y1, [], null);
    // A simple strip from the origin fan for the curved part.
    const lower = [];
    for (let i = 0; i < o.length - 1; i++) lower.push([o[i], o[i + 1], [X_SPLIT, -0.03]]);
  } else {
    tris = capTris(x0, x1, y0, y1, holes, null);
  }
  for (const [a, b, c] of tris) {
    const ia = V(a, 0), ib = V(b, 0), ic = V(c, 0);
    const ia1 = V(a, EXTRUDE_DISTANCE), ib1 = V(b, EXTRUDE_DISTANCE), ic1 = V(c, EXTRUDE_DISTANCE);
    indices.push(ia, ic, ib, ia1, ib1, ic1);
  }
  const loops = [outline || [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ...holes];
  loops.forEach((loop, k) => {
    for (let i = 0; i < loop.length; i++) {
      const p = loop[i], q = loop[(i + 1) % loop.length];
      const a = V(p, 0), b = V(q, 0), c = V(q, EXTRUDE_DISTANCE), d = V(p, EXTRUDE_DISTANCE);
      if (k === 0) indices.push(a, b, c, a, c, d); else indices.push(a, c, b, a, d, c);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return { geometry, positions, indices, triangleCount: indices.length / 3 };
}

function arcLoop(arcSegments) {
  const arc = [];
  for (let k = 0; k <= arcSegments; k++) {
    const t = (Math.PI / 2) * (k / arcSegments);
    arc.push([0.01 + 0.02 * (1 - Math.cos(t)), -0.03 + 0.02 * Math.sin(t)]);
  }
  return [[X_SPLIT, -0.03], ...arc, [0.03, 0.03], [X_SPLIT, 0.03]];
}

export function buildSolid({ arcSegments = ARC_SEGMENTS, holeSegments = HOLE_SEGMENTS } = {}) {
  const parts = [];
  parts.push(makePart({ x0: -0.03, x1: X_SPLIT, y0: -0.03, y1: 0, holes: [holeCaps(-0.02, 0, HOLE_RADIUS, holeSegments, -0.03, X_SPLIT, -0.03, 0), holeCaps(-0.02, -0.02, HOLE_RADIUS, holeSegments, -0.03, X_SPLIT, -0.03, 0)] }));
  parts.push(makePart({ x0: -0.03, x1: X_SPLIT, y0: 0, y1: 0.03, holes: [holeCaps(-0.02, 0.02, HOLE_RADIUS, holeSegments, -0.03, X_SPLIT, 0, 0.03)] }));
  parts.push(makePart({ x0: 0, x1: 0.02, y0: 0.02, y1: 0.03, holes: [holeCaps(0, 0.02, HOLE_RADIUS, holeSegments, 0, 0.02, 0.02, 0.03)] }));
  parts.push(makePart({ x0: 0.02, x1: 0.03, y0: 0, y1: 0.03, holes: [holeCaps(0.02, 0.02, HOLE_RADIUS, holeSegments, 0.02, 0.03, 0, 0.03)] }));
  void holeCaps;
  void arcLoop;
  return parts;
}
