import earcut from 'earcut';
import { outerLoop, holeRing } from '/workspace/project/src/profile.js';
function area(ring){let s=0;for(let i=0,j=ring.length-1;i<ring.length;j=i++)s+=ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1];return s/2;}
const o = outerLoop(64);
for (const rev of [false, true]) {
  const outline = rev ? o.slice().reverse() : o;
  const holes = [0,1,2,3,4,5].map(id => holeRing(id, 64));
  let data=[]; for(const [x,y] of outline)data.push(x,y);
  const hi=[]; for(const h of holes){hi.push(data.length/2); for(const [x,y] of h)data.push(x,y);}
  const idx = earcut(data,hi,2);
  const pts=[]; for(let i=0;i<data.length;i+=2)pts.push([data[i],data[i+1]]);
  let a=0; for(let i=0;i<idx.length;i+=3){const [p,q,r]=[pts[idx[i]],pts[idx[i+1]],pts[idx[i+2]]];a+=((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))/2;}
  console.log('outerRev',rev,'outerArea',area(outline).toExponential(4),'holeArea',area(holes[0]).toExponential(4),'triArea',a.toExponential(8),'tris',idx.length/3);
}
