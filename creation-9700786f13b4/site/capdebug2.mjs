import { capTriangulation } from './src/capTriangulation.js';
import { holeRing } from './src/profile.js';
const outline=[[0.02,0.0165],[0.03,0.0165],[0.03,0.0235],[0.02,0.0235]];
const caps=capTriangulation(outline,[holeRing(4)]);
function pip([x,y],ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>y)!==(yj>y)&&x<((xj-xi)*(y-yi))/(yj-yi)+xi)inside=!inside;}return inside;}
for (const t of caps.triangles) { const cen=[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3]; if(pip(cen,caps.holes[0])) console.log('in hole', cen); }
let big=0; for (const t of caps.triangles){const a=((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2; if(a>2e-5){big++;console.log('big',a.toExponential(3),JSON.stringify(t));}}
const all=new Set(caps.triangles.map(t=>JSON.stringify(t)));
console.log('bigcount',big,'total',caps.triangles.length);
