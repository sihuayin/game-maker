import assert from 'node:assert/strict';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
const {C,M,P}=api,{copy,storage,fight,key}=fieldHarness(api);
const fresh=storage(2).store.launch(0);
const earned=fight(fresh,2,{autoplay:true});
assert.equal(earned.s.phase,'won');
assert.deepEqual(earned.p.arsenal.vault,{levels:{gear:1},slots:[],shards:0});
assert.equal(earned.s.training.level,5);
assert.equal(earned.s.morale.uses,0);
const db=storage(2,earned.p);
assert.deepEqual(db.store.save(earned.s).arsenal.vault,earned.p.arsenal.vault);
assert.equal(db.store.claimBonus(earned.s,earned.s.runId+':bonus',true,'shards').ok,false);
const rematch=db.store.rematch(earned.s);
assert.ok(!rematch.active.training);
M.begin(rematch.active,rematch);
assert.equal(rematch.active.training.level,1);
assert.equal(rematch.active.training.xp,0);
assert.equal(rematch.active.loadout.attack,earned.p.attack);
const vault=scene('vault');
assert.ok(P.valid(vault));
const stash=storage(2,vault);
const change=(id,action)=>stash.store.changeCharm(stash.store.value().active,id,action).ok;
assert.ok(change('gear','equip')&&change('ice','equip'));
assert.ok(!change('gear','equip')&&!change('horn','equip')&&!change('sand','equip'));
assert.ok(change('gear','remove')&&change('horn','equip'));
assert.ok(change('bomb','forge')&&!change('bomb','forge'));
let saved=stash.reopen().load();
assert.equal(saved.arsenal.vault.shards,vault.arsenal.vault.shards-4);
assert.deepEqual(saved.arsenal.vault.slots,['ice','horn']);
const s=saved.active;
M.begin(s,saved);stash.store.save(s);
assert.deepEqual(s.charms,{ice:1,horn:1});
assert.ok(!change('horn','remove'));
for(let i=0;i<3000&&s.phase!=='recovery'&&!(M.canRally(s)&&s.enemies.some(e=>M.withinRange(s,e)));i++)M.advance(s,.02);
assert.ok(M.rally(s));assert.equal(s.field.patrol.length,1);
assert.ok(s.enemies.some(e=>e.slow===2));
stash.store.save(s);
const back=stash.reopen().load().active;
for(let i=0;i<120;i++){M.advance(s,.02);M.advance(back,.02);}
assert.deepEqual(s,back);
assert.ok(M.valid(back));
for(const corrupt of [v=>v.slots=['gear','gear'],v=>v.slots=['ice','gear','horn'],v=>v.shards=-1,
  v=>v.levels.gear=4,v=>v.levels.unknown=2,v=>v.slots=['echo']]){
  const p=copy(vault);corrupt(p.arsenal.vault);assert.equal(P.valid(p),false);
}
const blocked=storage(2,vault);
blocked.block(true);
assert.throws(()=>blocked.store.changeCharm(vault.active,'gear','forge'),/保存失败/);
blocked.block(false);
assert.deepEqual(blocked.reopen().load().arsenal.vault,vault.arsenal.vault);

// Play a new encounter using an already collected item. No reward can be
// duplicated by reopening the result or accepting an incomplete video.
let repeated;
for(let seed=1;seed<50;seed++){
  const entry=storage(seed,vault).store.launch(0);
  if(C.vaultDrop(entry.active,false)==='gear'){repeated=fight(entry,seed);break;}
}
assert.ok(repeated.s.vaultReward.duplicate);
const result=storage(2,repeated.p),bonus=repeated.s.runId+':bonus',balance=vault.arsenal.vault.shards+3;
assert.equal(result.store.save(repeated.s).arsenal.vault.shards,balance);
for(const completed of [false,'completed',null])assert.equal(result.store.claimBonus(repeated.s,bonus,completed,'shards').ok,false);
assert.ok(result.store.claimBonus(repeated.s,bonus,true,'shards').ok);
assert.equal(result.reopen().load().arsenal.vault.shards,balance+3);
assert.ok(!result.store.claimBonus(repeated.s,bonus,true,'shards').ok);
assert.ok(!result.store.claimBonus(repeated.s,bonus,true,'materials').ok);
const loss=fight(vault,2,{autoplay:true});
assert.equal(loss.s.phase,'lost');
assert.deepEqual(loss.p.arsenal.vault,vault.arsenal.vault);
assert.ok(!loss.s.vaultReward);
const retry=storage(2,loss.p).store.retry(loss.s);
M.begin(retry.active,retry);assert.equal(retry.active.training.bounty,loss.s.training.bounty);

