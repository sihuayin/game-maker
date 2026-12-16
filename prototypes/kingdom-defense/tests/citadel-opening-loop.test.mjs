import {assertConvoyBudget} from './helpers/citadel-convoy-budget.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {assertSiegeBudget} from './helpers/citadel-siege-budget.mjs';
import {model} from './helpers/citadel-simulation.mjs';
import {assertRoyalBudget} from './helpers/citadel-royal-budget.mjs';
import {assertMiddleBudget} from './helpers/citadel-middle-budget.mjs';
import {assertBridgeBudget} from './helpers/citadel-bridge-budget.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),scope=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`3eae1fbd:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),scope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),entries=[],campaigns=[],comparisons=[],legacy=[];
// Exactly one wave and one existing vehicle change. Everything else, including
// ordinary troops, departure times and vehicle counts, stays frozen.
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
 const a=copy(C.encounter(level,wave,seed)),b=copy(old.C.encounter(level,wave,seed));
 if(a.stoneVersion){assert.equal(level,19);assert.equal(a.stoneVersion,1);b.stoneVersion=1;}
 if(a.convoyVersion){assertConvoyBudget(a,b,level,wave);continue;}
 if(a.siegeVersion){assertSiegeBudget(a,b,level,wave);continue;}
 if(a.royalVersion){assertRoyalBudget(a,b,level,wave);continue;}
 if(a.middleVersion){assertMiddleBudget(a,b,level,wave);continue;}
 if(a.bridgeVersion){assertBridgeBudget(a,b,level,wave);continue;}
 if(level!==2||wave!==2){assert.deepEqual(a,b);continue;}
 assert.equal(a.openingVersion,1);assert.equal(a.command.charges,1);assert.equal(C.refitOffer(level,seed),null);
 assert.deepEqual(a,copy(C.encounter(level,wave,seed)));
 const cart=a.queue.find(q=>q.horn),original=b.queue.find(q=>q.horn);
 assert.equal(cart.hp,7000);assert.equal(cart.horn,1000);assert.equal(cart.spawnIn,5);assert.equal(cart.burst,2);assert.equal(cart.reinforcement.hp,90);
 for(const key of ['hp','horn','stop','spawn','spawnIn','burst','reinforcement']){if(Object.hasOwn(original,key))cart[key]=original[key];else delete cart[key];}
 delete a.openingVersion;delete a.command;assert.deepEqual(a,b,'only the documented cart values and one-charge command change');
}
// Actual new profiles earn every upgrade and unlock. No gifted rank, drops,
// ammunition or advertising rewards are used for the opening comparisons.
for(const seed of [2,1997])for(const gear of ['control','swarm']){
 const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},store=P.create(storage,()=>seed);let p=store.load();const levels=[];
 for(let level=0;level<3;level++){
  p=store.launch(level);let s=p.active;
  for(let i=0;i<15000&&!['won','lost'].includes(s.phase);i++){
   if(s.phase==='workshop'){
    if(level>0){const worth={attack:p.attack,speed:p.speed,heads:p.heads,materials:p.materials},r=store.equipLoadout(s,gear);assert.ok(r.ok);p=r.profile;s=p.active;assert.deepEqual({attack:p.attack,speed:p.speed,heads:p.heads,materials:p.materials},worth);}
    if(level===1&&s.wave===0||level===2&&s.wave===1)entries.push({level,wave:s.wave+1,seed,gear,profile:copy(p)});
    M.begin(s,p);assert.ok(M.valid(s));
   }
   const before=s.phase;M.advance(s,.02);if(before!==s.phase){p=store.save(s);s=p.active;assert.ok(M.valid(s));}
  }
  assert.equal(s.phase,'won');assert.ok(s.lives>=28,'early mistakes are forgiving');
  levels.push({level:level+1,lives:s.lives,attack:p.attack,speed:p.speed,heads:p.heads,reinforcements:s.stats.reinforcements,blast:s.stats.maxBlastKills});
  assert.equal(p.heads,level===2?3:2);if(level===0)assert.ok(!C.evolved(p));else assert.ok(C.evolved(p));
 }
 campaigns.push({seed,gear,levels});
}
function fight(entry,policy){
 const p=copy(entry.profile),s=p.active;M.begin(s,p);let first,result=null,snapshot=null;
 for(let i=0;i<6000&&!['recovery','won','lost'].includes(s.phase);i++){
  const horn=M.activeParts(s).find(({p})=>p.kind==='horn'&&M.withinRange(s,p));if(horn)first??=s.clock;
  if(horn&&s.command?.charges&&policy!=='idle'&&s.clock-first>=({orders:0,delayed:2,late:5,focus:0}[policy])){
   M.focus(s,'horn');if(policy!=='focus'){assert.ok(M.selectLane(s,horn.m.lane));snapshot??=copy(s);}
  }
  M.advance(s,.02);result??=M.commandResult(s)?.text??null;
 }
 assert.ok(M.valid(s));assert.ok(s.lives>=28);assert.equal(s.phase,'recovery');
 return {row:{level:entry.level+1,seed:entry.seed,gear:entry.gear,policy,lives:s.lives,seconds:+s.waveClock.toFixed(2),reinforcements:s.stats.reinforcements-(entry.profile.active.stats.reinforcements??0),slowed:s.stats.slowed-(entry.profile.active.stats.slowed??0),explosions:s.stats.explosions-(entry.profile.active.stats.explosions??0),blast:s.stats.maxBlastKills,commands:s.stats.commands??0,result},snapshot};
}
for(const e of entries){for(const policy of e.level===1?['idle']:['idle','orders','delayed','late'])comparisons.push(fight(e,policy).row);}
for(const seed of [2,1997]){
 const choices=comparisons.filter(r=>r.level===2&&r.seed===seed);assert.ok(choices.find(r=>r.gear==='control').slowed>0);assert.ok(choices.find(r=>r.gear==='swarm').blast>=3);assert.ok(choices.find(r=>r.gear==='swarm').explosions>0);
 const rows=comparisons.filter(r=>r.level===3&&r.seed===seed&&r.gear==='control'),idle=rows.find(r=>r.policy==='idle');
 for(const policy of ['orders','delayed']){const r=rows.find(r=>r.policy===policy);assert.ok(r.reinforcements<idle.reinforcements,'a two-second response still reduces real reinforcements');assert.match(r.result,/集火.*(断援|整车停工)/);assert.equal(r.commands,1);}
}
// Only new wave beginnings adopt training. Old active wave snapshots keep
// every frame, attack allocation, old cart health and reinforcement timer.
for(const level of [1,2])for(const wave of [1,2,3]){
 const entry=entries.find(e=>e.level===level&&e.gear==='control'),p=copy(entry.profile),a=old.M.create(level,p,'opening-legacy',2);a.wave=wave-1;old.M.begin(a,p);for(let i=0;i<800;i++)old.M.advance(a,.02);const b=M.restore(copy(a));assert.equal(b.command,undefined);
 for(let i=0;i<750;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({level:level+1,wave,frames:750,exact:true});
}
const entry=entries.find(e=>e.level===2&&e.gear==='control'),snap=fight(entry,'orders').snapshot,resumed=M.restore(copy(snap));assert.equal(resumed.command.charges,0);
for(let i=0;i<260;i++){M.advance(snap,.02);M.advance(resumed,.02);}assert.deepEqual(copy(snap),copy(resumed));
assert.equal(resumed.command.charges,0);assert.equal(M.selectLane(resumed,resumed.lanes[0]),false);
for(const corrupt of [s=>s.command.charges=2,s=>delete s.assault.openingVersion,s=>s.assault.openingVersion=2,s=>s.wave=1]){const s=copy(resumed);corrupt(s);assert.equal(M.valid(s),false);}
// Choosing equipment is free, persisted as one complete loadout, and atomic
// under storage failure. Cold start retains both gear and earned growth.
const e=entries.find(e=>e.level===1),mem=new Map([[P.key,JSON.stringify(e.profile)]]);let full=false;
const storage={getItem:k=>mem.get(k)??null,setItem(k,v){if(full)throw Error('full');mem.set(k,v);}};let store=P.create(storage,()=>2),p=store.load(),before=copy(p);
full=true;assert.throws(()=>store.equipLoadout(p.active,'swarm'),/保存失败/);full=false;assert.deepEqual(copy(store.value()),before);
const r=store.equipLoadout(p.active,'swarm');assert.ok(r.ok);store=P.create(storage,()=>2);p=store.load();for(const key of ['weapon','core','item'])assert.equal(p[key],C.loadouts.swarm[key]);
for(const key of ['attack','speed','heads','materials'])assert.equal(p[key],before[key]);assert.deepEqual(copy(p.active.loadout),copy(M.loadout(p)));
const out=new URL('../evidence/citadel-opening-loop-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('mechanics.json',out),JSON.stringify({method:'Four actual earned first-three-map campaigns, same-entry preset/order comparisons, 240 frozen-plan comparisons, six frame-exact legacy continuations, current command cold resume and failed equipment writes. Two-second reaction allowance. Model checks only; no human or physical-device claim.',campaigns,comparisons,legacy},null,2)+'\n');
console.log('Citadel opening loop: earned growth, two free playstyles, forgiving first order, documented bridge budgets, exact old saves and atomic choices passed.');
