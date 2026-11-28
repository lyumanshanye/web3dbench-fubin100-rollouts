import { Delaunay } from 'd3-delaunay';
const pts=[[-0.03,0.017],[-0.018,0.017],[-0.018,0.023],[-0.03,0.023],[-0.0225,0.02],[-0.022487961817,0.019754957149],[-0.021767766953,0.0225],[-0.0225,0.0225],[-0.0175,0.02]];
const d=new Delaunay(new Float64Array(pts.flat()));
const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
for(let i=0;i<d.triangles.length;i+=3){const t=[...d.triangles.slice(i,i+3)];const a=cr(...t.map(k=>pts[k]));const cen=[0,1].map(j=>t.reduce((s,k)=>s+pts[k][j],0)/3);const inX=cen[0]>-0.03&&cen[0]<-0.018,inY=cen[1]>0.017&&cen[1]<0.023;console.log(t,'area',a.toExponential(2),'cen',cen.map(v=>v.toFixed(4)).join(','),inX&&inY?'IN':'out');}
