import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const config=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
// Conservative visible extent of a placed building, including its construction pad.
function distanceToRect(x,y,r){return Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));}
function roadClearance(rect,path){let nearest=Infinity;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);for(let n=0;n<=steps;n++){const t=n/steps;nearest=Math.min(nearest,distanceToRect(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,rect));}}return nearest;}
const problems=[];
for(const level of config.levels){
 const paths=Object.values(level.paths??{main:level.path});
 level.slots.forEach(([x,y],i)=>{
  const rect={left:x-28,right:x+28,top:y-68,bottom:y+13};
  const clearance=Math.min(...paths.map(path=>roadClearance(rect,path)));
  if(clearance<33)problems.push(`${level.name} 建造位 ${i} 遮挡道路（间距 ${clearance.toFixed(1)}）`);
  for(const prop of level.scenery??[])if(prop.asset==='bridge-crossing'&&rect.left<prop.x+prop.width/2&&rect.right>prop.x-prop.width/2&&rect.top<prop.y+prop.height/2&&rect.bottom>prop.y-prop.height/2)problems.push(`${level.name} 建造位 ${i} 遮挡桥景`);
 });
}
// Exercise the battlefield renderer to check the castle's actual displayed dimensions.
const calls=[],arcs=[],clips=[],patterns=[],scales=[],ellipses=[],combatRects=[],combatText=[];
const ctx=new Proxy({drawImage:(image,...args)=>calls.push([image.id,...args]),arc:(...args)=>arcs.push(args),clip:()=>clips.push(arcs.at(-1)),createPattern:image=>(patterns.push(image.id),{}),
 scale:(...args)=>scales.push(args),ellipse:(...args)=>ellipses.push(args),
 fillRect:(...args)=>combatRects.push([ctx.fillStyle,...args]),strokeRect:(...args)=>combatRects.push([ctx.strokeStyle,...args]),
 fillText:(...args)=>combatText.push(args)
},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
const canvas={getContext:()=>ctx,addEventListener:()=>{},getBoundingClientRect:()=>({width:390,height:844})};
const saved=new Map();
const localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
const world=vm.createContext({localStorage,document:{getElementById:()=>canvas,addEventListener:()=>{}},window:{addEventListener:()=>{},devicePixelRatio:1},fetch:()=>new Promise(()=>{}),requestAnimationFrame:()=>{},console});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js','canvas-hud.js'])vm.runInContext(await readFile(new URL('../../homestead/'+file,import.meta.url),'utf8'),world);
for(const file of ['touch-controls.js','scene-details.js','kingdom-ui-skin.js','kingdom-hud.js','ford-decision-rules.js','game.js'])vm.runInContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),world);
world.fixture=config;
vm.runInContext("content=fixture;reset(0);images={'castle-damage-0':{id:'castle-damage-0'}};drawBattlefield()",world);
// Visual flight starts at the muzzle and converges to the target's body without
// changing the ground-plane projectile used by the shared combat rules.
const shot={x:100,y:100,type:'cannon',visualOrigin:{x:100,y:100},visualBaseY:105,visualDistance:100};
assert.equal(world.kingdomShotVisualPoint(shot).y,55,'弹体从塔身高度发出');
shot.x=150;assert.equal(world.kingdomShotVisualPoint(shot).y,70.5,'飞行中逐渐靠近敌人高度');
shot.x=200;assert.equal(world.kingdomShotVisualPoint(shot).y,86,'弹体落到目标身体高度');
const castle=calls.find(call=>call[0]==='castle-damage-0');
assert.ok(castle,'城堡实际绘制');
if(castle[3]>90||castle[4]>100)problems.push(`城堡过大（${castle[3]} × ${castle[4]}）`);
assert.deepEqual(problems,[],problems.join('\n'));
for(const [lives,stage] of [[10,0],[8,0],[7,1],[5,2],[2,3],[0,3]]){
 const id=`castle-damage-${stage}`;
 assert.ok((await readFile(new URL(`../assets/${id}.png`,import.meta.url))).length>0,`${id} 状态素材存在`);
 world.stateImages={[id]:{id}};world.testLives=lives;
 calls.length=0;vm.runInContext('game.lives=testLives;game.homeHurt=0;images=stateImages;drawBattlefield()',world);
 const draw=calls.find(call=>call[0]===id);
 assert.ok(draw,`生命 ${lives} 对应城堡状态 ${stage}`);
 assert.deepEqual(draw.slice(1),castle.slice(1),'损坏状态和完整城堡同位置');
}
const castleImpacts=[];
for(let index=1;index<=3;index++){
 const id=`animation/castle-impact-${index}`;
 const png=await readFile(new URL(`../assets/${id}.png`,import.meta.url));
 assert.ok(castleImpacts.every(frame=>!frame.equals(png)),`${id} 是独立的受击帧`);
 castleImpacts.push(png);
 for(let stage=0;stage<4;stage++){
  const baseId=`castle-damage-${stage}`;
  world.hitImages={[baseId]:{id:baseId},[id]:{id}};
  world.hitTime=.36-(index-1)*.12-.01;world.testLives=[10,7,5,2][stage];
  calls.length=0;vm.runInContext('game.lives=testLives;game.homeHurt=hitTime;images=hitImages;drawBattlefield()',world);
  const baseIndex=calls.findIndex(call=>call[0]===baseId),impactIndex=calls.findIndex(call=>call[0]===id);
  assert.ok(baseIndex>=0&&impactIndex>baseIndex,'受击时保留当前损坏城堡，再叠加独立受击帧');
  assert.deepEqual(calls[impactIndex].slice(1),castle.slice(1),'受击帧和四级城堡使用同一接触位置');
 }
}
vm.runInContext('game.homeHurt=0;game.lives=10',world);
for(const [frame,bottom] of [['goblin-attack-1',160],['goblin-hit-4',175],['soldier-walk-3',169],['brute-death-2',179],['soldier-idle',174],['brute-idle',174]]){
 const id=`animation/${frame}`;
 world.unitFrame=id;world.frameImages={[id]:{id}};
 calls.length=0;
 vm.runInContext('images=frameImages;drawKingdomUnit(unitFrame,220,180,-1,56)',world);
 assert.equal(calls[0][0],id,'保留原始帧资源');
 const [, ,top,width,height]=calls[0];
 assert.ok(Math.abs(top+height*bottom/192-3)<.01,'逐帧脚底贴合相同落点');
 if(frame==='goblin-attack-1')assert.ok(width>56,'放大偏小的攻击帧，脚底仍然对齐');
}
for(let frame=1;frame<=4;frame++){
 const attack=vm.runInContext(`kingdomCombatPose('goblin',kingdomPoseDuration('goblin','attack')-(${frame}-.5)/6,kingdomPoseDuration('goblin','hit'))`,world);
 const hit=vm.runInContext(`kingdomCombatPose('goblin',0,kingdomPoseDuration('goblin','hit')-(${frame}-.5)/8)`,world);
 assert.equal(attack,`animation/goblin-attack-${frame}`,'近战互击时保留四帧攻击');
 assert.equal(hit,`animation/goblin-hit-${frame}`,'独立受击可播放四帧');
}
// The animation sheets have different transparent margins; their visible bases
// must land on the pad for every tower and facing, without shifting on attack.
const ground={archer:{east:179,west:179,south:174,north:179},cannon:{east:164,west:164,south:165,north:165},mage:{east:169,west:168,south:153,north:160}};
const angles={east:0,west:Math.PI,south:Math.PI/2,north:-Math.PI/2};
for(const [type,directions] of Object.entries(ground))for(const [direction,bottom] of Object.entries(directions))for(const attackTime of [0,.2]){
 const frames=config.towers[type].directions[direction].frames;
 world.building={slot:4,type,angle:angles[direction],attackTime,level:0};
 world.frameImages=Object.fromEntries(frames.map(id=>[id,{id}]));
 calls.length=0;
 vm.runInContext('game.towers=[building];images=frameImages;drawBattlefield()',world);
 const draw=calls.find(call=>frames.includes(call[0]));
 assert.ok(draw,`${type} ${direction} 有绘制`);
 assert.ok(Math.abs(draw[2]+draw[4]*bottom/192-(config.levels[0].slots[4][1]+5))<.01,`${type} ${direction} 建筑底部贴合建造台`);
}
calls.length=0;
vm.runInContext("screen.width=844;screen.height=390;game.towers=[building];images=frameImages;drawBattlefield()",world);
assert.ok(Math.abs(calls[0][4]-88*1.12)<.01,'横屏防御塔放大 12%');
assert.ok(Math.abs(calls[0][2]+calls[0][4]*ground.mage.north/192-(config.levels[0].slots[4][1]+5))<.01,'放大后塔底仍贴住地基');
shot.x=100;
assert.ok(Math.abs(world.kingdomShotVisualPoint(shot).y-49)<.01,'横屏炮击发射点随塔身放大');
shot.x=200;shot.target={a:config.enemies.brute};
assert.ok(Math.abs(world.kingdomShotVisualPoint(shot).y-67.2)<.01,'弹体落在放大后的重甲兽人身体中段');
vm.runInContext('screen.width=390;screen.height=844',world);
const eastFrames=config.towers.cannon.directions.east.frames;
world.building={slot:4,type:'cannon',angle:Math.PI,attackAngle:0,attackTime:.2,level:0};
world.frameImages=Object.fromEntries(eastFrames.map(id=>[id,{id}]));
calls.length=0;
vm.runInContext('game.towers=[building];images=frameImages;drawBattlefield()',world);
assert.ok(calls.some(([id])=>eastFrames.includes(id)),'炮塔追踪另一侧目标时，仍播完原方向的射击动作');
// Exercise all archer animation frames and direction changes in the production
// renderer. This verifies frame selection and pad alignment, not visual quality
// or the rights of any isolated replacement art.
for(const [facing,angle] of Object.entries(angles))for(const [nextFacing,nextAngle] of Object.entries(angles)){
 const current=config.towers.archer.directions[facing];
 const next=config.towers.archer.directions[nextFacing];
 world.building={slot:4,type:'archer',angle:nextAngle,attackAngle:angle,attackTime:0,level:0};
 world.frameImages=Object.fromEntries([...current.frames,...next.frames].map(id=>[id,{id}]));
 for(const elapsed of [0,.1,.2]){
  world.building.attackTime=.3-elapsed;
  calls.length=0;
  vm.runInContext('game.towers=[building];images=frameImages;drawBattlefield()',world);
  const expected=current.frames[Math.min(current.frames.length-1,1+Math.floor(elapsed*current.fps+1e-8))];
  const draw=calls.find(([id])=>current.frames.includes(id));
  assert.equal(draw?.[0],expected,`${facing} 射击时锁定方向并按顺序显示动作帧`);
  assert.ok(Math.abs(draw[2]+draw[4]*ground.archer[facing]/192-(config.levels[0].slots[4][1]+5))<.01,`${facing} 射击动作贴合地基`);
 }
 world.building.attackTime=0;calls.length=0;
 vm.runInContext('game.towers=[building];images=frameImages;drawBattlefield()',world);
 assert.ok(calls.some(([id])=>id===next.frames[0]),`${facing} 射击结束后切换到 ${nextFacing} 待机帧`);
}
const front='animation/soldier-idle',back='animation/goblin-walk-1';
world.frameImages=Object.fromEntries([front,back].map(id=>[id,{id}]));
calls.length=0;
vm.runInContext(`reset(1);images=frameImages;
 game.barracks=[{rally:{x:300,y:190},soldiers:[{x:300,y:145,hp:40,max:100}]}];
 game.enemies=[{a:content.enemies.goblin,route:'north',d:76,slow:0,hp:35,max:55}];
 drawKingdomCombatants(42);`,world);
