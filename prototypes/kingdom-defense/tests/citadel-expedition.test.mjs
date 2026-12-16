import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {commandController,applyOrder} from './helpers/citadel-command.mjs';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(C.levels.length,20);assert.equal(C.chapters.length,4);
assert.equal(C.power(18),316);assert.ok(C.interval(18,4)>=.299&&C.interval(18,4)<=.300);
for(let heads=1;heads<=4;heads++)assert.ok(C.interval(13,heads)<C.interval(12,heads));
assert.equal(C.nextGrowth({...P.empty(),attack:12,speed:12,heads:4}),null);
assert.equal(C.nextGrowth({...P.empty(),attack:12,speed:12,heads:4,cleared:[14]}).rank,13);
assert.equal(C.itemName({...P.empty(),arsenal:{ranks:{breaker:2}}},'breaker'),'破城铁矢Ⅱ');
for(const [attack,name]of [[15,'远征重炮'],[18,'王旗重炮']]){
  const to={attack,speed:attack-1,heads:4},from={...to,attack:attack-1};
  assert.equal(C.growthReward({from,to},{weapon:'pierce'}).title,name+'成型');
  assert.ok(C.growthReward({from,to},{weapon:'pierce'}).major);
  assert.equal(C.growthOutlook({...from,materials:0,cleared:[14]}).milestone.title,name);
}
const fixture=(item,tier=2)=>{
  const p={...P.empty(),attack:12,speed:12,heads:4,weapon:'pierce',core:'return',item,itemTier:tier};
  const s=M.create(19,p,'isolated');s.phase='wave';s.wave=1;s.cooldown=999;s.guardCooldown=999;s.queue=[{at:999,lane:'west',hp:1}];return s;
};
const unit=(s,hp,offset=0)=>{M.spawn(s,{lane:'west',d:M.route(s,'west').length-200+offset,hp});const e=s.enemies.at(-1);e.speed=0;return e;};

// A component break makes one factual 8% hull fracture, never repeats or
// recursively causes more fractures. I-tier/fragment/guard breaks stay ordinary.
for(const [tier,kind,expected]of [[2,'main',80],[1,'main',0],[2,'fragment',0],[2,'guard',0]]){
  const s=fixture('breaker',tier),m=M.makeMachine(s,{type:'supply',lane:'west',hp:1000,shield:1,horn:1}),hull=m.parts[0];
  M.damage(s,m.parts.find(p=>p.kind==='shield'),1,{kind,shot:1});assert.equal(hull.hp,1000-expected);
  M.damage(s,m.parts.find(p=>p.kind==='horn'),1,{kind:'main',shot:2});assert.equal(hull.hp,1000-(tier===2?80:0));
  assert.equal(s.stats.fractures??0,tier===2?1:0);
}
const iron=fixture('breaker');const ram=M.makeMachine(iron,{type:'ram',lane:'west',hp:20,shield:1,horn:0});ram.parts[0].hp=1;ram.hp=1;
M.damage(iron,ram.parts[1],10,{kind:'main',shot:1});assert.ok(ram.dead);assert.equal(iron.stats.machines,1);assert.equal(iron.stats.fractures,1);

// Four distinct outgoing shots freeze a whole machine. Return rails/fragments
// and repeated contacts from the same shot cannot accelerate stacks.
const ice=fixture('frost'),car=M.makeMachine(ice,{type:'supply',lane:'west',hp:10000,shield:0,horn:500,stop:225,spawnIn:.3});
for(let i=0;i<3;i++)M.damage(ice,car.parts[0],1,{kind:'main',phase:'out',shot:i});
M.damage(ice,car.parts[0],1,{kind:'main',phase:'back',shot:4});M.damage(ice,car.parts[0],1,{kind:'fragment',shot:5});M.damage(ice,car.parts[0],1,{kind:'main',phase:'out',shot:2});
assert.equal(car.frostStacks,3);assert.equal(ice.stats.freezes??0,0);
M.damage(ice,car.parts[0],1,{kind:'main',phase:'out',shot:6});assert.equal(car.frozen,.6);assert.equal(ice.stats.freezes,1);
const saved=copy(ice),restored=M.restore(copy(ice)),d=car.d,spawn=car.spawnIn;
for(let i=0;i<20;i++){M.advance(ice,.02);M.advance(restored,.02);}assert.deepEqual(copy(ice),copy(restored));assert.equal(car.d,d);assert.equal(car.spawnIn,spawn);
for(let i=7;i<20;i++)M.damage(ice,car.parts[0],1,{kind:'main',phase:'out',shot:i});assert.equal(ice.stats.freezes,1);
assert.deepEqual(copy(M.restore(saved)),saved,'mid-freeze reload preserves immunity, stacks and timers');
const artillery=fixture('frost'),gun=M.makeMachine(artillery,{type:'siege',lane:'west',hp:10000,shield:0,horn:0,fire:.1,stop:260});
gun.d=gun.stopD;M.advance(artillery,.02);const pendingShot=gun.fireIn;
for(let shot=1;shot<=4;shot++)M.damage(artillery,gun.parts[0],1,{kind:'main',phase:'out',shot});
for(let i=0;i<30;i++)M.advance(artillery,.02);
assert.equal(gun.fireIn,pendingShot);assert.equal(artillery.stats.castleHits,0,'freeze delays future artillery fire');
for(let i=0;i<5;i++)M.advance(artillery,.02);assert.equal(artillery.stats.castleHits,1);assert.equal(artillery.lives,28,'a delayed stone still deals real damage');

