import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {model,simulate} from './helpers/citadel-simulation.mjs';
import {budget,copy} from './helpers/citadel-balance.mjs';

const api=await model(),{C,M,P}=api,legacy=await model(undefined,{encounterVersion:1});
assert.equal(C.routeVersion,6);assert.equal(C.encounterVersion,2);
assert.deepEqual(copy(C.troops),copy(legacy.C.troops),'normal species speed and legacy armour stay stable');
const budgets=[];
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++){
  let expected;
  for(const seed of [1,2,3,4,5,6,7,8]){
    const a=C.assault(level,wave,seed),spec=C.levels[level].waves[wave-1];
    const strength=copy(a.queue.map(({at,lane,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
    expected??=strength;assert.deepEqual(strength,expected,'seeds rotate roads without multiplying strength or elite count');
    assert.equal(a.version,2);assert.equal(a.queue.filter(q=>q.kind!=='vehicle').length,spec.count);
    assert.ok(a.queue.every(q=>Number.isFinite(q.at)&&q.at>=0));
    for(const g of a.groups)assert.equal(g.at,Math.min(...a.queue.filter(q=>q.stage===g.id).map(q=>q.at)),'announcements use the actual first departure after march alignment');
    assert.ok(a.queue.filter(q=>q.kind!=='vehicle').every(q=>q.armor>=0&&q.armor<=34));
    assert.ok(a.queue.filter(q=>q.kind!=='vehicle'&&q.type!=='heavy').every(q=>q.armor===0));
    const elites=a.queue.filter(q=>q.elite);
    if(level>=5&&level<15&&['rush','armor'].includes(C.levels[level].kind)){
      const surge=a.queue.filter(q=>q.stage==='surge');assert.ok(elites.length>0&&elites.length<=Math.ceil(surge.length/2),'gold squads occupy at most half the climax');
    }
    for(const car of a.queue.filter(q=>q.horn))assert.ok(car.reinforcement&&Number.isInteger(car.reinforcement.armor),'new future recruits own health and armour before departure');
    const s=M.create(level,P.empty(),'budget',seed);s.wave=wave-1;M.begin(s,P.empty());assert.ok(s.queue.every(q=>q.d===0));assert.ok(M.valid(s));
  }
  budgets.push(budget(C,level,wave));
}
for(let i=1;i<20;i++)assert.ok(C.levels[i].waves[0].heavyArmor>=C.levels[i-1].waves[0].heavyArmor);
for(let wave=1;wave<=3;wave++){
  const clean=q=>copy(q).map(({armor,...rest})=>rest);
  assert.deepEqual(clean(C.assault(0,wave,2).queue),clean(legacy.C.assault(0,wave,2).queue),'the whole first lesson retains its army and actual departure timing');
}

// A ranged hit must really feel different against the four defence stages;
// iron arrows ignore armour, while ordinary low-damage fragments still work.
const hits=[];
for(const level of [0,6,11,19])for(const gear of ['swarm','siege']){
  const p={...P.empty(),attack:6,speed:6,heads:4,...C.loadouts[gear]},s=M.create(level,p,'armour-hit'),q=C.assault(level,3,2).queue.find(q=>q.type==='heavy');
  M.spawn(s,{...q,hp:1000});const e=s.enemies[0],armor=e.armor;M.damage(s,e,100,{kind:'main',shot:1});
  assert.equal(1000-e.hp,gear==='siege'?100:100-armor);
  const before=e.hp;M.damage(s,e,70,{kind:'fragment'});assert.equal(before-e.hp,gear==='siege'?70:70-armor);
  hits.push({level:level+1,gear,armor,mainDamage:1000-before,fragmentDamage:before-e.hp});
}

// Exact old-v1 continuation includes in-flight soldiers, future queues and
// both explicit runner recruits and the old implicit foot-soldier fallback.
for(const level of [1,6,9,14,19]){
  const p={...legacy.P.empty(),attack:5,speed:5,heads:3,...legacy.C.loadouts.control},a=legacy.M.create(level,p,'old-army',2);legacy.M.begin(a,p);
  for(let i=0;i<900;i++)legacy.M.advance(a,.02);
  const b=M.restore(copy(a));assert.deepEqual(copy(b),copy(a));
  for(let i=0;i<800;i++){legacy.M.advance(a,.02);M.advance(b,.02);}assert.deepEqual(copy(b),copy(a),'an old army cannot inherit new armour, timing or recruitment');
  b.phase='workshop';M.begin(b,p);assert.equal(b.assault.version,2);assert.equal(b.routeVersion,6);
}

// New scheduled health and defence survive subsequent config edits. Save and
// restore keep the same soldiers and recruited soldiers throughout the wave.
const p={...P.empty(),attack:7,speed:7,heads:4,...C.loadouts.control},s=M.create(9,p,'snapshot-army',2);M.begin(s,p);
for(let i=0;i<700;i++)M.advance(s,.02);
const clone=M.restore(copy(s)),originalHp=C.levels[9].waves[0].hp,originalArmor=C.levels[9].waves[0].heavyArmor;
C.levels[9].waves[0].hp=99999;C.levels[9].waves[0].heavyArmor=90;
for(let i=0;i<1000;i++){M.advance(s,.02);M.advance(clone,.02);}assert.deepEqual(copy(clone),copy(s));
C.levels[9].waves[0].hp=originalHp;C.levels[9].waves[0].heavyArmor=originalArmor;
for(const armor of [-1,1.5,101,'30',NaN]){
  const a=M.create(9,p,'invalid');M.begin(a,p);a.queue.find(q=>!q.kind).armor=armor;assert.equal(M.valid(a),false);
  const b=M.create(9,p,'invalid-recruit');M.begin(b,p);b.queue.find(q=>q.horn).reinforcement.armor=armor;assert.equal(M.valid(b),false);
}
const unknown=M.create(9,p,'invalid-version');M.begin(unknown,p);unknown.assault.version=3;assert.equal(M.valid(unknown),false);

// Aligning a stage announcement to the actual departure cannot itself alter
// combat. Only the saved queue schedules soldiers; stage labels are metadata.
const announced=M.create(9,p,'announcements',2);M.begin(announced,p);const later=M.restore(copy(announced));
for(const group of later.assault.groups)group.at+=100;
for(let i=0;i<1500;i++){M.advance(announced,.02);M.advance(later,.02);}
const battleOnly=s=>{const state=copy(s);delete state.events;delete state.assault;return state;};
assert.deepEqual(battleOnly(announced),battleOnly(later),'stage facts leave the actual army and damage identical');

// A second earned tier / attribute upgrade is observed against the exact same
// current army, not against enemies scaled up to erase the investment.
const growth=[];
for(const level of [6,9,14,19])for(const gear of Object.keys(C.loadouts)){
  const rank=level===6?5:level===9?7:10;
  const before=simulate(api,level,gear,{rank,seed:2,strategy:'tactical'}),after=simulate(api,level,gear,{rank:rank+2,seed:2,strategy:'tactical'});
  assert.equal(after.result,'won','earned growth plus bounded orders retains a successful reference path');
  assert.ok(after.lives>before.lives||after.seconds<before.seconds||after.vehicleOnlySeconds<before.vehicleOnlySeconds||after.enemySeconds<before.enemySeconds,'earned firepower has an actual benefit against the same battle');
  growth.push({level:level+1,gear,before,after});
}

// A persistent target choice has value without rapid controller switching.
const tactics=[];
for(const level of [9,14,19])for(const gear of Object.keys(C.loadouts))for(const seed of [1,2,3,4]){
  const rank=level===9?8:12,focus=level===9?'horn':'cannon';
  const hull=simulate(api,level,gear,{rank,seed}),target=simulate(api,level,gear,{rank,seed,strategy:focus});
  assert.ok(['won','lost'].includes(hull.result));assert.ok(['won','lost'].includes(target.result));assert.equal(target.actions,1);
  tactics.push({level:level+1,gear,seed,hull,target});
}
assert.ok(tactics.some(r=>r.level===10&&r.target.reinforcements<r.hull.reinforcements));
for(const level of [15,20])assert.ok(tactics.some(r=>r.level===level&&r.target.stoneHits<r.hull.stoneHits));
assert.ok(tactics.some(r=>r.hull.lives<30),'chapter finales retain actual damage rather than requiring invented pressure');

// Cross-limit best ranking and validation use the same rule. A successful
// 95/105 result must survive a later old-rule 63/62 failure and cold restore.
const memory=new Map(),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2),profile={...P.empty(),cleared:[6],unlocked:7};
memory.set(P.key,JSON.stringify(profile));store.load();let replay=store.launch(6);replay.active.phase='won';replay.active.wave=3;replay.active.clock=95;replay.active.assault={version:2,variant:0,current:-1,groups:[]};
replay=store.save(replay.active);assert.equal(replay.replays['convoy-time'].best.encounterVersion,2);
replay=store.launch(6);replay.active.objective={id:'convoy-time',limit:62,advancedLimit:50};replay.active.phase='won';replay.active.wave=3;replay.active.clock=63;replay=store.save(replay.active);
assert.equal(replay.replays['convoy-time'].best.value,95);assert.equal(replay.replays['convoy-time'].last.value,63);assert.ok(P.valid(replay));assert.deepEqual(copy(store.load().replays),copy(replay.replays));

await writeFile(new URL('../evidence/citadel-difficulty-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'Current v2 encounter rules on full v6 roads: 480 seeded budgets, actual armour damage, old-v1 paired continuations, saved recruit specifications, 24 growth battles and 72 persistent-target battles. Synthetic record states only test storage; no human or physical-device claims.',budgets,hits,growth,tactics,checks:['first lesson unchanged; no offscreen speed changes','fixed seeded strength and bounded elites','four visible armour tiers with actual effects','queued and recruited defence saved atomically','old queues and fallback recruits continue exactly','growth helps against an unchanged army','one target choice changes real threats','old and new objective ranking remains valid']},null,2)+'\n');
console.log('Citadel difficulty: 480 army budgets, real armour, exact legacy armies, earned growth, persistent tactics and cross-limit records passed.');