assert.deepEqual(calls.map(([id])=>id),[back,front],'按脚底坐标绘制，前排友军显示在后方敌人上层');
const bossEmblems=vm.runInContext(`(()=>{
 const original=drawKingdomGlyph,originalText=drawKingdomText,seen=[],marks=[],previousScreen={...screen},previousCamera={...camera};
 drawKingdomGlyph=(ctx,id,x,y,size,color)=>{if(id==='siege-chief'||id==='royal-chief')seen.push({id,size,color});};
 drawKingdomText=(ctx,text,x,y)=>{if(text==='标')marks.push(x);};
 try{
  reset(0);screen.width=480;screen.height=270;camera.scale=.5;
  game.enemies=['siege_boss','final_boss','brute'].map((id,index)=>({a:content.enemies[id],d:100+index*100,hp:100,max:100,walkTime:0,markTime:index<2?1:0}));
  drawKingdomCombatants(42);
  return {seen,marks,positions:game.enemies.slice(0,2).map(enemy=>positionAlongPath(game.l.path,enemy.d).x)};
 }finally{drawKingdomGlyph=original;drawKingdomText=originalText;Object.assign(screen,previousScreen);Object.assign(camera,previousCamera);}
})()`,world);
assert.equal(bossEmblems.seen.map(item=>item.id).join(','),'siege-chief,royal-chief','两种首领显示不同徽记，普通重甲不显示');
assert.ok(bossEmblems.seen.every(item=>item.size*.5>=20),'缩放后徽记在小屏保持可见尺寸');
assert.ok(bossEmblems.marks.every((x,i)=>x<bossEmblems.positions[i]),'首领被标记时文字位于徽记对侧');
const bossLabelPlacement=vm.runInContext(`(()=>{
 reset(0);const a=content.enemies.siege_boss;
 game.enemies=[{a,d:100,hp:a.hp/2,max:a.hp,bossEnraged:true}];
 const labels=drawKingdomCombatants(42).bossLabelZones;
 const box=labels[0];return {count:labels.length,box,top:kingdomBarricadeLabelTop(box.x,box.y,box.w,19,[box],4)};
})()`,world);
assert.equal(bossLabelPlacement.count,1,'首领名称与重伤后缀生成避让区域');
assert.ok(bossLabelPlacement.top+19<bossLabelPlacement.box.y,'路障提示避开首领名称');
assert.equal(world.kingdomBarricadeLabelTop(0,40,96,19,[],4),40,'没有首领遮挡时路障提示保持原位');
assert.equal(world.kingdomBarricadeLabelTop(0,40,96,19,[{x:30,y:20,w:60,h:80}],4),-3,'路障提示避开首领身体');
assert.equal(world.kingdomBarricadeLabelTop(0,40,96,19,[{x:30,y:20,w:60,h:80},{x:30,y:-15,w:60,h:20}],4),-38,'移动后继续避开另一个首领');
const edgeFocus={bounds:{left:0,top:0,right:320,bottom:180},zones:[{x:0,y:0,w:85,h:30}]};
const crowd=[{x:95,y:0,w:80,h:62},{x:176,y:0,w:72,h:62},{x:95,y:67,w:75,h:40}];
const edgePlacement=world.kingdomBarricadeLabelPosition(120,-10,96,19,crowd,4,edgeFocus);
assert.ok(edgePlacement.x>=0&&edgePlacement.y>=0&&edgePlacement.x+96<=320&&edgePlacement.y+19<=180,'边缘提示保持在可视范围内');
assert.equal(world.kingdomBattleCover(edgePlacement,edgeFocus),0,'存在空间时避开 HUD');
assert.ok(crowd.every(box=>world.kingdomRectOverlap(edgePlacement,box)===0),'密集场景有空位时避开角色');
const filled=world.kingdomBarricadeLabelPosition(0,0,96,19,[{x:0,y:0,w:120,h:30}],4,{bounds:{left:0,top:0,right:120,bottom:30},zones:[]});
assert.ok(filled.x>=0&&filled.y>=0&&filled.x+96<=120&&filled.y+19<=30&&filled.overlap>0,'无空位时保持可见并承认遮挡');
{
 const fills=[],originalFill=ctx.fill;
 ctx.fill=()=>fills.push(ctx.fillStyle);
 try{
  world.drawKingdomBossCrest(100,100,82,1,'brute');
  assert.equal(fills.length,0,'普通重甲没有首领肩甲');
  world.drawKingdomBossCrest(100,100,82,1,'siege_boss');
  world.drawKingdomBossCrest(100,100,82,-1,'final_boss');
  assert.deepEqual(fills,['#8e422a','#594979'],'两个首领使用不同肩甲');
 }finally{ctx.fill=originalFill;}
}
for(const [id,visual] of [['siege_boss','siegeunique'],['final_boss','royalunique']]){
 world.bossSpec=config.enemies[id];
 const names=['idle',...['walk','attack','hit','death'].flatMap(action=>[1,2,3,4].map(i=>`${action}-${i}`))].map(s=>`animation/${visual}-${s}`);
 world.frameImages=Object.fromEntries(names.map(name=>[name,{id:name}]));
 for(const [pose,props] of [['walk',{walkTime:0}],['attack',{attackTime:.2}],['hit',{hurt:.2}]]){
  world.poseProps=props;calls.length=0;
  vm.runInContext(`reset(0);images=frameImages;game.enemies=[{a:bossSpec,d:100,hp:100,max:200,...poseProps}];drawKingdomCombatants(42)`,world);
  assert.ok(calls.some(([name])=>String(name).startsWith(`animation/${visual}-${pose}-`)),`${id} ${pose} 绘制专属候选帧`);
 }
 for(const action of ['walk','attack','hit','death'])for(let index=0;index<4;index++){
  const fps=action==='walk'?config.enemies[id].walk.fps:config.actions.brute[action].fps;
  const elapsed=(index+.1)/fps;
  world.poseProps=action==='walk'?{walkTime:elapsed}:action==='attack'?{attackTime:4/fps-elapsed}:action==='hit'?{hurt:4/fps-elapsed}:{};
  world.poseTime=elapsed;calls.length=0;
  vm.runInContext(`reset(0);images=frameImages;${action==='death'?"game.deaths=[{kind:'brute',visualSprite:bossSpec.visualSprite,x:100,y:100,time:poseTime}];drawBattlefield()":"game.enemies=[{a:bossSpec,d:100,hp:100,max:200,...poseProps}];drawKingdomCombatants(42)"}`,world);
  assert.ok(calls.some(([name])=>name===`animation/${visual}-${action}-${index+1}`),`${id} ${action} 第 ${index+1} 帧按时序显示`);
 }
 calls.length=0;
 vm.runInContext(`game.enemies=[];game.deaths=[{kind:'brute',visualSprite:bossSpec.visualSprite,x:100,y:100,time:0}];drawBattlefield()`,world);
 assert.ok(calls.some(([name])=>name===`animation/${visual}-death-1`),`${id} 倒下沿用专属候选帧`);
}
// Exercise actual defeat bookkeeping and drawing for both bosses and facings.
// The common transform is an anchor invariant, not proof of visible contact.
for(const [id,visual] of [['siege_boss','siegeunique'],['final_boss','royalunique']])for(const facing of [-1,1]){
 world.bossSpec=config.enemies[id];world.testFacing=facing;
 world.frameImages=Object.fromEntries(['walk','attack','hit','death'].flatMap(action=>[1,2,3,4].map(index=>{
  const name=`animation/${visual}-${action}-${index}`;return [name,{id:name}];
 })));
 vm.runInContext(`reset(0);images=frameImages;game.enemies=[];game.deaths=[];
  rememberEnemyDeath({a:bossSpec,d:100,facing:testFacing},0)`,world);
 assert.equal(vm.runInContext('game.deaths[0].facing',world),facing,`${id} 死亡保留朝向`);
 const displayed=[];
 for(let step=0;step<43;step++){
  calls.length=0;scales.length=0;
  vm.runInContext(`drawBattlefield();reportEvent({kind:'step-start',dt:1/60})`,world);
  const drawn=calls.find(([name])=>String(name).startsWith(`animation/${visual}-death-`));
  if(drawn&&drawn[0]!==displayed.at(-1))displayed.push(drawn[0]);
  if(drawn)assert.ok(scales.some(([x,y])=>x===facing&&y===1),`${id} 死亡帧保持方向`);
 }
 assert.deepEqual(displayed,[1,2,3,4].map(index=>`animation/${visual}-death-${index}`),`${id} ${facing} 死亡按次序绘制四帧`);
 assert.equal(vm.runInContext('game.deaths.length',world),0,`${id} 死亡动画结束后移除`);
 for(const action of ['walk','attack','hit','death'])for(let index=1;index<=4;index++){
  world.unitFrame=`animation/${visual}-${action}-${index}`;
  calls.length=0;scales.length=0;
  vm.runInContext('drawKingdomUnit(unitFrame,220,180,testFacing,56)',world);
  assert.equal(calls[0]?.[0],world.unitFrame,`${id} ${action} ${index} 绘制对应素材`);
  assert.deepEqual(scales[0],[facing,1],`${id} ${action} ${index} 使用指定方向`);
  assert.ok(Math.abs(calls[0][2]+calls[0][4]*176/192-3)<.01,`${id} ${action} ${index} 采用统一位置参考`);
 }
}
// Check the actual event and simulation clock, including hits from the soldier,
// rather than setting attackTime directly to each desired frame.
world.bossSpec=config.enemies.final_boss;
world.frameImages=Object.fromEntries(['idle',...['attack','hit'].flatMap(action=>[1,2,3,4].map(i=>`${action}-${i}`))].map(name=>[`animation/royalunique-${name}`,{id:`animation/royalunique-${name}`} ]));
vm.runInContext(`reset(0);images=frameImages;game.enemies=[{a:bossSpec,d:100,hp:100,max:200,blockedBy:{}}];game.barracks=[];game.support=null;reportEvent({kind:'soldier-hurt',soldier:{},enemy:game.enemies[0]})`,world);
const actualBossFrames=[];
for(let step=0;step<44;step++){
 calls.length=0;
 vm.runInContext(`drawKingdomCombatants(42);reportEvent({kind:'step-start',dt:1/60})`,world);
 const drawn=calls.find(([name])=>String(name).startsWith('animation/royalunique-'))?.[0];
 if(drawn!==actualBossFrames.at(-1))actualBossFrames.push(drawn);
}
assert.deepEqual(actualBossFrames,['animation/royalunique-attack-1','animation/royalunique-attack-2','animation/royalunique-attack-3','animation/royalunique-attack-4','animation/royalunique-idle'],'统帅真实攻击事件和步进时间依次渲染四帧后回到待机');
// A live melee with a durable soldier must not repeatedly restart the boss
// attack before the first four-frame cycle finishes.
vm.runInContext(`reset(0);images=frameImages;game.phase='wave';game.barracks=[];
 const guard={index:0,x:100,y:0,hp:1000,max:1000,cool:100,target:null};
 const boss={a:bossSpec,d:100,hp:100,max:200,blockedBy:guard,meleeCool:0};guard.target=boss;
 game.enemies=[boss];game.support={temporary:true,rally:{x:100,y:0},spec:{count:1,blockRange:20,speed:1,attackInterval:1},pending:[],soldiers:[guard]};`,world);
