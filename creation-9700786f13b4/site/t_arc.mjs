import { capTriangles } from './src/solid.js';
const A=t=>((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
const {tris}=capTriangles([]);
for(let i=48;i<64;i++)console.log(i,A(tris[i]).toExponential(2),JSON.stringify(tris[i].map(p=>p.map(v=>+v.toFixed(4)))));
for(let i=78;i<86;i++)console.log(i,A(tris[i]).toExponential(2),JSON.stringify(tris[i].map(p=>p.map(v=>+v.toFixed(4)))));
