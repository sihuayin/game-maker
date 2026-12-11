import {commandController,applyOrder} from './helpers/citadel-command.mjs';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),copy=x=>JSON.parse(JSON.stringify(x));

// Announced formations conserve the encounter budget and resume the saved queue.
for(let level=0;level<15;level++)for(let wave=1;wave<=3;wave++){
  const spec=C.levels[level].waves[wave-1],a=C.assault(level,wave,1),b=C.assault(level,wave,2);
  assert.deepEqual(copy(a),copy(C.assault(level,wave,1)));
  assert.equal(a.queue.filter(q=>q.kind!=='vehicle').length,spec.count);
  assert.equal(a.queue.filter(q=>q.kind==='vehicle').length,spec.vehicles.length);
  assert.deepEqual(a.queue.map(q=>q.hp).sort((a,b)=>a-b),b.queue.map(q=>q.hp).sort((a,b)=>a-b),'random formations never secretly increase HP');
  assert.ok(a.queue.every(q=>spec.lanes.includes(q.lane)));
  if(level>=2){
    assert.equal(a.groups.length,3);
    for(let i=1;i<3;i++)assert.ok(a.groups[i].at-a.groups[i-1].at>=3.5,'announced stages stay distinct; normal-speed departures may interleave to meet near the keep');
    assert.ok(a.queue.filter(q=>q.stage==='surge').length>=spec.count*.45,'the largest group creates the climax');
  }else assert.equal(a.groups.length,0,'opening lessons retain familiar timing');
}
const p={...P.empty(),attack:5,speed:5,heads:4,...C.loadouts.swarm};
const state=M.create(3,p,'resume',2);M.begin(state,p);
while(state.waveClock<3)M.advance(state,.02);
assert.equal(M.cue(state),null,'departures on distant roads do not announce an early battle stage');
while(!M.threats(state).length)M.advance(state,.02);
assert.equal(M.cue(state).id,'advance');assert.equal(M.cue(state).upcoming,false,'bridge stages follow actual contact');
const restored=M.restore(copy(state));for(let i=0;i<700;i++){M.advance(state,.02);M.advance(restored,.02);}assert.deepEqual(copy(state),copy(restored));
const legacy=copy(state);delete legacy.assault;delete legacy.stats.peakEnemies;delete legacy.stats.maxBlastKills;
for(const e of legacy.enemies){delete e.flank;delete e.stage;}for(const m of legacy.machines){delete m.burst;delete m.stage;}
assert.ok(M.valid(legacy));const raw=copy(legacy);assert.deepEqual(copy(M.restore(legacy)),raw,'old live snapshot keeps original arrivals and mechanics');
const oldConvoy=M.create(7,{...P.empty(),heads:1},'old-convoy');oldConvoy.routeVersion=4;oldConvoy.phase='wave';oldConvoy.wave=1;oldConvoy.cooldown=oldConvoy.guardCooldown=999;oldConvoy.queue=[{at:999,lane:'west',hp:1}];
const oldCar=M.makeMachine(oldConvoy,{type:'supply',lane:'west',d:30,hp:9999,horn:999,spawn:4,spawnIn:.01});delete oldCar.burst;
const oldResumed=M.restore(copy(oldConvoy));M.advance(oldResumed,.02);assert.equal(oldResumed.enemies.length,1,'existing single-reinforcement car cannot inherit new triple bursts');
const broken=copy(state);broken.assault.groups[1].at=-1;assert.equal(M.valid(broken),false);
for(const field of ['enemies','machines','queue']){const bad=copy(state);bad[field]={};assert.equal(M.valid(bad),false);}

