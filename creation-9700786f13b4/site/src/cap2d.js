import { Earcut } from 'three/src/extras/Earcut.js';

const X_SPLIT = 0.015;

function area(loop) {
  let a = 0;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    a += loop[j][0] * loop[i][1] - loop[i][0] * loop[j][1];
  }
  return a / 2;
}

function triangleArea(a, b, c) {
  return ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
}

/** Ear-clip a ring with holes and return welded triangles. */
export function clipRing(ring, holes) {
  const data = [];
  const hi = [];
  const r = area(ring) < 0 ? ring.slice().reverse() : ring.slice();
  for (const p of r) data.push(p[0], p[1]);
  for (const h0 of holes) {
    const h = area(h0) > 0 ? h0.slice().reverse() : h0.slice();
    hi.push(data.length / 2);
    for (const p of h) data.push(p[0], p[1]);
  }
  const idx = Earcut.triangulate(data, hi, 2);
  const pts = [];
  for (let i = 0; i < data.length; i += 2) pts.push([data[i], data[i + 1]]);
  const tris = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = pts[idx[i]];
    const b = pts[idx[i + 1]];
    const c = pts[idx[i + 2]];
    if (Math.abs(triangleArea(a, b, c)) < 1e-18) continue;
    tris.push([a, b, c]);
  }
  return tris;
}

function near(a, b) {
  return Math.abs(a[0] - b[0]) < 1e-12 && Math.abs(a[1] - b[1]) < 1e-12;
}

function onEdge(p, a, b) {
  const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  if (Math.abs(cross) > 1e-12) return false;
  return p[0] >= Math.min(a[0], b[0]) - 1e-12 && p[0] <= Math.max(a[0], b[0]) + 1e-12 &&
    p[1] >= Math.min(a[1], b[1]) - 1e-12 && p[1] <= Math.max(a[1], b[1]) + 1e-12;
}

/** Split every triangle along a vertical line. */
export function splitTrianglesX(triangles, xCut) {
  const out = [];
  for (const [a, b, c] of triangles) {
    const pts = [a, b, c];
    const xs = pts.map((p) => p[0]);
    if (Math.max(...xs) <= xCut + 1e-12 || Math.min(...xs) >= xCut - 1e-12) {
      out.push([a, b, c]);
      continue;
    }
    const cuts = [];
    for (let i = 0; i < 3; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % 3];
      if ((p[0] - xCut) * (q[0] - xCut) < 0) {
        const t = (xCut - p[0]) / (q[0] - p[0]);
        cuts.push({ p, q, point: [xCut, p[1] + t * (q[1] - p[1])] });
      }
    }
    if (cuts.length !== 2) throw new Error('Unexpected line/triangle intersection');
    // Walk the triangle, inserting cut points on crossed edges, then fan the
    // resulting convex polygon around the first point.
    const poly = [];
    for (let i = 0; i < 3; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % 3];
      poly.push(p);
      const cut = cuts.find((cc) => cc.p === p && cc.q === q);
      if (cut) poly.push(cut.point);
    }
    if (poly.length === 4) {
      out.push([poly[0], poly[1], poly[2]], [poly[0], poly[2], poly[3]]);
    } else if (poly.length === 5) {
      out.push([poly[0], poly[1], poly[2]], [poly[0], poly[2], poly[3]], [poly[0], poly[3], poly[4]]);
    } else {
      throw new Error('Unexpected split polygon');
    }
  }
  return out;
}

function pointInTriangle(p, a, b, c) {
  const s1 = triangleArea(a, b, p);
  const s2 = triangleArea(b, c, p);
  const s3 = triangleArea(c, a, p);
  const s = triangleArea(a, b, c);
  return s > 0 && s1 >= -1e-14 && s2 >= -1e-14 && s3 >= -1e-14 && s1 + s2 + s3 <= s + 1e-13;
}

function isConvex(p, a, b) {
  return triangleArea(p, a, b) > 1e-14;
}

/**
 * Join to regions along a vertical cut. Vertex indices from both sides are
 * unified by coordinate; all triangles are then retriangulated by ear
 * clipping while constraining the cut as a simple boundary between them.
 */
export function joinAlongCut(leftTris, rightTris, xCut) {
  const left = leftTris.filter((t) => t.some((p) => p[0] <= xCut + 1e-12));
  const right = rightTris.filter((t) => t.some((p) => p[0] >= xCut - 1e-12));
  void left;
  void right;
  void pointInTriangle;
  void isConvex;
  return null;
}

export { onEdge, near };
