import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {C,M,P}=api,{storage,copy,fight,key}=fieldHarness(api);
const boss=s=>s.machines.find(m=>m.boss),cart=s=>s.machines.find(m=>m.repair);
const part=(m,kind)=>m.parts.find(p=>p.kind===kind);
const stages=s=>s.events.filter(e=>e.kind.startsWith('boss-')).map(e=>e.kind);
const beast=scene('beast'),fortress=scene('fortress'),repair=scene('repair'),siege=scene('repair14');
for(const p of [beast,fortress,repair,siege,scene('chargeShield'),scene('cutPod')]){
  const s=p.active;
  assert.equal(s.phase,'wave');
  assert.ok(!C.fieldEncounter(s.level,3,s.seed,s.pattern,false).queue.some(q=>q.boss||q.repair));
  assert.ok(M.valid(s));
  const resumed=storage(2,p).reopen().load();
  assert.deepEqual(resumed.active.machines,s.machines);
  assert.deepEqual(resumed.active.effects,s.effects);
}
for(const p of [beast,fortress]){
  const idle=fight(p,2,{autoplay:true}).s,active=fight(p,2).s;
  assert.equal(idle.phase,'lost');
  assert.equal(active.phase,'won');
  assert.match(M.battleReview(active).fact,/首领解体/);
  if(p===beast){
    assert.equal(boss(idle).throws,2);
    assert.ok(boss(idle).leaked);
    assert.equal(boss(idle).parts.at(-1).maxHp,C.chapterBosses.beast.reinforced);
    assert.equal(boss(active).parts.at(-1).maxHp,C.chapterBosses.beast.plate);
    assert.equal(boss(active).rush.phase,'broken');
    assert.deepEqual(stages(active),['boss-enter','boss-charge','boss-halt','boss-fall']);
  }else{
    assert.ok(active.stats.reinforcements+12<=idle.stats.reinforcements);
    assert.deepEqual(stages(active),['boss-enter','boss-half','boss-cut','boss-fall']);
    assert.ok(active.field.cutSupply);
  }
  console.log(boss(active).name,'idle / active lives',idle.lives,active.lives,'reinforcements',idle.stats.reinforcements,active.stats.reinforcements);
}

// Test both pod orders. A partial disable alone cannot earn the flag.
for(const index of [0,1]){
  const s=copy(fortress.active),m=boss(s),pods=m.parts.filter(p=>p.kind==='horn');
  assert.ok(M.selectLane(s,m.lane));
  const order={kind:'main',commandOrder:s.stats.commands,commandLane:m.lane,commandWave:s.wave};
  M.damage(s,pods[index],1e6,order);
  assert.equal(m.burst,C.chapterBosses.fortress.pods[1-index]);
  assert.match(M.commandResult(s).text,/每轮还出/);
  assert.ok(!s.field.cutSupply);
  const bad=copy(s);boss(bad).burst=3;
  assert.equal(M.valid(bad),false);
  M.damage(s,pods[1-index],1e6,order);
  assert.equal(m.burst,0);assert.equal(m.spawnArmed,false);
  assert.ok(s.field.cutSupply&&M.valid(s));
  assert.match(M.commandResult(s).text,/双舱已停/);
}
const wreck=copy(fortress.active);
M.damage(wreck,part(boss(wreck),'hull'),1e6);
assert.ok(boss(wreck).dead);
assert.ok(!M.activeParts(wreck).some(({m})=>m.boss));

for(const p of [repair,siege]){
  const s=copy(p.active),m=cart(s),target=M.repairTarget(s,m);
  assert.equal(target.lane,m.lane);
  assert.ok(M.battleIntel(s).some(row=>row.facts.some(f=>f.kind==='repair')));
  const bad=copy(s);cart(bad).repair.charges=3;assert.equal(M.valid(bad),false);
  const locked=copy(s);
  assert.ok(M.selectRepair(locked));
  assert.ok(!M.repairTarget(locked,cart(locked)));
  assert.ok(M.battleIntel(locked).some(row=>row.facts.some(f=>f.state==='blocked')));
  const replay=storage(2,p).store.save(locked);
  const interrupted=fight(replay,2,{autoplay:true}).s;
  assert.ok(!interrupted.events.some(e=>e.kind==='frame-repaired'));
  assert.ok(M.focus(locked,'horn'));
  assert.ok(M.repairTarget(locked,cart(locked)));
  const frozen=copy(s);
  cart(frozen).frozen=.4;
  M.advance(frozen,.02);
  assert.equal(cart(frozen).repair.left,m.repair.left);
  // Only count time when both the cart and a damaged frame are in reach.
  for(let i=0;i<200&&m.repair.charges===2;i++)M.advance(s,.02);
  assert.equal(m.repair.charges,1);
  assert.ok(target.mended>0);
  const reloaded=M.restore(copy(s));
  assert.equal(cart(reloaded).repair.charges,1);
  const damage=s.field.damage;
  M.damage(s,part(target,'hull'),Math.min(50,target.mended),{kind:'blast'});
  assert.equal(s.field.damage,damage);
  M.damage(s,part(m,'hull'),1e6);
  assert.ok(!M.repairTarget(s,m));
  assert.ok(!M.selectRepair(s));
}
const gold=scene('gold11');
const flank=fight(gold,2).s;
assert.equal(flank.events.filter(e=>e.kind==='frame-repaired').length,2);
assert.equal(cart(flank).repair.charges,0);
const dir=await mkdtemp(path.join(tmpdir(),'citadel-boss-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [width,height] of [[568,320],[667,375],[844,390]]){
    const memory=storage(2,repair).data;
    memory.set(P.key,'untouched');
    const ui=await sourceUI({memory,width,height,siegeGrowth:true});
    ui.touch('resume');
    const hit=ui.control('repair-target');
    assert.ok(hit.w>=44&&hit.h>=44);
    ui.touch(hit.id,{dx:24});ui.hide();
    assert.equal(ui.value().active.field.repairFocus,undefined);
    ui.show();ui.touch('resume');ui.touch(hit.id);
    const saved=ui.value().active;
    assert.equal(saved.field.repairFocus,cart(saved).id);
    assert.ok(cart(saved).parts.includes(M.targets(saved,cart(saved).lane)[0]));
    for(const p of [beast,fortress]){
      memory.set(key,JSON.stringify(p));
      const wx=await launchExpedition(bundle,memory,key,width,height);
      wx.tap('继续战斗');wx.step();
      assert.ok(wx.labels().some(t=>t.includes(boss(p.active).name)));
      wx.tap('拆车架');wx.handlers.Hide();
      assert.equal(wx.value().active.focus,p===beast?'cannon':'horn');
      assert.deepEqual(wx.errors,[]);
    }
    assert.equal(memory.get(P.key),'untouched');
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Chapter bosses, repair limits, save/restore, mobile and simulated WeChat input passed.');
