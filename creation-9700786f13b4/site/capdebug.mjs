import { capTriangulation } from './src/capTriangulation.js';
const outline=[[-0.03,-0.0225],[0.02,-0.0225],[0.02,-0.0175],[-0.03,-0.0175]];
const caps = capTriangulation(outline,[]);
console.log(Object.keys(caps), caps.outline && caps.outline.length, caps.holes && caps.holes.length);
console.log(caps.outline.length, caps.triangles.length, caps.points.length);
