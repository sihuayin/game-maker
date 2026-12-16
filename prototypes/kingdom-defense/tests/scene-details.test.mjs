import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(`function distanceToPath(x,y,path){let best=Infinity;for(let i=1;i<path.length;i++){const [ax,ay]=path[i-1],[bx,by]=path[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));best=Math.min(best,Math.hypot(x-ax-t*dx,y-ay-t*dy));}return best;}`,context);
vm.runInContext(await readFile(new URL('../scene-details.js',import.meta.url),'utf8'),context);
const config=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
for(const index of [9,11,14]){
 const calls=[];
 const painter=new Proxy({}, {get:(target,key)=>target[key]??((...args)=>calls.push({key,args})),set:(target,key,value)=>(target[key]=value,true)});
 context.drawKingdomThemeTerrain(painter,config.levels[index]);
 assert.ok(calls.some(call=>call.key==='fillRect'||call.key==='stroke'),`${config.levels[index].name} 绘制主题地形`);
 assert.equal(calls.filter(call=>call.key==='save').length,calls.filter(call=>call.key==='restore').length,'主题地形恢复画布状态');
}
{
 const calls=[];const painter=new Proxy({}, {get:()=>()=>calls.push(1)});
 context.drawKingdomThemeTerrain(painter,config.levels[0]);
 assert.equal(calls.length,0,'普通关卡不绘制其他关卡的主题地形');
}
for(const [index,theme] of [[9,'fortress'],[11,'canyon'],[14,'wall']]){
 const level=config.levels[index],details=context.kingdomSceneDetails(level);
 if(theme==='fortress')assert.equal(details.clutter.filter(item=>item.asset==='fortress-ruin-v1').length,2,'要塞加载两处新残墙候选');
 else assert.ok(!details.clutter.some(item=>item.asset==='fortress-ruin-v1'),'其他关卡不放置要塞残墙');
 if(theme==='canyon')assert.equal(details.clutter.filter(item=>item.asset==='canyon-rock-v1').length,3,'峡谷加载三处岩壁候选');
 if(theme==='wall')assert.equal(details.clutter.filter(item=>item.asset==='royal-wall-v1').length,2,'王城加载两处外墙候选');
 assert.ok(!details.clutter.some(item=>['cottage','haystacks','water-pond'].includes(item.asset)),`${level.name} 不出现村庄装饰`);
 assert.ok(details.clutter.filter(item=>item.asset==='rock-cluster').length>=15,`${level.name} 以岩石布置战场`);
 for(const item of details.clutter){
  const height=item.size*(item.asset==='tree'?1.18:1);
  if(['fortress-ruin-v1','canyon-rock-v1','royal-wall-v1'].includes(item.asset))assert.ok(item.x-item.size/2>=0&&item.x+item.size/2<=1000&&item.y+item.size*.3-height>=0&&item.y+item.size*.3<=550,`${item.asset} 保持在地图内`);
  const radius=Math.hypot(item.size/2,Math.max(height-item.size*.3,item.size*.3));
  assert.ok(Object.values(level.paths??{main:level.path}).every(path=>context.distanceToPath(item.x,item.y,path)>=44+radius),`${level.name} 的 ${item.asset} 轮廓避开道路`);
 }
 const visible=details.ground.filter(mark=>mark.kind===theme&&mark.x>=200&&mark.x<=750&&mark.y>=130&&mark.y<=370);
 assert.ok(visible.length>=3,`${level.name} 的主题标记出现在战场中央视野`);
 for(const mark of details.ground.filter(mark=>mark.kind===theme)){
  assert.ok(Object.values(level.paths??{main:level.path}).every(path=>context.distanceToPath(mark.x,mark.y,path)>=44+mark.size*1.5),'主题标记轮廓避开道路');
  assert.ok(level.slots.every(([x,y])=>Math.hypot(mark.x-x,mark.y-y)>=55+mark.size*1.5),'主题标记轮廓避开地基');
 }
 {
  const ruins=details.ground.filter(mark=>mark.kind===`${theme}-ruin`);
  assert.ok(ruins.length>=3,`${level.name} 有主题地面候选`);
  for(const mark of ruins){
   const radius=mark.size*2.3;
   assert.ok(Object.values(level.paths??{main:level.path}).every(path=>context.distanceToPath(mark.x,mark.y,path)>=44+radius),'残墙避开道路');
   assert.ok(level.slots.every(([x,y])=>Math.hypot(mark.x-x,mark.y-y)>=65+radius),'残墙避开地基');
   assert.ok(details.clutter.every(item=>Math.hypot(mark.x-item.x,mark.y-item.y)>=radius+item.size*.6),'主题装饰避开已有场景物件');
  }
 }
}
for(const level of config.levels){
 const details=context.kingdomSceneDetails(level),paths=Object.values(level.paths??{main:level.path});
 assert.ok(details.clutter.length>=25,`${level.name} 有足够装饰`);
 if(!['campaign-10','campaign-12','campaign-15'].includes(level.id))assert.ok(details.clutter.some(item=>item.asset==='cottage'),`${level.name} 有村庄建筑`);
 for(const item of details.clutter){
  assert.ok(paths.every(path=>context.distanceToPath(item.x,item.y,path)>=47),`${item.asset} 不覆盖道路`);
  assert.ok(level.slots.every(([x,y])=>Math.hypot(item.x-x,item.y-y)>=48),`${item.asset} 不覆盖建造位`);
  const height=item.size*(item.asset==='tree'?1.18:1),bounds={left:item.x-item.size/2,right:item.x+item.size/2,top:item.y+item.size*.3-height,bottom:item.y+item.size*.3};
  for(const [x,y] of level.slots){
   const overlaps=bounds.left<x+44&&bounds.right>x-44&&bounds.top<y+13&&bounds.bottom>y-83;
   assert.ok(!overlaps,`${item.asset} 不遮挡建造位上的建筑`);
  }
  for(const prop of level.scenery??[]){
   const overlaps=bounds.left<prop.x+prop.width/2&&bounds.right>prop.x-prop.width/2&&bounds.top<prop.y+prop.height/2&&bounds.bottom>prop.y-prop.height/2;
   assert.ok(!overlaps,`${item.asset} 不遮挡 ${prop.asset}`);
  }
 }
 assert.equal(JSON.stringify(context.kingdomSceneDetails(level)),JSON.stringify(details),'布局固定，不随帧变化');
 for(const item of level.scenery??[]){
  await readFile(new URL(`../assets/${item.asset}.png`,import.meta.url));
  assert.ok(paths.some(path=>context.distanceToPath(item.x,item.y,path)<1),`${item.asset} 与道路对齐`);
 }
 console.log(`${level.name}: ${details.clutter.length} 件场景装饰`);
}
const scenery=[];
context.drawKingdomForestBorder({drawImage:(...args)=>scenery.push(args)},{tree:{id:'tree'},'bush-cluster':{id:'bush'}},{left:-200,top:-800,right:1200,bottom:1350});
assert.ok(scenery.length>10,'全图边缘延续森林');
for(const [,x,y,w,h] of scenery){const centerX=x+w/2,bottomY=y+h;assert.ok(centerX<=-60||centerX>=1060||bottomY<=-60||bottomY>=610,'边缘装饰不进入可玩战场');}
const narrowView={left:210,top:-650,right:760,bottom:1200};
const visibleScenery=[];
context.drawKingdomForestBorder({drawImage:(...args)=>visibleScenery.push(args)},{tree:{id:'tree'},'bush-cluster':{id:'bush'}},narrowView);
assert.ok(visibleScenery.length>0&&visibleScenery.length<scenery.length,'窄视野保留可见边缘森林');
for(const [,x,y,w,h] of visibleScenery)assert.ok(x+w>=narrowView.left&&x<=narrowView.right&&y+h>=narrowView.top&&y<=narrowView.bottom,'只提交与视野相交的边缘精灵');
