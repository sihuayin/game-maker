import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {M,C,P}=api,{storage,fight,copy,key}=fieldHarness(api);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const tick=(s,n)=>{for(let i=0;i<n;i++)M.advance(s,.02);};
const profiles=new Map();
function earned(id){
  if(!profiles.has(id))profiles.set(id,scene(id));
  return copy(profiles.get(id));
}

for(const id of ['stand8','gold11','guard','stand18']){
  const p=earned(id),s=p.active;
  const memory=storage(2,p).data;
  const ui=await sourceUI({memory,siegeGrowth:true});
  ui.touch('resume');
  if(id==='gold11'){ui.touch('routes');ui.touch('lane:'+s.field.gold.lane);}
  if(id==='stand18')ui.touch('speed');
  ui.step(101);
  if(id.startsWith('stand'))ui.touch('rally');
  ui.hide();
  const q=ui.value(),d=q.active.field.decision;
  assert.ok(P.valid(q));
  assert.ok(Math.abs(q.active.clock-s.clock-.9)<.04,id);
  assert.equal(d.kind,id==='gold11'?'gold':id==='guard'?'guard':'ranks');
  if(id.startsWith('stand')){
    assert.equal(M.decision(q.active),null);
    assert.ok(fight(q,2,{autoplay:true}).s.lives>0);
  }
  const before=copy(d);
  tick(q.active,80);
  assert.deepEqual(q.active.field.decision,before);
  assert.equal(M.decision(q.active),null);
}
console.log('Decision windows survive a pause and cap fast playback.');

for(const [id,school] of [['storm','storm'],['blaze','blaze'],['frost','frost'],['royalAid','royal']]){
  const p=earned(id),s=p.active,db=storage(2,p);
  const passive=copy(s);tick(passive,45);assert.ok(!passive.field.awake);
  assert.ok(M.rally(s));tick(s,1);
  assert.equal(s.field.awake.id,school);
  assert.ok(s.field.awake.count>0);
  if(id==='storm')assert.ok(s.effects.some(f=>f.kind==='arc'&&f.storm));
  if(id==='frost')assert.ok([...s.enemies,...s.machines].some(t=>t.frozen>0));
  if(id==='blaze')assert.ok([...s.enemies,...s.machines].some(t=>t.mark>0)||s.blasts.length);
  if(id==='royalAid')assert.ok(s.events.some(e=>e.kind==='royal-volley'&&e.source==='school'));
  db.store.save(s);
  const resumed=db.reopen().load().active;
  tick(s,105);tick(resumed,105);
  assert.deepEqual(s,resumed);
  assert.equal(s.events.filter(e=>e.kind==='school-awake').length,1);
  s.field.awake.count=99;assert.equal(M.valid(s),false);
}

for(const id of ['charge','repair14']){
  const p=earned(id),s=p.active,repair=id==='repair14';
  if(repair)assert.ok(M.selectRepair(s));
  assert.ok(M.rally(s));
  const run=fight(storage(2,p).store.save(s),2,{autoplay:true,onTick:t=>{
    if(repair&&!t.captures)return;
    if(repair)M.focus(t,'cannon');
    M.rally(t);M.useCargo(t);
  }});
  assert.equal(run.s.phase,'won');
  const badge=repair?'repair':'drum';
  assert.ok(run.p.arsenal.badges.includes(badge));
  if(repair)assert.equal(run.s.field.brace,2);
  const db=storage(2,run.p);
  assert.deepEqual(db.store.save(run.s).arsenal.badges,run.p.arsenal.badges);
  assert.ok(db.store.rematch(run.s).active.badges.includes(badge));
}
// Check the repair and overflow boundaries separately from the full battles above.
for(const [lives,trained,continued,amount] of [[24,false,false,2],[24,true,false,3],[28,true,false,1],[29,false,false,0],[12,false,true,0],[11,true,true,1]]){
  const s=earned('repair14').active;
  if(trained)s.badges=['repair'];
  if(continued)s.continued=true;
  s.lives=lives;
  assert.ok(M.selectRepair(s));
  const cart=s.machines.find(m=>m.id===s.field.repairFocus);
  M.damage(s,cart.parts.find(p=>p.kind==='hull'),1e6,{kind:'blast'});
  assert.equal(s.field.repaired,amount);
  assert.equal(s.lives,lives+amount);
  if(!amount)assert.equal(s.field.brace,trained?3:2);
  assert.ok(M.valid(s));
}
const failed=earned('drum');
M.rally(failed.active);
const loss=fight(failed,2,{autoplay:true});
assert.ok(loss.s.captures.includes('drum')&&!loss.p.arsenal.badges);
assert.equal(loss.s.phase,'lost');
console.log('Four schools, once-only effects and both victory badges passed.');

const grades=[0,0,0,0],soft=[0,0,0,0];
const history=Array.from({length:7},(_,i)=>({level:4+i,grade:0}));
for(let seed=0;seed<20000;seed++){
  grades[C.prizeRank([],11,seed)]++;
  soft[C.prizeRank(history.slice(0,6),11,seed)]++;
}
for(const [i,n] of [.55,.28,.14,.03].entries())assert.ok(Math.abs(grades[i]/20000-n)<.02);
assert.ok(soft[3]>grades[3]*4);
assert.deepEqual(soft.slice(1,3),grades.slice(1,3));
assert.equal(C.prizeRank(history,11,2),3);
assert.equal(C.prizeRank(history,7,2),0);
assert.equal(C.dragonIn(history),1);
console.log('20,000 seed rolls',grades,'seventh capture',soft);

