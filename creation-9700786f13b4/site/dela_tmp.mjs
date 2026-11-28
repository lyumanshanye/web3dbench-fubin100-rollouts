import { Delaunay } from 'd3-delaunay';
const ys=-0.0225;
const pts=[[-0.03,ys],[0.02,ys],[0.02,-0.0175],[-0.03,-0.0175],[-0.0109,ys],[-0.02,-0.0225],[-0.005,ys]];
const d=new Delaunay(new Float64Array(pts.flat()));
function cross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
for(let i=0;i<d.triangles.length;i+=3){const t=[...d.triangles.slice(i,i+3)];const a=cross(...t.map(k=>pts[k]));const cen=[0,1,2].map(j=>t.reduce((s,k)=>s+pts[k][j],0)/3);console.log(t,'area',a.toExponential(2),'cen',cen.map(v=>v.toFixed(4)).join(','));}
