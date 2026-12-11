import {assertConvoyBudget} from './helpers/citadel-convoy-budget.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {assertSiegeBudget} from './helpers/citadel-siege-budget.mjs';
import {model} from './helpers/citadel-simulation.mjs';
import {assertRoyalBudget} from './helpers/citadel-royal-budget.mjs';
import {assertMiddleBudget} from './helpers/citadel-middle-budget.mjs';
import {meter} from './helpers/citadel-balance.mjs';
import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';
import {assertBridgeBudget} from './helpers/citadel-bridge-budget.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),scope=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`0f5ba71d:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),scope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),entries=[],runs=[],paired=[],legacy=[];
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
 const plan=C.encounter(level,wave,seed),base=old.C.encounter(level,wave,seed);
 if(plan.stoneVersion){assert.equal(level,19);assert.equal(plan.stoneVersion,1);base.stoneVersion=1;}
 if(plan.convoyVersion){assertConvoyBudget(plan,base,level,wave);continue;}
 if(plan.siegeVersion){assertSiegeBudget(plan,base,level,wave);continue;}
 if(plan.royalVersion){assertRoyalBudget(plan,base,level,wave);continue;}
 if(plan.middleVersion){assertMiddleBudget(plan,base,level,wave);continue;}
 if(!plan.bridgeVersion){assert.deepEqual(copy(plan),copy(base));continue;}
 assertBridgeBudget(plan,base,level,wave);assert.deepEqual(copy(plan),copy(C.encounter(level,wave,seed)));
 assert.ok(plan.queue.every(q=>q.at>=0));assert.equal(plan.queue.filter(q=>!q.kind).length,base.queue.filter(q=>!q.kind).length);
 const p=P.empty(),s=M.create(level,p,'bridge-budget',seed);s.wave=wave-1;M.begin(s,p);assert.ok(M.valid(s));assert.ok(s.queue.every(q=>q.d===0));
 for(const change of [s=>s.assault.bridgeVersion=2,s=>delete s.assault.pacingVersion,s=>delete s.assault.bridgeVersion]){const bad=copy(s);change(bad);assert.equal(M.valid(bad),false);}
}
function campaign(api,gear,seed,version){
 const {C,M,P}=api,mem=new Map(),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>seed);let p=store.load(),elapsed=0,unlockedAt=null;const levels=[],loot=[],rocketWait=[],rocketEvents=[];
 for(let level=0;level<7;level++){
  p=store.launch(level);let s=p.active,obs;const control=commandController(M),waves=[];
  for(let i=0;i<18000&&!['won','lost'].includes(s.phase);i++){
   if(s.phase==='workshop'){
    const choice=commandGear(gear,level,'mixed');for(const slot of ['weapon','core','item'])if(p.unlocks.includes(C.loadouts[choice][slot])){p=store.equip(s,slot,C.loadouts[choice][slot]).profile;s=p.active;}
    if(C.artilleryCount(p)){p=store.formation(s,'mixed').profile;s=p.active;}
    if(p.rockets)unlockedAt??=elapsed+s.clock;
    if(version==='old'&&level>=3)entries.push({level,wave:s.wave+1,gear,seed,profile:copy(p)});
    M.begin(s,p);obs=meter(C,M,s);assert.ok(M.valid(s));
   }
   applyOrder(M,s,control(s));const phase=s.phase,rng=s.rockets?.rng;M.advance(s,.02);obs.sample(s);
   if(rng!==s.rockets?.rng){const roll=s.events.findLast(e=>e.kind==='rocket-roll'),collection=s.events.findLast(e=>e.kind==='rocket-collected');if(roll)rocketEvents.push({level:level+1,wave:s.wave,combatAt:+(elapsed+s.clock).toFixed(2),won:roll.won,guaranteed:roll.guaranteed,collected:roll.won&&collection?.at===roll.at});}
   if(phase==='wave'&&s.phase!=='wave')waves.push(obs.finish(s));
   if(phase!==s.phase){p=store.save(s);s=p.active;if(s.lootReward)loot.push(copy(s.lootReward));assert.ok(P.valid(p));}
  }
  assert.equal(s.phase,'won',`${version}/${gear}/${seed}/map${level+1}`);
  if(s.rockets)rocketWait.push({level:level+1,ammo:s.rockets.ammo,misses:s.rockets.misses,boxes:s.stats.rocketBoxes??0});
  levels.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),commands:s.stats.commands??0,intercepts:s.events.filter(e=>e.kind==='command-intercepted').length,peakBlast:s.stats.maxBlastKills,cannonKills:s.stats.maxCannonKills??0,rocketBoxes:s.stats.rocketBoxes??0,rocketShots:s.stats.rocketShots??0,growth:{attack:p.attack,speed:p.speed,heads:p.heads},waves});
  elapsed+=s.clock;
 }
 return {version,gear,seed,levels,loot,rocketWait,rocketEvents,firstBoxWait:rocketEvents.find(e=>e.collected)?.combatAt-unlockedAt};
}
for(const gear of ['siege','swarm','control'])for(const seed of [2,1997])for(const [version,a]of [['old',old],['current',api]])runs.push(campaign(a,gear,seed,version));
for(const r of runs.filter(r=>r.version==='current')){
 const b=runs.find(b=>b.version==='old'&&b.gear===r.gear&&b.seed===r.seed);
 assert.ok(r.levels[3].seconds<b.levels[3].seconds,'map four keeps moving');assert.ok(r.levels[4].seconds<b.levels[4].seconds,'first cannon counterattack has less waiting');
 assert.ok(r.levels[4].cannonKills>=3);assert.ok(r.levels[4].rocketBoxes>=1);assert.equal(r.levels[5].commands>0,true,'map six uses existing bounded training');
 assert.ok(r.levels.slice(0,6).every(l=>l.lives>=20),'early pressure keeps recovery room');
 assert.ok(r.rocketWait.every(r=>r.misses<=C.rocket.pity));
 assert.ok(r.rocketEvents[0].guaranteed&&r.firstBoxWait<30,'first box reaches the newly earned cannon within thirty simulated combat seconds');
 for(let i=0;i<7;i++)assert.deepEqual(r.levels[i].growth,b.levels[i].growth,'same earned economic cadence');
}
// Freeze actual previously earned entry profiles. The adverse fixtures remove
// only temporary ammunition; both loadouts and visible orders remain earned.
function fight(entry,{gear=entry.gear,orders=true,delay=0,noRockets=false,refit='stock',battery}={}){
 const p=copy(entry.profile),s=p.active;if(gear!==entry.gear)for(const key of ['weapon','core','item']){assert.ok(p.unlocks.includes(C.loadouts[gear][key]));p[key]=C.loadouts[gear][key];}
 if(noRockets){delete p.rockets;delete s.rockets;}if(battery)p.battery=battery;
 if(s.refit&&s.wave===1&&!s.refit.selected)assert.ok(M.chooseRefit(s,refit));
 M.begin(s,p);const control=commandController(M),obs=meter(C,M,s);let first,result=null;
 for(let i=0;i<9000&&!['recovery','won','lost'].includes(s.phase);i++){
  if(orders){const order=control(s);if(order){first??=s.clock;if(s.clock-first>=delay)applyOrder(M,s,order);}}
  M.advance(s,.02);obs.sample(s);const r=M.commandResult(s);if(r?.text.includes('金标'))result=r.text;
 }
 assert.ok(M.valid(s));const r=obs.finish(s);return {phase:s.phase,lives:s.lives,seconds:r.seconds,quiet:r.quietAfterContact,peak:r.peakInRange,commands:s.stats.commands??0,blast:s.stats.maxBlastKills,cannon:s.stats.maxCannonKills??0,intercept:result,rockets:s.stats.rocketShots??0};
}
for(const entry of entries.filter(e=>e.level===3&&e.wave===3))for(const gear of ['control','swarm','siege'])paired.push({level:4,seed:entry.seed,entryGear:entry.gear,gear,...fight(entry,{gear,noRockets:true,orders:false})});
assert.ok(paired.some(r=>r.lives<30)&&paired.some(r=>r.lives===30),'side pressure gives different earned loadouts an actual outcome');
for(const entry of entries.filter(e=>e.level===5))for(const policy of ['idle','orders','delayed'])paired.push({level:6,wave:entry.wave,seed:entry.seed,gear:entry.gear,policy,...fight(entry,{orders:policy!=='idle',delay:policy==='delayed'?2:0,noRockets:true})});
assert.ok(paired.some(r=>r.level===6&&r.intercept),'a real command projectile earns a factual interception notice');
for(const entry of entries.filter(e=>e.level===6&&e.wave===2))for(const gear of ['siege','control'])for(const policy of ['idle','orders','delayed'])paired.push({level:7,wave:2,seed:entry.seed,gear,policy,...fight(entry,{gear,orders:policy!=='idle',delay:policy==='delayed'?2:0,noRockets:true})});
assert.equal(new Set(paired.filter(r=>r.level===7&&r.policy==='orders'&&r.lives>0).map(r=>r.gear)).size,2,'at least two earned no-rocket equipment solutions');
// Old live waves preserve every field, including their original timings,
// health, ammunition, allocation and source-tagged projectiles.
for(const level of [3,4,5,6])for(const wave of [1,3]){
 const p=entries.find(e=>e.level===level&&e.gear==='control').profile,a=old.M.create(level,p,'bridge-legacy',2);a.wave=wave-1;old.M.begin(a,p);for(let i=0;i<600;i++)old.M.advance(a,.02);const b=M.restore(copy(a));
 for(let i=0;i<750;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({level:level+1,wave,frames:750,exact:true});
}
const out=new URL('../evidence/citadel-bridge-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('campaigns-and-choices.json',out),JSON.stringify({method:'Twelve old/current earned seven-map campaigns, fixed 0f5ba71d entry profiles for loadout/orders/delay comparisons, temporary ammunition removed only in adverse paired fixtures. Actual counters and generated notices, 240 plan comparisons and eight exact legacy continuations. No gifts, ads, human or physical-device claims.',runs,paired,legacy},null,2)+'\n');
console.log('Citadel bridge loop: earned pressure/cannon/training/exam, fixed-entry choices, no-rocket solutions, documented chapter budgets and exact old saves passed.');
