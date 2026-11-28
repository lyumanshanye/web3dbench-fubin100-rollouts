import { EXTRUDE_DISTANCE } from './profile.js';

/**
 * Grid-cell decomposition of the plate.
 *
 * The XY plane is covered by a regular lattice of axis-aligned squares. Each
 * square is classified against the plate (inside / outside / boundary);
 * boundary squares are clipped so the cap follows the exact outline and hole
 * polylines. Every cap square is extruded as a closed prism; neighbouring
 * prisms share their interface exactly because lattice squares tile.
 */

function ringArea(ring) {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return s / 2;
}

function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function squareGrid(min, max, step) {
  const out = [min];
  const n = Math.round((max - min) / step);
  const s = (max - min) / n;
  for (let i = 1; i < n; i++) out.push(min + i * s);
  out.push(max);
  return out;
}

export function cellTriangles(square) {
  const [a, b, c, d] = square;
  return [
    [a, b, c],
    [a, c, d],
  ];
}

export const helpers = { ringArea, pointInRing, cellTriangles, EXTRUDE_DISTANCE };
