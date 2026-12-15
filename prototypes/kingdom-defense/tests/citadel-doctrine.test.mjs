import assert from 'node:assert/strict';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';

const {M,C,P}=api,{storage,copy,fight}=fieldHarness(api);
const tick=(s,n)=>{for(let i=0;i<n;i++)M.advance(s,.02);};
const broken=(s,change)=>{const bad=copy(s);change(bad);assert.equal(M.valid(bad),false);};
const rank=scene('rankPath'),royal=scene('royalPath'),prize=scene('prizePath'),won=scene('honorPath');
for(const [id,p] of [['storm',scene('thunderPath')],['frost',scene('frostPath')],['blaze',scene('firePath')],['royal',prize]]){
  const s=copy(p.active);
  assert.equal(M.doctrine(s),id);
  assert.ok(s.field.procs>0);
  assert.ok(s.events.some(e=>e.kind==='doctrine'&&e.id===id&&e.count>0));
  broken(s,t=>delete t.field.procs);
  broken(s,t=>t.field.procAt=t.clock+1);
  const back=storage(2,p).reopen().load().active;
  tick(s,90);tick(back,90);assert.deepEqual(s,back);assert.ok(M.valid(s));
}
const first=copy(rank.active);
assert.equal(first.training.level,2);
assert.equal(first.morale.uses,0);
assert.ok(first.effects.some(f=>f.kind==='battle-rank'));
const back=storage(2,rank).reopen().load().active;
tick(first,40);tick(back,40);assert.deepEqual(first,back);
assert.equal(first.events.filter(e=>e.kind==='battle-rank').length,1);
broken(first,t=>t.training.level=5);
broken(first,t=>t.training.xp=-1);
broken(first,t=>t.battleRank=1);
const later=fight(rank,2).s;
assert.equal(later.training.level,5);
assert.ok(M.valid(later));
const early=copy(royal.active),xp=early.training.xp;
assert.ok(M.rally(early));assert.equal(early.training.xp,xp);
const legacy=copy(rank.active);
delete legacy.training;delete legacy.charms;delete legacy.field.sparks;legacy.effects=legacy.effects.filter(e=>e.kind!=='battle-rank');
for(let i=0;i<2000&&!(M.rankReady(legacy)&&M.canRally(legacy));i++)tick(legacy,1);
assert.ok(M.rally(legacy));assert.equal(legacy.battleRank,1);assert.ok(M.valid(legacy));
console.log('Four linked evolutions, replay, early and charged rallies passed.');

