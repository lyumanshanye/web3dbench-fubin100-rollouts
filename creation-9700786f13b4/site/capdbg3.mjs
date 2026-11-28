import { buildParts } from './src/solid.js';
const p = buildParts().find(x => x.name === 'curved-sleeve');
const key = k => p.positions.slice(k*3,k*3+3).join(',');
const m = new Map();
for (let i=0;i<p.indices.length;i+=3){const t=[p.indices[i],p.indices[i+1],p.indices[i+2]];for(const [u,v] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){const a=key(u),b=key(v);const ek=a<b?`${a}|${b}`:`${b}|${a}`;m.set(ek,(m.get(ek)||0)+1);}}
let n=0;for(const [ek,c] of m){if(c!==2){if(n++<8)console.log(c,ek);}}
console.log('bad',n,'tris',p.indices.length/3);