// A primary blast marks exactly one nearby survivor. Its death cannot relay
// again, even if a normal arrow refreshes that still-live secondary mark.
const bomb=fixture('bomb'),first=unit(bomb,1),second=unit(bomb,1000,10),third=unit(bomb,1000,20);
first.mark=6;M.damage(bomb,first,10,{kind:'main',shot:1});assert.equal(bomb.blasts[0].relay,true);
for(let i=0;i<6;i++)M.advance(bomb,.02);
const child=bomb.enemies.find(e=>e.secondaryMark),other=bomb.enemies.find(e=>e!==child);assert.ok(child&&other);assert.equal(bomb.stats.relays,1);
assert.deepEqual(copy(M.restore(copy(bomb))),copy(bomb),'secondary ancestry survives a cold restore');
M.damage(bomb,child,1,{kind:'main',shot:2});assert.ok(child.secondaryMark);
M.damage(bomb,child,10000,{kind:'guard'});assert.equal(bomb.blasts.at(-1).relay,false);
for(let i=0;i<6;i++)M.advance(bomb,.02);assert.equal(bomb.stats.relays,1);assert.equal(other.mark,0);
const active=fixture('bomb');active.blasts=[{x:500,y:280,at:1,power:1,relay:false}];assert.ok(M.valid(active));
const malformed=copy(active);malformed.blasts[0].relay='yes';assert.equal(M.valid(malformed),false);
for(const patch of [{frozen:-1},{freezeImmune:NaN},{frostStacks:4},{secondaryMark:'yes'},{cracked:'yes'}]){
  const bad=copy(saved);Object.assign(bad.machines[0],patch);assert.equal(M.valid(bad),false);
}
for(const key of ['enemies','machines'])for(const badValue of [null,[null]]){const bad=copy(active);bad[key]=badValue;assert.equal(M.valid(bad),false);}

// Old completed guard profiles open the expedition without rewriting on read;
// gear and surplus growth settle atomically at the next safe checkpoint.
const memory=new Map(),key=P.key;let fail=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(fail)throw new Error('disk full');memory.set(k,v);}};
let p={...P.empty(),campaignVersion:2,materials:1000,attack:12,speed:12,heads:4,...C.loadouts.siege,unlocks:['base','none','pierce','return','breaker'],unlocked:14,cleared:Array.from({length:15},(_,i)=>i),bestLives:Object.fromEntries(Array.from({length:15},(_,i)=>[i,30]))};
p.active=M.create(14,p,'legacy-live',2);M.begin(p.active,p);const oldBattle=copy(p.active),oldProfile=copy(p);memory.set(key,JSON.stringify(p));const raw=memory.get(key);
let store=P.create(storage,()=>2);p=store.load();assert.equal(p.unlocked,15);assert.equal(p.campaignVersion,3);assert.equal(memory.get(key),raw);assert.deepEqual(copy(p.active),oldBattle);
const duplicate=M.restore(copy(oldBattle));for(let i=0;i<300;i++){M.advance(p.active,.02);M.advance(duplicate,.02);}assert.deepEqual(copy(p.active),copy(duplicate));
p=store.save(p.active);assert.equal(p.attack,12);assert.equal(p.arsenal.ranks,undefined,'live checkpoint cannot inject new ranks into an old wave');assert.equal(p.active.loadout.itemTier,undefined);
p.active.phase='workshop';const before=memory.get(key);fail=true;assert.throws(()=>store.save(p.active),/保存失败/);fail=false;assert.equal(memory.get(key),before);
p=store.save(p.active);assert.equal(p.arsenal.ranks.breaker,2);assert.equal(p.active.loadout.itemTier,2);assert.ok(p.attack>12);assert.ok(p.active.armoryReward.some(r=>r.item==='breaker'));
const ranks=copy(p.arsenal.ranks);p=store.save(p.active);assert.deepEqual(copy(p.arsenal.ranks),ranks);assert.equal(p.active.armoryReward.length,1);
assert.equal(P.campaign(p).guardComplete,true);assert.equal(P.campaign(p).next,15);
for(const u of C.armoryUpgrades){const bad=copy(p);bad.arsenal.ranks[u.item]=3;assert.equal(P.valid(bad),false);}

