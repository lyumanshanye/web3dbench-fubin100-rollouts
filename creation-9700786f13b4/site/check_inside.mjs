import earcut from 'earcut';
import {holeRing} from './src/profile.js';
const outline=[[-0.03,-0.0225],[0.02,-0.0225],[0.02,-0.0175],[-0.03,-0.0175]],holes=[holeRing(1)];
let data=[];for(const p of outline)data.push(...p);let hi=[];for(const h of holes){hi.push(data.length/2);for(const p of h)data.push(...p)}
let idx=earcut(data,hi,2),pts=[];for(let i=0;i<data.length;i+=2)pts.push([data[i],data[i+1]]);
function pip([x,y]){let inside=false;for(let i=0,j=outline.length-1;i<outline.length;j=i++){let [xi,yi]=outline[i],[xj,yj]=outline[j];if((yi>y)!==(yj>y)&&x<((xj-xi)*(y-yi))/(yj-yi)+xi)inside=!inside}if(!inside)return false;for(const h of holes){inside=false;for(let i=0,j=h.length-1;i<h.length;j=i++){let [xi,yi]=h[i],[xj,yj]=h[j];if((yi>y)!==(yj>y)&&x<((xj-xi)*(y-yi))/(yj-yi)+xi)inside=!inside}if(inside)return false}return true}
let total=0;for(let i=0;i<idx.length;i+=3){let t=[pts[idx[i]],pts[idx[i+1]],pts[idx[i+2]]];const area=((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;const c=[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3];if(area<0||!pip(c))console.log('bad',i/3,area,c)}