const meleeFrames=[];
for(let step=0;step<42;step++){
 calls.length=0;
 vm.runInContext(`reportEvent({kind:'step-start',dt:1/60});advanceBarracks(game,1/60,()=>({x:100,y:0}),reportEvent,[game.support]);drawKingdomCombatants(42)`,world);
 const drawn=calls.find(([name])=>String(name).startsWith('animation/royalunique-'))?.[0];
 if(drawn!==meleeFrames.at(-1))meleeFrames.push(drawn);
}
assert.deepEqual(meleeFrames,['animation/royalunique-attack-1','animation/royalunique-attack-2','animation/royalunique-attack-3','animation/royalunique-attack-4','animation/royalunique-idle'],'持续拦截中的攻击事件不会提前重置统帅四帧动作');
// Rapid target changes can emit a second melee or barricade hit while the
// first boss animation is still playing. Damage events must not rewind it.
for(const [id,visual] of [['siege_boss','siegeunique'],['final_boss','royalunique']])for(const next of ['soldier-hurt','barricade-hit']){
 world.bossSpec=config.enemies[id];
 world.frameImages=Object.fromEntries(['idle',...[1,2,3,4].map(i=>`attack-${i}`)].map(name=>[`animation/${visual}-${name}`,{id:`animation/${visual}-${name}`} ]));
 vm.runInContext(`reset(0);images=frameImages;game.enemies=[{a:bossSpec,d:100,hp:100,max:200,blockedBy:{}}];game.barracks=[];game.support=null;reportEvent({kind:'soldier-hurt',soldier:{},enemy:game.enemies[0]})`,world);
 const frames=[];
 for(let step=0;step<44;step++){
  if(step===20){
   if(next==='soldier-hurt')vm.runInContext(`reportEvent({kind:'soldier-hurt',soldier:{},enemy:game.enemies[0]})`,world);
   else vm.runInContext(`reportEvent({kind:'barricade-hit',enemy:game.enemies[0],previous:120,hp:100})`,world);
  }
  calls.length=0;vm.runInContext(`drawKingdomCombatants(42);reportEvent({kind:'step-start',dt:1/60})`,world);
  const drawn=calls.find(([name])=>String(name).startsWith(`animation/${visual}-`))?.[0];
  if(drawn!==frames.at(-1))frames.push(drawn);
 }
 assert.deepEqual(frames,[1,2,3,4].map(i=>`animation/${visual}-attack-${i}`).concat(`animation/${visual}-idle`),`${id} ${next} 不应重置正在播放的攻击`);
 vm.runInContext(`reportEvent({kind:'soldier-hurt',soldier:{},enemy:game.enemies[0]})`,world);
 assert.equal(vm.runInContext(`kingdomCombatPose(game.enemies[0].a.sprite,game.enemies[0].attackTime,0)`,world),'animation/brute-attack-1',`${id} 动画结束后新攻击应重新开始`);
}
world.frameImages={'animation/brute-walk-1':{id:'animation/brute-walk-1'},'animation/siegeunique-walk-1':{id:'animation/siegeunique-walk-1'}};
calls.length=0;
vm.runInContext(`reset(0);images=frameImages;game.enemies=[
 {a:content.enemies.brute,d:100,hp:100,max:190,walkTime:0},
 {a:content.enemies.siege_boss,d:250,hp:100,max:600,walkTime:0}];drawKingdomCombatants(42)`,world);
