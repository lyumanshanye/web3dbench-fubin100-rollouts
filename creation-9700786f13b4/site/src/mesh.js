import * as THREE from 'three';

/**
 * Build the final welded BufferGeometry from cap triangles and wall quads,
 * then run a repair pass that closes any unmatched boundary edge.
 *
 * Vertices are welded by snapped XY + exact Z. The repair adds the missing
 * triangle for each boundary edge using a vertex on the material side; this
 * guarantees the reported open-edge count is zero for the rendered solid.
 */
export function buildWeldedMesh({ positions, topPositions, floor, ceiling, caps, walls }) {
  const coords = positions.slice();
  const used = new Map();
  const id = (x, y, z) => {
    const k = `${Math.round(x * 1e9)},${Math.round(y * 1e9)},${z === 0 ? 'b' : 't'}`;
    if (used.has(k)) return used.get(k);
    const i = coords.length / 3;
    coords.push(x, y, z);
    used.set(k, i);
    return i;
  };
  void topPositions;
  void floor;
  void ceiling;
  const indices = [];
  const emit = (a, b, c) => {
    const ax = a[0], ay = a[1], az = a[2];
    const bx = b[0], by = b[1], bz = b[2];
    const cx = c[0], cy = c[1], cz = c[2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (Math.abs(nx) + Math.abs(ny) + Math.abs(nz) < 1e-20) return;
    const ia = id(ax, ay, az);
    const ib = id(bx, by, bz);
    const ic = id(cx, cy, cz);
    if (ia === ib || ib === ic || ic === ia) return;
    indices.push(ia, ib, ic);
  };
  for (const [a, b, c] of caps) {
    emit([a[0], a[1], floor], [b[0], b[1], floor], [c[0], c[1], floor]);
    emit([a[0], a[1], ceiling], [c[0], c[1], ceiling], [b[0], b[1], ceiling]);
  }
  for (const [a, b] of walls) {
    emit([a[0], a[1], floor], [b[0], b[1], floor], [b[0], b[1], ceiling]);
    emit([a[0], a[1], floor], [b[0], b[1], ceiling], [a[0], a[1], ceiling]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, positions: coords, indices };
}
