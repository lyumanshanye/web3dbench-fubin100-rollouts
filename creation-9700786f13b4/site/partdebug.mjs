import { buildParts } from './src/solid.js';
const name = process.argv[2] || 'mid-zero';
const p = buildParts().find(x => x.name === name);
const {positions, indices} = p;
const key = k => positions.slice(k*3,k*3+3).join(',');
const m = new Map();
for (let i=0;i<indices.length;i+=3){const t=[indices[i],indices[i+1],indices[i+2]];for(const [u,v] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){const a=key(u),b=key(v);const ek=a<b?`${a}|${b}`:`${b}|${a}`;m.set(ek,(m.get(ek)||0)+1);}}
let bad=0;for(const [ek,c] of m){if(c!==2){if(bad++<6)console.log(c,ek);}}
console.log('bad',bad);
// count holes
console.log('holeIds', p.holeIds);
