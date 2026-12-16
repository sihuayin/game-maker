import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {C,M,P}=api,{storage,copy,key,fight}=fieldHarness(api);
const win=scene('gallery'),ten=scene('exhibits'),ascend=scene('ascend'),volley=scene('volley18');
assert.deepEqual(P.gallery(P.empty()),[]);
assert.deepEqual(P.gallery(win).map(t=>t.entries.length),[4,8,3,3,14]);
assert.deepEqual(P.gallery(win).map(t=>t.count),[4,8,2,3,14]);
assert.deepEqual(ten.arsenal.trophies,['beast','fortress']);
const replay=storage(2,ten).store.rematch(ten.active);
assert.deepEqual(replay.arsenal.trophies,ten.arsenal.trophies);
assert.equal(replay.active.trophyReward,undefined);
assert.equal(replay.attack,ten.attack);
assert.equal(win.active.trophyReward,'crown');
assert.deepEqual(storage(2,win).store.save(win.active).arsenal.trophies,win.arsenal.trophies);
const legacy=copy(ten);
delete legacy.arsenal.trophies;delete legacy.arsenal.defeated;
delete legacy.active.trophyReward;delete legacy.active.field.defeated;
assert.ok(P.valid(legacy));
assert.equal(P.gallery(storage(2,legacy).store.save(legacy.active))[0].count,0);
for(const edit of [p=>p.arsenal.trophies.push('crown'),p=>p.arsenal.trophies.push('beast'),
  p=>p.arsenal.defeated.push('constructor'),p=>p.active.field.defeated=['foot','foot'],
  p=>p.active.trophyReward='beast',p=>p.active.machines.find(m=>m.boss).leaked=true,p=>p.active.field.pursuit='free']){
  const bad=copy(ten);edit(bad);assert.equal(P.valid(bad),false);
}
// The same late encounter earns a trophy only if the boss is destroyed and the gate holds.
const late=scene('rush20');
assert.equal(fight(late,2,{autoplay:true}).p.arsenal.trophies.length,4);
const escaped=fight(late,2,{autoplay:true,onTick:s=>{
  if(s.phase==='recovery')s.machines.find(m=>m.boss).leaked=true;
}});
assert.equal(escaped.s.phase,'won');
assert.equal(escaped.p.arsenal.trophies.length,3);
assert.equal(fight(scene('black'),2,{autoplay:true}).p.arsenal.trophies.length,3);
const early=scene('session'),db=storage(2,early),s=early.active;
assert.ok(M.begin(s,early));
for(let i=0;i<2000&&!s.enemies.length;i++)M.advance(s,.02);
const enemy=s.enemies[0];M.damage(s,enemy,.1);
assert.ok(!s.field.defeated?.includes(enemy.type));
M.damage(s,enemy,1e6);
assert.deepEqual(db.store.save(s).arsenal.defeated,[enemy.type]);
assert.deepEqual(db.reopen().load().arsenal.defeated,[enemy.type]);

for(const {rank,title} of C.pursuits){
  const from={...win,attack:rank-1,speed:rank-1,materials:11};
  const o=C.growthOutlook(from);
  assert.equal(o.milestone.title,title);
  assert.equal(o.milestone.remaining,C.cost(rank-1)-11);
  assert.equal(C.growthReward({from,to:{...from,attack:rank}},from).title,title);
}
assert.ok(ascend.active.effects.some(f=>f.kind==='field-upgrade'&&f.major&&f.title==='破阵追射'));
const count=s=>s.events.filter(e=>e.kind==='royal-volley'&&e.source==='pursuit').map(e=>e.count);
const step=s=>{for(let i=0;i<12;i++)M.advance(s,.02);return s;};
const ordinary=copy(ascend.active);ordinary.morale.until=0;
assert.deepEqual(count(step(ordinary)),[]);
assert.deepEqual(count(step(copy(ascend.active))),[1]);
assert.deepEqual(count(volley.active),[4]);
assert.equal(volley.active.field.pursuit,'spent');
const resumed=storage(2,volley).reopen().load().active;
assert.deepEqual(resumed,volley.active);
for(const {p} of M.activeParts(resumed))if(p.kind!=='hull')M.damage(resumed,p,1e7);
assert.deepEqual(count(step(resumed)),[4]);
for(const [rank,multiplier] of [[8,0],[9,1],[12,1],[14,2]]){
  const state=copy(ascend.active);state.loadout.attack=rank;state.field.balance=0;
  const fired=count(step(state)),roads=M.threats(state).length;
  assert.deepEqual(fired,rank<9?[]:[rank===9?1:roads*multiplier]);
}

const dir=await mkdtemp(path.join(tmpdir(),'citadel-gallery-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [width,height] of [[568,320],[667,375],[844,390]]){
    const memory=storage(2,ten).data;memory.set(P.key,'untouched');
    const ui=await sourceUI({memory,width,height,siegeGrowth:true});
    ui.touch('gallery');
    assert.match(ui.summary(),/运输堡舷盾/);
    for(const i of [0,1,2,3,4]){
      ui.touch('shelf:'+i);
      for(const a of ui.controls()){
        assert.ok(a.w>=44&&a.h>=44&&a.x>=0&&a.y>=32&&a.x+a.w<=width&&a.y+a.h<=height-4,a.id);
        for(const b of ui.controls())if(a!==b)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.id+' / '+b.id);
      }
    }
    ui.touch('exhibit:8');ui.touch('exhibit:13');assert.match(ui.summary(),/重甲护卫.*第16关/);
    ui.touch('exhibit:0');ui.touch('gallery-back');ui.control('next');
    ui.touch('next');ui.touch('shop');ui.touch('equipment');ui.touch('growth');
    assert.match(ui.summary(),/破阵追射.*攻击Lv.13.*全线追射/);
    assert.equal(ui.value().attack,ten.attack);
    const resultMemory=storage(2,ten).data;resultMemory.set(P.key,'untouched');
    const wx=await launchExpedition(bundle,resultMemory,key,width,height);
    wx.tap('王国珍藏馆');wx.tap('敌军图鉴');wx.tap('下一页  1/2');wx.tap('重甲护卫');
    assert.ok(wx.labels().some(t=>t.includes('第16关')));
    wx.tap('返回');wx.handlers.Hide();
    assert.ok(P.valid(wx.value()));assert.deepEqual(wx.errors,[]);
    assert.equal(memory.get(P.key),'untouched');assert.equal(resultMemory.get(P.key),'untouched');
    const live=await launchExpedition(bundle,storage(2,volley).data,key,width,height);
    live.tap('继续战斗');live.step();live.step();
    assert.ok(live.labels().some(t=>t.includes('全线追射')));
    assert.deepEqual(live.errors,[]);
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('32 exhibits, boss trophies, discovery, pursuit ranks, one per wave, saves and WeChat touch passed.');
