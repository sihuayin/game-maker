import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
const base={...P.empty(),materials:0,attack:6,speed:5,heads:3,weapon:'pierce',core:'return',item:'breaker',unlocks:['base','none','pierce','return','breaker','frost','bomb'],cannonLesson:'done',showcases:{evolution:'done'},rockets:C.rocketStock(123)};
function wave(){const s=M.create(3,base,'pace',2);M.begin(s,base);s.phase='wave';s.transition=0;return s;}
let s=wave();assert.equal(M.marchRate(s),2);const original=copy(s);M.marchRate(s);assert.deepEqual(copy(s),original,'pace query never alters the actual wave');
for(const phase of ['approach','recovery','workshop','won','lost']){s.phase=phase;assert.equal(M.marchRate(s),1);}s.phase='wave';
for(const version of [undefined,1,4,5]){s.routeVersion=version;assert.equal(M.marchRate(s),1);}s.routeVersion=6;
for(const field of ['bullets','blasts']){s[field].push({});assert.equal(M.marchRate(s),1);s[field]=[];}
s.effects.push({remaining:.4});assert.equal(M.marchRate(s),1);s.effects=[];
for(const field of ['enemies','machines','bullets','queue']){const invalid=copy(s);invalid[field]={};assert.equal(M.valid(invalid),false,'corrupt container is rejected before nested field access');}
s.events.push({kind:'part-destroyed',part:'horn',lane:s.lanes[0],at:s.clock});assert.equal(M.marchRate(s),1,'dismantling feedback plays at ordinary speed');s.events=[];
// Every infantry type gets at least a second at normal speed before contact.
for(const type of Object.keys(C.troops)){
 s=wave();M.spawn(s,{lane:s.lanes[0],hp:100,type});const e=s.enemies[0];
 e.x=s.home.x+C.attackRange+e.speed+7;e.y=s.home.y;assert.equal(M.marchRate(s),1);
 e.x+=2;assert.equal(M.marchRate(s),2);
}
// A chassis is insufficient: protruding, rotating shields/horns/catapults
// must be protected even before the chassis reaches the firing circle.
s=wave();const car=M.makeMachine(s,{lane:s.lanes[0],type:'siege',hp:500,shield:100,horn:100,fire:4});
const extent=Math.max(...car.parts.map(p=>Math.hypot(p.a,p.b)+Math.hypot(p.w,p.h)/2));
car.x=s.home.x+C.attackRange+car.speed+extent+7;car.y=s.home.y;assert.equal(M.marchRate(s),1);car.x+=2;assert.equal(M.marchRate(s),2);

const local=new Map([['kingdom-defense-siege-progress-v1','first-mode']]);let refuse=false,timestamp=2;
const storage={getItem:k=>local.get(k)??null,setItem(k,v){if(refuse)throw Error('full');local.set(k,v);}};
local.set(P.key,JSON.stringify(base));let store=P.create(storage,()=>timestamp),p=store.load();p=store.launch(0);
M.begin(p.active,p);p=store.save(p.active);const seed=p.active.seed,firstRun=p.active.runId,plan=copy(C.assault(0,1,seed));
s=p.active;s.phase='lost';s.lives=0;s.losses.west={infantry:10,vehicle:5,stone:15};s.rockets={version:2,ammo:1,rng:456,misses:2,boxes:4,rest:9};s.stats.rocketShots=2;
p=store.save(s);const stock=copy(p.rockets),loot=copy(p.arsenal),attributes=x=>({attack:x.attack,speed:x.speed,heads:x.heads,materials:x.materials});
const before=attributes(p),raw=local.get(P.key);refuse=true;assert.throws(()=>store.retry(p.active),/保存失败/);refuse=false;assert.equal(local.get(P.key),raw);assert.equal(store.value().serial,p.serial);
timestamp=99999;store=P.create(storage,()=>timestamp);p=store.load();p=store.equipLoadout(p.active,'control').profile;p=store.formation(p.active,'bows').profile;
assert.equal(p.active.phase,'lost');assert.equal(p.cannonLesson,'done');
const failed=copy(p.active);failed.rockets.ammo=3;failed.rockets.rng=1;p=store.retry(failed);assert.equal(p.active.seed,seed);assert.notEqual(p.active.runId,firstRun);assert.equal(p.active.wave,0);assert.equal(p.active.lives,30);
assert.deepEqual(attributes(p),before);assert.deepEqual(copy(p.rockets),stock);assert.deepEqual(copy(p.active.rockets),stock);assert.deepEqual(copy(p.arsenal),loot);assert.equal(p.item,'frost');assert.equal(p.battery,'bows');assert.equal(p.cannonLesson,'done');
assert.deepEqual(copy(C.assault(0,1,p.active.seed)),plan);assert.throws(()=>store.retry(failed),/当前失守/,'stale failure cannot retry a second time');
store=P.create(storage,()=>timestamp);p=store.load();assert.equal(p.active.seed,seed);M.begin(p.active,p);assert.equal(p.active.cannonLesson,undefined);assert.equal(p.active.showcase,undefined);assert.deepEqual(copy(p.active.queue),copy(plan.queue).map(q=>({...q,d:0})).sort((a,b)=>a.at-b.at));
assert.equal(local.get('kingdom-defense-siege-progress-v1'),'first-mode');
const legacy={...copy(base),serial:1,unlocked:6,cleared:Array.from({length:7},(_,i)=>i)};legacy.active=M.create(6,legacy,'old-goal',77);legacy.active.phase='lost';legacy.active.lives=0;legacy.active.objective={id:C.replayGoal(6).id,limit:62};
const oldMemory=new Map([[P.key,JSON.stringify(legacy)]]),cold=P.create({getItem:k=>oldMemory.get(k)??null,setItem:(k,v)=>oldMemory.set(k,v)},()=>54321);
const oldRetry=cold.retry();assert.equal(oldRetry.active.seed,77);assert.deepEqual(copy(oldRetry.active.objective),copy(legacy.active.objective),'saved challenge limits survive a cold default retry');
// Actual damage attribution: ties stay ties; old unclassified damage never
// gets assigned a fabricated source or turned into a gear requirement.
for(const [kind,word]of Object.entries({infantry:'漏兵',vehicle:'撞城',stone:'投石'})){
 const loss=M.create(0,base,'loss');loss.losses.west[kind]=30;loss.phase='lost';loss.lives=0;
 const result=M.debrief(loss);assert.equal(result.dominant,kind);assert.deepEqual(copy(result.sources),[kind]);assert.match(result.cause,new RegExp(word+'损失30点'));assert.ok(result.advice.length>0);
}
s=M.create(0,base,'tie');s.losses.west={infantry:10,vehicle:10,stone:10};assert.equal(M.debrief(s).dominant,null);assert.match(M.debrief(s).cause,/并列/);
s.losses.west={infantry:0,vehicle:0,stone:0};s.legacyDamage=30;assert.equal(M.debrief(s).dominant,null);assert.match(M.debrief(s).cause,/未分类/);
s.losses.west.infantry=2;s.legacyDamage=28;assert.match(M.debrief(s).cause,/已分类中最多；另28点未分类/);assert.doesNotMatch(M.debrief(s).cause,/占本局最多/);

