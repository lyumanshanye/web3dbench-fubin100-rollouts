import { buildParts, auditPart } from '/workspace/project/src/solid.js';
let total = 0;
for (const p of buildParts()) {
  let v = 0;
  const { positions, indices } = p;
  for (let i = 0; i < indices.length; i += 3) {
    const [a,b,c] = [indices[i],indices[i+1],indices[i+2]];
    const ax=positions[a*3], ay=positions[a*3+1], az=positions[a*3+2];
    const bx=positions[b*3], by=positions[b*3+1], bz=positions[b*3+2];
    const cx=positions[c*3], cy=positions[c*3+1], cz=positions[c*3+2];
    v += ax*(by*cz-bz*cy) - ay*(bx*cz-bz*cx) + az*(bx*cy-by*cx);
  }
  v/=6;
  total += v;
  console.log(p.name.padEnd(16), (v*1e9).toFixed(3), 'e-9  open', auditPart(p).openEdges);
}
console.log('total', total);
