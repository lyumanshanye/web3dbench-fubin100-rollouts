import { ARC_SEGMENTS, HOLE_CENTERS, HOLE_RADIUS, HOLE_SEGMENTS, circlePolyline, outerLoopPolyline } from './geometry.js';

// The outer profile is decomposed into a rectangular body plus one corner
// sleeve. The sleeve contains no holes, so it can be triangulated as a fan
// strip along the arc without any general-purpose polygon clipping.
export const X_SPLIT = 0.015;
export const OUTLINE = {
  minX: -0.03,
  minY: -0.03,
  maxX: 0.03,
  maxY: 0.03,
};

export function makeBodyRing() {
  return [[OUTLINE.minX, OUTLINE.minY], [X_SPLIT, OUTLINE.minY], [X_SPLIT, OUTLINE.maxY], [OUTLINE.minX, OUTLINE.maxY]];
}

export function makeSleeveRing(arcSegments = ARC_SEGMENTS) {
  const arc = [];
  const subdivisions = Math.max(arcSegments, 12);
  for (let k = 0; k <= subdivisions; k++) {
    const t = (Math.PI / 2) * (k / subdivisions);
    arc.push([0.03 - 0.02 * Math.cos(t), -0.03 + 0.02 * Math.sin(t)]);
  }
  return [[X_SPLIT, -0.03], ...arc, [0.03, 0.03], [X_SPLIT, 0.03]];
}

export function makeSquareRing() {
  return [[OUTLINE.minX, OUTLINE.minY], [OUTLINE.maxX, OUTLINE.minY], [OUTLINE.maxX, OUTLINE.maxY], [OUTLINE.minX, OUTLINE.maxY]];
}

export function makeHoleRings(holeSegments = HOLE_SEGMENTS) {
  return HOLE_CENTERS.map((c) => circlePolyline(c, HOLE_RADIUS, holeSegments));
}

export { outerLoopPolyline };
