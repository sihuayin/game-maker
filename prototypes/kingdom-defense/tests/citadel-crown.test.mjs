import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {C,M,P}=api,{storage,copy,fight,key}=fieldHarness(api);
const satchel=scene('satchel'),carry=scene('carry'),seal=scene('seal'),royal=scene('royal');
assert.deepEqual([satchel,carry,seal,royal].map(p=>p.active.haul.crown),[1,1,2,3]);
assert.equal(satchel.active.haul.cache.award,'snow');
assert.equal(satchel.active.haul.drop,'storm');
assert.equal(seal.active.haul.cache.award,'oak');
assert.equal(seal.active.haul.drop,'seal');
assert.equal(carry.active.haul.held,'storm');
assert.equal(carry.active.haul.drop,'haste');
assert.equal(royal.active.morale.points,royal.active.morale.cost);
assert.equal(C.cacheRoll(P.empty(),9,1),null);
const seen=new Set();
for(let seed=1;seed<=100;seed++){
  const p=storage(seed).store.load();
  assert.equal(C.cacheRoll(p,5,seed),null);
  p.arsenal.caches=[];
  for(let i=6;i<20;i++){
    const before=C.cacheOutlook(p),row=C.cacheRoll(p,i,seed);
    if(before.remaining===1)assert.ok(C.rareCargo.includes(row.id));
    if(row.id)seen.add(row.id);
    p.arsenal.caches.push(row);
    assert.deepEqual(C.cacheRoll(p,i,seed+1),row);
    row.spent=true;
    assert.equal(C.cacheRoll(p,i,seed),null);
  }
}
assert.deepEqual(seen,new Set(C.rareCargo));

// Earn the new item, select it for the next map, and consume the imported
// reserve without granting a second use or refreshing the first cache.
const won=fight(satchel,2);
assert.equal(won.s.phase,'won');
const db=storage(2,won.p);
assert.equal(won.p.arsenal.reserve,'gem');
db.block(true);
assert.throws(()=>db.store.swapReserve(won.s),/保存失败/);
assert.equal(db.reopen().load().arsenal.reserve,'gem');
db.block(false);
const saved=db.store.swapReserve(won.s).profile;
assert.equal(saved.arsenal.reserve,'storm');
assert.equal(db.store.save(saved.active).arsenal.reserve,'storm');
assert.equal(db.reopen().load().arsenal.reserve,'storm');
assert.equal(db.store.launch(7).arsenal.reserve,'storm');
assert.equal(db.store.swapReserve(won.s).ok,false);
assert.equal(C.cacheRoll(saved,6,123),null);
const retryStore=storage(2,carry).store;
const consumed=fight(carry,2,{onTick:s=>{
  if(!s.haul.used&&M.canUseCargo(s)){
    assert.ok(M.useCargo(s)&&!M.useCargo(s));
    const now=retryStore.save(s);
    assert.equal(now.arsenal.reserve,undefined);
    assert.ok(!retryStore.swapReserve(s).ok);
    assert.equal(retryStore.load().active.haul.used,'storm');
  }
}});
assert.equal(consumed.s.haul.stormShots.length,4);
assert.equal(consumed.p.arsenal.reserve,consumed.s.phase==='won'?'haste':undefined);
for(const bad of [p=>p.arsenal.reserve='timber',p=>p.active.haul.crown=3,p=>p.active.haul.held='seal',
  p=>p.arsenal.caches.push(p.arsenal.caches[0]),p=>p.active.haul.cache.id='seal',p=>p.active.haul.stormShots=[1,1]]){
  const p=copy(carry);bad(p);assert.ok(!P.valid(p));
}
const legacy=copy(satchel);
delete legacy.arsenal.reserve;delete legacy.arsenal.caches;
const old=legacy.active.haul;
delete old.cache;delete old.crown;delete old.drop;delete old.reserve;
legacy.active.field.crate=old.held=C.cargoDraw(legacy.active.seed,1,0);
assert.ok(P.valid(legacy));
assert.ok(M.begin(legacy.active,legacy));
assert.equal(legacy.active.haul.crown,1);

