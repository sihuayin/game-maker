import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {C,M,P}=api,{storage,copy,key,fight}=fieldHarness(api);
const scenes={};
const part=(m,kind)=>m.parts.find(p=>p.kind===kind&&!p.dead);
const boss=s=>s.machines.find(m=>m.boss==='crown');
const broken=(s,edit)=>{const bad=copy(s);edit(bad);assert.equal(M.valid(bad),false);};
for(const name of ['rider','banner','split','guard','twins','black','rush20','festival']){
  const p=scenes[name]=scene(name),s=p.active;
  assert.equal(s.phase,'wave',name);
  assert.ok(P.valid(p),name);
  const db=storage(2,p),saved=db.reopen().load().active;
  assert.deepEqual(saved,s,name);
  const baseline=C.fieldEncounter(s.level,3,s.seed,s.pattern,false);
  assert.deepEqual(baseline,C.encounter(s.level,3,s.seed,s.pattern));
  assert.ok(!baseline.queue.some(q=>q.squad||q.bond||q.boss));
  assert.equal(C.fieldEncounter(s.level,3,s.seed,s.pattern,true).queue.length,baseline.queue.length);
}

// Actual streak, one grant per threshold even if the streak expires and starts over.
const party=scenes.festival.active;
assert.equal(party.field.chainRank,50);
assert.ok(party.effects.some(f=>f.kind==='royal'&&f.source==='festival'));
assert.ok(party.field.frenzy>party.clock);
broken(party,s=>s.field.chainRank=49);
broken(party,s=>s.field.gifts={gear:1e7});
broken(party,s=>delete s.field.chainRank);
const test=copy(scene('power').active);
assert.ok(M.begin(test,{...scene('power'),active:test}));
test.phase='wave';
function streak(s){
  const lane=s.lanes[0],d=C.entryDistance(M.route(s,lane),150);
  for(let i=0;i<50;i++){
    M.spawn(s,{lane,d,hp:1});
    M.damage(s,s.enemies.at(-1),10,{kind:'blast'});
  }
}
const bag=copy(test.haul),old=copy(test);
streak(test);
const grants=s=>s.events.filter(e=>e.kind==='chain-reward'&&e.wave===s.wave).map(e=>e.count);
assert.deepEqual(grants(test),[10,20,35,50]);
assert.deepEqual(test.haul,bag);
assert.equal(Object.keys(test.field.gifts).length,1);
const repeat=copy(test);
repeat.clock+=2;streak(repeat);
assert.deepEqual(grants(repeat),[10,20,35,50]);
delete old.field.chainRank;streak(old);
assert.deepEqual(grants(old),[]);
assert.equal(old.field.gifts,undefined);
const next=copy(scene('power'));
assert.ok(M.begin(next.active,next));
assert.equal(next.active.field.chainRank,0);
assert.equal(next.active.field.gifts,undefined);

for(const role of ['banner','rider','guard']){
  const s=copy(scenes[role].active),e=s.enemies.find(o=>o.squad===role&&M.withinRange(s,o));
  assert.ok(e);
  broken(s,b=>b.enemies.find(o=>o.id===e.id).squad='split');
  if(role==='guard'){
    const cart=s.machines.find(m=>M.guardNear(s,m));
    assert.ok(cart);
    const target=part(cart,'hull'),before=target.hp;
    M.damage(s,target,500,{kind:'blast'});
    const during=target.hp;
    for(const guard of s.enemies.filter(e=>e.squad==='guard'))guard.frozen=1;
    M.damage(s,target,500,{kind:'blast'});
    assert.ok(before-during<during-target.hp);
  }else{
    M.spawn(s,{lane:e.lane,d:e.d,hp:500});
    const ally=s.enemies.at(-1);
    M.damage(s,e,1e6,{kind:'blast'});
    assert.ok(s.events.some(o=>o.kind==='squad-down'&&o.role===role));
    if(role==='banner')assert.equal(ally.frozen,1);
    else assert.ok(s.events.some(o=>o.kind==='field-gift'&&o.source==='rider'));
  }
}
for(const cut of [true,false]){
  const s=copy(scenes.split.active),cart=s.machines.find(m=>m.squad==='split');
  const before=s.stats.reinforcements;
  if(cut)M.damage(s,part(cart,'horn'),1e6,{kind:'blast'});
  M.damage(s,part(cart,'hull'),1e6,{kind:'blast'});
  assert.equal(s.stats.reinforcements-before,cut?0:3);
}

for(const bond of ['red','blue']){
  const s=copy(scenes.twins.active),m=s.machines.find(o=>o.bond===bond),ally=s.machines.find(o=>o.bond&&o!==m);
  broken(s,b=>b.machines.find(o=>o.id===m.id).bond=ally.bond);
  assert.equal(M.twinAid(s,ally),bond);
  m.frozen=.2;assert.ok(!M.twinAid(s,ally));
  m.frozen=0;M.damage(s,part(m,'cannon'),1e6,{kind:'blast'});
  assert.ok(!M.twinAid(s,ally));
  assert.ok(s.events.some(e=>e.kind==='boss-unlink'&&e.id===m.id));
  assert.ok(M.valid(s));
}
const armor=scenes.black.active,rush=scenes.rush20.active;
assert.equal(boss(armor).stageName,'armor');
assert.equal(boss(armor).spawnArmed,false);
assert.ok(rush.events.some(e=>e.kind==='boss-camp'));
assert.equal(boss(rush).stageName,'rush');
assert.equal(boss(rush).rush.phase,'windup');
assert.equal(boss(rush).spawnArmed,false);
assert.ok(!part(boss(rush),'horn'));
broken(rush,s=>boss(s).stageName='camp');
broken(rush,s=>boss(s).parts.pop());
const won=fight(scenes.rush20,2,{autoplay:true}).s;
assert.equal(won.phase,'won');
assert.ok(won.events.some(e=>e.kind==='boss-halt'));
assert.ok(won.events.some(e=>e.kind==='flagship-fall'));
assert.equal(fight(scenes.black,2,{autoplay:true}).s.phase,'lost');

const dir=await mkdtemp(path.join(tmpdir(),'citadel-warriors-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [width,height] of [[568,320],[667,375],[844,390]]){
    for(const [name,text] of [['twins','蓝兽'],['black','重盾推进'],['rush20','冲锋'],['festival','皇家庆典']]){
      const memory=storage(2,scenes[name]).data;
      memory.set(P.key,'untouched');
      const wx=await launchExpedition(bundle,memory,key,width,height);
      wx.tap('继续战斗');wx.step();
      assert.ok(wx.labels().some(t=>t.includes(text)),name+' '+width+' '+wx.labels());
      wx.handlers.Hide();
      assert.ok(P.valid(wx.value()));
      assert.deepEqual(wx.errors,[]);
      assert.equal(memory.get(P.key),'untouched');
    }
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Streak rewards, four escorts, both twin bonds, crown transitions and WeChat resume passed.');
