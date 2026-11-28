import { capTriangulation } from './src/capTriangulation.js';
import { holeRing } from './src/profile.js';
const cap = capTriangulation([[-0.03,-0.023],[0.02,-0.023],[0.02,-0.017],[-0.03,-0.017]],[holeRing(1)]);
let total=0;for(const t of cap.triangles){const [[ax,ay],[bx,by],[cx,cy]]=t;total+=((bx-ax)*(cy-ay)-(by-ay)*(cx-ax))/2;}
console.log('area',total.toExponential(6),'tris',cap.triangles.length);
const hb={minX:-0.0225,minY:-0.0225,maxX:-0.0175,maxY:-0.0175};
let inside=0, outside=0;
for(const t of cap.triangles){const cen=[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3];const inHole=Math.hypot(cen[0]+0.02,cen[1]+0.02)<0.0025; if(inHole) inside++; else outside++;}
console.log('centroids in hole',inside,'out',outside);