function prepare(p){
  const s=copy(p.active);
  assert.ok(M.begin(s,p));
  s.phase='wave';s.queue=[];
  const lane=s.lanes[0],d=C.entryDistance(M.route(s,lane),170);
  return {s,lane,d};
}
{
  // Losing after opening a chest should preserve an unused premium drop.
  // Consuming it spends the entitlement even if the player retries.
  for(const used of [false,true]){
    const store=storage(2,satchel).store;
    const {s,lane,d}=prepare(satchel);
    M.spawn(s,{lane,d,hp:50000});
    if(used)assert.ok(M.useCargo(s));
    for(let i=0;i<30;i++)M.spawn(s,{lane,d:M.route(s,lane).length-46,hp:50000});
    M.advance(s,.02);
    assert.equal(s.phase,'lost');
    const failed=store.save(s);
    assert.equal(failed.arsenal.reserve,'gem');
    const retry=store.retry(failed.active);
    assert.ok(M.begin(retry.active,retry));
    assert.equal(retry.active.haul.cache?.id,used?undefined:'storm');
    assert.equal(retry.arsenal.caches.length,1);
    assert.equal(retry.active.haul.reserve,'gem');
  }
}
{
  const {s,lane,d}=prepare(satchel);
  for(let i=0;i<5;i++)M.spawn(s,{lane,d:d+i*6,hp:50000,armor:0});
  assert.ok(M.useCargo(s));
  for(const shot of [1,1,2,3,4,5])M.damage(s,s.enemies[0],1,{kind:'main',shot});
  assert.deepEqual(s.haul.stormShots,[1,2,3,4]);
  assert.equal(s.effects.filter(f=>f.storm).length,12);
  assert.equal(s.enemies[1].hp,50000-6*C.power(s.loadout.attack));
  assert.ok(M.valid(s));
}
{
  const {s,lane,d}=prepare(seal);
  M.spawn(s,{lane,d,hp:50000});
  const power=state=>{
    for(let i=0;i<90;i++){
      M.advance(state,.02);
      const b=state.bullets.find(b=>!b.rocket);
      if(b)return b.power;
    }
    assert.fail('no bolt');
  };
  const base=power(copy(s));
  assert.ok(M.useCargo(s));
  assert.ok(Math.abs(power(M.restore(s))-base*1.5)<1e-6);
  s.clock=s.haul.sealUntil;
  assert.equal(power(s),base);
}
{
  const {s,lane,d}=prepare(scene('standards'));
  const kill=()=>M.damage(s,M.makeMachine(s,{lane,d,hp:1,shield:0,horn:0}).parts[0],100);
  s.morale.points=0;kill();
  assert.equal(s.morale.points,C.rally.hull+12);
  kill();
  assert.equal(s.morale.points,2*C.rally.hull+12);
}
{
  const s=copy(royal.active),n=M.threats(s).length,ammo=s.rockets.ammo;
  assert.ok(M.rally(s));
  assert.equal(s.bullets.filter(b=>b.kind==='royal').length,n*2);
  assert.equal(s.rockets.ammo,ammo);
  const resumed=M.restore(s);
  for(let i=0;i<210;i++){M.advance(s,.02);M.advance(resumed,.02);}
  assert.deepEqual(resumed,s);
  assert.equal(s.events.filter(e=>e.kind==='royal-volley'&&e.source==='afterglow').length,1);
}
{
  const {s,lane,d}=prepare(satchel);
  // Use a separate deterministic local drop for the multi-road shot.
  s.haul.cache={level:s.level,id:'salvo'};
  s.haul.held=s.haul.drop='salvo';
  for(const road of s.lanes.slice(0,2))M.spawn(s,{lane:road,d:C.entryDistance(M.route(s,road),155),hp:50000});
  M.spawn(s,{lane,d:0,hp:50000});
  assert.ok(M.useCargo(s)&&M.valid(s));
  assert.equal(s.bullets.length,6);
  assert.equal(s.bullets.filter(b=>b.lane===lane).length,3);
  assert.ok(s.bullets.every(b=>b.target!==s.enemies.at(-1).id));
  for(let i=0;i<40;i++)M.advance(s,.02);
  assert.equal(s.enemies.at(-1).hp,50000);
}

const dir=await mkdtemp(path.join(tmpdir(),'citadel-crown-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [width,height] of [[568,320],[667,375]]){
    const memory=storage(2,won.p).data;
    memory.set(P.key,'keep');
    const ui=await sourceUI({memory,width,height,siegeGrowth:true});
    ui.touch('satchel');
    assert.match(ui.summary(),/王冠碎片.*余辉已解锁/);
    const swap=ui.control('swap-cargo');
    assert.ok(swap.w>=44&&swap.h>=44&&swap.y+swap.h<=height);
    ui.touch('swap-cargo',{dx:40});ui.touch('swap-cargo',{cancel:true});
    assert.equal(ui.value().arsenal.reserve,'gem');
    ui.touch('swap-cargo');ui.touch('satchel-back');
    assert.equal(ui.value().arsenal.reserve,'storm');
    ui.touch('next');
    assert.equal(ui.value().active.level,7);
    const open=()=>launchExpedition(bundle,memory,key,width,height);
    memory.set(key,JSON.stringify(satchel));
    const wx=await open();
    wx.tap('行囊');wx.tap('点选换用');wx.tap('返回');wx.handlers.Hide();
    const restored=await open();
    assert.equal(restored.value().active.haul.held,'gem');
    restored.tap('行囊');restored.tap('点选换用');restored.tap('返回');restored.tap('迎击第2波');
    for(let i=0;i<1400&&!restored.labels().includes('4次命中连锁3兵');i++)restored.step();
    restored.tap('雷霆核心');restored.handlers.Hide();
    assert.equal(restored.value().active.haul.used,'storm');
    memory.set(key,JSON.stringify(royal));
    const end=await open();end.tap('继续战斗');end.tap('皇家齐射');end.handlers.Hide();
    assert.ok(end.value().active.bullets.some(b=>b.kind==='royal'));
    assert.deepEqual([...wx.errors,...restored.errors,...end.errors],[]);
    assert.equal(memory.get(P.key),'keep');
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Crown and satchel passed: earned transfers, guaranteed drops, royal volley, legacy saves, real WeChat bundle in simulated touch shells.');
