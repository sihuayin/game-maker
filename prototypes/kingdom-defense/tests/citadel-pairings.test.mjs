import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';

const {M,C,P}=api,{storage,copy,fight,key}=fieldHarness(api);
const evolve=scene('evolve'),echo=scene('echo'),ranks=scene('ranks');
const arm=(entry,id)=>storage(2,entry).store.chooseRefit(entry.active,id).profile;
const prepare=(entry,id)=>{
  const p=entry.active.refit.selected?copy(entry):arm(entry,id);
  const s=p.active;
  assert.equal(s.refit.selected,id);
  assert.ok(M.begin(s,p));
  s.phase='wave';s.queue=[];
  const lane=s.lanes[0],d=C.entryDistance(M.route(s,lane),155);
  return {s,lane,d};
};
// Pairings must occur in a normally earned fight, with no synthetic inventory.
for(const [p,id] of [[evolve,'thunder'],[evolve,'finish'],[echo,'ember'],[ranks,'breach']]){
  const entry=p.active.refit.selected?p:arm(p,id);
  const result=fight(entry,2,{autoplay:true});
  assert.ok(result.s.stats.pairTriggers>0,id);
  assert.ok(P.valid(result.p));
  const {store}=storage(2,result.p);
  const again=result.s.phase==='won'?store.rematch(result.s):store.retry(result.s);
  assert.equal(again.active.stats.pairTriggers,undefined);
  assert.equal(again.active.refit.selected,null);
}
// Same earned equipment and same number of taps. Only the moment changes.
for(const p of [arm(echo,'ember'),ranks]){
  const play=threshold=>fight(p,2,{autoplay:true,onTick:s=>{
    if(s.wave!==3||s.morale.uses||!M.canRally(s))return;
    const inside=s.enemies.filter(e=>e.elite&&!e.dead&&M.withinRange(s,e)).length;
    if(inside>=threshold){M.useCargo(s);M.rally(s);}
  }}).s;
  const early=play(0),held=play(5);
  assert.equal(early.morale.uses,1);
  assert.equal(held.morale.uses,1);
  assert.equal(early.haul.used,held.haul.used);
  assert.equal(early.phase,'lost');
  assert.equal(held.phase,'won');
  assert.ok(held.stats.bestCombo>=30);
  console.log('Eighth map trial gear',p.active.refit.selected,early.lives,held.lives,held.stats.bestCombo);
}
const swap=storage(2,arm(evolve,'thunder')).store;
const changed=swap.equip(swap.load().active,'item','bomb').profile;
assert.equal(C.pairing(changed.active.loadout,'thunder'),null);
assert.equal(swap.equip(changed.active,'item','frost').profile.active.refit.selected,'thunder');

