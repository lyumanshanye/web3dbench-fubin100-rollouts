import { capTriangulation } from './src/capTriangulation.js';
const outline=[[-0.03,-0.03],[0.02,-0.03],[0.02,-0.023],[-0.03,-0.023]];
const cap = capTriangulation(outline, []);
const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
for (const t of cap.triangles) { const a=cr(...t)/2; if (Math.abs(a)>1e-6) console.log(a.toExponential(3), JSON.stringify(t)); }
console.log('n', cap.triangles.length);
