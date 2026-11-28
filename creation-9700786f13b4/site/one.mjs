import { buildParts, auditPart } from './src/solid.js';
const parts = buildParts();
for (const part of parts) console.log(part.name.padEnd(16), auditPart(part));
