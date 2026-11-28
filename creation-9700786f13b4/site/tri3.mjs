import { capTriangulation } from './src/capTriangulation.js';
const outline=[[-0.03,-0.03],[0.02,-0.03],[0.02,-0.023],[-0.03,-0.023]];
const cap = capTriangulation(outline, []);
const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function ov(a,b){let pos=0,neg=0;for(const p of a){const d=cr(b[0],b[1],p);if(d>1e-18)pos++;if(d<-1e-18)neg++;}for(const p of b){const d=cr(a[0],a[1],p);if(d>1e-18)pos++;if(d<-1e-18)neg++;}return pos>0&&neg>0;}
let n=0;for(let i=0;i<cap.triangles.length;i++)for(let j=i+1;j<cap.triangles.length;j++){if(ov(cap.triangles[i],cap.triangles[j])){if(n<10)console.log(JSON.stringify(cap.triangles[i]),JSON.stringify(cap.triangles[j]));n++;}}
console.log('overlaps',n);
