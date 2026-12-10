import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model,simulate} from './helpers/citadel-simulation.mjs';

const scope=vm.createContext({});
for(const name of ['kingdom-ui-skin','kingdom-hud','siege/art','citadel/config','citadel/model','citadel/progress','citadel/view','citadel/art'])vm.runInContext(await readFile(new URL(`../${name}.js`,import.meta.url),'utf8'),scope);
const {C,M,P,V,A}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress,V:CitadelView,A:CitadelArt})',scope),copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(C.routeVersion,6);
const old=await model(undefined,{routeVersion:5}),profile=P.empty(),current=M.create(0,profile,'long-road',2),short=old.M.create(0,old.P.empty(),'short-road',2);
M.begin(current,profile);old.M.begin(short,old.P.empty());
assert.deepEqual(copy(current.queue),copy(short.queue),'long roads use the same real army and emission schedule');
while(current.waveClock<8){M.advance(current,.02);old.M.advance(short,.02);}
const eightSeconds=copy(M.marching(current));
assert.equal(current.stats.shots,0,'distant armies cannot be hit before reaching fixed range');
assert.ok(short.stats.shots>0,'the previous short road engaged earlier with the same speed and budget');
assert.ok(eightSeconds.total>=10,'a real army has accumulated along the long approach');
for(const unit of [...current.enemies,...current.machines])assert.ok(unit.d<=unit.speed*current.waveClock+1e-7,'offscreen movement obeys normal marching speed');

function verifyCounts(s){
  const before=copy(s),march=M.marching(s);
  for(const row of march.lanes){
    const far=unit=>!unit.dead&&unit.lane===row.lane&&!M.withinRange(s,unit);
    assert.equal(row.infantry,s.enemies.filter(far).length);assert.equal(row.vehicles,s.machines.filter(far).length);assert.equal(row.count,row.infantry+row.vehicles);
  }
  assert.equal(march.total,march.lanes.reduce((n,row)=>n+row.count,0));assert.deepEqual(copy(s),before,'counting never advances or mutates combat');
}
verifyCounts(current);
const snapshot=copy(current),resumed=M.restore(snapshot);assert.deepEqual(copy(resumed),snapshot,'the whole offscreen army survives cold restore');
for(let i=0;i<300;i++){M.advance(current,.02);M.advance(resumed,.02);}assert.deepEqual(copy(resumed),copy(current));
while(!current.stats.shots)M.advance(current,.02);
assert.ok(current.milestones.firstShot>=10&&current.milestones.firstShot<20);assert.ok(M.marching(current).total>=8,'the front enters battle while the rest is still marching');
const firstShot={at:current.milestones.firstShot,marching:copy(M.marching(current))};
const dead=copy(current);dead.enemies[0].dead=true;verifyCounts(dead);

const views=[],labels=[],ctx=new Proxy({measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),fillText:t=>labels.push(String(t))},{get:(o,k)=>o[k]??(()=>{})});
for(const [width,height]of [[568,320],[667,375]]){
  const camera=V.create(current.home,current.lanes),ui=V.layout(width,height,{left:0,right:0,top:0,bottom:4,capsule:{left:width-94,right:width-10,top:4,bottom:32}},current,false),view=V.viewport(ui.frame,ui.safe,camera),visible=V.bounds(view,ui.safe),inside=p=>p.x>=visible.left&&p.x<=visible.right&&p.y>=visible.top&&p.y<=visible.bottom;
  assert.ok(current.lanes.every(lane=>!inside(M.route(current,lane).start)),'the initial castle view leaves distant camps offscreen');
  for(const reduced of [false,true]){
    labels.length=0;const before=copy(current);A.battle(ctx,current,ui.frame,{view,safe:ui.safe,reduced});
    assert.ok(labels.some(t=>/行军\d+/.test(t)),'visible road counters explain the offscreen army');assert.deepEqual(copy(current),before);
  }
  camera.fit=true;const fit=V.viewport(ui.frame,ui.safe,camera),bounds=V.bounds(fit,ui.safe);
  for(const lane of current.lanes){const p=M.route(current,lane).start;assert.ok(p.x>=bounds.left&&p.x<=bounds.right&&p.y>=bounds.top&&p.y<=bounds.bottom,'full map shows the actual remote entry');}
  camera.fit=false;
  for(const lane of current.lanes){const camp=M.route(current,lane).start,v=V.center(camera,camp,ui.frame,ui.safe),point=V.project(v,camp);assert.ok(point.x>=0&&point.x<=width&&point.y>=0&&point.y<=height,'dragging/centering reaches each real camp');}
  views.push({width,height,visible,firstShot:copy(firstShot)});
}

