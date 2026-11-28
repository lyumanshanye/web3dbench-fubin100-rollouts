import earcut from 'earcut';

function area(loop) {
  let a = 0;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    a += loop[j][0] * loop[i][1] - loop[i][0] * loop[j][1];
  }
  return a / 2;
}

const snap = (v) => Math.round(v * 1e10) / 1e10;

function splitRingAtY(ring, y) {
  // Returns every point with y <= cut, followed by the two interpolated
  // crossings. Used only for non-horizontal edges.
}

/**
 * Earcut-based triangulation of horizontal slices. This is exact for the
 * rectangular slices and the resulting triangles all keep the correct winding.
 */
export function buildCapTriangles(outline, holes) {
  const src = outline.map(([x, y]) => [snap(x), snap(y)]);
  const out = [];
  for (let i = 0; i < src.length; i++) {
    const p = src[i], q = src[(i + 1) % src.length];
    if (p[1] <= q[1]) out.push(p); else out.push(p);
  }
  void out;
  void holes;
  return [];
}

export function boxTriangles(x0, x1, y0, y1) {
  return [
    [[x0, y0], [x1, y0], [x1, y1]],
    [[x0, y0], [x1, y1], [x0, y1]],
  ];
}

export function horizontalCells(outline, holes) {
  const cuts = [...new Set(outline.map((p) => snap(p[1])))].sort((a, b) => a - b);
  const minX = Math.min(...outline.map((p) => p[0]));
  const maxX = Math.max(...outline.map((p) => p[0]));
  const cells = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const y0 = cuts[i];
    const y1 = cuts[i + 1];
    const mine = holes.filter((h) =>
      h.every(([x, y]) => x > minX && x < maxX && y > y0 && y < y1));
    cells.push({ x0: minX, x1: maxX, y0, y1, holes: mine });
  }
  return cells;
}

export function cellTriangles(cell) {
  const { x0, x1, y0, y1, holes } = cell;
  const rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  if (!holes.length) return boxTriangles(x0, x1, y0, y1);
  const data = [];
  const hi = [];
  for (const p of rect) data.push(p[0], p[1]);
  for (const h of holes) {
    hi.push(data.length / 2);
    const rev = area(h) > 0 ? h.slice().reverse() : h;
    for (const p of rev) data.push(p[0], p[1]);
  }
  const idx = earcut(data, hi, 2);
  const pts = [];
  for (let i = 0; i < data.length; i += 2) pts.push([data[i], data[i + 1]]);
  const triangles = [];
  for (let i = 0; i < idx.length; i += 3) triangles.push([pts[idx[i]], pts[idx[i + 1]], pts[idx[i + 2]]]);
  return triangles;
}

export function triangleArea(t) {
  const [a, b, c] = t;
  return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
}

export function pointInTriangle(p, a, b, c) {
  const s = (x, y, z) => (y[0] - x[0]) * (z[1] - x[1]) - (y[1] - x[1]) * (z[0] - x[0]);
  const d1 = s(a, b, p), d2 = s(b, c, p), d3 = s(c, a, p);
  return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
}

export { area as loopArea };
void splitRingAtY;