for(const [name,kind,id] of [['beast','cannon','dragon'],['royalPath','horn','legion'],['gold11','shield','sand'],['repair','shield','echo']]){
  const p=name==='royalPath'?royal:scene(name),s=copy(p.active);
  const target=kind==='shield'?'hull':kind;
  M.focus(s,target);
  assert.ok(M.reserveSpoil(s,target));
  assert.equal(s.field.wanted,kind);
  assert.ok(!M.reserveSpoil(s,target));assert.equal(s.field.wanted,undefined);
  assert.ok(M.reserveSpoil(s,target));
  const m=s.machines.find(m=>!m.dead&&!m.gold&&m.parts.some(t=>!t.dead&&t.kind===kind));
  assert.ok(m);
  if(name==='repair'){
    assert.ok(!s.command&&M.selectLane(s,m.lane));
    assert.ok(!M.rallying(s));
  }else assert.ok(M.rally(s));
  if(kind!=='shield'){
    M.damage(s,m.parts.find(t=>t.kind==='shield'),1e6);
    assert.equal(s.field.seized,undefined);
  }
  M.damage(s,m.parts.find(t=>t.kind===kind),1e6);
  assert.equal(s.field.seized.kind,kind);
  assert.equal(s.field.seized.targeted,true);
  assert.equal(s.field.wanted,undefined);
  const saved=storage(2,p).store.save(s);
  assert.equal(saved.arsenal.legends,undefined);
  tick(s,35);
  assert.equal(s.field.legend?.id,id,name);
  if(id==='legion')assert.equal(s.field.legend.guards.length,s.lanes.length);
  if(id==='sand')assert.ok(s.enemies.some(e=>e.frozen>1)||s.machines.some(m=>m.frozen>1));
  if(id==='echo')assert.equal(s.field.legend.wall,6);
  if(id==='dragon')assert.ok(s.enemies.every(e=>!M.withinRange(s,e)||e.mark>0));
  assert.ok(M.valid(s),name);
  broken(s,t=>t.field.legend.id='invalid');
  broken(s,t=>t.field.wanted=kind);
  const resumed=M.restore(s);tick(s,40);tick(resumed,40);assert.deepEqual(s,resumed);
}
const rolls=new Set();
for(let seed=1;seed<=5000;seed++){
  const s={seed,level:4,wave:3,field:{seized:{kind:'shield'}},blueprint:'fire'};
  const id=C.legendDrop(s);
  assert.equal(id,C.legendDrop(s));if(id)rolls.add(id);
  assert.equal(C.legendDrop({...s,trial:{}}),undefined);
}
assert.equal(rolls.size,4);
for(let i=4;i<20;i++){
  const {part}=C.legendGoal(i);
  for(const seed of [1,2,4,13,66,1997]){
    const plan=C.fieldEncounter(i,3,seed,null,true);
    assert.ok(plan.queue.some(q=>q.kind==='vehicle'&&!q.gold&&q[part==='cannon'?'fire':part]),'goal map '+(i+1));
  }
}
assert.ok(won.arsenal.honors.includes('precise')&&won.arsenal.legends.includes('legion'));
assert.equal(prize.arsenal.legends,undefined);
const replay=storage(2,won).store;
replay.load();assert.deepEqual(replay.save(won.active).arsenal,won.arsenal);
const bad=copy(won);bad.arsenal.legends.push('legion');assert.ok(!P.valid(bad));
console.log('Four targeted bonuses, shield exclusion, deterministic loot, victory-only collection and repeated save passed.');

const shelf=scene('honors');
for(const [width,height] of [[568,320],[667,375],[844,390]]){
  const open=p=>sourceUI({memory:storage(2,p).data,width,height,siegeGrowth:true});
  const ui=await open(royal);
  ui.touch('resume');ui.touch('routes');
  ui.touch('target:horn',{dx:52});ui.touch('target:horn',{cancel:true});
  assert.equal(ui.value().active.field.wanted,undefined);
  ui.touch('target:horn');assert.equal(ui.value().active.field.wanted,'horn');
  ui.touch('target:horn');assert.equal(ui.value().active.field.wanted,undefined);
  ui.touch('target:horn');ui.touch('lane:south');ui.step(285);ui.hide();
  assert.equal(ui.value().active.field.seized?.kind,'horn');assert.ok(P.valid(ui.value()));
  const book=await open(shelf);
  for(const id of ['shop','equipment','growth','ambitions','honors'])book.touch(id);
  assert.match(book.summary(),/传奇战功/);
  book.touch('honors-back');assert.match(book.summary(),/王国目标/);
}
console.log('Three landscape sizes, interrupted gestures, target lock, road orders and collection navigation passed.');
const twins=scene('twins').active;
const [one,other]=twins.machines.filter(m=>m.bond);
assert.ok(!M.enraged(twins,one));
M.damage(twins,other.parts.find(p=>p.kind==='hull'),1e6,{kind:'blast'});
assert.ok(M.enraged(twins,one));
M.damage(twins,one.parts.find(p=>p.kind==='cannon'),1e6,{kind:'blast'});
assert.ok(!M.enraged(twins,one));
const rush=scene('rush20').active;
const black=rush.machines.find(m=>m.boss==='crown');
M.damage(rush,black.parts.find(p=>p.id===black.id+'-plate'),1e6,{kind:'blast'});
tick(rush,1);
assert.ok(black.exposed>0&&black.exposed<=2.5);
assert.match(M.bossStatus(black),/核心易伤/);
broken(rush,s=>s.machines.find(m=>m.boss==='crown').exposed=3);
assert.ok(M.valid(rush));
console.log('Twin retaliation and timed final-stage vulnerability passed.');