// A past target belongs to its saved road. Longer current limits cannot turn
// an old failed score into an earned achievement or rewrite its snapshot.
const legacy={...P.empty(),cleared:[6],unlocked:7},record={value:63,limit:62,runId:'old-short-score',seed:2,lives:30,loadout:M.loadout(legacy)};
legacy.replays={'convoy-time':{best:record,last:record,advanced:{best:{...record,value:51,limit:50},last:{...record,value:51,limit:50}}}};
legacy.active=M.create(6,legacy,'old-short-battle',2);legacy.active.routeVersion=5;legacy.active.objective={id:'convoy-time',limit:62,advancedLimit:50};
const memory=new Map([[P.key,JSON.stringify(legacy)]]),raw=memory.get(P.key),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2),loaded=store.load();
assert.equal(memory.get(P.key),raw);assert.deepEqual(copy(loaded.active.objective),{id:'convoy-time',limit:62,advancedLimit:50});assert.equal(loaded.active.routeVersion,5);
assert.deepEqual(copy(P.replayStatus(loaded,C.replayGoal(6))),{base:false,advanced:false});
const fresh=store.launch(6);assert.deepEqual(copy(fresh.active.objective),{id:'convoy-time',limit:105,advancedLimit:90});assert.equal(fresh.active.routeVersion,6);assert.deepEqual(copy(fresh.replays),copy(legacy.replays));
// Synthetic won states isolate ranking across changed limits. They do not
// supply any of the battle timings or crowd measurements in this report.
fresh.active.phase='won';fresh.active.wave=3;fresh.active.clock=95;
let earned=store.save(fresh.active);assert.equal(earned.replays['convoy-time'].best.value,95,'an achieved long-road target outranks a failed old-short target');
assert.deepEqual(copy(P.replayStatus(earned,C.replayGoal(6))),{base:true,advanced:false});
earned=store.launch(6);earned.active.phase='won';earned.active.wave=3;earned.active.clock=89;earned=store.save(earned.active);
assert.equal(earned.replays['convoy-time'].advanced.best.value,89,'the old failed 51/50 result cannot block a new successful 89/90');
assert.deepEqual(copy(P.replayStatus(earned,C.replayGoal(6))),{base:true,advanced:true});

// Evaluate the current full-road rules separately from historical short-road
// time baselines. Real reinforcement and artillery consequences still matter.
const comparisons=[];
for(const level of [6,9,14,19])for(const gear of Object.keys(C.loadouts))for(const seed of [1,2,3,4]){
  const options={rank:level===6?6:level===9?8:12,seed},hull=simulate({C,M,P},level,gear,options),tactical=simulate({C,M,P},level,gear,{...options,strategy:'tactical'});
  assert.ok(['won','lost'].includes(hull.result));assert.ok(['won','lost'].includes(tactical.result));if(tactical.result==='won')assert.equal(tactical.waves.length,3);
  comparisons.push({level:level+1,gear,seed,hull,tactical});
}
assert.ok(comparisons.some(r=>r.level===10&&r.tactical.reinforcements<r.hull.reinforcements),'dismantling horns still prevents real recruits after a long approach');
for(const level of [15,20])assert.ok(comparisons.some(r=>r.level===level&&r.tactical.stoneHits<r.hull.stoneHits),'dismantling artillery still prevents actual castle damage');
assert.ok(comparisons.some(r=>r.gear==='swarm'&&r.hull.maxBlastKills>=3),'accumulated troops support genuine group kills');
assert.ok(comparisons.some(r=>r.gear==='control'&&r.hull.slowed>0),'frost still affects real enemies');
await writeFile(new URL('../evidence/citadel-long-march-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',routeVersion:C.routeVersion,method:'Actual v6 normal-speed armies, same-budget v5 comparison, two viewport sizes, pure rendering/save checks and 96 fixed-growth tactical battles. Fresh earned growth is separately covered by 24 twenty-map experience campaigns. No competitor timing measurement, human or physical-device claim.',eightSeconds,firstShot,views,replay:{old:[62,50],current:[105,90]},comparisons},null,2)+'\n');
console.log('Citadel long march: normal-speed distant armies, actual crowd accumulation, offscreen counts, camera, exact saves, old objectives and 96 current tactical battles passed.');