// New content has fixed budgets, separated stages, reachable parked parts and
// no new imported media. Compare all five maps, three waves, four road seeds.
for(let index=15;index<20;index++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
  const plan=C.assault(index,wave,seed),other=C.assault(index,wave,seed+1);
  assert.equal(plan.queue.filter(q=>!q.kind).length,C.levels[index].waves[wave-1].count);
  const budget=plan=>copy(plan.queue.map(({at,lane,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  assert.deepEqual(budget(plan),budget(other));assert.equal(plan.groups.length,3);
}
// Paired fixed-growth trials compare real combat with only the item tier changed.
// No rank/material/ad grant is used during these waves. A gear upgrade need not
// improve every seed: targeting and chain timing can change.
const comparisons=[];
for(let level=15;level<20;level++)for(const gear of ['siege','swarm','control'])for(const tier of [1,2])for(const seed of [1,2,3,4])for(const focus of ['hull',level===19?'cannon':'horn']){
  const p={...P.empty(),...C.loadouts[gear],attack:level<17?12:14,speed:level<17?12:13,heads:4,itemTier:tier};const s=M.create(level,p,'paired',seed);let vehicleSeconds=0,inRangeSeconds=0;const control=commandController(M);
  for(let i=0;i<20000&&!['won','lost'].includes(s.phase);i++){if(s.phase==='workshop'){M.begin(s,p);M.focus(s,focus);}if(s.assault?.tacticsVersion&&focus!=='hull')applyOrder(M,s,control(s));M.advance(s,.02);if(s.phase==='wave'){vehicleSeconds+=s.machines.filter(m=>!m.dead).length*.02;inRangeSeconds+=s.enemies.filter(e=>!e.dead&&M.withinRange(s,e)).length*.02;}}
  if(![16,19].includes(level)||focus!=='hull')assert.equal(s.phase,'won',`map ${level+1}, ${gear}, tier ${tier}, seed ${seed}, focus ${focus}`);else assert.ok(['won','lost'].includes(s.phase),'authored final pressure may defeat an unattended policy');
  comparisons.push({level:level+1,gear,tier,seed,focus,result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),vehicleSeconds:+vehicleSeconds.toFixed(2),inRangeSeconds:+inRangeSeconds.toFixed(2),blastDamage:+s.stats.blastDamage.toFixed(2),reinforcements:s.stats.reinforcements,hits:s.stats.castleHits,fractures:s.stats.fractures??0,fractureDamage:s.stats.fractureDamage??0,relays:s.stats.relays??0,freezes:s.stats.freezes??0,explosions:s.stats.explosions});
}
const sum=(level,gear,tier,key)=>comparisons.filter(r=>r.level===level&&r.gear===gear&&r.tier===tier).reduce((n,r)=>n+r[key],0);
assert.ok(sum(16,'siege',2,'fractureDamage')>0);assert.ok(sum(16,'siege',2,'vehicleSeconds')<sum(16,'siege',1,'vehicleSeconds'),'iron II removes actual vehicle exposure; the final infantry can still determine total wave time');
assert.ok(sum(18,'swarm',2,'relays')>0);
assert.ok(sum(18,'swarm',2,'inRangeSeconds')<sum(18,'swarm',1,'inRangeSeconds')*.9,'relay clearing removes real in-range infantry pressure; distant marches or the final car can still determine total wave time');
assert.ok(sum(18,'swarm',2,'blastDamage')>sum(18,'swarm',1,'blastDamage'),'relay explosions deliver extra actual damage, not only more effect triggers');
assert.ok(sum(20,'control',2,'freezes')>0);assert.ok(sum(20,'control',2,'hits')<sum(20,'control',1,'hits'));
assert.ok(comparisons.some(r=>r.level===20&&r.lives<30),'chapter end retains actual pressure');
assert.ok(comparisons.some(r=>r.level===20&&r.tier===2&&r.focus==='cannon'&&r.hits<comparisons.find(o=>o.level===20&&o.gear===r.gear&&o.tier===r.tier&&o.seed===r.seed&&o.focus==='hull').hits),'choosing the cannon can prevent actual stone damage');
await writeFile(new URL('../evidence/citadel-expedition-comparisons-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'240 paired deterministic real-model trials; five maps, three presets, two item tiers, four seeds and two focus policies (tactical focus uses bounded orders in the two new final waves), fixed attributes per map; unattended authored pressure may lose. Not human win rates or physical-device performance.',comparisons},null,2)+'\n');
await writeFile(new URL('../evidence/citadel-expedition-mechanics-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'real-model isolated mechanism assertions plus legacy persistence and 60 seeded wave budgets; not human enjoyment or physical-device validation',checks:['20 playable maps, old 15 IDs retained','growth18 only after guard completion; old12 unchanged','iron fracture once per car and no recursive triggers','four distinct outgoing shots; return/fragments excluded','freeze pauses travel and future horn timer, immunity and exact resume','one generation secondary mark even after refresh','malformed advanced state rejected','old live loadout retained until safe checkpoint','read migration keeps original bytes and opens16','atomic gear grants, failed write rollback and idempotence','60 new seeded waves keep troop budgets']},null,2)+'\n');
console.log('Citadel expedition: three bounded II-tier mechanisms, safe legacy upgrade, growth18 and seeded twenty-map content passed.');
