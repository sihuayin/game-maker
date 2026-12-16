// Converts the approved design coordinates into engine-shaped *drafts*.
// It deliberately does not add the drafts to the live campaign.
const routeNames={N:'north',S:'south'};
const knownEnemies=new Set(['goblin','raider','brute','banner','engineer','siege_boss','final_boss']);
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
function projectToPath(point,path){
 let best=null,along=0;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],length=distance(a,b);
  if(!length)throw new Error('路线包含重复坐标');
  const t=Math.max(0,Math.min(1,((point[0]-a[0])*(b[0]-a[0])+(point[1]-a[1])*(b[1]-a[1]))/(length*length)));
  const projection=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
  const delta=distance(point,projection);
  if(!best||delta<best.delta)best={distance:along+length*t,delta};
  along+=length;
 }
 return best;
}
function pointToRect(x,y,r){return Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));}
export function roadClearance(rect,path){
 let nearest=Infinity;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],steps=Math.ceil(distance(a,b)/2);
  for(let n=0;n<=steps;n++){const t=n/steps;nearest=Math.min(nearest,pointToRect(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,rect));}
 }
 return nearest;
}
export function compileCandidate(input,{scale=1.35,offset=[0,65],enemies={},foundationSlots}={}){
 if(!input||!Array.isArray(input.paths?.N)||!Array.isArray(input.slots)||!input.slots.length||!Array.isArray(input.waves)||!input.waves.length)throw new Error('缺少关卡路线、地基或波次');
 if(!Number.isInteger(input.level)||input.level<1||!Number.isFinite(input.initialCoins)||input.initialCoins<0||!Number.isFinite(input.initialLives)||input.initialLives<=0)throw new Error('无效初始资源');
 if(!Number.isFinite(scale)||scale<=0||!Array.isArray(offset)||offset.length!==2||!offset.every(Number.isFinite))throw new Error('无效坐标转换');
 const point=value=>{
  if(!Array.isArray(value)||value.length!==2||!value.every(Number.isFinite))throw new Error('无效坐标');
  return [+(value[0]*scale+offset[0]).toFixed(3),+(value[1]*scale+offset[1]).toFixed(3)];
 };
 const routes=Object.fromEntries(Object.entries(input.paths).map(([name,path])=>{
  if(!routeNames[name]||!Array.isArray(path)||path.length<2)throw new Error(`无效路线 ${name}`);
  const points=path.map(point);
  if(points.some((p,i)=>i>0&&distance(p,points[i-1])===0))throw new Error('路线包含重复坐标');
  return [routeNames[name],points];
 }));
 const dual=Object.keys(routes).length>1,path=routes.north;
 const slots=foundationSlots??input.slots.map(point),warnings=[];
 if(!Array.isArray(slots)||slots.length!==input.slots.length||slots.some(slot=>!Array.isArray(slot)||slot.length!==2||!slot.every(Number.isFinite)))throw new Error('无效地基布局');
 for(const [i,[x,y]] of slots.entries()){
  const rect={left:x-28,right:x+28,top:y-68,bottom:y+13};
  const clearance=Math.min(...Object.values(routes).map(route=>roadClearance(rect,route)));
  if(clearance<33)warnings.push({kind:'road-clearance',slot:i,clearance:+clearance.toFixed(2)});
 }
 for(const [i,[x,y]] of slots.entries()){
  if(x<28||x>972||y<68||y>537)warnings.push({kind:'outside-map',slot:i});
  if(distance([x,y],path.at(-1))<130)warnings.push({kind:'castle-clearance',slot:i});
  for(let j=0;j<i;j++)if(Math.abs(x-slots[j][0])<56&&Math.abs(y-slots[j][1])<81)warnings.push({kind:'foundation-overlap',slot:i,other:j});
 }
 const waves=input.waves.map(wave=>{
  if(!Number.isFinite(wave.reward)||wave.reward<0||!Array.isArray(wave.spawns)||!wave.spawns.length)throw new Error('无效波次');
  return {reward:wave.reward,spawns:wave.spawns.map(entry=>{
  if(!knownEnemies.has(entry.enemy)||!routeNames[entry.route]||!routes[routeNames[entry.route]]||!Number.isFinite(entry.at)||entry.at<0)throw new Error('无效出兵配置');
  return {enemy:entry.enemy,at:entry.at,...(dual?{route:routeNames[entry.route]}:{})};
 })};});
 const level={id:`campaign-${input.level}`,name:input.workingName,theme:'valley',cameraStart:[470,260],path,
  ...(dual?{paths:routes}:{}),slots,initialCoins:input.initialCoins,initialLives:input.initialLives,hpMultiplier:1,
  spawnInterval:1,waveReward:0,waves,countdown:{enabled:false},goalRallyExclusion:130,
  goalContact:{x:path.at(-1)[0],y:path.at(-1)[1],radius:12},killRewardMultiplier:1,cleanWaveBonus:0};
 if(input.barrier){
  const projected=projectToPath(point(input.barrier),path);
  if(projected.delta>3)throw new Error('路障不在北路上');
  level.barricade={...(dual?{route:'north'}:{}),distance:projected.distance,maxHp:120,initialHp:0,repairCost:40,normalDamage:10};
 }
 for(const id of new Set(waves.flatMap(wave=>wave.spawns.map(spawn=>spawn.enemy)))){
  if(!enemies[id])warnings.push({kind:'missing-enemy',enemy:id});
 }
 if(input.theme==='new')warnings.push({kind:'missing-new-scene'});
 return {level,warnings};
}
