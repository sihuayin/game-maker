import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const events={},documentEvents={},frameQueue=new Map();
let nextFrameId=0;
const drawn=[];
let textStyles,strokes,flameFlashes=0,combatLabels;
const context=new Proxy({
 fillText:(value,x,y)=>{drawn.push(value);combatLabels?.push({value,x,y});textStyles?.set(value,{font:context.font,color:context.fillStyle});},createPattern:()=>({}),
 fill:()=>{if(context.fillStyle==='#ffbd77')flameFlashes++;},
 stroke:()=>strokes?.push([context.strokeStyle,context.lineWidth]),
 ellipse:(...args)=>assert.ok(args.length>=7,'画布椭圆包含旋转角、起始角和结束角')
},{get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>{target[key]=value;return true;}});
const viewport={left:0,top:0,width:390,height:844};
const canvas={width:0,height:0,getContext:()=>context,getBoundingClientRect:()=>viewport,addEventListener:(name,fn)=>{events[name]=fn;},setPointerCapture:()=>{}};
const document={getElementById:()=>canvas,addEventListener:(name,fn)=>{documentEvents[name]=fn;},hidden:false};
const portraitViewport={matches:false};
const reducedMotion={matches:false};
const window={devicePixelRatio:2,matchMedia:query=>query.includes('reduced-motion')?reducedMotion:portraitViewport,addEventListener:()=>{}};
const saved=new Map(),localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
saved.set('kingdom-defense-support-guide-v1','done');
class ImageStub{set src(value){this.name=value;queueMicrotask(()=>this.onload());}}
const settleAssets=()=>new Promise(resolve=>setImmediate(resolve));
const world=vm.createContext({document,window,localStorage,console,fetch:()=>new Promise(()=>{}),
 Image:ImageStub,
 requestAnimationFrame(callback){frameQueue.set(++nextFrameId,callback);return nextFrameId;},
 cancelAnimationFrame(id){frameQueue.delete(id);}
});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js','canvas-hud.js'])vm.runInContext(await readFile(new URL('../../homestead/'+file,import.meta.url),'utf8'),world);
for(const file of ['touch-controls.js','scene-details.js','kingdom-ui-skin.js','kingdom-hud.js','kingdom-loot-motion.js','kingdom-assets.js','ford-decision-rules.js','audio-cues.js','game.js'])vm.runInContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),world);
world.fixture=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
world.fixture=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
vm.runInContext("content=fixture;reset('ford-trial','south');screen.width=568;screen.height=320;screen.insets={};resize(true)",world);
vm.runInContext("performHud('gate')",world);
assert.equal(vm.runInContext("kingdomActiveOverlay().type",world),'ford-decision');
assert.equal(vm.runInContext("kingdomActiveOverlay().mode",world),'build');
const countdown=vm.runInContext('game.countdown',world);
vm.runInContext('last=100;frame(1100)',world);
assert.equal(vm.runInContext('game.countdown',world),countdown);
vm.runInContext("performHud('ford-decision-back');performHud('start');performHud('gate')",world);
assert.equal(vm.runInContext("kingdomActiveOverlay().mode",world),'battle');
const clock=vm.runInContext('game.clock',world);
vm.runInContext('last=100;frame(150)',world);
assert.equal(vm.runInContext('game.clock',world),clock);
vm.runInContext("game.paused=true;performHud('ford-decision-confirm')",world);
assert.equal(vm.runInContext('game.routeGate.used',world),true);
assert.equal(vm.runInContext('game.paused',world),true);
assert.equal(vm.runInContext("kingdomActiveOverlay().type",world),'pause');
console.log('试守决策冻结与后台暂停确认通过');
vm.runInContext("reset('ford-trial','south');performHud('start');performHud('gate')",world);
const route=vm.runInContext('game.routeGate.route',world);
vm.runInContext("game.queue[0].id='brute';performHud('ford-decision-confirm')",world);
assert.equal(vm.runInContext('game.routeGate.route',world),route,'变更后拒绝旧确认');
assert.equal(vm.runInContext('game.routeGate.used',world),false);
vm.runInContext("performHud('gate');performHud('ford-decision-back')",world);
assert.equal(vm.runInContext('game.routeGate.used',world),false,'返回不使用拨闸');
vm.runInContext("reset('ford-trial','south','base',null,true)",world);
assert.equal(vm.runInContext('fordIntroActive()',world),true);
vm.runInContext("performHud('gate')",world);
assert.equal(vm.runInContext("kingdomActiveOverlay().mode",world),'battle');
const distance=vm.runInContext('game.enemies[0].d',world);
vm.runInContext('last=100;frame(150)',world);
assert.equal(vm.runInContext('game.enemies[0].d',world),distance,'首波决策时敌人冻结');
vm.runInContext("performHud('ford-decision-back');performHud('gate');performHud('ford-decision-confirm')",world);
assert.equal(vm.runInContext('game.routeGate.used',world),true,'首波返回后可再次选择并确认');
vm.runInContext("reset('ford-trial','south','base',null,true);game.phase='wave';game.wave=2;game.routeGate.route='north';game.routeGate.used=false;game.fordTimingLesson='approach';game.queue=[{id:'goblin'}];game.enemies=[{a:{sprite:'brute'},gateControlled:true,route:'north',d:0,hp:10}];fordCrossings={seen:new WeakSet(),counts:{},frontCount:1}",world);
vm.runInContext("performHud('gate')",world);
assert.equal(vm.runInContext('kingdomActiveOverlay().mode',world),'waiting');
vm.runInContext("performHud('ford-decision-confirm')",world);
assert.equal(vm.runInContext('game.routeGate.used',world),false,'重甲未过线不能确认');
vm.runInContext("performHud('ford-decision-back');game.enemies[0].d=game.routeGate.forkDistance;reportEvent({kind:'step-end'})",world);
assert.equal(vm.runInContext('kingdomActiveOverlay().mode',world),'lesson');
vm.runInContext("performHud('ford-decision-back')",world);
assert.equal(vm.runInContext('game.routeGate.used',world),false);
vm.runInContext("reportEvent({kind:'step-end'})",world);
assert.equal(vm.runInContext('fordDecision',world),null,'返回观察后不重复自动弹窗');
vm.runInContext("performHud('gate');performHud('ford-decision-confirm')",world);
assert.equal(vm.runInContext('game.routeGate.used',world),true,'返回后可再次打开并确认');
vm.runInContext("reset('ford-trial','south');performHud('start');performHud('gate')",world);
document.hidden=true;documentEvents.visibilitychange();document.hidden=false;documentEvents.visibilitychange();
assert.equal(vm.runInContext('kingdomActiveOverlay().type',world),'ford-decision','后台返回保留决策');
vm.runInContext("performHud('ford-decision-confirm')",world);
assert.equal(vm.runInContext('game.routeGate.used',world),true);
assert.equal(vm.runInContext('kingdomActiveOverlay().type',world),'pause','后台返回确认后仍暂停');

