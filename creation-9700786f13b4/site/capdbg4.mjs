import { capTriangulation } from './src/capTriangulation.js';
const s = 32;
const pts=[];
for(let i=0;i<=s/2;i++){const a=(Math.PI/2)*(i/(s/2));pts.push([0.03-0.02*Math.cos(a),-0.03+0.02*Math.sin(a)]);}
pts.push([0.02,0]);
const cap = capTriangulation(pts,[]);
console.log('unresolved',cap.unresolved,'areaError',cap.areaError);
