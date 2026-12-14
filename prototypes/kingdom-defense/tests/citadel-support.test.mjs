import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {C,M,P}=api,{copy,storage,fight,key}=fieldHarness(api);
const trials={drum:6,captain:11,charge:12,escort:16},profiles={};
for(const [id,level] of Object.entries(trials)){
  for(const seed of [1,2,4,13,66,1997,84743])for(const wave of [1,2,3]){
    const base=C.encounter(level,wave,seed),plan=C.fieldEncounter(level,wave,seed,null,true);
    assert.deepEqual(C.fieldEncounter(level,wave,seed,null,false),base);
    assert.equal(plan.queue.length,base.queue.length);
    const roles=plan.queue.filter(q=>q.support).map(q=>q.support);
    assert.deepEqual(roles.sort(),wave===3?[...C.supportWaves[level].roles].sort():[]);
  }
  const p=profiles[id]=scene(id),s=p.active;
  assert.ok(P.valid(p)&&M.valid(s));
  assert.equal(s.level,level);
  assert.equal(s.command.charges,2);
  const leader=s.enemies.find(e=>M.activeSupport(s,e));
  assert.ok(M.battleIntel(s).find(r=>r.lane===leader.lane).facts.some(f=>f.kind===leader.support));
  const saved=storage(2,p).reopen().load().active;
  const live=copy(s);
  for(let n=0;n<120;n++){M.advance(live,.02);M.advance(saved,.02);}
  assert.deepEqual(saved,live);
  for(const change of [x=>x.assault.supportVersion=2,x=>x.enemies[0].support='unknown',
    x=>x.machines[0].support='drum',x=>x.stats.supportKills=3,x=>delete x.assault.supportVersion]){
    const bad=copy(s);change(bad);assert.equal(M.valid(bad),false);
  }

  // Same earned checkpoint and loadout. The command controller only sees live threats.
  const idle=fight(p,2,{autoplay:true}).s,focus=fight(p,2).s;
  const burst=fight(p,2,{autoplay:true,onTick:s=>M.rally(s)}).s;
  console.log('Checkpoint',level+1,'idle / focus / volley',idle.lives,focus.lives,burst.lives);
  assert.equal(idle.phase,'lost');
  if(id==='charge'){
    assert.equal(focus.phase,'lost');
    assert.ok(burst.lives>=20&&burst.stats.supportKills===1);
  }else assert.ok(focus.lives>=20&&focus.stats.supportKills);
  if(id==='drum'){
    assert.deepEqual(idle.events.filter(e=>e.kind==='vehicle-impact').map(e=>e.damage),[18,14]);
    assert.equal(burst.phase,'lost');
  }
  if(id==='escort')assert.ok(focus.stats.reinforcements<idle.stats.reinforcements&&focus.stats.commands===2);
}

// Measure the modifier in isolation, with no new shots or collisions.
for(const [id,role] of [['drum','drum'],['captain','captain']]){
  const s=copy(profiles[id].active),leader=s.enemies.find(e=>e.support===role);
  s.enemies=[leader];s.bullets=[];s.cooldown=2;s.guardCooldown=2;
  M.spawn(s,{type:'foot',lane:leader.lane,d:leader.d+20,hp:3000});
  const foot=s.enemies.at(-1);
  assert.ok(M.supportedBy(foot,leader));
  assert.ok(!M.supportedBy(leader,leader));
  assert.ok(!M.supportedBy({...foot,lane:s.lanes.find(l=>l!==leader.lane)},leader));
  assert.ok(!M.supportedBy({...foot,d:leader.d+126},leader));
  assert.ok(!M.supportedBy({...foot,parts:[]},leader));
  function check(active){
    const start=foot.d,hp=foot.hp;
    M.advance(s,.02);
    assert.ok(Math.abs(foot.d-start-foot.speed*.02*(active&&role==='drum'?1.45:1))<1e-6);
    M.damage(s,foot,100,{kind:'guard'});
    assert.equal(hp-foot.hp,active&&role==='captain'?55:100);
    const before=foot.hp;
    M.damage(s,foot,100,{kind:'splinter'});
    assert.equal(before-foot.hp,100);
  }
  check(true);
  leader.frozen=.5;check(false);
  leader.frozen=0;check(true);
  M.damage(s,leader,1e6,{kind:'guard'});
  assert.ok(s.effects.some(f=>f.kind==='support-down'&&f.support===role));
  assert.equal(s.stats.supportKills,1);
  check(false);
  assert.ok(M.valid(s));
}

const dir=await mkdtemp(path.join(tmpdir(),'citadel-support-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [width,height] of [[568,320],[667,375]])for(const [id,description] of [['drum','战鼓兵'],['captain','护卫队长']]){
    const p=profiles[id],memory=storage(2,p).data;memory.set(P.key,'untouched');
    const ui=await sourceUI({memory,width,height,siegeGrowth:true});
    assert.ok(ui.summary().includes(description));
    for(const name of ['resume','levels']){
      const b=ui.control(name);
      assert.ok(b.h>=44&&b.x>=0&&b.x+b.w<=width&&b.y+b.h<=height);
    }
    ui.touch('resume');ui.touch('routes');
    assert.match(ui.summary(),/战鼓加速|护卫减伤/);
    memory.set(key,JSON.stringify(p));
    const wx=await launchExpedition(bundle,memory,key,width,height);
    wx.tap('继续战斗');wx.tap('王国齐射');
    let feedback=false;
    for(let i=0;i<160&&!feedback;i++){
      wx.step();feedback=wx.labels().some(t=>/战鼓停息|护卫瓦解/.test(t));
    }
    assert.ok(feedback);
    wx.handlers.Hide();
    const restored=await launchExpedition(bundle,memory,key,width,height);
    assert.equal(restored.value().active.stats.supportKills,1);
    assert.deepEqual([...wx.errors,...restored.errors],[]);
    assert.equal(memory.get(P.key),'untouched');
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Support effects, same-entry tactics, saved waves, touch and WeChat rendering passed.');
