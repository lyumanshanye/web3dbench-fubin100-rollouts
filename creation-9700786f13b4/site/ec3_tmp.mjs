import earcut from 'earcut';
import { outerLoop, holeRing } from '/workspace/project/src/profile.js';
const S = 60;
const o = outerLoop(64).map(([x,y])=>[x*S,y*S]);
const hs = [0,1,2,3,4,5].map(id => holeRing(id, 64).map(([x,y])=>[x*S,y*S]));
const expected = (0.0036 - Math.PI*0.02**2/4 - 6*Math.PI*0.0025**2) * S * S;
function area(r){let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return s/2;}
for (const outerRev of [false,true]) {
  const outline = outerRev ? o.slice().reverse() : o;
  const holes = hs.map(h => area(h) > 0 ? h.slice().reverse() : h);
  let data=[]; for(const [x,y] of outline) data.push(x,y);
  const hi=[]; for(const h of holes){hi.push(data.length/2); for(const [x,y] of h) data.push(x,y);}
  const idx=earcut(data,hi,2);
  const pts=[]; for(let i=0;i<data.length;i+=2)pts.push([data[i],data[i+1]]);
  let a=0; for(let i=0;i<idx.length;i+=3){const [p,q,r]=[pts[idx[i]],pts[idx[i+1]],pts[idx[i+2]]];a+=((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))/2;}
  console.log('outerRev',outerRev,'tri area',a.toExponential(8),'expected',expected.toExponential(8),'tris',idx.length/3);
}
