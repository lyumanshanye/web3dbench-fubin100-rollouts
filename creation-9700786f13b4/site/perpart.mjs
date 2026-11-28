import { REGIONS, buildParts, auditPart } from './src/solid.js';
import { HOLE_RADIUS } from './src/profile.js';
const h = 0.0035;
const holeArea = Math.PI * HOLE_RADIUS ** 2;
const parts = buildParts();
let total = 0;
for (let i = 0; i < parts.length; i++) {
  const r = REGIONS[i], p = parts[i];
  let exp;
  if (r.kind === 'sleeve') exp = (0.08 * 0.02 - Math.PI * 0.02 ** 2 / 4) * h;
  else {
    const xs = r.outline.map(q => q[0]), ys = r.outline.map(q => q[1]);
    exp = ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) - (r.holes.length ? holeArea : 0)) * h;
  }
  const v = auditPart(p).volume;
  total += exp;
  console.log(r.name.padEnd(16), 'vol', v.toExponential(4), 'exp', exp.toExponential(4), (v / exp).toFixed(4));
}
console.log('sum exp', total.toExponential(8));