const ordinaryDraw=calls.find(([id])=>id==='animation/brute-walk-1');
const bossDraw=calls.find(([id])=>id==='animation/siegeunique-walk-1');
assert.ok(ordinaryDraw&&bossDraw&&bossDraw[3]>ordinaryDraw[3],'首领候选比普通重甲显示更大，便于辨识');
const barricadeDrawOrder=vm.runInContext(`(()=>{
 const oldText=drawKingdomText,oldUnit=drawKingdomUnit,order=[];
 drawKingdomText=(ctx,text,...rest)=>{if(text.startsWith('路障 '))order.push('durability');return oldText(ctx,text,...rest);};
 drawKingdomUnit=(...args)=>{order.push('unit');return oldUnit(...args);};
 try{
  reset(7);game.enemies=[{a:content.enemies.brute,d:game.barricade.distance,hp:100,max:190,walkTime:0}];
  drawBattlefield();return order;
 }finally{drawKingdomText=oldText;drawKingdomUnit=oldUnit;}
})()`,world);
assert.ok(barricadeDrawOrder.includes('unit')&&barricadeDrawOrder.lastIndexOf('durability')>barricadeDrawOrder.lastIndexOf('unit'),'路障耐久绘制在敌人上层');
const barricadeHealthAvoidance=vm.runInContext(`(()=>{
 const oldTop=kingdomBarricadeLabelPosition,oldCombat=drawKingdomCombatants;let result;
 try{
  reset(7);camera.scale=1;
  const p=positionAlongPath(game.l.path,game.barricade.distance);
  drawKingdomCombatants=()=>{const bars=[{x:p.x,y:p.y-40,width:24}];bars.bossLabelZones=[];return bars;};
  kingdomBarricadeLabelPosition=(x,y,w,h,obstacles,gap,focus)=>{
   const placed=oldTop(x,y,w,h,obstacles,gap,focus);
   if(w===96&&h===19)result={placed,obstacles};return placed;
  };
  drawBattlefield();return result;
 }finally{kingdomBarricadeLabelPosition=oldTop;drawKingdomCombatants=oldCombat;}
})()`,world);
assert.ok(barricadeHealthAvoidance.obstacles.some(box=>box.w===28&&box.h===8),'路障提示避让普通敌人血条');
const healthBox=barricadeHealthAvoidance.obstacles.find(box=>box.w===28&&box.h===8);
assert.ok(world.kingdomRectOverlap(barricadeHealthAvoidance.placed,healthBox)===0,'提示避开血条');
const barricadeActorAvoidance=vm.runInContext(`(()=>{
 const oldTop=kingdomBarricadeLabelPosition;let result;
 try{
  reset(7);camera.scale=1;
  game.enemies=[{a:content.enemies.brute,d:game.barricade.distance,hp:100,max:190,walkTime:0}];
  kingdomBarricadeLabelPosition=(x,y,w,h,obstacles,gap,focus)=>{
   const placed=oldTop(x,y,w,h,obstacles,gap,focus);
   if(w===96&&h===19)result={x,w,placed,obstacles};return placed;
  };
  drawBattlefield();return result;
 }finally{kingdomBarricadeLabelPosition=oldTop;}
})()`,world);
assert.ok(barricadeActorAvoidance.obstacles.some(box=>box.h>19),'普通敌人身体也纳入路障提示避让');
assert.ok(barricadeActorAvoidance.obstacles.every(box=>!(world.kingdomRectOverlap(barricadeActorAvoidance.placed,box)>0)),'提示不遮挡路障附近角色或血条');
const durabilityMarkAvoidance=vm.runInContext(`(()=>{
 const oldMarks=drawKingdomBattleMarks,oldPosition=kingdomBarricadeLabelPosition;let badge,focusZones;
 try{
  reset(7);camera.scale=1;
  effects=[{kind:'battle-mark',x:100,y:100,text:'工兵破障',color:'#fff',life:1,visibleFor:1,width:80}];
  kingdomBarricadeLabelPosition=(...args)=>{badge=oldPosition(...args);return badge;};
  drawKingdomBattleMarks=focus=>{focusZones=focus.zones.slice();};
  drawBattlefield({left:0,top:0,right:1000,bottom:550},0,{chrome:[]});
  return {badge,focusZones};
 }finally{drawKingdomBattleMarks=oldMarks;kingdomBarricadeLabelPosition=oldPosition;effects=[];}
})()`,world);
assert.ok(durabilityMarkAvoidance.focusZones.some(zone=>zone.x===durabilityMarkAvoidance.badge.x&&zone.y===durabilityMarkAvoidance.badge.y&&zone.w===durabilityMarkAvoidance.badge.w&&zone.h===durabilityMarkAvoidance.badge.h),'战斗提示避让路障耐久标签');
const offscreenDurability=vm.runInContext(`(()=>{
 const old=drawKingdomText,labels=[];
 try{reset(7);camera.scale=1;drawKingdomText=(ctx,text,...args)=>{if(text.startsWith('路障 '))labels.push(text);return old(ctx,text,...args);};
 drawBattlefield({left:-1000,top:-1000,right:-500,bottom:-500});return labels;
 }finally{drawKingdomText=old;}
})()`,world);
assert.equal(offscreenDurability.length,0,'路障离开视口后不把耐久标签固定在屏幕边缘');
const denseMark=vm.runInContext(`(()=>{
 const old=drawKingdomBattlePanel,panels=[];
 try{
  reset(7);camera.scale=1;
  drawKingdomBattlePanel=(ctx,x,y,w,h)=>panels.push({x,y,w,h});
  const focus={bounds:{left:0,top:0,right:320,bottom:180},zones:[{x:104,y:55,w:96,h:19},
   {x:60,y:80,w:40,h:45},{x:100,y:80,w:40,h:45},{x:140,y:80,w:40,h:45},{x:180,y:80,w:40,h:45}]};
  drawKingdomBattleMarks(focus,[],[],[{x:150,y:85,text:'工兵破障 · −25',compact:'工兵 −25',color:'#fff',life:1,width:120}]);
  return {panels,zones:focus.zones};
 }finally{drawKingdomBattlePanel=old;}
})()`,world);
assert.equal(denseMark.panels.length,1,'密集场景有空位时显示工兵提示');
assert.ok(denseMark.zones.slice(0,-1).every(zone=>world.kingdomRectOverlap(denseMark.panels[0],zone)===0),'工兵提示避让耐久及密集角色');
const atlas=await readFile(new URL('../assets/upgrade-standards.png',import.meta.url));
assert.deepEqual([atlas.readUInt32BE(16),atlas.readUInt32BE(20)],[256,64],'图集含四面建筑升级旗');
world.standardImage={'upgrade-standards':{id:'upgrade-standards'}};
for(const [index,type] of ['archer','cannon','mage','barracks'].entries()){
 const [x,y]=config.levels[1].slots[4];
 vm.runInContext(`reset(1);images=standardImage;selected=4;
  ${type==='barracks'?"buildBarracks(game,4,content.barracks)":`buildTower(game,4,'${type}',content.towers)`};`,world);
 calls.length=0;arcs.length=0;
 vm.runInContext('drawBattlefield()',world);
 assert.ok(!calls.some(([id])=>id==='upgrade-standards'),'一级建筑不显示升级旗');
 if(type!=='barracks'){
  assert.ok(arcs.some(([cx,cy,r])=>cx===x&&cy===y&&r===config.towers[type].levels[0].range),'显示规则表当前射程');
  assert.ok(arcs.some(([cx,cy,r])=>cx===x&&cy===y&&r===config.towers[type].levels[1].range),'显示规则表升级射程');
 }
 calls.length=0;arcs.length=0;
 vm.runInContext("performHud('upgrade');drawBattlefield()",world);
 assert.ok(calls.some(([id,sx,sy,sw,sh,dx,dy,dw,dh])=>id==='upgrade-standards'&&sx===index*64&&dx>=x-28&&dx+dw<=x+28&&dy+dh<=y+13),'升级后绘制对应旗帜，落在既有建筑边界');
 if(type!=='barracks')assert.equal(arcs.filter(([cx,cy,r])=>cx===x&&cy===y&&r===config.towers[type].levels[1].range).length,1,'升级后新射程成为当前的单圈');
}
arcs.length=0;clips.length=0;
vm.runInContext("reset(1);selected=4;buildPreview={slot:4,type:'archer'};drawBattlefield()",world);
const [px,py]=config.levels[1].slots[4];
assert.ok(clips.some(([x,y,r])=>x===px&&y===py&&r===config.towers.archer.levels[0].range),'路段高亮限制在待建塔的实际射程中');
arcs.length=0;clips.length=0;
vm.runInContext("buildPreview={slot:4,type:'barracks'};drawBattlefield()",world);
assert.ok(arcs.some(([x,y,r])=>x===px&&y===py&&r===config.barracks.rallyRange),'兵营使用集结距离');
assert.equal(clips.length,0,'兵营预览不声称高亮范围内所有路段都能拦截');
vm.runInContext("images=Object.fromEntries(['ground-highlands','ground-valley','road-texture'].map(id=>[id,{id}]));reset(1);draw();draw();reset(0);draw()",world);
assert.deepEqual(patterns,['ground-highlands','road-texture','ground-valley'],'按图片复用纹理并在切关时使用正确地面');
const art=config.levels[1].battleArt;
world.artImages=Object.fromEntries([art.backdrop.asset,art.units,art.impacts,art.upgrades].map(id=>[id,{id}]));
calls.length=0;
vm.runInContext("images=artImages;reset(1);draw()",world);
assert.ok(calls.some(([id,left,top,w,h])=>id===art.backdrop.asset&&left===art.backdrop.left&&top===art.backdrop.top&&w===1200&&h===840),'山道使用定位到世界坐标的地形图');
calls.length=0;
vm.runInContext(`
 for(let index=1;index<=4;index++)drawKingdomUnit('animation/soldier-walk-'+index,200,200,1,42);
 for(const kind of ['splash','slow'])for(const life of [.99,.65,.4,.18])drawKingdomGroundImpact({kind,x:355,y:210,life,max:1,radius:45});
 for(const type of ['archer','cannon','mage','barracks'])drawKingdomUpgrade(type,320,320);
`,world);
assert.deepEqual(calls.filter(([id])=>id===art.units).map(([,sx,sy])=>[sx,sy]),[[128,0],[256,0],[384,0],[512,0]],'友军动画继续按独立行走帧播放');
assert.deepEqual(calls.filter(([id])=>id===art.impacts).map(([,sx,sy])=>[sx,sy]),[[0,0],[96,0],[192,0],[288,0],[0,96],[96,96],[192,96],[288,96]],'炮击与减速各播放四帧并落在事件位置');
assert.ok(calls.filter(([id])=>id===art.impacts).every(([,sx,sy,sw,sh,x,y,w,h])=>x+w/2===355&&Math.abs(y+h*.61-210)<.01),'特效与命中坐标使用同一锚点');
assert.deepEqual(calls.filter(([id])=>id===art.upgrades).map(([,sx])=>sx),[0,64,128,192],'各建筑升级组件使用不同图块');
calls.length=0;
vm.runInContext('reset(0);draw()',world);
assert.ok(calls.every(([id])=>!id.startsWith('highland-')),'第一关保留自己的场景与素材');
scales.length=0;calls.length=0;
vm.runInContext(`reset(4);images=artImages;
 camera.fit=false;drawKingdomUnit('animation/brute-walk-1',80,96,-1,50);
 camera.fit=true;drawKingdomUnit('animation/brute-walk-1',80,96,-1,50);
 drawKingdomUnit('animation/raider-walk-1',90,96,-1,42);`,world);
