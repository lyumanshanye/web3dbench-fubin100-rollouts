/**
 * Cap triangulation for hole-free rectangles.
 * Kept for the curved sleeve (convex) and any plain regions.
 */
export const area2 = ([a, b, c]) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
export const tri = (a, b, c) => (area2([a, b, c]) >= 0 ? [a, b, c] : [a, c, b]);

export function capTriangulation(outline, holes = []) {
  if (holes.length) throw new Error('hole caps are built by the band partition');
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const hub = [(x0 + x1) / 2, (y0 + y1) / 2];
  const triangles = [];
  for (const [a, b] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]]) {
    triangles.push(tri(a, b, hub));
  }
  return { outline, holes, triangles };
}