const events=new Set();
for(let seed=1;seed<40&&events.size<3;seed++){
  const db=storage(seed,earned('castle')),q=db.store.launch(4),id=q.active.replayEvent;
  if(events.has(id))continue;
  const run=fight(q,seed,{autoplay:true,onTick:s=>{
    if(s.wave===2&&s.phase==='wave'&&M.canRally(s)&&s.enemies.some(e=>M.withinRange(s,e))){
      const first=s.field.eventAt===undefined;
      M.rally(s);
      if(first){
        events.add(id);
        assert.equal(s.field.eventAt,s.clock);
        if(id==='escort')assert.ok(s.field.eventGuard);
        if(id==='winter')assert.ok(s.enemies.some(e=>e.frozen===2));
        assert.ok(M.valid(s));
      }
    }
  }});
  const store=storage(seed,run.p).store;
  const retry=run.s.phase==='lost'?store.retry(run.s):store.rematch(run.s);
  assert.equal(retry.active.replayEvent,id);
}
assert.deepEqual(events,new Set(Object.keys(C.encounters)));
assert.ok(earned('encore').active.replayEvent);
console.log('Replay event variety and rematch continuity passed.');

for(const [id,action] of [['evolve','bonus-refresh'],['victory','bonus-polish']]){
  const p=earned(id),memory=storage(2,p).data;
  memory.set(P.key,'original');
  const free=await sourceUI({memory,siegeGrowth:true});
  assert.ok(!free.controls().some(c=>c.id===action));
  let result,calls=0;
  const ui=await sourceUI({memory,siegeGrowth:true,watchRewardedVideo:async()=>{
    calls++;
    if(result==='error')throw Error('offline');
    if(result==='completed')ui.refuse(true);
    return result;
  }});
  for(result of ['skipped','unavailable','error','completed']){
    ui.touch(action);ui.app.dispatch(action);await flush();
    assert.deepEqual(ui.value().active.refit,p.active.refit);
    assert.ok(!ui.value().arsenal.polished);
  }
  ui.refuse(false);ui.touch('save-retry');await flush();
  assert.equal(calls,4);
  const after=ui.value(),s=after.active;
  assert.ok(P.valid(after));assert.equal(memory.get(P.key),'original');
  assert.ok(!ui.controls().some(c=>c.id===action));
  const db=storage(2,after);
  if(id==='evolve'){
    assert.ok(s.refit.refreshed);
    assert.equal(new Set([...s.refit.offer,...p.active.refit.offer]).size,6);
    assert.ok(!db.store.refreshOffer(s.runId,true).ok);
    assert.throws(()=>db.store.save(p.active));
    ui.touch('refit:'+s.refit.offer[0]);
    assert.equal(ui.value().active.refit.selected,s.refit.offer[0]);
  }else{
    assert.deepEqual(after.arsenal.prizes,p.arsenal.prizes);
    assert.deepEqual(s.field.seized,p.active.field.seized);
    assert.deepEqual(after.arsenal.polished,[s.level]);
    assert.ok(!db.store.claimBonus(s,s.runId+':bonus',true).ok);
    const run=fight(db.store.rematch(s),2,{onTick:t=>{M.rally(t);M.useCargo(t);}});
    assert.equal(run.s.field.prize,s.field.prize+1);
    assert.ok(run.s.field.polished);
  }
}
console.log('Optional ads, interrupted writes, free path and reward persistence passed.');

const dir=await mkdtemp(path.join(tmpdir(),'citadel-reign-'));
try{
  const config=path.join(dir,'mock.json'),output=path.join(dir,'preview');
  await writeFile(config,JSON.stringify({enabled:true,rewardedVideoAdUnitId:'adunit-testonly'}));
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_WECHAT_OUTPUT:output,KINGDOM_CITADEL_AD_CONFIG:config},stdio:'pipe'});
  const bundle=await readFile(path.join(output,'game.js'),'utf8');
  for(const [w,h] of [[568,320],[667,375],[844,390]]){
    const memory=storage(2,earned('storm')).data;
    memory.set(P.key,'safe');
    const open=provider=>launchExpedition(bundle,memory,key,w,h,()=>false,provider);
    let wx=await open();
    wx.tap('继续战斗');wx.tap('王国齐射');
    for(let n=0;n<42;n++)wx.step();
    assert.ok(wx.labels().some(t=>t.includes('雷霆觉醒')));
    wx.handlers.Hide();
    assert.equal(wx.value().active.field.awake.id,'storm');
    assert.deepEqual(wx.errors,[]);
    for(const [id,label] of [['evolve','自选视频 · 换三张'],['victory','自选视频 · 本关宝箱升阶']]){
      memory.set(key,JSON.stringify(earned(id)));
      wx=await open();
      assert.ok(!wx.labels().some(t=>t.includes('自选视频')));
      let close,ended=false,views=0;
      wx=await open(()=>({
        onClose(fn){close=fn;},offClose(){},onError(){},offError(){},async load(){},
        async show(){views++;queueMicrotask(()=>close({isEnded:ended}));}
      }));
      assert.equal(views,0);
      wx.tap(label);await flush();
      assert.ok(wx.labels().includes(label));
      ended=true;wx.tap(label);await flush();
      assert.equal(views,2);
      assert.ok(id==='evolve'?wx.value().active.refit.refreshed:wx.value().arsenal.polished.includes(19));
      assert.deepEqual(wx.errors,[]);assert.ok(P.valid(wx.value()));
      assert.equal(memory.get(P.key),'safe');
    }
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('WeChat adapter touch, reward stubs and original storage isolation passed at three sizes.');