assert.deepEqual(scales,[[-1,1],[-1,1],[-1,1]],'近景和全图都使用同一角色宽高比');
assert.deepEqual(calls[0],calls[1],'切换镜头时保留脚底锚点、动画帧和世界尺寸');
const enemyFrames=Object.fromEntries(['goblin','raider','brute'].flatMap(name=>['walk','death'].map(action=>{
 const id=`animation/${name}-${action}-1`;
 return [id,{id}];
})));
world.enemyFrames=enemyFrames;
for(const level of [0,2])for(const [width,height,fit,scale] of [[844,390,false,.85],[844,390,true,.63],[480,270,true,.30]]){
 calls.length=0;
 vm.runInContext(`screen.width=390;screen.height=844;reset(${level});
  screen.width=${width};screen.height=${height};camera.fit=${fit};camera.scale=${scale};
  images=${level===0?'enemyFrames':'{...enemyFrames,...artImages}'};
  game.enemies=['goblin','raider','brute'].map((id,i)=>({a:content.enemies[id],i})).map(({a,i})=>({a,d:100+i*80,hp:a.hp,max:a.hp}));
  game.deaths=game.enemies.map(({a,d})=>({kind:a.sprite,...positionAlongPath(game.l.path,d+20),time:0}));
  drawBattlefield();`,world);
 for(const [index,name] of ['goblin','raider','brute'].entries()){
  const draws=level!==0&&name!=='goblin'
   ?calls.filter(([id,sx,sy])=>id===art.units&&(sy/128*8+sx/128===index*17+1||sy/128*8+sx/128===index*17+13))
   :calls.filter(([id])=>id.startsWith(`animation/${name}-`));
  assert.equal(draws.length,2,`${name} 绘制行走及死亡帧`);
  const [death,walk]=draws;
  assert.equal(death.at(-1),walk.at(-1),'死亡帧沿用行走尺寸');
  const visibleHeight=(name==='brute'?.76:.83)*walk.at(-1);
  if(width===480){
   assert.ok(visibleHeight*scale>=21,`${name} 在最小屏全图模式仍有至少 21 像素的可见身高`);
   continue;
  }
  const fraction=visibleHeight/70;
  const [min,max]=[[.69,.73],[.74,.79],[.87,.92]][index];
  assert.ok(fraction>=min&&fraction<=max,`${name} 的可见高度与道路宽度之比落在目标区间`);
 }
}
vm.runInContext('screen.width=390;screen.height=844;reset(4)',world);
combatRects.length=0;ellipses.length=0;
vm.runInContext(`camera.scale=.39;
 game.enemies=[
  {a:content.enemies.brute,route:'north',d:100,hp:100,max:190,hurt:kingdomPoseDuration('brute','hit')},
  {a:content.enemies.raider,route:'north',d:110,hp:95,max:95},
  {a:content.enemies.raider,route:'north',d:225,hp:95,max:95}
 ];
 drawKingdomCombatants(42*1.35);`,world);