for(const [entry,frozen,expected] of [[scene('power'),false,2],[evolve,false,3],[evolve,true,4]]){
  const {s,lane,d}=prepare(entry,'thunder');
  for(let i=0;i<6;i++)M.spawn(s,{lane,d:d+i*6,hp:5000,armor:0});
  if(frozen)s.enemies[0].frozen=1;
  for(let i=0;i<2;i++)M.damage(s,s.enemies[0],100,{kind:'main',shot:45});
  assert.equal(s.stats.refitDamage,expected*35);
  assert.equal(s.stats.pairTriggers??0,Number(expected>2));
  assert.equal(s.effects.filter(e=>e.kind==='arc').length,expected);
}
{
  const {s,lane,d}=prepare(evolve,'finish');
  const m=M.makeMachine(s,{lane,d,hp:10000,shield:0,horn:0,armor:0});
  const hull=m.parts[0];
  const hit=()=>{const hp=hull.hp;M.damage(s,hull,100,{kind:'main',shot:s.nextId++});return hp-hull.hp;};
  assert.equal(hit(),100);
  assert.equal(hit(),120);
  hull.hp=4000;
  assert.equal(hit(),162);
  assert.equal(s.stats.pairTriggers,2);
  assert.equal(s.effects.filter(e=>e.kind==='pair-triggered').length,1);
}
{
  const {s,lane,d}=prepare(ranks,'breach');
  const m=M.makeMachine(s,{lane,d,hp:10000,shield:100,horn:0});
  M.spawn(s,{lane,d:d+48,hp:5000,armor:0});
  const guard=s.enemies[0],prior=s.stats.splinterHits??0;
  M.damage(s,m.parts[1],200,{kind:'main',shot:s.nextId++});
  assert.equal(guard.hp,5000-1.6*C.power(s.loadout.attack));
  assert.equal(s.stats.splinterHits,prior+1);
}
{
  const {s,lane,d}=prepare(echo,'ember');
  const prior=s.stats.explosions;
  M.spawn(s,{lane,d,hp:1});
  M.damage(s,s.enemies[0],200,{kind:'main',shot:s.nextId++});
  const power=s.blasts[0].power;
  for(let i=0;i<6;i++)M.advance(s,.02);
  assert.equal(s.blasts.length,1);
  assert.equal(s.blasts[0].echo,true);
  assert.equal(s.blasts[0].power,power*.5);
  const restored=M.restore(copy(s));
  for(let i=0;i<30;i++){M.advance(s,.02);M.advance(restored,.02);}
  assert.deepEqual(s,restored);
  assert.equal(s.blasts.length,0);
  assert.equal(s.stats.explosions,prior+2);
  assert.equal(s.stats.pairTriggers,1);
}

for(const [index,count] of [[7,24],[12,36],[17,48]])for(const seed of [1,2,4,13,66,1997]){
  const base=C.encounter(index,3,seed),plan=C.fieldEncounter(index,3,seed,null,true);
  assert.deepEqual(C.fieldEncounter(index,3,seed,null,false),base);
  assert.equal(plan.queue.length,base.queue.length);
  assert.equal(plan.eliteDamage,3);
  assert.ok(plan.queue.filter(q=>q.elite&&q.type==='runner').length>=count);
  assert.ok(plan.queue.every((q,i)=>q.at>=0&&(!i||q.at>=plan.queue[i-1].at)));
  assert.ok(plan.groups.every((g,i)=>!i||g.at>plan.groups[i-1].at));
}
for(const [width,height] of [[568,320],[667,375]]){
  const memory=storage(2,evolve).data;
  const open=()=>sourceUI({width,height,siegeGrowth:true,memory});
  const ui=await open();
  assert.match(ui.summary(),/霜雷连锁.*冰裂重击/);
  ui.touch('refit:thunder');
  assert.equal(ui.value().active.refit.selected,'thunder');
  ui.touch('begin');ui.step(4);
  assert.ok(ui.draws().some(d=>d.t.includes('组合进化 · 霜雷连锁')));
  ui.hide();
  const resumed=await open();
  assert.match(resumed.summary(),/霜雷连锁/);
  resumed.tap('resume');
  assert.equal(resumed.value().active.refit.selected,'thunder');
}

const dir=await mkdtemp(path.join(tmpdir(),'citadel-pairs-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [profile,card,title,w,h] of [[evolve,'雷霆弩箭','霜雷连锁',568,320],[echo,'连环爆破','双重殉爆',667,375]]){
    const memory=storage(2,profile).data;
    const open=()=>launchExpedition(bundle,memory,key,w,h);
    const wx=await open();
    wx.tap(card);wx.tap('迎击第2波');
    assert.ok(wx.labels().some(label=>label.includes(title)));
    for(let i=0;i<1600&&!wx.labels().includes(title+'！');i++)wx.step();
    assert.ok(wx.labels().includes(title+'！'));
    wx.handlers.Hide();
    const saved=wx.value().active;
    assert.ok(saved.stats.pairTriggers>0);
    const restored=await open();
    assert.deepEqual(restored.value().active,saved);
    restored.tap('继续战斗');restored.step();restored.step();
    assert.deepEqual([...wx.errors,...restored.errors],[]);
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Four earned pairings, conditional effects, re-equipping, echo resume, wave timing, phone layouts and WeChat resume passed.');