function campaign(level,profile,seed=2,focus='tactical'){
  const s=M.create(level,profile,'compare',seed),control=commandController(M);let steps=0;
  while(!['won','lost'].includes(s.phase)&&steps++<15000){if(s.phase==='workshop'){M.begin(s,profile);if(focus!=='tactical')M.focus(s,focus);}if(focus==='tactical')applyOrder(M,s,control(s));M.advance(s,.02);}
  assert.ok(M.valid(s));return {level:level+1,result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),reinforcements:s.stats.reinforcements,horns:s.stats.hornBreaks,stoneHits:s.stats.castleHits,peakEnemies:s.stats.peakEnemies,maxBlastKills:s.stats.maxBlastKills};
}
const representatives=[];
for(const level of [3,7,14])for(const [loadout,gear]of Object.entries(C.loadouts))for(const seed of [1,2,3,4]){
  const rank=level===3?5:level===7?8:12,result=campaign(level,{...P.empty(),attack:rank,speed:rank,heads:4,...gear},seed);
  assert.equal(result.result,'won',`${loadout} remains viable on representative ${level+1}, seed ${seed}`);
  if(level===3&&loadout==='swarm')assert.ok(result.maxBlastKills>=3,'clear-group loadout earns actual multi-kills');
  representatives.push({loadout,seed,...result});
}
const modest={...P.empty(),attack:6,speed:6,heads:3,weapon:'pierce',core:'return',item:'none'};
const convoy=['hull','horn'].map(focus=>({focus,...campaign(7,modest,2,focus)}));
assert.ok(convoy[1].reinforcements<=convoy[0].reinforcements-3,'prioritizing horns removes a real reinforcement burst');
assert.ok(convoy[1].horns>convoy[0].horns);
// Compare an uncapped defence: capped damage can erase a cannon before its
// next shot under either policy and is already covered by replay comparisons.
const finaleGrowth={attack:8,speed:8,heads:3};
const finale=['hull','cannon'].map(focus=>({focus,growth:finaleGrowth,...campaign(14,{...P.empty(),...finaleGrowth,...C.loadouts.siege},2,focus)}));
assert.ok(finale[1].lives>=finale[0].lives+6,'silencing stone fire saves substantial castle health at equal growth');
assert.ok(finale[1].seconds>finale[0].seconds,'safer dismantling trades away whole-vehicle kill time');

// Whole-loadout switching is atomic, earned-only, free and failure safe.
const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(fail)throw new Error('full');memory.set(k,v);}};let fail=false;
let store=P.create(storage,()=>1),profile=store.load();profile=store.launch(0);
assert.equal(store.equipLoadout(profile.active,'siege').ok,false);const locked=memory.get(P.key);
assert.equal(store.equipLoadout(profile.active,'unknown').ok,false);assert.equal(memory.get(P.key),locked);
profile.unlocks=['base','none','pierce','fan','return','split','frost','bomb','breaker'];memory.set(P.key,JSON.stringify(profile));store=P.create(storage,()=>1);profile=store.load();
const materials=profile.materials,rank=profile.attack;fail=true;assert.throws(()=>store.equipLoadout(profile.active,'swarm'),/保存失败/);fail=false;
assert.equal(store.value().weapon,'base');assert.equal(memory.get(P.key),JSON.stringify(profile));
profile=store.equipLoadout(profile.active,'swarm').profile;
for(const slot of ['weapon','core','item'])assert.equal(profile[slot],C.loadouts.swarm[slot]);
assert.equal(profile.materials,materials);assert.equal(profile.attack,rank);assert.equal(profile.active.loadout.item,'bomb');
store=P.create(storage,()=>1);profile=store.load();assert.equal(profile.core,'split');M.begin(profile.active,profile);assert.equal(store.equipLoadout(profile.active,'siege').ok,false);

await writeFile(new URL('../evidence/citadel-rhythm-assault-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'deterministic real-model encounter comparisons, same growth and seed; 36 representative runs plus formation/persistence cases; not human difficulty or phone performance',representatives,convoy,finale,checks:['all 45 wave budgets and seeded formations','three separated arrival groups','real multi-kills and peak enemies','target choice changes reinforcements and stone damage','exact resumed queue and legacy snapshot','free earned-only atomic loadout switch','write failure rollback and combat lock']},null,2)+'\n');
console.log('Citadel assaults: 45 wave budgets, 36 representative runs, actual multi-kills, tactical tradeoffs, deterministic resume and atomic presets passed.');
