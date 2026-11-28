import { REGIONS } from '/workspace/project/src/solid.js';
import { HOLE_CENTERS, HOLE_RADIUS } from '/workspace/project/src/profile.js';
const ob = r => { let mnX=Infinity,mnY=Infinity,mxX=-Infinity,mxY=-Infinity; for(const [x,y] of r){mnX=Math.min(mnX,x);mnY=Math.min(mnY,y);mxX=Math.max(mxX,x);mxY=Math.max(mxY,y);} return {mnX,mnY,mxX,mxY}; };
for (const r of REGIONS) {
  if (!r.holes?.length) continue;
  const b = ob(r.outline);
  for (const h of r.holes) {
    const [cx,cy] = HOLE_CENTERS[h];
    console.log(r.name, 'hole', h, 'x margin', (cx-HOLE_RADIUS-b.mnX).toExponential(2), (b.mxX-cx-HOLE_RADIUS).toExponential(2), 'y margin', (cy-HOLE_RADIUS-b.mnY).toExponential(2), (b.mxY-cy-HOLE_RADIUS).toExponential(2));
  }
}