vm.runInContext("reset('ford-trial','south','base',null,true);game.phase='wave';game.wave=2;game.routeGate.route='north';game.routeGate.used=false;game.fordTimingLesson='approach';game.queue=[];game.enemies=[{a:{sprite:'brute'},gateControlled:true,route:'north',d:0,hp:0,remove:true}];fordCrossings={seen:new WeakSet(),counts:{},frontCount:1};reportEvent({kind:'step-end'})",world);
assert.equal(vm.runInContext('game.fordTimingLesson',world),'missed','无可改主力时解除教学等待');
assert.equal(vm.runInContext('hint',world),'本波没有可改主力','被击败的敌人不能被误称过线');
assert.equal(vm.runInContext('fordDecision',world),null,'无可改主力时不弹出决策页');
saved.delete('kingdom-defense-ford-preparation-v1');
vm.runInContext("reset('ford-trial','south','base',null,true);game.phase='wave';game.wave=2;game.fordTimingLesson='approach';game.queue=[];game.enemies=[];game.shots=[];game.waveReward=20;game.waveStartLives=game.lives;fordCrossings={seen:new WeakSet(),counts:{},frontCount:1};advanceDefenseGame(game,0.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)",world);
assert.equal(vm.runInContext('game.phase',world),'build','空波正常结算');
assert.equal(vm.runInContext('game.fordTimingLesson',world),'missed','结算时结束教学等待');
assert.equal(saved.get('kingdom-defense-ford-preparation-v1'),undefined,'错过窗口不记录教学完成');
assert.match(vm.runInContext('hint',world),/没有可改主力/,'结算保留窗口结束提示');
vm.runInContext("if(overlay?.type==='treasure')performHud('treasure:0');if(overlay?.type==='scout')performHud('scout-back')",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('本波无可改主力'),'补防按钮存在时仍能看到窗口结束提示');

