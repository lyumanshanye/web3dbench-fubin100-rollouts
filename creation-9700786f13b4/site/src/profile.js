export const X0 = -0.03;
export const X1 = 0.03;
export const Y0 = -0.03;
export const Y1 = 0.03;
export const ARC_CENTER = [0.03, -0.03];
export const ARC_RADIUS = 0.02;
export const ARC_SEGMENTS = 64;
export const HOLE_RADIUS = 0.0025;
export const HOLE_SEGMENTS = 64;
export const HOLE_CENTERS = [
  [-0.02, 0.0],
  [-0.02, -0.02],
  [-0.02, 0.02],
  [0.0, 0.02],
  [0.02, 0.02],
  [0.02, -0.02],
];
export const EXTRUDE_DISTANCE = 0.0035;

const KEY = 1e9;

function keyOf([x, y]) {
  return `${Math.round(x * KEY)},${Math.round(y * KEY)}`;
}

function dedupe(ring) {
  const out = [];
  const seen = new Set();
  for (const [x, y] of ring) {
    const k = keyOf([x, y]);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push([Math.round(x * KEY) / KEY, Math.round(y * KEY) / KEY]);
  }
  return out;
}

/**
 * Outer profile: square with the (+X,-Y) corner replaced by the quarter arc
 * centred at (0.03,-0.03), running 0 -> pi/2 from (0.03,-0.01) to
 * (0.01,-0.03). CCW.
 */
export function outerLoop(segments = ARC_SEGMENTS) {
  const ring = [[X0, Y0], [X1 - ARC_RADIUS, Y0]];
  for (let i = 1; i < segments; i++) {
    const t = (Math.PI / 2) * (i / segments);
    ring.push([ARC_CENTER[0] - ARC_RADIUS * Math.cos(t), ARC_CENTER[1] + ARC_RADIUS * Math.sin(t)]);
  }
  ring.push([X1, Y1 - ARC_RADIUS], [X1, Y1], [X0, Y1]);
  return dedupe(ring);
}

/**
 * Broken corner: the concave quarter-arc boundary plus the two open-side
 * segments (x=0.03, y in -0.03..-0.01 and y=-0.03, x in 0.01..0.03).
 *
 * The CAD fixture's curves are not in chain order; this is the loop implied
 * by the task text, traced in the order in which material appears on the
 * outside: (0.03,-0.03) -> (0.03,-0.01) -> arc -> (0.01,-0.03) -> back.
 *
 * Used only for the analytical region tests; the mesh uses the exact
 * arc fan.
 */
export function arcBiteLoop(segments = ARC_SEGMENTS) {
  const ring = [[X1, Y0]];
  for (let i = 0; i <= segments; i++) {
    const t = (Math.PI / 2) * (i / segments);
    ring.push([C0(t), C1(t)]);
  }
  return dedupe(ring);
}

function C0(t) {
  return ARC_CENTER[0] - ARC_RADIUS * Math.cos(t);
}

function C1(t) {
  return ARC_CENTER[1] + ARC_RADIUS * Math.sin(t);
}

/** CCW hole circle. */
export function holeRing(index, segments = HOLE_SEGMENTS) {
  const [cx, cy] = HOLE_CENTERS[index];
  return dedupe(
    Array.from({ length: segments }, (_, i) => {
      const a = (2 * Math.PI * i) / segments;
      return [cx + HOLE_RADIUS * Math.cos(a), cy + HOLE_RADIUS * Math.sin(a)];
    }),
  );
}
