import earcut from 'earcut';
import { outerLoop, holeRing } from '/workspace/project/src/profile.js';
const outline = outerLoop(64);
const holes = [0,1,2,3,4,5].map(id => holeRing(id, 64));
let data = [];
for (const [x,y] of outline) data.push(x,y);
const hi = [];
for (const h of holes) { hi.push(data.length/2); for (const [x,y] of h) data.push(x,y); }
const idx = earcut(data, hi, 2);
const pts = []; for (let i=0;i<data.length;i+=2) pts.push([data[i],data[i+1]]);
let area=0; for (let i=0;i<idx.length;i+=3){const [a,b,c]=[pts[idx[i]],pts[idx[i+1]],pts[idx[i+2]]];area+=((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;}
const expected = 0.0036 - Math.PI*0.02**2/4 - 6*Math.PI*0.0025**2;
console.log('tris', idx.length/3, 'area', area.toExponential(10), 'expected', expected.toExponential(10), 'diff', (area-expected).toExponential(3));
