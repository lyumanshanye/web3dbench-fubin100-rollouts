import * as THREE from 'three';
import earcut from 'earcut';

function toFlat(loop) {
  const out = [];
  for (const [x, y] of loop) out.push(x, y);
  return out;
}

export function triangulate(outer, holes) {
  const data = toFlat(outer);
  const holeIndices = [];
  for (const h of holes) {
    holeIndices.push(data.length / 2);
    data.push(...toFlat(h));
  }
  const idx = earcut(data, holeIndices, 2);
  const points = [];
  for (let i = 0; i < data.length; i += 2) points.push([data[i], data[i + 1]]);
  return { points, idx };
}

/**
 * Build a closed prism panel from a simple outer ring and (optional)
 * co-planar hole rings. Holes are open and treated as boundary loops.
 */
export function makePanel(outline, holes, z0, thickness) {
  const positions = [];
  const indices = [];
  const rings = [];
  const vert = (p, z) => {
    const i = positions.length / 3;
    positions.push(p[0], p[1], z);
    return i;
  };
  const addRing = (loop, z) => {
    const start = positions.length / 3;
    for (const p of loop) vert(p, z);
    rings.push({ start, count: loop.length, z });
    return start;
  };

  const { points, idx } = triangulate(outline, holes);
  const bottom = new Map();
  const top = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    for (const j of [idx[i], idx[i + 1], idx[i + 2]]) {
      const p = points[j];
      const key = `${p[0]},${p[1]}`;
      if (!bottom.has(key)) bottom.set(key, vert(p, z0));
      if (!top.has(key)) top.set(key, vert(p, z0 + thickness));
    }
  }
  for (let i = 0; i < idx.length; i += 3) {
    const tri = [points[idx[i]], points[idx[i + 1]], points[idx[i + 2]]];
    const ks = tri.map((p) => `${p[0]},${p[1]}`);
    indices.push(bottom.get(ks[0]), bottom.get(ks[2]), bottom.get(ks[1]));
    indices.push(top.get(ks[0]), top.get(ks[1]), top.get(ks[2]));
  }

  const boundary = [outline, ...holes];
  for (let r = 0; r < boundary.length; r++) {
    const loop = boundary[r];
    const ccw = loop[0][0] * loop[1][1] - loop[1][0] * loop[0][1] +
      loop[1][0] * loop[2][1] - loop[2][0] * loop[1][1] +
      loop[2][0] * loop[0][1] - loop[0][0] * loop[2][1] > 0;
    void ccw;
    const b = addRing(loop, z0);
    const t = addRing(loop, z0 + thickness);
    for (let i = 0; i < loop.length; i++) {
      const j = (i + 1) % loop.length;
      indices.push(b + i, b + j, t + j);
      indices.push(b + i, t + j, t + i);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return { geometry, positions, indices, rings };
}

export function panelGroup(panel, material) {
  return new THREE.Mesh(panel.geometry, material);
}