for(const [width,height] of [[568,320],[667,375],[844,390]]){
  const memory=storage(2,vault).data;memory.set(P.key,'untouched');
  const ui=await sourceUI({memory,width,height,siegeGrowth:true});
  for(const id of ['shop','equipment','growth','vault'])ui.touch(id);
  for(const a of ui.controls()){
    assert.ok(a.x>=0&&a.y>=0&&a.w>=44&&a.h>=44&&a.x+a.w<=width&&a.y+a.h<=height);
    for(const b of ui.controls())if(a!==b)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
  }
  ui.touch('vault-equip',{cancel:true});
  assert.deepEqual(ui.value().arsenal.vault.slots,[]);
  for(const id of ['vault-equip','charm:ice','vault-equip','charm:bomb','vault-forge','vault-back'])ui.touch(id);
  assert.deepEqual(ui.value().arsenal.vault.slots,['gear','ice']);
  assert.equal(ui.value().arsenal.vault.levels.bomb,1);
  assert.equal(memory.get(P.key),'untouched');
}
console.log('Automatic training, permanent charms, duplicate payment, reload, touch and write failures passed.');

// The three escorts share the ordinary queue. An unassisted kill never pays.
for(const kind of Object.keys(C.bounties)){
  let seed=1;
  while(seed<500&&C.bounty(4,(seed+(vault.serial+1)*2654435761)>>>0,true)!==kind)seed++;
  const entry=storage(seed,vault).store.launch(4);
  const mid=fight(entry,seed).workshops[1],unit=mid.active;
  assert.ok(M.begin(unit,mid));unit.phase='wave';
  assert.equal(unit.training.bounty,kind);
  const lane=unit.lanes[0];
  M.spawn(unit,{lane,hp:20,d:C.entryDistance(M.route(unit,lane),150)});
  const target=unit.enemies.at(-1);
  assert.equal(unit.field.courier.id,target.id);
  const plain=copy(unit);
  M.damage(plain,plain.enemies.at(-1),10000);
  assert.equal(plain.training.caught,undefined);
  unit.morale.points=unit.morale.cost;
  assert.ok(M.rally(unit));
  M.damage(unit,target,10000);
  assert.equal(unit.training.caught,true);
  const restored=storage(seed,mid).store.save(unit);
  assert.ok(restored.active.training.caught&&P.valid(restored));
}
const prepared=scene('royalPath');
for(const slots of [['bomb','dragon'],['storm','ice'],['horn','gear'],['sand','echo']]){
  const p=copy(prepared),g=p.active;
  for(const id of slots)p.arsenal.vault.levels[id]=2;
  p.arsenal.vault.slots=slots;
  g.charms=Object.fromEntries(slots.map(id=>[id,2]));
  assert.ok(P.valid(p));
  const lane=g.lanes[0],d=C.entryDistance(M.route(g,lane),155);
  for(let i=0;i<8;i++)M.spawn(g,{lane,hp:2000,d:d+i});
  if(slots.includes('sand')){
    g.lives=11;g.losses[lane].infantry+=19;
    M.spawn(g,{lane,hp:50000,d:M.route(g,lane).length-45});
    M.advance(g,.02);
    assert.ok(g.training.sand&&g.enemies.some(e=>e.frozen>=2.9));
    const m=g.machines.find(m=>m.parts.some(p=>p.kind==='horn'&&!p.dead));
    M.focus(g,'horn');assert.ok(M.reserveSpoil(g,'horn'));assert.ok(M.selectLane(g,m.lane));
    M.damage(g,m.parts.find(t=>t.kind==='horn'),1e6,{kind:'main',commandOrder:g.stats.commands,commandLane:m.lane,commandWave:g.wave});
    assert.ok(g.field.seized&&g.events.some(e=>e.kind==='royal-volley'&&e.source==='school'));
  }else{
    assert.ok(M.rally(g));M.advance(g,.02);
    if(slots.includes('horn'))assert.equal(g.field.patrol.length,Math.min(2,g.lanes.length));
    if(slots.includes('bomb'))assert.ok(g.enemies.some(e=>e.mark>0)&&g.field.nextFlame>g.clock);
    if(slots.includes('storm'))assert.ok(g.effects.some(f=>f.kind==='arc'&&f.storm));
  }
  assert.ok(M.valid(g));
  const loaded=M.restore(g);
  for(let i=0;i<80;i++){M.advance(g,.02);M.advance(loaded,.02);}
  assert.deepEqual(loaded,g);
}
for(const response of ['skipped','completed']){
  const memory=storage(2,repeated.p).data;
  const ui=await sourceUI({memory,siegeGrowth:true,watchRewardedVideo:async()=>response});
  ui.touch('bonus-shards');await new Promise(resolve=>setImmediate(resolve));
  assert.equal(ui.value().arsenal.vault.shards,balance+(response==='completed'?3:0));
  assert.equal(ui.controls().some(c=>c.id==='bonus-shards'),response!=='completed');
}
console.log('Three couriers, equipped effects and opt-in shard payments passed.');
const courier=scene('courier');
assert.equal(M.decision(courier.active),'courier');
assert.equal(M.decision(M.restore(courier.active)),'courier');
for(const action of ['none','road','rally']){
  const g=copy(courier.active);
  if(action==='road')assert.ok(M.selectLane(g,g.field.courier.lane));
  if(action==='rally')assert.ok(M.rally(g));
  for(let i=0;i<80;i++)M.advance(g,.02);
  assert.equal(!!g.training.caught,action!=='none');
  assert.equal(M.decision(g),null);
  assert.ok(M.valid(g));
}
