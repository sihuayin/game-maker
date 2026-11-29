// Find candidate placements near each design marker. Results still need visual and balance review.
import {compileCandidate,roadClearance} from './compile-candidates.mjs';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function closest(point,path){
 let result=Infinity;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy)));
  result=Math.min(result,Math.hypot(point[0]-a[0]-dx*t,point[1]-a[1]-dy*t));
 }
 return result;
}
export function placeFoundations(design){
 const {level}=compileCandidate(design),paths=Object.values(level.paths??{main:level.path});
 const proposed=[];
 for(const [index,origin] of level.slots.entries()){
  const candidates=[];
  for(let x=40;x<=920;x+=10)for(let y=80;y<=510;y+=10){
   const point=[x,y],road=Math.min(...paths.map(path=>closest(point,path)));
   if(road>145||paths.some(path=>roadClearance({left:x-28,right:x+28,top:y-68,bottom:y+13},path)<33))continue;
   if(proposed.some(p=>Math.abs(p[0]-x)<100&&Math.abs(p[1]-y)<100))continue;
   if(dist(point,[level.goalContact.x,level.goalContact.y])<130)continue;
   candidates.push({point,move:dist(point,origin),road});
  }
  candidates.sort((a,b)=>a.move-b.move||a.point[1]-b.point[1]||a.point[0]-b.point[0]);
  if(!candidates.length)throw new Error(`第 ${design.level} 关地基 ${index+1} 无法找到合适位置`);
  proposed.push(candidates[0].point);
 }
 return proposed;
}
