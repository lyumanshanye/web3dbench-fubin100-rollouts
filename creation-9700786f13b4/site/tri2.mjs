import { capTriangulation } from './src/capTriangulation.js';
const outline=[[-0.03,-0.03],[0.02,-0.03],[0.02,-0.023],[-0.03,-0.023]];
const cap = capTriangulation(outline, []);
const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
let abs=0,signed=0; for (const t of cap.triangles){abs+=Math.abs(cr(...t))/2;signed+=cr(...t)/2;}
console.log('n',cap.triangles.length,'abs',abs.toExponential(6),'signed',signed.toExponential(6),'rect',(0.05*0.007).toExponential(6));
// list triangles that contain a point in their interior overlapping point
const pt=[-0.005,-0.0265];
const hits=cap.triangles.filter(([a,b,c])=>{const d1=cr(a,b,pt),d2=cr(b,c,pt),d3=cr(c,a,pt);return (d1>=0&&d2>=0&&d3>=0)||(d1<=0&&d2<=0&&d3<=0);});
console.log('point hits',hits.length, JSON.stringify(hits));