// Compare the same deterministic battle state over equal frame time. The legacy
// flag exercises the existing slow-preview frame path, not a human playtest.
for(const speed of [1,2]){
 const results={};
 for(const mode of ['paused','legacy']){
  vm.runInContext(`reset('ford-trial','south');Math.random=()=>.5;performHud('start');game.speed=${speed};last=100;frame(150);game.enemies[0].d=game.routeGate.forkDistance-1`,world);
  const before=vm.runInContext('JSON.stringify({wave:game.wave,route:game.routeGate.route,queue:game.queue,enemies:game.enemies,coins:game.coins,lives:game.lives,clock:game.clock})',world);
  if(mode==='paused')vm.runInContext("performHud('gate')",world);
  else vm.runInContext('gatePreview=true',world);
  assert.equal(vm.runInContext(mode==='paused'?"kingdomActiveOverlay()?.type==='ford-decision'":"gatePreview&&defenseGateAvailable(game)",world),true,`${speed}× ${mode} 预览已打开`);
  const openingView=JSON.parse(vm.runInContext('JSON.stringify(fordDecisionSnapshot(game))',world));
  vm.runInContext('last=100;for(let t=150;t<=600;t+=50)frame(t)',world);
  const confirmationView=JSON.parse(vm.runInContext('JSON.stringify(fordDecisionSnapshot(game))',world));
  const clock=vm.runInContext('game.clock',world);
  vm.runInContext(mode==='paused'?"performHud('ford-decision-confirm')":"performHud('gate-confirm')",world);
  const result=JSON.parse(vm.runInContext('JSON.stringify({used:game.routeGate.used,route:game.routeGate.route,result:gateResult,lives:game.lives})',world));
  assert.equal(result.used,true,`${speed}× ${mode} 可确认改道`);
  assert.equal(result.route,confirmationView.next);
  assert.equal(result.result.count,confirmationView.movable,'确认结果使用当前实际人数');
  results[mode]={before,clock,initialClock:JSON.parse(before).clock,openingView,confirmationView,result};
 }
 assert.equal(results.paused.before,results.legacy.before,`${speed}× 对照从相同状态开始`);
 assert.deepEqual(results.paused.openingView,results.legacy.openingView,`${speed}× 两种预览打开时的规则快照一致`);
 assert.deepEqual(results.paused.confirmationView,results.paused.openingView,`${speed}× 暂停期间分组不变`);
 assert.equal(results.legacy.confirmationView.movable,results.legacy.openingView.movable-1,`${speed}× 旧预览期间敌人过线后可改人数减少`);
 assert.equal(results.paused.clock,results.paused.initialClock,`${speed}× 决策页冻结模拟`);
 assert.ok(Math.abs((results.legacy.initialClock-results.legacy.clock)-.25)<1e-8,`${speed}× 旧预览按 0.5 倍速推进`);
}
console.log('双渡口相同状态下的暂停与旧预览计时对照通过');
