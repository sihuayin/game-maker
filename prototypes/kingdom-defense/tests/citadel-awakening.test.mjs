import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';

const {C,M,P}=api,{storage,fight,key}=fieldHarness(api);
const tick=(s,n)=>{for(let i=0;i<n;i++)M.advance(s,.02);};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const start=scene('shield2'),s=start.active,cart=M.screenCart(s);
assert.ok(cart&&M.rankCount(s)>=3&&M.canRally(s));
assert.ok(s.enemies.some(e=>M.covered(cart,e)));
const idle=fight(start,2,{autoplay:true}).s;
assert.ok(M.rally(s));
const defended=fight(storage(2,start).store.save(s),2,{autoplay:true}).s;
assert.ok(defended.field.screenDown.ordered&&defended.field.screenDown.count>=3);
assert.ok(defended.lives>idle.lives);
assert.equal(defended.lives,30);
console.log('Shield escort',idle.lives,defended.lives);
for(const [id,form] of [['bowRise','bows'],['cannonRise','cannon']]){
  const p=scene(id),s=p.active;
  assert.ok(P.valid(p));
  const count=s=>s.events.filter(e=>e.kind==='debut'&&e.wave===s.wave&&e.form===form).length;
  assert.equal(count(s),1);
  assert.ok(s.bullets.some(b=>form==='bows'?b.kind==='royal':b.shell&&!b.rocket));
  const after=storage(2,p).reopen().load().active;
  tick(after,15);assert.equal(count(after),1);
  assert.ok(M.valid(after));
}
for(const kind of ['sigil','knight']){
  const p=scene(kind),orig=p.active,s=storage(2,p).reopen().load().active;
  assert.equal(s.field.rare.kind,kind);
  assert.equal(s.events.filter(e=>e.kind==='rare-gift').length,1);
  assert.ok(s.effects.some(e=>e.kind==='rare-gift'));
  if(kind==='sigil')assert.ok(s.enemies.some(e=>e.sigil&&e.mark>0));
  tick(orig,100);tick(s,100);
  assert.deepEqual(s,orig);assert.ok(M.valid(s));
  if(kind==='knight')assert.ok(s.field.rare.guard.hits.length);
  else assert.ok(s.events.some(e=>e.kind==='marked-death'));
  s.field.rare.left=8;assert.ok(!M.valid(s));
}
for(const [sceneId,id] of [['evolve','glacier'],['echo','bind']]){
  const p=scene(sceneId),db=storage(2,p);
  assert.ok(C.pairing(p,id));
  const equipped=db.store.chooseRefit(p.active,id).profile;
  const result=fight(equipped,2,{autoplay:true});
  assert.ok(result.s.stats.pairTriggers>0,id);
  assert.ok(P.valid(result.p));
}
console.log('Upgrade shots, two rare grants and both control pairings passed.');
const goals=scene('ambitions'),before=P.ambitions(goals);
assert.equal(before.book.count,6);assert.match(before.title,/双塔要塞/);
for(const [width,height] of [[568,320],[667,375],[844,390]]){
  const ui=await sourceUI({memory:storage(2,goals).data,siegeGrowth:true,width,height});
  for(const id of ['shop','equipment','growth','ambitions'])ui.touch(id);
  assert.match(ui.summary(),/王国目标/);
  assert.ok(ui.draws().some(d=>d.t===before.repair));
  for(const c of ui.controls())assert.ok(c.h>=44&&c.x>=0&&c.x+c.w<=width&&c.y+c.h<=height);
  for(const id of ['flags','flags-back','gallery','gallery-back','ambitions-back','growth-back'])ui.touch(id);
  assert.deepEqual(ui.value().arsenal,goals.arsenal);
}
const loss=scene('loss'),runId=loss.active.runId;
assert.ok(M.canContinue(loss.active));
const db=storage(2,loss);
assert.ok(!db.store.continueBattle(runId,false).ok);
assert.ok(!db.store.continueBattle('different',true).ok);
const resume=db.store.continueBattle(runId,true);
assert.ok(resume.ok);
const saved=db.reopen().load();
assert.equal(saved.active.phase,'wave');assert.equal(saved.active.lives,12);
assert.equal(saved.active.finishedBattle,undefined);assert.equal(saved.active.growthJourney.to,undefined);
for(const k of ['materials','fieldRecords','arsenal','rockets'])assert.deepEqual(saved[k],loss[k]);
for(const k of ['haul','settlements','stats','clock','seed','runId'])assert.deepEqual(saved.active[k],loss.active[k]);
assert.ok(!db.store.continueBattle(runId,true).ok);
assert.throws(()=>db.store.save(loss.active));
const again=fight(saved,2,{autoplay:true}).s;
assert.equal(again.phase,'lost');assert.ok(!M.canContinue(again));
const win=fight(saved,2,{autoplay:true,onTick:s=>{
  M.rally(s);M.useCargo(s);M.focus(s,'cannon');
  const gun=s.machines.find(m=>m.fire&&!m.dead);
  if(gun&&s.command?.charges&&!s.command.remaining)M.selectLane(s,gun.lane);
}});
assert.equal(win.s.phase,'won');assert.ok(P.valid(win.p));
assert.equal(new Set(win.s.settlements).size,3);
assert.ok(win.s.events.some(e=>e.kind==='boss-halt'));
console.log('Last stand lives',again.lives,win.s.lives);
const memory=storage(2,loss).data;
memory.set(P.key,'original');
const free=await sourceUI({memory,siegeGrowth:true});
assert.ok(!free.controls().some(c=>c.id==='continue-battle'));
assert.ok(free.control('retry'));
let answer,calls=0;
const ui=await sourceUI({memory,siegeGrowth:true,watchRewardedVideo:async()=>{
  calls++;
  if(answer==='error')throw Error('offline');
  if(answer==='completed')ui.refuse(true);
  return answer;
}});
for(answer of ['skipped','unavailable','error','completed']){
  ui.touch('continue-battle');ui.app.dispatch('continue-battle');await flush();
  assert.equal(ui.value().active.phase,'lost');
}
ui.refuse(false);ui.touch('save-retry');await flush();
assert.equal(calls,4);
assert.equal(ui.value().active.continued,true);
ui.hide();ui.show();assert.ok(P.valid(ui.value()));
assert.equal(memory.get(P.key),'original');
console.log('Kingdom goals, free restart, rewarded resume, interrupted writes and storage isolation passed.');

