import {assertConvoyBudget} from './helpers/citadel-convoy-budget.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {meter} from './helpers/citadel-balance.mjs';
import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';
import {assertSiegeBudget} from './helpers/citadel-siege-budget.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),ctx=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`735854fc:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),ctx);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',ctx),entries=[],runs=[],paired=[],legacy=[],rewards=[],previews=[];let launched,victory;
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
 const a=C.encounter(level,wave,seed),b=old.C.encounter(level,wave,seed);
 if(a.stoneVersion){assert.equal(level,19);assert.equal(a.stoneVersion,1);b.stoneVersion=1;}
 if(a.convoyVersion){assertConvoyBudget(a,b,level,wave);continue;}
 if(a.siegeVersion)assertSiegeBudget(a,b,level,wave);
 else if(level===10){assert.equal(a.royalTempoVersion,1);const strength=plan=>copy(plan.queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));assert.deepEqual(strength(a),strength(b));assert.deepEqual(copy(a.command??null),copy(b.command??null));}
 else assert.deepEqual(copy(a),copy(b));
 assert.deepEqual(copy(a),copy(C.encounter(level,wave,seed)));
 if(![10,13,14].includes(level))continue;
 const p=P.empty(),s=M.create(level,p,'final-budget',seed);s.wave=wave-1;M.begin(s,p);assert.ok(M.valid(s));assert.ok(s.queue.every(q=>q.d===0));
 const bad=copy(s);if(level===10)bad.assault.royalTempoVersion=2;else delete bad.assault.siegeVersion;assert.equal(M.valid(bad),false);
}
function campaign(api,gear,formation,seed,version){
 const {C,M,P}=api,memory=new Map(),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>seed);let p=store.load();const levels=[],trials=[];
 for(let level=0;level<16;level++){
  p=store.launch(level);let s=p.active,obs;const controller=commandController(M),waves=[];let fulfilled=false;
  for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
   if(s.phase==='workshop'){
    const gearId=commandGear(gear,level,formation),preset=C.loadouts[gearId];for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot])){p=store.equip(s,slot,preset[slot]).profile;s=p.active;}
    if(C.artilleryCount(p)){p=store.formation(s,formation).profile;s=p.active;}
    if(version==='old'&&[10,13,14,15].includes(level))entries.push({level,wave:s.wave+1,gear,formation,seed,profile:copy(p)});
    if(version==='current'&&[13,14].includes(level)){const before=copy(p),preview=C.guardReward(p,level);assert.ok(preview?.preview);assert.equal(preview.name,'破城铁矢Ⅱ');assert.deepEqual(copy(p),before);previews.push({level:level+1,wave:s.wave+1,gear,seed});}
    M.begin(s,p);obs=level>=10?meter(C,M,s):null;
    if(s.showcase)trials.push({id:s.showcase.id,level:level+1,wave:s.wave});
   }
   applyOrder(M,s,controller(s));const phase=s.phase;M.advance(s,.02);obs?.sample(s);
   if(s.showcase?.id==='cannon-1'&&M.showcaseNotice(s)?.fulfilled)fulfilled=true;
   if(phase==='wave'&&s.phase!=='wave'&&obs)waves.push(obs.finish(s));
   if(s.phase!==phase){
    if(version==='current'&&level===14&&s.phase==='won'&&!victory)victory={profile:copy(store.value()),state:copy(s)};
    p=store.save(s);s=p.active;assert.ok(P.valid(p));
    if(version==='current'&&level===14&&s.phase==='won'){assert.equal(p.arsenal.ranks.breaker,2);assert.equal(C.growthLimit(p),18);assert.equal(C.guardReward(p,level),null);assert.ok(s.armoryReward.some(r=>r.item==='breaker'));rewards.push({gear,formation,seed,rank:p.arsenal.ranks.breaker,limit:C.growthLimit(p),pending:p.showcases['breaker-2']});}
   }
  }
  assert.equal(s.phase,'won',`${version}/${gear}/${formation}/${seed}/map${level+1}`);
  if(version==='current'&&level===10&&formation==='mixed')assert.ok(fulfilled,'earned cannon retains actual multikill after tempo change');
  levels.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),growth:{attack:p.attack,speed:p.speed,heads:p.heads},recruits:s.stats.reinforcements,stones:s.stats.castleHits,cannon:s.stats.maxCannonKills??0,blast:s.stats.maxBlastKills,...(level>=10?{waves}:{}),fractures:s.stats.fractures??0});
 }
 return {version,gear,formation,seed,levels,trials};
}
for(const gear of ['siege','swarm','control'])for(const seed of [2,1997]){
 runs.push(campaign(old,gear,'mixed',seed,'old'));
 for(const formation of ['mixed','bows'])runs.push(campaign(api,gear,formation,seed,'current'));
}
for(const r of runs.filter(r=>r.version==='current'&&r.formation==='mixed')){
 const b=runs.find(b=>b.version==='old'&&b.gear===r.gear&&b.seed===r.seed);assert.deepEqual(r.levels.slice(0,10),b.levels.slice(0,10));
 assert.ok(r.levels[10].seconds<b.levels[10].seconds,'same earned opening with a shorter map11 tail');
}
function fight(entry,policy,{refit='stock',rank}={}){
 const p=copy(entry.profile),s=p.active;delete p.rockets;delete s.rockets;if(rank){p.arsenal.ranks={breaker:2};p.item='breaker';}
 if(s.refit&&s.wave===1&&!s.refit.selected){const id=refit==='stock'?'stock':s.refit.offer.find(id=>C.refits[id].family===refit);assert.ok(M.chooseRefit(s,id));}
 M.begin(s,p);M.focus(s,policy==='hull'?'hull':policy==='horn'?'horn':'cannon');const before=copy(s.stats),controller=commandController(M),obs=meter(C,M,s);let first,relieved=null,cleanupKills=0,peakStones=0;
 for(let i=0;i<14000&&!['won','lost','recovery'].includes(s.phase);i++){
  if(['prompt','delayed','late'].includes(policy)){const order=controller(s);if(order){first??=s.clock;if(s.clock-first>=({prompt:0,delayed:2,late:5}[policy]))applyOrder(M,s,order);}}
  if(s.phase==='wave'&&!s.queue.some(q=>q.kind&&(q.horn||q.fire))&&!M.activeParts(s).some(({p})=>['horn','cannon'].includes(p.kind)))relieved??=s.clock;
  const kills=s.stats.kills;M.advance(s,.02);obs.sample(s);if(relieved!==null)cleanupKills+=s.stats.kills-kills;
  peakStones=Math.max(peakStones,s.stones?.length??0);if(!launched&&s.stones?.length&&s.lives>10)launched=copy(s);
 }
 assert.ok(M.valid(s));assert.ok(['won','lost','recovery'].includes(s.phase));const r=obs.finish(s);
 return {phase:s.phase,lives:s.lives,seconds:r.seconds,quiet:r.quietAfterContact,recruits:r.stats.reinforcements,stones:r.stats.castleHits,orders:(s.stats.commands??0)-(before.commands??0),cannon:s.stats.maxCannonKills??0,blast:s.stats.maxBlastKills,cleanupKills,peakStones,fractures:(s.stats.fractures??0)-(before.fractures??0)};
}
for(const entry of entries.filter(e=>[13,14].includes(e.level)&&e.wave===3))for(const policy of ['hull','horn','cannon','prompt','delayed','late'])paired.push({level:entry.level+1,gear:entry.gear,seed:entry.seed,policy,...fight(entry,policy)});
const match=(r,policy)=>paired.find(q=>q.level===r.level&&q.gear===r.gear&&q.seed===r.seed&&q.policy===policy);
assert.ok(paired.some(r=>r.level===14&&r.policy==='cannon'&&r.stones<match(r,'hull').stones),'visible cannon targeting reduces actual bombardment');
assert.ok(paired.some(r=>r.level===15&&r.policy==='prompt'&&r.lives>match(r,'late').lives),'final orders have a useful timing window');
for(const level of [14,15])assert.ok(new Set(paired.filter(r=>r.level===level&&['cannon','prompt'].includes(r.policy)&&r.lives>0).map(r=>r.gear)).size>=2,'two earned no-ammo solutions');
assert.ok(paired.some(r=>r.level===15&&r.policy==='prompt'&&r.cleanupKills>=5&&r.cannon>=3),'disable threats then actually clear the remaining army');
const choices=[];for(const entry of entries.filter(e=>e.level===14&&e.wave===2))for(const refit of ['stock','siege','crowd','control'])choices.push({gear:entry.gear,seed:entry.seed,refit,...fight(entry,'prompt',{refit})});
assert.ok(choices.some(r=>r.refit!=='stock'&&choices.some(b=>b.gear===r.gear&&b.seed===r.seed&&b.refit==='stock'&&(b.lives!==r.lives||b.stones!==r.stones||Math.abs(b.seconds-r.seconds)>1))),'existing refit has a real benefit or cost');
// Pending stone damage survives disabling its source and a cold restore.
assert.ok(launched);const shot=copy(launched.stones[0]),stoneScene=M.restore(copy(launched));
stoneScene.queue=[];stoneScene.enemies=[];stoneScene.bullets=[];stoneScene.blasts=[];for(const m of stoneScene.machines)m.dead=true;
const before=stoneScene.lives,cold=M.restore(copy(stoneScene));assert.ok(M.valid(cold));for(let i=0;i<40;i++){M.advance(stoneScene,.02);M.advance(cold,.02);assert.deepEqual(copy(stoneScene),copy(cold));}
assert.equal(stoneScene.lives,before-launched.stones.reduce((n,s)=>n+s.damage,0));assert.ok(!stoneScene.stones.length);assert.equal(stoneScene.phase,'recovery');
const invalid=copy(launched);invalid.stones[0].remaining=1;assert.equal(M.valid(invalid),false);
// Reward settlement is atomic, permanent and one-off.
const memory=new Map([[P.key,JSON.stringify(victory.profile)]]);let fail=false;const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(fail)throw Error('full');memory.set(k,v);}};let store=P.create(storage,()=>2);store.load();const bytes=memory.get(P.key);
fail=true;assert.throws(()=>store.save(copy(victory.state)),/保存失败/);assert.equal(memory.get(P.key),bytes);fail=false;let p=store.save(copy(victory.state));const materials=p.materials,journal=copy(p.arsenal.journal);p=store.save(p.active);assert.equal(p.materials,materials);assert.deepEqual(copy(p.arsenal.journal),journal);store=P.create(storage,()=>2);p=store.load();assert.equal(p.arsenal.ranks.breaker,2);assert.equal(p.showcases['breaker-2'],'pending');
p=store.equip(p.active,'item','breaker').profile;p=store.launch(15);M.begin(p.active,p);assert.equal(p.active.showcase.id,'breaker-2');let fracture=false;for(let i=0;i<3500&&M.live.includes(p.active.phase);i++){M.advance(p.active,.02);if(M.showcaseNotice(p.active)?.fulfilled)fracture=true;}assert.ok(fracture,'naturally earned iron II takes effect in the first expedition trial');
for(const level of [10,13,14])for(const wave of [1,3]){
 const entry=entries.find(e=>e.level===level&&e.wave===wave&&e.gear==='control'),p=entry.profile,a=old.M.restore(copy(p.active));old.M.begin(a,p);for(let i=0;i<700;i++)old.M.advance(a,.02);const b=M.restore(copy(a));for(let i=0;i<700;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({level:level+1,wave,frames:700,exact:true});
}
const out=new URL('../evidence/citadel-finale-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics-and-campaigns.json',out),JSON.stringify({method:'240 fixed735854fc plans; 18 earned sixteen-map campaigns (six old mixed, twelve current mixed/bows), 72 fixed-entry no-ammo final-wave policies, 24 refit comparisons. Atomic earned15 reward, real16 fracture, six exact old continuations. Stone fixture clears other threats only to isolate already launched damage; no human/phone claim.',runs,paired,choices,rewards,previews,legacy,stone:{lane:shot.lane,remaining:shot.remaining,damage:shot.damage,sourceDestroyedBeforeLanding:true,coldExact:true}},null,2)+'\n');
console.log('Citadel finale: earned siege choices, shorter cannon tail, chapter reward/fracture, persistent stones and exact old saves passed.');
