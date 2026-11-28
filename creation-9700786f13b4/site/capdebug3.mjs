import { capTriangulation } from './src/capTriangulation.js';
import { holeRing } from './src/profile.js';
const key = p => p.map(v => v.toFixed(9)).join(',');
const outline=[[-0.03,-0.0225],[0.02,-0.0225],[0.02,-0.0175],[-0.03,-0.0175]];
const caps=capTriangulation(outline,[holeRing(1,8)]);
const m=new Map();
for(const t of caps.triangles){const ks=t.map(key);for(const [u,v] of [[ks[0],ks[1]],[ks[1],ks[2]],[ks[2],ks[0]]]){const e=u<v?u+'|'+v:v+'|'+u;m.set(e,(m.get(e)||0)+1);}}
const bound=new Set();
for(const r of [caps.outline,...caps.holes])for(let i=0;i<r.length;i++){const u=key(r[i]),v=key(r[(i+1)%r.length]);bound.add(u<v?u+'|'+v:v+'|'+u);}
for(const [e,c] of m) if(c!==2 && !bound.has(e)) console.log('once',e);
for(const e of bound) if(!m.has(e)) console.log('missing',e);
