import earcut from 'earcut';

const KEY = 1e9;

function keyOf(p) {
  return `${Math.round(p[0] * KEY)},${Math.round(p[1] * KEY)}`;
}

function signedArea(ring) {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return s / 2;
}

/** Split a ring by the horizontal line y = value into closed sub-rings. */
function splitRingAtY(ring, value) {
  const below = [];
  const above = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % n];
    const py = p[1] - value;
    const qy = q[1] - value;
    if (Math.abs(py) < 1e-12) continue;
    const x = py * qy < 0 ? p[0] + (q[0] - p[0]) * (py / (py - qy)) : 0;
    const mid = [x, value];
    if (py < 0) {
      below.push([p, qy <= 0 ? q : mid]);
      if (qy > 0) above.push([mid, q]);
    } else {
      above.push([p, qy >= 0 ? q : mid]);
      if (qy < 0) below.push([mid, q]);
    }
  }
  const stitch = (segs) => {
    const loops = [];
    let segsLeft = segs;
    while (segsLeft.length) {
      const loop = [segsLeft[0][0], segsLeft[0][1]];
      segsLeft = segsLeft.slice(1);
      while (true) {
        const end = loop[loop.length - 1];
        const at = segsLeft.findIndex(([a]) => a[0] === end[0] && a[1] === end[1]);
        if (at < 0) break;
        loop.push(segsLeft[at][1]);
        segsLeft = segsLeft.slice(0, at).concat(segsLeft.slice(at + 1));
      }
      loops.push(loop);
    }
    return loops;
  };
  return { below: stitch(below), above: stitch(above) };
}

/**
 * Exact cap triangulation for an outer contour and hole contours.
 *
 * The contour is cut into horizontal bands at every vertex Y. Each band is
 * clipped so that both of its borders use the true contour segments. The
 * band is then decomposed with earcut against its local material rings.
 */
export function triangulateCap(outline, holes) {
  const ys = [...new Set([outline, ...holes].flat().map((p) => p[1]))].sort((a, b) => a - b);
  const pointIndex = new Map();
  const points = [];
  const vid = (p) => {
    const k = keyOf(p);
    if (!pointIndex.has(k)) {
      pointIndex.set(k, points.length);
      points.push([p[0], p[1]]);
    }
    return pointIndex.get(k);
  };
  const tris = [];
  const emit = (a, b, c) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (area <= 1e-13) return;
    const ia = vid(a);
    const ib = vid(b);
    const ic = vid(c);
    if (ia === ib || ib === ic || ic === ia) return;
    tris.push([ia, ib, ic]);
  };

  const clipBand = (ring, y0, y1) => {
    const pieces = [];
    for (const top of splitRingAtY(ring, y1).below) {
      pieces.push(...splitRingAtY(top, y0).above);
    }
    return pieces;
  };

  for (let k = 0; k + 1 < ys.length; k++) {
    const y0 = ys[k];
    const y1 = ys[k + 1];
    const ym = (y0 + y1) / 2;
    if (y1 - y0 < 1e-12) continue;
    const outerBands = clipBand(outline, y0, y1).filter((r) => r.length >= 3);
    const holeBands = holes.map((h) => clipBand(h, y0, y1).filter((r) => r.length >= 3));
    for (const outer of outerBands) {
      if (!pointInRing([outer[0][0], ym], outer)) continue;
      if (signedArea(outer) <= 0) continue;
      const local = [];
      for (const hb of holeBands) {
        for (const hole of hb) {
          if (pointInRing([hole[0][0], ym], hole) && signedArea(hole) < 0) local.push(hole);
          else if (pointInRing([hole[0][0], ym], hole)) local.push(hole.slice().reverse());
        }
      }
      const flat = [];
      const holeStarts = [];
      for (const p of outer.slice().reverse()) flat.push(p[0], p[1]);
      for (const hole of local) {
        holeStarts.push(flat.length / 2);
        for (const p of hole) flat.push(p[0], p[1]);
      }
      const indices = earcut(flat, holeStarts, 2);
      for (let i = 0; i < indices.length; i += 3) {
        emit(
          [flat[indices[i] * 2], flat[indices[i] * 2 + 1]],
          [flat[indices[i + 1] * 2], flat[indices[i + 1] * 2 + 1]],
          [flat[indices[i + 2] * 2], flat[indices[i + 2] * 2 + 1]],
        );
      }
    }
  }
  console.log('DBG bands', ys.length, 'points', points.length, 'tris', tris.length, 'area', tris.reduce((a, [i, j, k]) => {
    const p = points[i], q = points[j], r = points[k];
    return a + ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / 2;
  }, 0));
  return { points, tris, area: signedArea };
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
