import { capTriangulation } from './src/capTriangulation.js';
import { holeRing } from './src/profile.js';
const outline = [[-0.03,0.017],[-0.018,0.017],[-0.018,0.023],[-0.03,0.023]];
const holes = [holeRing(2)];
const cap = capTriangulation(outline, holes);
console.log('unresolved', cap.unresolved, 'areaError', cap.areaError, 'tris', cap.triangles.length);
const expected = (0.03*0.006) - Math.PI*0.0025**2;
console.log('expected', expected.toExponential(6));
function areaOf(t){return ((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;}
let a=0; for(const t of cap.triangles) a+=Math.abs(areaOf(t));
console.log('cap area', a.toExponential(6));
