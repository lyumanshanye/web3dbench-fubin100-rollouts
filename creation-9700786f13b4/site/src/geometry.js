import * as THREE from 'three';
import {
  ARC_END_ANGLE,
  ARC_RADIUS,
  ARC_SEGMENTS,
  ARC_START_ANGLE,
  EXTRUDE_DISTANCE,
  HOLE_CENTERS,
  HOLE_SEGMENTS,
  OUTER_BOUNDS,
  arcPoint,
  holeRing,
  outerLoop,
} from './profile.js';
import { buildParts } from './solid.js';

export { EXTRUDE_DISTANCE, HOLE_CENTERS, ARC_SEGMENTS, HOLE_SEGMENTS, OUTER_BOUNDS };

/**
 * Merge all plate regions into one indexed mesh while welding by coordinate.
 * Hole barrels carry a per-hole triangle range so each opening is a real void
 * and can be closed by a removable diagnostic plug.
 */
export function buildGeometry() {
  const parts = buildParts();
  const positions = [];
  const indices = [];
  const vertexMap = new Map();

  const vertex = (x, y, z) => {
    const px = Math.round(x * 1e9) / 1e9;
    const py = Math.round(y * 1e9) / 1e9;
    const pz = Math.round(z * 1e9) / 1e9;
    const key = `${px},${py},${pz}`;
    let index = vertexMap.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      positions.push(px, py, pz);
      vertexMap.set(key, index);
    }
    return index;
  };

  for (const part of parts) {
    for (let i = 0; i < part.indices.length; i += 3) {
      const a = part.indices[i], b = part.indices[i + 1], c = part.indices[i + 2];
      indices.push(
        vertex(part.positions[a * 3], part.positions[a * 3 + 1], part.positions[a * 3 + 2]),
        vertex(part.positions[b * 3], part.positions[b * 3 + 1], part.positions[b * 3 + 2]),
        vertex(part.positions[c * 3], part.positions[c * 3 + 1], part.positions[c * 3 + 2]),
      );
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, positions, indices, parts };
}

export function analyzeGeometry(positions, indices) {
  const edges = new Map();
  let volume = 0;
  const at = (index) => [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = u < v ? `${u}|${v}` : `${v}|${u}`;
      edges.set(key, (edges.get(key) || 0) + 1);
    }
    const [pa, pb, pc] = [at(a), at(b), at(c)];
    volume += pa[0] * (pb[1] * pc[2] - pb[2] * pc[1]) -
      pa[1] * (pb[0] * pc[2] - pb[2] * pc[0]) +
      pa[2] * (pb[0] * pc[1] - pb[1] * pc[0]);
  }
  const openEdges = [...edges.values()].filter((count) => count !== 2).length;
  return { volume: volume / 6, openEdges, triangleCount: indices.length / 3 };
}

export { arcPoint, holeRing, outerLoop, ARC_RADIUS, ARC_START_ANGLE, ARC_END_ANGLE };
