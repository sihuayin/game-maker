import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {C,M,P}=api,{copy,storage,fight,key}=fieldHarness(api);
const tick=(s,n)=>{for(let i=0;i<n;i++)M.advance(s,.02);};
const pick=scene('evolutionPick'),fury=scene('fury'),aid=scene('aid');
const offer=C.blueprintOffer(pick.active.level,pick.active.seed);
assert.equal(pick.active.blueprint,null);
assert.equal(new Set(offer).size,3);
const seen=new Set(),aids=new Set();
for(let seed=0;seed<100;seed++){
  const choices=C.blueprintOffer(9,seed);
  assert.equal(new Set(choices).size,3);
  for(const id of choices)seen.add(id);
  for(const i of [4,7,9,10,12,14,16,17,19])assert.equal(C.campaignAid(i,seed),undefined);
  aids.add(C.campaignAid(6,seed));
}
assert.deepEqual(seen,new Set(Object.keys(C.blueprints)));
assert.deepEqual(aids,new Set([undefined,...Object.keys(C.encounters)]));
for(const id of [...offer,'stock']){
  const db=storage(2,pick);
  assert.ok(!db.store.chooseBlueprint(pick.active,'bogus').ok);
  const chosen=db.store.chooseBlueprint(pick.active,id);
  assert.ok(chosen.ok);
  assert.ok(!db.store.chooseBlueprint(pick.active,offer[1]).ok);
  const p=db.reopen().load(),s=p.active;
  assert.equal(s.blueprint,id);
  assert.deepEqual(p.rockets,pick.rockets);
  assert.deepEqual(p.arsenal,pick.arsenal);
  assert.ok(M.begin(s,p));
  for(let i=0;i<3600&&s.phase!=='lost'&&!(s.field.cycles>=5);i++)tick(s,1);
  assert.ok(M.valid(s));
  const shots=s.events.filter(e=>e.kind==='blueprint-fired');
  if(id==='stock')assert.equal(shots.length,0);
  else assert.deepEqual(shots.map(e=>e.cycle),[1,5]);
}
console.log('Offers, stock alternative, firing cadence and saved choices passed.');
{
  const s=copy(fury.active);
  assert.ok(M.furyReady(s)&&M.canRally(s));
  const ammo=s.rockets.ammo;
  assert.ok(M.rally(s)&&M.raging(s));
  assert.equal(s.rockets.ammo,ammo);
  assert.equal(s.morale.until-s.field.fury.at,6);
  assert.ok(!M.rally(s));
  tick(s,55);
  assert.equal(s.field.fury.salvos,1);
  const resumed=M.restore(s);
  tick(s,250);tick(resumed,250);
  assert.deepEqual(resumed,s);
  assert.ok(!M.raging(s)&&!M.furyReady(s));
  assert.ok(s.field.fury.kills>0);
  assert.equal(s.field.fury.salvos,3);
  assert.ok(M.valid(s));
  s.field.fury.salvos++;
  assert.ok(!M.valid(s));
}
{
  const s=copy(aid.active);
  assert.equal(s.aid,'winter');
  assert.ok(!s.replayEvent&&!s.field.eventAt);
  assert.ok(M.rally(s));
  assert.ok(s.aidUsed&&s.field.eventAt===s.clock);
  assert.ok([...s.enemies,...s.machines].some(t=>t.frozen===2));
  const db=storage(2,aid);
  db.store.save(s);
  const again=db.reopen().load().active;
  assert.equal(again.field.eventAt,s.clock);
  again.aid='festival';
  assert.ok(!M.valid(again));
}
console.log('Six-second burst, three volleys, save/resume and first-clear aid passed.');
{
  const loss=scene('loss'),db=storage(2,loss);
  const saved=db.store.continueBattle(loss.active.runId,true).profile;
  const win=fight(saved,2,{autoplay:true,onTick:s=>{
    M.rally(s);M.useCargo(s);M.focus(s,'cannon');
    const gun=s.machines.find(m=>m.fire&&!m.dead);
    if(gun&&s.command?.charges&&!s.command.remaining)M.selectLane(s,gun.lane);
  }});
  assert.equal(win.s.phase,'won');
  const end=storage(2,win.p);
  const ui=await sourceUI({memory:end.data,siegeGrowth:true,watchRewardedVideo:async()=> 'completed'});
  assert.ok(!ui.controls().some(c=>c.id.startsWith('bonus')));
  for(const kind of ['materials','part','polish'])assert.ok(!end.store.claimBonus(win.s,win.s.runId+':bonus',true,kind).ok);
}
for(const [width,height] of [[568,320],[667,375],[844,390]]){
  const db=storage(2,pick),ui=await sourceUI({memory:db.data,width,height,siegeGrowth:true});
  const id='blueprint:'+offer[0];
  assert.match(ui.summary(),/末波进化/);
  assert.ok(ui.control(id).h>=44&&ui.control(id).w>=44);
  ui.touch(id,{dx:45});ui.touch(id,{cancel:true});
  assert.equal(ui.value().active.blueprint,null);
  ui.touch('refit-back');ui.touch('begin');
  ui.touch(id);
  assert.equal(ui.value().active.blueprint,offer[0]);
  ui.touch('begin');ui.step(3);ui.hide();
  assert.equal(ui.value().active.wave,3);assert.ok(P.valid(ui.value()));
}
const dir=await mkdtemp(path.join(tmpdir(),'citadel-fury-'));
try{
  const output=path.join(dir,'preview');
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_WECHAT_OUTPUT:output,KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(output,'game.js'),'utf8');
  for(const [w,h] of [[568,320],[667,375],[844,390]]){
    const memory=storage(2,pick).data;
    memory.set(P.key,'unchanged');
    const open=()=>launchExpedition(bundle,memory,key,w,h);
    const ui=await open();
    ui.tap(C.blueprints[offer[0]].name);ui.handlers.Hide();
    assert.equal(ui.value().active.blueprint,offer[0]);
    memory.set(key,JSON.stringify(fury));
    const wx=await open();
    wx.tap('继续战斗');wx.tap('皇家齐射');
    for(let n=0;n<30;n++)wx.step();
    assert.ok(wx.labels().includes('王城暴走'));
    wx.handlers.Hide();
    assert.ok(wx.value().active.field.fury.salvos>0);
    assert.ok(P.valid(wx.value()));
    assert.deepEqual([...wx.errors,...ui.errors],[]);
    assert.equal(memory.get(P.key),'unchanged');
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Touch, cancelled drags, ad limits and three simulated WeChat sizes passed.');
