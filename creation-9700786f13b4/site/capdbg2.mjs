import { capTriangulation } from './src/capTriangulation.js';
import { holeRing } from './src/profile.js';
const outline = [[-0.03,0.017],[-0.017,0.017],[-0.017,0.023],[-0.03,0.023]];
const cap = capTriangulation(outline, [holeRing(2)]);
console.log('unresolved', cap.unresolved, 'areaError', cap.areaError);