// Compare deterministic simulation with presentation's wall-time cost across
// six earned campaigns. There are no grants, adjusted speeds or skipped ticks.
const campaigns=[],control=commandController(M);
for(const gear of ['siege','swarm','control'])for(const formation of ['mixed','bows']){
 const memory=new Map(),progress=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2);let profile=progress.load();const levels=[];
 for(let level=0;level<20;level++){
  profile=progress.launch(level);let game=profile.active,normal=0,wall=0,firstWall=null,firstSim=null,contactBuffer=null,beforeContact=0,accelerated=0;
  for(let i=0;i<22000&&!['won','lost'].includes(game.phase);i++){
   if(game.phase==='workshop'){
    const chosen=commandGear(gear,level,formation);for(const slot of ['weapon','core','item'])if(profile.unlocks.includes(C.loadouts[chosen][slot])){profile=progress.equip(game,slot,C.loadouts[chosen][slot]).profile;game=profile.active;}
    if(C.artilleryCount(profile)){profile=progress.formation(game,formation).profile;game=profile.active;}
    M.begin(game,profile);beforeContact=0;
   }
   applyOrder(M,game,control(game));const rate=M.marchRate(game),phase=game.phase,shots=game.stats.shots,lives=game.lives;
   if(rate>1){accelerated++;beforeContact=0;}else beforeContact+=.02;
   normal+=.02;wall+=.02/rate;
   const baseline=level===0?M.restore(copy(game)):null;M.advance(game,.02);if(baseline){M.advance(baseline,.02);assert.deepEqual(copy(game),copy(baseline),'presentation pacing cannot change a single simulation tick');}
   if(rate>1){assert.equal(game.stats.shots,shots,'no shot is accelerated');assert.equal(game.lives,lives,'no castle damage is accelerated');assert.equal(M.threats(game).length,0,'fast march stops before any part enters range');}
   if(M.threats(game).length&&contactBuffer===null)contactBuffer=beforeContact;
   if(game.stats.shots>shots&&firstWall===null){firstWall=wall;firstSim=game.waveClock;}
   if(phase!==game.phase){profile=progress.save(game);game=profile.active;}
  }
  assert.equal(game.phase,'won',`${gear}/${formation}/${level+1}`);assert.ok(accelerated>0);assert.ok(contactBuffer>=.9,'normal-speed reaction margin before first firing range contact');
  levels.push({level:level+1,result:game.phase,lives:game.lives,normalSeconds:+normal.toFixed(2),pacedSeconds:+wall.toFixed(2),savedSeconds:+(normal-wall).toFixed(2),firstShotWall:+firstWall.toFixed(2),firstShotSim:+firstSim.toFixed(2),contactMargin:+contactBuffer.toFixed(2)});
 }
 campaigns.push({gear,formation,levels});
}
const out=new URL('../evidence/citadel-retry-pace-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics-campaigns.json',out),JSON.stringify({method:'Command pilots 7/10/15 use a once-per-second visible-threat controller, maximum two four-second orders per wave, and free shield-equipment adaptation where needed. Actual model/storage tests and six earned campaigns. Pacing measured as fixed simulation ticks divided by the presentation rate, excluding player workshop time. Not human fun, real phone or actual wall-clock latency.',checks:['one-second conservative pre-contact boundary, rotating vehicle extents','no fast march with bullets, blasts, feedback, transitions or legacy roads','same-seed retry, unique reward run, no loot/ammo rollback','cold retry, free gear/formation change, write rollback','main actual loss and explicit ties/unclassified legacy'],campaigns},null,2)+'\n');
console.log('Citadel retry/pace: contact safety, unchanged simulation, seed/ammo/save continuity, factual losses and six earned campaigns passed.');
