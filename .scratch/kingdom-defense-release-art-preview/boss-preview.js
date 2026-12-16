'use strict';
// Disposable visual fixture; it modifies only the isolated in-memory game.
const fixtureButton=document.createElement('button');
fixtureButton.textContent='查看首领混战样板';
Object.assign(fixtureButton.style,{position:'fixed',top:'70px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
document.body.appendChild(fixtureButton);
fixtureButton.onclick=()=>{
 if(!game||!content||game.i!==9&&game.i!==14){fixtureButton.textContent='请使用第 10 或 15 关';return;}
 overlay=null;game.paused=false;game.phase='build';game.countdown=null;game.wave=game.l.waves-1;game.enemies=[];
 const route=game.l.paths?'north':undefined;
 const boss=spawnDefenseEnemy(game,content.enemies[game.i===9?'siege_boss':'final_boss'],route);
 Object.assign(boss,{d:300,hp:boss.max*.45,bossEnraged:true,markTime:4});
 for(const d of [265,335]){const enemy=spawnDefenseEnemy(game,content.enemies.brute,route);Object.assign(enemy,{d,hp:enemy.max*.7});}
 const pos=positionAlongPath(route?game.l.paths[route]:game.l.path,300);
 centerKingdomCamera(pos.x,pos.y);draw();fixtureButton.textContent='混战样板：静态状态';
};
const scoutButton=document.createElement('button');
scoutButton.textContent='查看首领敌情样板';
Object.assign(scoutButton.style,{position:'fixed',top:'112px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
document.body.appendChild(scoutButton);
scoutButton.onclick=()=>{
 if(!game||!content||game.i!==9&&game.i!==14){scoutButton.textContent='请使用第 10 或 15 关';return;}
 game.paused=false;game.phase='build';game.wave=game.l.waves-1;game.countdown=null;overlay=nextKingdomWaveScout();draw();
};
const poseButton=document.createElement('button');
poseButton.textContent='切换首领动作';
Object.assign(poseButton.style,{position:'fixed',top:'154px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
document.body.appendChild(poseButton);
let previewPose=-1,previewFrame=0,previewBoss=null;
const poses=['walk','attack','hit','death'];
function renderPreviewPose(){
 if(!previewBoss){fixtureButton.onclick();previewBoss=game.enemies.find(enemy=>enemy.a.boss);}
 if(!previewBoss)return;
 overlay=null;game.deaths=[];game.enemies=game.enemies.filter(enemy=>enemy!==previewBoss);
 const action=poses[previewPose],fps=action==='walk'?previewBoss.a.walk.fps:content.actions.brute[action].fps;
 const elapsed=(previewFrame+.1)/fps;
 if(action==='death'){
  const route=previewBoss.route,path=route===undefined?game.l.path:game.l.paths[route],point=positionAlongPath(path,previewBoss.d);
  game.deaths.push({kind:previewBoss.a.sprite,visualSprite:previewBoss.a.visualSprite,...point,facing:previewBoss.facing,time:elapsed});
 }else{
  Object.assign(previewBoss,{attackTime:0,hurt:0,walkTime:0});
  if(action==='walk')previewBoss.walkTime=elapsed;
  else if(action==='attack')previewBoss.attackTime=kingdomPoseDuration('brute','attack')-elapsed;
  else previewBoss.hurt=kingdomPoseDuration('brute','hit')-elapsed;
  game.enemies.push(previewBoss);
 }
 poseButton.textContent=`动作：${action} ${previewFrame+1}/4`;draw();
}
poseButton.onclick=()=>{previewPose=(previewPose+1)%poses.length;previewFrame=0;previewBoss=null;renderPreviewPose();};
const frameButton=document.createElement('button');
frameButton.textContent='下一帧';
Object.assign(frameButton.style,{position:'fixed',top:'196px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
document.body.appendChild(frameButton);
frameButton.onclick=()=>{if(previewPose<0)previewPose=0;else previewFrame=(previewFrame+1)%4;renderPreviewPose();};
// Isolated live combat fixture: real combat rules and animation clock, temporary progress only.
const liveButton=document.createElement('button');
liveButton.textContent='运行首领战斗样板';
Object.assign(liveButton.style,{position:'fixed',top:'238px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
document.body.appendChild(liveButton);
liveButton.onclick=()=>{
 if(!game||!content||(game.i!==9&&game.i!==14)){liveButton.textContent='请使用第 10 或 15 关';return;}
 overlay=null;game.paused=false;game.done=false;game.phase='wave';game.wave=game.l.waves;game.queue=[{id:'goblin',delay:0}];game.clock=3600;game.enemies=[];game.deaths=[];game.barracks=[];game.towers=[];
 const route=game.l.paths?'north':undefined,boss=spawnDefenseEnemy(game,content.enemies[game.i===9?'siege_boss':'final_boss'],route);
 const path=route===undefined?game.l.path:game.l.paths[route],point=positionAlongPath(path,300);
 boss.d=300;boss.hp=boss.max;const spec={...content.barracks,hp:1000,damage:1};
 game.coins=9999;const result=buildBarracks(game,0,spec);
 if(result.ok){result.barracks.rally={...point};for(const soldier of result.barracks.soldiers){soldier.x=point.x;soldier.y=point.y;soldier.hp=soldier.max=1000;}}
 centerKingdomCamera(point.x,point.y);last=0;invalidateKingdomView();liveButton.textContent='战斗样板运行中';
};
const deathButton=document.createElement('button');
deathButton.textContent='检查实战死亡';
Object.assign(deathButton.style,{position:'fixed',top:'280px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
document.body.appendChild(deathButton);
deathButton.onclick=()=>{
 const boss=game?.enemies.find(enemy=>enemy.a.boss);
 if(!boss||(!game.barracks.length&&!game.towers.length)){deathButton.textContent='请先运行战斗样板';return;}
 boss.hp=1;for(const barracks of game.barracks){barracks.spec.damage=10000;for(const soldier of barracks.soldiers)soldier.cool=0;}
 for(const tower of game.towers)tower.cool=0;
 deathButton.textContent=game.barracks.length?'等待士兵击败首领':'等待防御塔击败首领';invalidateKingdomView();
};
const rangedButton=document.createElement('button');
rangedButton.textContent='远程实战样板';
Object.assign(rangedButton.style,{position:'fixed',top:'322px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
document.body.appendChild(rangedButton);
rangedButton.onclick=()=>{
 if(!game||!content||(game.i!==9&&game.i!==14)){rangedButton.textContent='请使用第 10 或 15 关';return;}
 overlay=null;game.paused=false;game.done=false;game.phase='wave';game.wave=game.l.waves;game.queue=[{id:'goblin',delay:0}];game.clock=3600;game.enemies=[];game.deaths=[];game.barracks=[];game.towers=[];
 // Move the final boss away from the barricade label only in this disposable fixture.
 const distance=game.i===14?500:300;
 const route=game.l.paths?'north':undefined,boss=spawnDefenseEnemy(game,content.enemies[game.i===9?'siege_boss':'final_boss'],route);boss.d=distance;boss.hp=boss.max;
 const path=route===undefined?game.l.path:game.l.paths[route],point=positionAlongPath(path,distance);
 game.coins=9999;let slot=game.l.slots.map(([x,y],index)=>({index,d:Math.hypot(x-point.x,y-point.y)})).sort((a,b)=>a.d-b.d)[0].index;
 buildTower(game,slot,'archer',content.towers);centerKingdomCamera(point.x,point.y);last=0;invalidateKingdomView();rangedButton.textContent='远程样板运行中';
};
const rewardOverlapButton=document.createElement('button');rewardOverlapButton.textContent='路障附近击杀样板';
Object.assign(rewardOverlapButton.style,{position:'fixed',top:'616px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});document.body.appendChild(rewardOverlapButton);
rewardOverlapButton.onclick=()=>{
 if(!game||!content||!game.barricade){rewardOverlapButton.textContent='请使用有路障的关卡';return;}
 overlay=null;game.paused=false;game.done=false;game.phase='wave';game.wave=game.l.waves;game.queue=[{id:'goblin',delay:0}];game.clock=3600;game.enemies=[];game.deaths=[];game.barracks=[];game.towers=[];
 const route=game.barricade.route,path=route===undefined?game.l.path:game.l.paths[route];
 const boss=spawnDefenseEnemy(game,content.enemies[game.i===9?'siege_boss':'final_boss'],route);
 boss.d=game.barricade.distance;boss.hp=boss.max;
 const point=positionAlongPath(path,boss.d);game.coins=9999;
 const slot=game.l.slots.map(([x,y],index)=>({index,d:Math.hypot(x-point.x,y-point.y)})).sort((a,b)=>a.d-b.d)[0].index;
 buildTower(game,slot,'archer',content.towers);centerKingdomCamera(point.x,point.y);last=0;invalidateKingdomView();rewardOverlapButton.textContent='路障击杀样板运行中';
};
// Place a single durable soldier on the selected side. The combat rules,
// not the fixture, determine the boss's facing when the soldier blocks it.
function startDirectionalMelee(side,button){
 if(!game||!content||(game.i!==9&&game.i!==14)){button.textContent='请使用第 10 或 15 关';return;}
 overlay=null;game.paused=false;game.done=false;game.phase='wave';game.wave=game.l.waves;game.queue=[{id:'goblin',delay:0}];game.clock=3600;game.enemies=[];game.deaths=[];game.barracks=[];game.towers=[];
 const route=game.l.paths?'north':undefined,boss=spawnDefenseEnemy(game,content.enemies[game.i===9?'siege_boss':'final_boss'],route);
 const path=route===undefined?game.l.path:game.l.paths[route],point=positionAlongPath(path,300);
 boss.d=300;boss.hp=boss.max;game.coins=9999;
 const result=buildBarracks(game,0,{...content.barracks,count:1,hp:1000,damage:1});
 if(!result.ok){button.textContent='无法创建兵营样板';return;}
 const soldierPoint={x:point.x+side*12,y:point.y};result.barracks.rally={...soldierPoint};
 for(const soldier of result.barracks.soldiers)Object.assign(soldier,{...soldierPoint,hp:1000,max:1000});
 centerKingdomCamera(point.x,point.y);last=0;invalidateKingdomView();button.textContent=side<0?'左侧交战样板运行中':'右侧交战样板运行中';
}
for(const [side,label,top] of [[-1,'左侧交战（首领朝左）','364px'],[1,'右侧交战（首领朝右）','406px']]){
 const button=document.createElement('button');button.textContent=label;
 Object.assign(button.style,{position:'fixed',top,right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
 document.body.appendChild(button);button.onclick=()=>startDirectionalMelee(side,button);
}
const finalBossFixture=document.createElement('button');finalBossFixture.textContent='末敌结算样板';
Object.assign(finalBossFixture.style,{position:'fixed',top:'532px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});document.body.appendChild(finalBossFixture);
finalBossFixture.onclick=()=>{startDirectionalMelee(-1,finalBossFixture);if(game)game.queue=[];finalBossFixture.textContent='末敌样板运行中';};
const deathLootFixture=document.createElement('button');deathLootFixture.textContent='末敌金币样板';
Object.assign(deathLootFixture.style,{position:'fixed',top:'574px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});document.body.appendChild(deathLootFixture);
deathLootFixture.onclick=()=>{
 startDirectionalMelee(-1,deathLootFixture);if(!game)return;game.queue=[];
 const state=game,boss=state.enemies.find(enemy=>enemy.a.boss);deathLootFixture.textContent='末敌金币样板运行中';
 function waitForDeath(){
  if(game!==state)return;
  const death=state.deaths.find(item=>item.visualSprite===boss?.a.visualSprite);
  if(death){showKingdomLootDrop('gold',death.x,death.y);invalidateKingdomView();return;}
  if(!state.done)requestAnimationFrame(waitForDeath);
 }
 requestAnimationFrame(waitForDeath);
};
// Disposable visual fixture: crowded barricade with live UI layout, not a natural wave.
const crowdBarrierButton=document.createElement('button');crowdBarrierButton.textContent='路障密集样板';
Object.assign(crowdBarrierButton.style,{position:'fixed',top:'240px',left:'150px',zIndex:'20',padding:'8px',background:'#e4d0ff',color:'#26142c',border:'0',borderRadius:'6px'});document.body.appendChild(crowdBarrierButton);
crowdBarrierButton.onclick=()=>{
 if(!game?.barricade){crowdBarrierButton.textContent='请使用有路障的关卡';return;}
 overlay=null;game.paused=false;game.done=false;game.phase='build';game.enemies=[];game.deaths=[];game.barracks=[];game.towers=[];effects=[];
 const barrier=game.barricade,route=barrier.route,path=route===undefined?game.l.path:game.l.paths[route];
 barrier.hp=barrier.max*.5;
 for(const [i,delta] of [-35,-20,-5,10,25,40].entries()){
  const enemy=spawnDefenseEnemy(game,content.enemies[i%2?'engineer':'brute'],route);
  Object.assign(enemy,{d:barrier.distance+delta,hp:enemy.max*.55});
 }
 const p=positionAlongPath(path,barrier.distance);addKingdomBattleMark(p,'工兵破障 · −25',KINGDOM_UI.gold,5,{compact:'工兵 −25'});
 centerKingdomCamera(p.x,p.y);last=0;invalidateKingdomView();crowdBarrierButton.textContent='路障密集样板已启用';
};
const barrierEdgeButton=document.createElement('button');barrierEdgeButton.textContent='路障视口外样板';
Object.assign(barrierEdgeButton.style,{position:'fixed',top:'280px',left:'150px',zIndex:'20',padding:'8px',background:'#e4d0ff',color:'#26142c',border:'0',borderRadius:'6px'});document.body.appendChild(barrierEdgeButton);
barrierEdgeButton.onclick=()=>{
 if(!game?.barricade)return;
 const b=game.barricade,path=b.route===undefined?game.l.path:game.l.paths[b.route],p=positionAlongPath(path,b.distance);
 camera.fit=false;configureCamera();camera.x=p.x+100/camera.scale;invalidateKingdomView();barrierEdgeButton.textContent='路障已置于视口外';
};
const barrierNearEdgeButton=document.createElement('button');barrierNearEdgeButton.textContent='路障视口边缘样板';
Object.assign(barrierNearEdgeButton.style,{position:'fixed',top:'320px',left:'150px',zIndex:'20',padding:'8px',background:'#e4d0ff',color:'#26142c',border:'0',borderRadius:'6px'});document.body.appendChild(barrierNearEdgeButton);
barrierNearEdgeButton.onclick=()=>{
 if(!game?.barricade)return;
 const b=game.barricade,path=b.route===undefined?game.l.path:game.l.paths[b.route],p=positionAlongPath(path,b.distance);
 camera.fit=false;configureCamera();camera.x=p.x-35/camera.scale;invalidateKingdomView();barrierNearEdgeButton.textContent='路障已置于视口边缘';
};