// Exercise the packaged WeChat adapter with a local stub. A preview without
// an ad provider must keep the free retry and omit the paid opportunity.
const dir=await mkdtemp(path.join(tmpdir(),'citadel-awakening-'));
try{
  const config=path.join(dir,'ad.json'),output=path.join(dir,'preview');
  await writeFile(config,JSON.stringify({enabled:true,rewardedVideoAdUnitId:'adunit-testonly'}));
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_WECHAT_OUTPUT:output,KINGDOM_CITADEL_AD_CONFIG:config},stdio:'pipe'});
  const bundle=await readFile(path.join(output,'game.js'),'utf8');
  for(const [w,h] of [[568,320],[667,375],[844,390]]){
    const memory=storage(2,goals).data;memory.set(P.key,'safe');
    let wx=await launchExpedition(bundle,memory,key,w,h);
    for(const label of ['工坊','军械配装','城防成长','王国目标','王国珍藏馆','返回','返回成长','返回工坊'])wx.tap(label);
    assert.deepEqual(wx.errors,[]);
    memory.set(key,JSON.stringify(loss));
    wx=await launchExpedition(bundle,memory,key,w,h);
    assert.ok(!wx.labels().some(t=>t.includes('自选视频')));
    assert.ok(wx.labels().includes('重新守城'));
    let close,ended=false,views=0;
    const createAd=()=>({
      onClose(fn){close=fn;},offClose(){},onError(){},offError(){},async load(){},
      async show(){views++;queueMicrotask(()=>close({isEnded:ended}));}
    });
    wx=await launchExpedition(bundle,memory,key,w,h,()=>false,createAd);
    assert.equal(views,0);
    wx.tap('自选视频 · 恢复12城防');await flush();
    assert.equal(wx.value().active.phase,'lost');
    ended=true;wx.tap('自选视频 · 恢复12城防');await flush();
    assert.equal(views,2);assert.equal(wx.value().active.lives,12);
    assert.ok(wx.value().active.continued);assert.ok(P.valid(wx.value()));
    assert.deepEqual(wx.errors,[]);assert.equal(memory.get(P.key),'safe');
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('WeChat goals and simulated rewarded continuation passed across three sizes.');
