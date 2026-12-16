import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {M,P,C}=api,{storage,copy,fight,key}=fieldHarness(api);
const tick=(s,n)=>{for(let i=0;i<n;i++)M.advance(s,.02);return s;};
const events=(s,kind)=>s.events.filter(e=>e.kind===kind);
const maps={};
for(const [name,kind,form] of [['reclaim','cannon',0],['wall','shield'],['guards','horn',1],['dragon','cannon',2],['awaken','cannon',3]]){
  const p=maps[name]=scene(name),s=copy(p.active),a=s.field.seized;
  assert.equal(a.kind,kind);
  assert.equal(a.form,form);
  assert.equal(a.at,s.clock);
  assert.equal(a.open,undefined);
  assert.ok(P.valid(p));
  const db=storage(2,p);
  tick(s,45);
  const after=db.store.save(s);
  assert.equal(after.arsenal.prizes.filter(r=>r.level===s.level).length,1);
  const resumed=db.reopen().load().active;
  assert.deepEqual(tick(resumed,120),tick(s,120));
  assert.ok(M.valid(s));
  assert.equal(events(s,'spoils-open').length,1);
  assert.equal(events(s,'seized').length,1);
  if(form!==undefined)assert.equal(a.pulses,3);
  if(kind==='cannon'){
    assert.equal(a.rounds,0);
    assert.equal(events(s,'support-shot').length,3);
  }
  if(kind==='horn')assert.ok(s.field.guard.hitFrame||s.field.guard.hits.length);
  if(name==='dragon'){
    assert.equal(a.grade,3);
    assert.ok(a.scorched.length>0);
    assert.equal(new Set(a.scorched).size,a.scorched.length);
  }
}
// Exercise the non-legendary rolls against the same formation and timing.
for(const grade of [0,1,2]){
  const s=copy(maps.wall.active),a=s.field.seized;
  a.grade=s.field.prize=grade;
  const spawn=lane=>M.spawn(s,{lane,d:M.route(s,lane).length-185,hp:1e6});
  spawn(a.lane);spawn(s.lanes.find(l=>l!==a.lane));
  const [near,far]=s.enemies.slice(-2);
  if(!grade){s.morale.points=0;s.morale.uses++;s.morale.until=s.clock+1;}
  tick(s,33);
  assert.ok(a.open);
  if(grade===0){
    assert.equal(a.deferred,true);
    tick(s,18);
    assert.equal(a.deferred,undefined);assert.ok(s.morale.points>=5);
  }else if(grade===1){
    assert.equal(near.frozen,1.5);assert.ok(!far.frozen);
  }else{
    const shots=events(s,'royal-volley').filter(e=>e.source==='salvo');
    assert.equal(shots.length,1);assert.equal(shots[0].count,4*M.threats(s).length);
  }
}
const history=Array.from({length:7},(_,i)=>({level:4+i,grade:i%3}));
assert.equal(C.prizeRank(history,11,19),3);
assert.equal(C.prizeRank(history,6,19),2);
for(const edit of [s=>s.field.seized.rounds=4,s=>s.field.seized.pulses=4,s=>s.field.seized.part='none',s=>s.field.seized.grade=5,
  s=>s.field.seized.at=s.clock+1,s=>s.masteryReward='beast']){
  const p=copy(maps.reclaim);edit(p.active);assert.ok(!P.valid(p));
}
// Two approaching enemies on different roads must not spend the same shield.
const wall=copy(maps.wall.active),a=wall.field.seized;
const leak=lane=>{M.spawn(wall,{lane,hp:500,d:M.route(wall,lane).length-45});tick(wall,1);};
const lives=wall.lives;
leak(wall.lanes.find(l=>l!==a.lane));
assert.equal(wall.lives,lives-1);assert.equal(a.wall,6);
leak(a.lane);assert.equal(wall.lives,lives-1);assert.equal(a.blocked,1);
leak(a.lane);assert.equal(wall.lives,lives-2);assert.equal(events(wall,'wall-block').length,1);
assert.ok(M.valid(wall));
const convoy=scene('gold11'),gold=convoy.active;
assert.ok(M.selectLane(gold,gold.field.gold.lane)&&M.rally(gold));
const greedy=fight(storage(2,convoy).store.save(gold),2,{autoplay:true}).s;
assert.equal(greedy.phase,'lost');assert.equal(greedy.field.gold.state,'caught');
assert.ok(!greedy.machines.find(m=>m.gold).parts.some(t=>t.id===greedy.field.seized?.part));