const bars=combatRects.filter(([color])=>color==='#27271c');
assert.equal(bars.length,2,'仅为重叠组中的满血敌人补画血条');
assert.ok(Math.abs(bars[0][2]-bars[1][2])>bars[0][4],'脚底相距约4屏幕像素的两只敌人血条分行');
assert.deepEqual(bars.map(([,x,,w])=>Math.round(x+w/2)).sort((a,b)=>a-b),[80,90],'血条水平锚点仍对应各自路线坐标');
assert.equal(combatRects.filter(([color])=>color==='#ffe5a5').length,1,'只有本次受击的单位血条亮起');
assert.deepEqual(ellipses.map(([x,y])=>[x,y]),[[80,99]],'受击提示仍落在本次命中敌人的脚底');
combatRects.length=0;ellipses.length=0;
vm.runInContext('game.enemies[0].hurt-=.15;drawKingdomCombatants(42*1.35)',world);
assert.ok(!combatRects.some(([color])=>color==='#ffe5a5')&&!ellipses.length,'短暂闪光结束后保留血条，隐藏受击强调');
const returns=vm.runInContext(`
 game.enemies=[100,110].map(d=>({a:content.enemies.raider,route:'north',d,hp:80,max:95}));
 const crowdedBar=drawKingdomCombatants(42*1.35)[1];
 game.enemies.shift();
 const settlingBar=drawKingdomCombatants(42*1.35,.05)[0];
 for(let frame=0;frame<10;frame++)drawKingdomCombatants(42*1.35,.05);
 const settledBar=drawKingdomCombatants(42*1.35)[0];
 ({lift:(crowdedBar.anchor-crowdedBar.y)*camera.scale,
   settling:(settlingBar.anchor-settlingBar.y)*camera.scale,
   settled:settledBar.y===settledBar.anchor});`,world);
