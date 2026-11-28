import { arcLoop, ringArea } from './src/solid.js';
const yMid=Math.round((-0.03+0.02*Math.sin(Math.PI/4))*1e12)/1e12;
const upper=arcLoop().filter(([x,y])=>y>=yMid&&y<=-0.01);
const ring=[[0.01,yMid],[0.01,-0.01],...upper.slice().reverse()];
console.log(ringArea(ring.slice().reverse()),ringArea([[0.01,-0.01],[0.03,-0.01],[0.03,yMid],[0.01,yMid]]),upper.length);
let a=0;for(const p of ring)a+=p[0]*(p[1])*0;console.log('should positive',ringArea([[0.01,yMid],[0.03,yMid],[0.03,-0.01],[0.01,-0.01]]));
