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
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const forge=scene('forge'),final=scene('challenges');
assert.deepEqual(forge.arsenal.forge,{cannon:1,shield:2,horn:1});
assert.equal(forge.active.forgeReward,'horn');
assert.ok(!C.dragonKeep(forge)&&C.dragonKeep(final));
assert.equal(P.collection(final).formName,'龙翼王城');
assert.equal(final.active.dragonReward,true);
assert.equal(final.active.field.seized.rank,2,'battle uses pre-victory rank');
assert.throws(()=>storage(2,forge).store.trial('elite'));
const malformed=copy(final);
malformed.arsenal.forge.shield=4;
assert.ok(!P.valid(malformed));
assert.ok(!P.valid({...final,trialBests:{elite:4}}));
const old=copy(final);
for(const k of ['forge','dragonKeep','dragonReward','forgeReward'])delete old.active[k];
delete old.active.field.seized.rank;
delete old.arsenal.forge;
assert.equal(P.collection(old).formName,'加冕王城');
assert.equal(storage(2,old).store.save(old.active).arsenal.forge,undefined);
assert.deepEqual(storage(2,final).store.save(final.active).arsenal.forge,final.arsenal.forge);

const gains=new Set();
const opening=fight(scene('session'),2,{onTick:s=>{
  for(const f of s.effects)if(f.kind.endsWith('-gain')){
    assert.ok(f.amount>0);gains.add(f.kind);
  }
}});
assert.deepEqual(gains,new Set(['material-gain','morale-gain']));
const db=storage(2,opening.p);
assert.equal(db.store.save(opening.s).materials,opening.p.materials);
for(const id of ['stand8','stand13','stand18']){
  const p=scene(id),s=p.active;
  assert.equal(M.rankCount(s),3);
  assert.ok(s.field.rankArmor&&M.canRally(s));
  const unattended=copy(s),timed=copy(s);
  for(const run of [unattended,timed]){
    for(let n=0;n<5000&&M.live.includes(run.phase);n++){
      if(run===timed&&!run.morale.uses&&M.rankCount(run)>=6)M.rally(run);
      M.advance(run,.02);
    }
  }
  assert.equal(unattended.phase,'lost');
  assert.equal(timed.phase,'won');
  assert.equal(timed.morale.uses,1);
  if(id==='stand18')assert.ok(timed.stats.bestCombo>=100);
  const early=copy(s);
  early.enemies.splice(early.enemies.findIndex(e=>e.elite&&M.withinRange(early,e)),1);
  assert.equal(M.rankCount(early),2);
  assert.ok(M.rally(early)&&early.field.rankArmor);
  assert.ok(M.rally(s)&&!s.field.rankArmor);
  const t=storage(2,p).reopen().load();
  assert.equal(t.active.field.brokenAt,s.clock);
  assert.ok(!M.rally(t.active));
}
function direct(s){
  if(s.phase!=='wave')return;
  if(s.command?.charges&&!s.command.remaining){
    const kind=[9,12].includes(s.level)?'horn':'cannon';
    const t=M.activeParts(s).find(({p})=>p.kind===kind&&M.withinRange(s,p));
    if(t){M.focus(s,kind);M.selectLane(s,t.m.lane);}
  }
  if(s.field.rankArmor?M.rankCount(s)>=6:s.command?.remaining>0)M.rally(s);
}
{
  const {store}=storage(2,final);
  assert.throws(()=>store.trial('elite',false,'unknown'));
  const p=store.trial('elite',false,'swarm');
  assert.equal(p.active.loadout.item,'bomb');
  assert.equal(store.leaveTrial().item,final.item);
  const waiting=store.trial('elite');
  assert.equal(fight(waiting,2,{autoplay:true}).s.phase,'lost');
}
{
  const {store}=storage(2,final);
  const live=store.launch(7);
  assert.ok(M.begin(live.active,live));
  for(let n=0;n<300;n++)M.advance(live.active,.02);
  const paused=store.save(live.active);
  store.trial('endless');
  assert.deepEqual(store.leaveTrial().active,paused.active);
}
let wings=0;
for(const mode of ['elite','boss','endless']){
  const origin=storage(2,final);
  let store=origin.store,prev;
  const count=mode==='endless'?3:C.trials[mode].stages.length;
  for(let n=1;n<=count;n++){
    const p=store.trial(mode,n>1);
    let s=p.active;
    assert.equal(s.lives,mode==='endless'&&prev?Math.min(30,prev.lives+3):30);
    assert.equal(s.morale.points,s.morale.cost);
    assert.equal(s.level,C.trialLevel(mode,n));
    assert.throws(()=>store.trial(mode,true));
    for(let i=0;i<10000&&M.live.includes(s.phase);i++){
      direct(s);M.advance(s,.02);
      if(i===200){
        store.save(s);
        store=origin.reopen();
        const restored=store.load();
        assert.deepEqual(restored.active,copy(s));
        s=restored.active;
      }
    }
    assert.equal(s.phase,'won',mode+' '+n);
    if(s.field.seized?.wingStrike)wings++;
    const end=store.save(s);
    assert.equal(end.trialBests[mode],n);
    assert.equal(store.save(s).trialBests[mode],n);
    assert.ok(!store.claimBonus(s,s.runId+':bonus',true).ok);
    prev=s;
  }
  if(mode!=='endless')assert.throws(()=>store.trial(mode,true));
  const main=store.leaveTrial();
  for(const k of ['active','materials','fieldRecords','arsenal','rockets','bestLives','bonusClaims'])assert.deepEqual(main[k],final[k]);
  assert.equal(main.trialReturn,undefined);
  assert.throws(()=>store.save(prev));
}
assert.ok(wings>0);
assert.equal(C.trialLevel('endless',9),C.trialLevel('endless',1));
{
  const saved=storage(2,forge);
  let result,asked=0;
  const ui=await sourceUI({memory:saved.data,siegeGrowth:true,watchRewardedVideo:async()=>{
    asked++;
    if(result==='error')throw Error('视频不可用');
    if(result==='completed')ui.refuse(true);
    return result;
  }});
  assert.equal(asked,0);
  for(result of ['skipped','unavailable','error','completed']){
    ui.touch('bonus-part');await flush();
    assert.equal(ui.value().arsenal.forge.horn,1);
  }
  ui.refuse(false);ui.touch('save-retry');await flush();
  assert.equal(asked,4);
  assert.equal(ui.value().arsenal.forge.horn,2);
  assert.equal(ui.value().materials,forge.materials);
  assert.ok(!ui.controls().some(c=>c.id.startsWith('bonus')));
  const store=saved.reopen(),s=store.load().active;
  for(const kind of ['materials','part'])assert.equal(store.claimBonus(s,s.runId+':bonus',true,kind).ok,false);
  const other=storage(2,forge).store;
  const cash=other.claimBonus(forge.active,forge.active.runId+':bonus',true);
  assert.ok(cash.ok);
  assert.equal(cash.profile.arsenal.forge.horn,1);
  assert.ok(!other.claimBonus(forge.active,forge.active.runId+':bonus',true,'part').ok);
  const capped=storage(2,final);
  assert.ok(!capped.store.claimBonus(final.active,final.active.runId+':bonus',true,'part').ok);
}
const dir=await mkdtemp(path.join(tmpdir(),'citadel-dragon-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [w,h] of [[568,320],[667,375],[844,390]]){
    const memory=storage(2,final).data;
    memory.set(P.key,'unchanged');
    const open=()=>launchExpedition(bundle,memory,key,w,h);
    let wx=await open();
    wx.tap('王国珍藏馆');wx.tap('部件图鉴');
    assert.ok(wx.labels().some(t=>t.includes('龙翼王城')));
    wx.tap('返回');wx.tap('返回');wx.tap('远征战绩');wx.tap('通关挑战');
    wx.tap('沿用当前配装');wx.tap('迎战首领');
    for(let n=0;n<160;n++)wx.step();
    wx.handlers.Hide();
    const prior=wx.value();
    assert.equal(prior.active.trial.mode,'boss');assert.equal(prior.active.trial.kit,'siege');assert.ok(P.valid(prior));
    assert.deepEqual(wx.errors,[]);
    wx=await open();wx.tap('继续战斗');wx.step();wx.step();wx.tap('暂停');wx.tap('结束挑战并退出');
    assert.deepEqual(wx.value().active,prior.trialReturn);
    assert.equal(memory.get(P.key),'unchanged');
    assert.deepEqual(wx.errors,[]);
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Ranks, pickups, forge, wings, trials, save isolation, ad outcomes and landscape WeChat touches passed.');