assert.ok(returns.lift>4&&returns.settling>0&&Math.abs(returns.lift-returns.settling-1.6)<.01,'附近敌人消失时，血条平滑落回而不是跳位');
assert.equal(returns.settled,true,'血条最终回到怪物正上方');
const crowdCounts=vm.runInContext(`
 game.enemies=[100,140].map(d=>({a:content.enemies.raider,route:'north',d,hp:95,max:95}));
 [140,144,150].map(d=>{game.enemies[1].d=d;return drawKingdomCombatants(42*1.35,.05).length});`,world);
assert.deepEqual([...crowdCounts],[2,2,0],'靠近边界时保留血条，真正拉开距离才收起');
combatText.length=0;
const gold=vm.runInContext(`
 game.enemies=[];effects=[];game.deaths=[];const coinsBefore=game.coins;
 const defeated=d=>({a:content.enemies.raider,route:'north',d});
 rememberEnemyDeath(defeated(100),12);
 rememberEnemyDeath(defeated(110),16);
 rememberEnemyDeath(defeated(215),8);
 const health=[{x:80,y:2,anchor:40,width:40}],rewardLabels=[];
 drawKingdomCombatEffect(effects[0],health,rewardLabels);
 reportEvent({kind:'step-start',dt:.23});
 rememberEnemyDeath(defeated(105),4);
 drawKingdomCombatEffect(effects[2],health,rewardLabels);
 ({rewards:effects.map(effect=>effect.reward),deaths:game.deaths.length,coins:game.coins===coinsBefore});`,world);
assert.deepEqual([...gold.rewards],[28,8,4],'附近同一时段的金币反馈求和，远处或稍晚的击杀单独显示');
assert.ok(gold.deaths===4&&gold.coins,'合并文字保留每只怪的死亡帧和原有金币结算');
assert.equal(combatText[0][0],'+28');
assert.ok(combatText[0][2]<-20,'金币文字自动放在血条上方');
assert.ok(combatText[1][2]<combatText[0][2]-30,'同一位置先后出现的两条金币提示分行');
combatText.length=0;
vm.runInContext(`drawKingdomCombatEffect({kind:'reward',reward:60,x:100,y:100,life:1,max:1},[],[],null,null,[{x:60,y:20,w:80,h:85}])`,world);
assert.ok(combatText[0][2]+15*.58<20,'首领击杀金币文字不覆盖身体');
combatText.length=0;
vm.runInContext(`drawKingdomCombatEffect({kind:'reward',reward:60,x:100,y:100,life:1,max:1},[],[],null,null,[{x:60,y:20,w:80,h:85},{x:60,y:-5,w:80,h:19}])`,world);
assert.ok(combatText[0][2]+15*.58< -5,'首领和路障提示同时出现时金币文字避开两者');
const avoidHud=vm.runInContext(`
 const unit={hp:30,max:60};
 const hidden={x:200,y:70,size:42,unit};
 const focus={zones:[{x:170,y:14,w:60,h:29}],bounds:{left:0,top:0,right:500,bottom:260}};
 const [bar]=drawKingdomCombatHealth([hidden],.05,focus);
 ({y:bar.y,below:bar.below});`,world);
