// Replays the historic trial UI against the current UI using the same current rules.
// This is a programmatic comparison, not a human or device playtest.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const oldRevision='61ec241fe5a757d712516ed95aece8394bfe892d';
const root=new URL('../../../',import.meta.url);
const gamePath='prototypes/kingdom-defense/game.js';
const config=await readFile(new URL('../config/game.json',import.meta.url));
const scripts=['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js','canvas-hud.js'];
const ui=['touch-controls.js','scene-details.js','kingdom-ui-skin.js','kingdom-hud.js','kingdom-loot-motion.js','kingdom-assets.js','ford-decision-rules.js'];
const sourceFiles=[...scripts.map(file=>'prototypes/homestead/'+file),...ui.map(file=>'prototypes/kingdom-defense/'+file),gamePath];
const sourceSha256=Object.fromEntries(await Promise.all(sourceFiles.map(async file=>[file,createHash('sha256').update(await readFile(new URL(file,root))).digest('hex')])));
async function createWorld(version){
 const ctx=new Proxy({createPattern:()=>({})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 const events={};
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:568,height:320}),addEventListener:(name,handler)=>{events[name]=handler;},setPointerCapture:()=>{}};
 const storage=new Map([['kingdom-defense-support-guide-v1','done']]);
 const world=vm.createContext({console,document:{getElementById:()=>canvas,addEventListener:()=>{},hidden:false},window:{devicePixelRatio:1,matchMedia:()=>({matches:false}),addEventListener:()=>{}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},Image:class{set src(v){queueMicrotask(()=>this.onload?.());}},fetch:()=>new Promise(()=>{}),requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}});
 for(const file of scripts)vm.runInContext(await readFile(new URL('../../homestead/'+file,import.meta.url),'utf8'),world);
 for(const file of ui)vm.runInContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),world);
 const source=version==='historic'?execFileSync('git',['show',`${oldRevision}:${gamePath}`],{cwd:root,encoding:'utf8'}):await readFile(new URL('../game.js',import.meta.url),'utf8');
 vm.runInContext(source,world);world.fixture=JSON.parse(config);
 vm.runInContext("content=fixture;Math.random=()=>.5;reset('ford-trial','south');performHud('start');performHud('gate');performHud("+(version==='historic'?"'gate-confirm'":"'ford-decision-confirm'")+");for(let i=0;i<20000&&game.phase==='wave'&&!game.done;i++)advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)",world);
 return {world,events};
}
const worlds={historic:await createWorld('historic'),current:await createWorld('current')};
const baseline=structuredClone(vm.runInContext('game',worlds.current.world));
function tapControl(world,events,id,overlay=false){
 const rect=vm.runInContext(`layout().${overlay?'overlayButtons':'buttons'}.find(button=>button.id===${JSON.stringify(id)})`,world);
 assert.ok(rect,`${id} 触控区域存在`);
 const event={pointerId:1,isPrimary:true,clientX:rect.x+rect.w/2,clientY:rect.y+rect.h/2,timeStamp:100};
 events.pointerdown(event);events.pointerup({...event,timeStamp:101});
}
const rows=[];
for(const speed of [1,2])for(const timing of ['early','ready','late','none','return'])for(const version of ['historic','current']){
 const {world:w,events}=worlds[version];w.baseline=structuredClone(baseline);
 let kills=0,battleSeconds=0;const handler=w.reportEvent;
 w.reportEvent=e=>{if(e.kind==='step-start')battleSeconds+=e.dt;if((e.kind==='hit'||e.kind==='soldier-hit')&&e.hit?.kind==='enemy-defeated')kills++;handler(e);};
 vm.runInContext(`game=baseline;game.speed=${speed};overlay=null;performHud('start')`,w);
 const before=vm.runInContext('JSON.stringify({queue:game.queue,coins:game.coins,lives:game.lives,route:game.routeGate.route,clock:game.clock})',w);
 if(timing==='ready'||timing==='late'||timing==='return'){
  const target=timing==='return'?'ready':timing;
  for(let i=0;i<1000&&vm.runInContext(`kingdomGateView().timing!=='${target}'`,w);i++)vm.runInContext(`advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,w);
  assert.equal(vm.runInContext('kingdomGateView().timing',w),target,`${version} ${timing} 窗口`);
 }
 const openedAt=timing==='none'?null:battleSeconds;
 if(timing!=='none')tapControl(w,events,'gate');
 if(timing!=='none'){
 assert.equal(vm.runInContext(version==='historic'?'gatePreview':"kingdomActiveOverlay()?.type==='ford-decision'",w),true);
 }
 const opening=JSON.parse(vm.runInContext('JSON.stringify(kingdomGateView())',w));
 let viewingSimulationSeconds=0;const viewingHandler=w.reportEvent;
 w.reportEvent=e=>{if(e.kind==='step-start')viewingSimulationSeconds+=e.dt;viewingHandler(e);};
 try{if(timing!=='none')vm.runInContext('last=100;for(let t=150;t<=600;t+=50)frame(t)',w);}finally{w.reportEvent=viewingHandler;}
 assert.ok(Math.abs(viewingSimulationSeconds-(timing==='none'||version==='current'?0:.25))<1e-8);
 let returnedAt=null,reopenedAt=null;
 if(timing==='return'){
  tapControl(w,events,version==='historic'?'gate':'ford-decision-back',version==='current');
  returnedAt=battleSeconds;
  assert.equal(vm.runInContext('game.routeGate.used',w),false,'返回观察不消耗机会');
  assert.equal(vm.runInContext(version==='historic'?'gatePreview':'!!fordDecision',w),false,'返回关闭预览');
  vm.runInContext(`for(let i=0;i<10;i++)advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,w);
  reopenedAt=battleSeconds;
  tapControl(w,events,'gate');
  assert.equal(vm.runInContext(version==='historic'?'gatePreview':'!!fordDecision',w),true,'返回后可再次打开');
 }
 const atConfirmation=JSON.parse(vm.runInContext('JSON.stringify(kingdomGateView())',w));
 if(timing!=='none')tapControl(w,events,version==='historic'?'gate-confirm':'ford-decision-confirm',version==='current');
 const result=JSON.parse(vm.runInContext('JSON.stringify({route:game.routeGate.route,used:game.routeGate.used,result:gateResult})',w));
 assert.equal(result.used,timing!=='none');if(timing!=='none')assert.equal(result.result.count,atConfirmation.movable);
 try{vm.runInContext(`for(let i=0;i<20000&&game.phase==='wave'&&!game.done;i++)advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,w);}finally{w.reportEvent=handler;}
 assert.notEqual(vm.runInContext('game.phase',w),'wave');
 rows.push({speed,timing,version,before,openedAt,returnedAt,reopenedAt,viewingSimulationSeconds,opening:timing==='none'?null:{movable:opening.movable,locked:opening.locked,fixed:opening.fixed},confirmation:timing==='none'?null:{movable:atConfirmation.movable,locked:atConfirmation.locked,fixed:atConfirmation.fixed},result,kills,lives:vm.runInContext('game.lives',w),leaks:JSON.parse(vm.runInContext('JSON.stringify(waveLeaks)',w))});
}
for(const speed of [1,2])for(const timing of ['early','ready','late','none','return']){const [old,current]=rows.filter(r=>r.speed===speed&&r.timing===timing);assert.equal(old.before,current.before);assert.equal(old.openedAt,current.openedAt);assert.deepEqual(old.opening,current.opening);}
for(const timing of ['early','ready','late','none','return'])for(const version of ['historic','current']){const [one,two]=rows.filter(r=>r.timing===timing&&r.version===version);assert.deepEqual({...one,speed:0},{...two,speed:0},`${version} ${timing} 两种速度的模拟条件一致`);}
// Prepare one common third-wave state under current rules; both UIs receive a clone.
{
 const {world:w,events}=worlds.current;w.baseline=structuredClone(baseline);
 vm.runInContext("game=baseline;game.speed=1;overlay=null;performHud('start')",w);
 for(let i=0;i<1000&&vm.runInContext("kingdomGateView().timing!=='ready'",w);i++)vm.runInContext('advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)',w);
 tapControl(w,events,'gate');tapControl(w,events,'ford-decision-confirm',true);
 vm.runInContext("for(let i=0;i<20000&&game.phase==='wave'&&!game.done;i++)advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)",w);
 assert.equal(vm.runInContext('game.phase',w),'build');
}
const thirdBaseline=structuredClone(vm.runInContext('game',worlds.current.world));
const thirdRows=[];
for(const speed of [1,2])for(const version of ['historic','current']){
 const {world:w,events}=worlds[version];w.baseline=structuredClone(thirdBaseline);
 vm.runInContext(`game=baseline;game.speed=${speed};overlay=null;performHud('start')`,w);
 for(let i=0;i<42;i++)vm.runInContext(`advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,w);
 const before=JSON.parse(vm.runInContext('JSON.stringify({coins:game.coins,lives:game.lives,queue:game.queue,enemies:game.enemies,view:kingdomGateView()})',w));
 assert.ok(before.view.fixed.south>0,'固定侧袭存在');
 tapControl(w,events,'gate');
 let viewingSimulationSeconds=0;const original=w.reportEvent;
 w.reportEvent=e=>{if(e.kind==='step-start')viewingSimulationSeconds+=e.dt;original(e);};
 try{vm.runInContext('last=100;for(let t=150;t<=600;t+=50)frame(t)',w);}finally{w.reportEvent=original;}
 const confirmation=JSON.parse(vm.runInContext('JSON.stringify(kingdomGateView())',w));
 tapControl(w,events,version==='historic'?'gate-confirm':'ford-decision-confirm',version==='current');
 const after=JSON.parse(vm.runInContext('JSON.stringify({result:gateResult,active:game.enemies.filter(e=>!e.gateControlled).map(e=>e.route),queued:game.queue.filter(e=>e.route!==undefined).map(e=>e.route)})',w));
 assert.equal(after.result.count,confirmation.movable);assert.ok([...after.active,...after.queued].every(route=>route==='south'),'侧袭仍走南桥');
 let kills=0;w.reportEvent=e=>{if((e.kind==='hit'||e.kind==='soldier-hit')&&e.hit?.kind==='enemy-defeated')kills++;original(e);};
 try{vm.runInContext(`for(let i=0;i<20000&&game.phase==='wave'&&!game.done;i++)advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,w);}finally{w.reportEvent=original;}
 assert.notEqual(vm.runInContext('game.phase',w),'wave');
 thirdRows.push({speed,version,before,viewingSimulationSeconds,confirmation,after,kills,lives:vm.runInContext('game.lives',w),leaks:JSON.parse(vm.runInContext('JSON.stringify(waveLeaks)',w))});
}
for(const speed of [1,2]){const [old,current]=thirdRows.filter(r=>r.speed===speed);assert.deepEqual(old.before,current.before);}
for(const version of ['historic','current']){const [one,two]=thirdRows.filter(r=>r.version===version);assert.deepEqual({...one,speed:0},{...two,speed:0});}
// Compare the first timing lesson from a shared post-wave-one state.
const introWorld=worlds.current.world;
vm.runInContext("reset('ford-trial','south','base',null,true)",introWorld);
const introConfig=structuredClone(vm.runInContext('game.trialIntro',introWorld));
const teachingRows=[];
for(const speed of [1,2])for(const version of ['historic','current']){
 const {world:w,events}=worlds[version];w.baseline=structuredClone(baseline);w.introConfig=structuredClone(introConfig);
 vm.runInContext(`game=baseline;game.trialIntro=introConfig;game.speed=${speed};fordPreparationSeen=false;overlay=null;gatePreview=false;performHud('start')`,w);
 assert.equal(vm.runInContext('game.fordTimingLesson',w),'approach');
 const before=JSON.parse(vm.runInContext('JSON.stringify({coins:game.coins,lives:game.lives,queue:game.queue,route:game.routeGate.route})',w));
 tapControl(w,events,'gate');
 const early=JSON.parse(vm.runInContext('JSON.stringify({lesson:game.fordTimingLesson,view:kingdomGateView(),overlay:kingdomActiveOverlay()?.type??null})',w));
 tapControl(w,events,version==='historic'?'gate':'ford-decision-back',version==='current');
 let steps=0;
 while(vm.runInContext("game.fordTimingLesson==='approach'",w)&&steps++<1500)vm.runInContext(`advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,w);
 assert.equal(vm.runInContext('game.fordTimingLesson',w),'choose','前队处理后进入首次教学选择');
 const atChoice=JSON.parse(vm.runInContext('JSON.stringify({view:kingdomGateView(),distances:game.enemies.map(e=>e.d),overlay:kingdomActiveOverlay()?.type??null})',w));
 vm.runInContext('last=100;for(let t=150;t<=600;t+=50)frame(t)',w);
 const afterWait=JSON.parse(vm.runInContext('JSON.stringify(game.enemies.map(e=>e.d))',w));
 assert.deepEqual(afterWait,atChoice.distances,'首次教学选择期间战斗冻结');
 tapControl(w,events,version==='historic'?'gate-confirm':'ford-decision-confirm',version==='current');
 const after=JSON.parse(vm.runInContext('JSON.stringify({used:game.routeGate.used,route:game.routeGate.route,result:gateResult,seen:fordPreparationSeen})',w));
 assert.equal(after.used,true);assert.equal(after.seen,true);
 teachingRows.push({version,speed,before,early,steps,atChoice,after});
}
for(const speed of [1,2]){const [old,current]=teachingRows.filter(r=>r.speed===speed);assert.deepEqual(old.before,current.before);}
// Exercise optional first-lesson branches independently from the same starting state.
const teachingBranches=[];
for(const speed of [1,2])for(const version of ['historic','current'])for(const branch of ['keep','return-confirm','return-miss']){
 const {world:w,events}=worlds[version];w.baseline=structuredClone(baseline);w.introConfig=structuredClone(introConfig);
 vm.runInContext(`game=baseline;game.trialIntro=introConfig;game.speed=${speed};${branch==='return-miss'?'game.lives=100;':''}fordPreparationSeen=false;overlay=null;gatePreview=false;${version==='current'?'fordDecision=null;':''}performHud('start')`,w);
 let steps=0;
 while(vm.runInContext("game.fordTimingLesson==='approach'",w)&&steps++<1500)vm.runInContext(`advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,w);
 assert.equal(vm.runInContext('game.fordTimingLesson',w),'choose');
 const before=JSON.parse(vm.runInContext('JSON.stringify({lives:game.lives,coins:game.coins,route:game.routeGate.route,used:game.routeGate.used,view:kingdomGateView()})',w));
 if(branch==='keep')tapControl(w,events,version==='historic'?'gate-keep':'ford-decision-keep',version==='current');
 else if(version==='historic'){
  const canReturn=vm.runInContext("layout().overlayButtons.some(b=>b.id==='ford-decision-back')||layout().buttons.some(b=>b.id==='ford-decision-back')",w);
  assert.equal(canReturn,false,'旧版首次教学选择没有返回观察入口');
  teachingBranches.push({version,speed,branch,before,available:false});continue;
 }else{
  tapControl(w,events,'ford-decision-back',true);
  assert.equal(vm.runInContext('game.routeGate.used',w),false,'返回观察不消耗机会');
  if(branch==='return-confirm'){
   tapControl(w,events,'gate');tapControl(w,events,'ford-decision-confirm',true);
  }else{
   let n=0;while(vm.runInContext("game.phase==='wave'&&!game.done",w)&&n++<20000)vm.runInContext(`advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,w);
   assert.notEqual(vm.runInContext('game.phase',w),'wave','错过后波次正常结束');
  }
 }
 const after=JSON.parse(vm.runInContext('JSON.stringify({used:game.routeGate.used,route:game.routeGate.route,lesson:game.fordTimingLesson,seen:fordPreparationSeen,result:gateResult,phase:game.phase})',w));
 if(branch==='keep'){assert.equal(after.used,true);assert.equal(after.route,before.route);assert.equal(after.seen,true);}
 if(branch==='return-confirm'){assert.equal(after.used,true);assert.notEqual(after.route,before.route);assert.equal(after.seen,true);}
 if(branch==='return-miss'){assert.equal(after.seen,false);assert.equal(after.lesson,'missed');}
 teachingBranches.push({version,speed,branch,before,available:true,after,...(branch==='return-miss'?{fixtureNote:'为观察波次结束，生命设为100'}:{})});
}
for(const speed of [1,2]){const [old,current]=teachingBranches.filter(r=>r.speed===speed&&r.branch==='keep');assert.deepEqual(old.before,current.before);}
console.log(JSON.stringify({historicGameRevision:oldRevision,currentHead:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),sourceSha256,scriptSha256:createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex'),configSha256:createHash('sha256').update(config).digest('hex'),limitations:'历史 game.js 与当前共享引擎、HUD 和配置；程序模拟画布指针，非真人或真机；查看墙钟模拟 0.5 秒。',rows,thirdRows,teachingRows,teachingBranches},null,2));