const first=scene('castle'),db=storage(2,first),store=db.store;
assert.equal(first.arsenal.mastered,undefined);
assert.equal(store.equipCrest(first.active,'crown').ok,false);
const equipped=store.equipCrest(first.active,'beast').profile;
assert.equal(db.reopen().load().arsenal.crest,'beast');
const repeat=store.rematch(equipped.active);
const again=fight(repeat,2,{autoplay:true,onTick:s=>{
  if(s.phase==='wave'&&s.wave===3&&s.command?.charges){
    const cart=M.activeParts(s).find(({p})=>p.kind==='cannon'&&M.withinRange(s,p));
    if(cart){M.focus(s,'cannon');M.selectLane(s,cart.m.lane);}
  }
}});
assert.equal(again.s.lives,30);assert.equal(again.s.masteryReward,'beast');
assert.equal(again.s.field.prize,first.active.field.prize);
assert.ok(events(again.s,'crest-shock').length);
assert.deepEqual(storage(2,again.p).store.save(again.s).arsenal.mastered,['beast']);
assert.equal(P.gallery(again.p)[0].entries[0].mastered,true);
const book=scene('gallery'),vault=storage(2,book).store;
for(const id of ['fortress','twins','crown']){
  const p=vault.equipCrest(book.active,id).profile;
  assert.deepEqual(P.gallery(p)[0].entries.filter(e=>e.equipped).map(e=>e.id),[id]);
  const s=copy(maps.guards.active);s.crest=id;
  if(id==='fortress'){
    const lane=s.lanes[0],d=M.route(s,lane).length-50;
    for(let i=0;i<2;i++)M.makeMachine(s,{lane,d,hp:100,stop:0,impact:5});
    const start=s.lives;tick(s,1);
    assert.equal(s.stats.crestBlock,3);assert.equal(s.lives,start-7);
  }else{
    s.morale.points=s.morale.cost;
    assert.ok(M.rally(s));assert.ok(M.valid(s));
    assert.ok(s.field.guard);
    if(id==='twins')assert.ok(s.field.crestGuard);
    else assert.ok(events(s,'royal-volley').some(e=>e.source==='citadel'));
    s.morale.until=0;s.morale.points=s.morale.cost;
    assert.ok(M.rally(s));assert.equal(events(s,'crest-rally').length,1);
  }
}
const battle=storage(2,maps.awaken).store;
assert.equal(battle.equipCrest(maps.awaken.active,'beast').ok,false);
const dir=await mkdtemp(path.join(tmpdir(),'citadel-spoils-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [width,height] of [[568,320],[667,375],[844,390]]){
    const memory=storage(2,again.p).data;memory.set(P.key,'untouched');
    const ui=await sourceUI({memory,width,height,siegeGrowth:true});
    ui.touch('gallery');assert.match(ui.summary(),/重守金章/);
    ui.touch('crest');assert.equal(ui.value().arsenal.crest,undefined);
    ui.touch('crest');assert.equal(ui.value().active.crest,'beast');
    const wx=await launchExpedition(bundle,memory,key,width,height);
    wx.tap('王国珍藏馆');wx.tap('卸下能力');wx.tap('装备能力');wx.tap('返回');
    assert.equal(wx.value().arsenal.crest,'beast');assert.deepEqual(wx.errors,[]);
    assert.equal(memory.get(P.key),'untouched');
    for(const p of [maps.dragon,maps.wall,maps.guards]){
      const dev=await launchExpedition(bundle,storage(2,p).data,key,width,height);
      dev.tap('继续战斗');for(let i=0;i<84;i++)dev.step();
      dev.handlers.Hide();assert.equal(dev.value().active.field.seized.open,true);
      assert.ok(P.valid(dev.value()));assert.deepEqual(dev.errors,[]);
    }
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Three captures, four castle forms, loot, gold exclusion, trophy skills, mastery, resume and WeChat touch passed.');
