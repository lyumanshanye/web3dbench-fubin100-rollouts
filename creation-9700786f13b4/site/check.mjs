import { buildParts, auditPart, summarizeParts } from './src/solid.js';
const parts = buildParts();
for (const p of parts) {
  const a = auditPart(p);
  console.log(p.name.padEnd(16), a.volume.toExponential(6), 'open', a.openEdges, 'tris', a.triangleCount);
}
console.log(summarizeParts(parts));
