import { buildSolid } from '/workspace/project/src/solid.js';
const { outline, holes } = buildSolid();
const area = (r) => { let s=0; for(let i=0,j=r.length-1;i<r.length;j=i++) s+=r[j][0]*r[i][1]-r[i][0]*r[j][1]; return s/2; };
console.log(area(outline).toExponential(10), (0.0036 - Math.PI*0.02**2/4).toExponential(10));
const centers = holes.map(h => h.reduce((a,p)=>[a[0]+p[0],a[1]+p[1]],[0,0]).map(v=>v/h.length));
console.log('holes', holes.map(h=>area(h).toExponential(3)));
console.log('centers', centers.map(c=>c.map(v=>v.toFixed(6)).join(',')).join(' | '));