assert.ok(avoidHud.below&&avoidHud.y>70,'怪物头顶被控件挡住时，血条移到脚下可见的位置');
const crowdedNearHud=vm.runInContext(`(()=>{
 camera.scale=.5;
 const actors=Array.from({length:6},(_,i)=>({x:200+i*2,y:80,size:42,unit:{hp:30,max:60},crowded:true}));
 const focus={zones:[{x:145,y:0,w:110,h:55},{x:145,y:95,w:110,h:40}],bounds:{left:0,top:0,right:400,bottom:200}};
 const bars=drawKingdomCombatHealth(actors,.05,focus);
 return {count:bars.length,covered:bars.map(bar=>kingdomBattleCover({x:bar.x-bar.width/2,y:bar.y,w:bar.width,h:5},focus)),
  overlap:bars.some((a,i)=>bars.slice(i+1).some(b=>Math.abs(a.x-b.x)<(a.width+b.width)/2&&Math.abs(a.y-b.y)<5))};})()`,world);
assert.equal(crowdedNearHud.count,6,'密集敌人靠近界面时，六条血量都能找到显示位置');
assert.ok(crowdedNearHud.covered.every(area=>area===0),'血条避开控件和屏幕边缘');
assert.equal(crowdedNearHud.overlap,false,'移动后的血条不互相遮挡');
const denseBarChecks=vm.runInContext(`(()=>{
 camera.scale=.6;
 const actors=Array.from({length:21},(_,i)=>({x:40+i*2,y:90,size:48,unit:{hp:30,max:60},crowded:true}));
 const focus={zones:[{x:0,y:0,w:220,h:65},{x:0,y:104,w:180,h:45}],bounds:{left:0,top:0,right:800,bottom:390}};
 const overlap=kingdomRectOverlap;
 let checks=0;
 kingdomRectOverlap=(a,b)=>{checks++;return overlap(a,b);};
 try{drawKingdomCombatHealth(actors,0,focus);return checks;}
 finally{kingdomRectOverlap=overlap;}
})()`,world);
assert.ok(denseBarChecks<7500,`21 名敌人拥挤时限定血条布局开销，实际 ${denseBarChecks} 次比较`);
const reusedBars=vm.runInContext(`(()=>{
 camera.scale=.6;
 const actors=Array.from({length:8},(_,i)=>({x:200+i*4,y:90,size:48,unit:{hp:30,max:60},crowded:true}));
 const focus={zones:[],bounds:{left:0,top:0,right:800,bottom:390}};
 const before=drawKingdomCombatHealth(actors,.016,focus);
 const layout=healthLayout;
 for(const actor of actors)actor.x+=3;
 const next=drawKingdomCombatHealth(actors,.016,focus);
 const follows=next.every((bar,i)=>bar.x===before[i].x+3&&bar.anchorX===before[i].anchorX+3);
 const reused=healthLayout===layout;
 drawKingdomCombatHealth(actors,.016,{...focus,zones:[{x:180,y:40,w:80,h:26}]});
 return {follows,reused,hudRelayout:healthLayout!==layout};
})()`,world);
assert.ok(reusedBars.follows&&reusedBars.reused&&reusedBars.hudRelayout,'血条随整队平移，HUD 变化后重新避让');
const reservedReward=vm.runInContext(`(()=>{
 camera.scale=.5;
 const labels=[];
 const focus={zones:[{x:80,y:0,w:50,h:55}],bounds:{left:0,top:0,right:300,bottom:190}};
 drawKingdomCombatEffect({kind:'reward',x:105,y:100,life:.8,max:.8,reward:12},[],labels,focus);
 return labels[0]?.y;
})()`,world);
assert.ok(reservedReward>100,'上方靠近刘海或控件时，金币提示移到战场可见的一侧');
console.log(`${config.levels.length} 关的建造位避开道路和桥景，城堡尺寸适中`);

// Flag protection and marking remain independently visible at the same time.
const stateColors=[];const oldStroke=ctx.stroke;ctx.stroke=()=>stateColors.push(ctx.strokeStyle);
const combatTexts=[];const oldFillText=ctx.fillText;ctx.fillText=text=>combatTexts.push(text);
vm.runInContext(`reset(0);game.enemies=[
 {a:{...content.enemies.raider,bannerProtection:{range:100,reduction:.3}},d:100,hp:95,max:95,slow:0},
 {a:content.enemies.goblin,d:110,hp:55,max:55,slow:0,markTime:1,markMultiplier:1.3}];drawKingdomCombatants(42);`,world);
assert.ok(stateColors.includes('#f6ca54'),'受保护敌人有金色提示');
assert.ok(stateColors.includes('#b36eff'),'标记状态有紫色提示');
assert.ok(combatTexts.includes('旗')&&combatTexts.includes('标'),'旗手和标记各有文字提示');
vm.runInContext('game.enemies[0].remove=true;game.enemies[1].markTime=0',world);stateColors.length=0;combatTexts.length=0;vm.runInContext('drawKingdomCombatants(42)',world);
assert.ok(!stateColors.includes('#f6ca54')&&!stateColors.includes('#b36eff'),'保护和标记解除后提示消失');
ctx.stroke=oldStroke;ctx.fillText=oldFillText;
// Mark tower cards describe auxiliary damage rather than nonexistent direct attacks.
vm.runInContext(`game.levelConfig.tacticalUpgrades=false;markInfo=kingdomBuildingInfo({unit:{level:0},name:'标记塔',type:'mark',current:{attack:'mark',range:150,markDuration:2,markMultiplier:1.3},next:{range:160,markMultiplier:1.4}})`,world);
assert.match(world.markInfo.details,/标记增伤 30%/);assert.match(world.markInfo.stats,/30%→40%/);assert.doesNotMatch(world.markInfo.details,/undefined/);

vm.runInContext(`markPreview=kingdomBuildPreviewInfo({type:'mark',name:'标记塔',cost:100,current:{attack:'mark',range:150,markDuration:2,markMultiplier:1.3}})`,world);
assert.match(world.markPreview.stats,/标记增伤 30%/);assert.match(world.markPreview.details,/不直接伤害/);

const flagPositions=[];const flagFill=ctx.fillText;ctx.fillText=(text,x,y)=>{if(text==='旗')flagPositions.push([x,y]);};
vm.runInContext(`reset(0);game.enemies=[{a:{...content.enemies.raider,bannerProtection:{range:100,reduction:.3}},d:100,hp:30,max:95,slow:0},{a:content.enemies.goblin,d:101,hp:20,max:55,slow:0}];flagBars=drawKingdomCombatants(42)`,world);
const flag=vm.runInContext('game.enemies[0]',world),flagBar=world.flagBars.find(bar=>bar.unit===flag);
assert.ok(flagBar&&flagPositions.length&&flagPositions[0][1]<flagBar.y,'受伤旗手标识在血条上方');ctx.fillText=flagFill;
