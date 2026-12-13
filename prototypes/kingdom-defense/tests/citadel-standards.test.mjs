import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const read=file=>readFile(new URL('../'+file,import.meta.url),'utf8');
const files=await Promise.all(['config','model','progress'].map(f=>read('citadel/'+f+'.js')));
const api=vm.compileFunction(files.join('\n;\n')+'\nreturn {C:CitadelConfig,M:CitadelModel,P:CitadelProgress}')();
const {C,M,P}=api,{storage,fight,copy,key}=fieldHarness(api);
// Use the trial's real sequence of battles rather than granting flags in fixtures.
const trial=(await read('expedition-finish-trial.html')).split('<script>').at(-1).split('</script>')[0];
const run=vm.compileFunction(trial+'\nreturn trialProfile;',[
  'location','document','window','Image','innerWidth','innerHeight','CitadelApp','CitadelConfig','CitadelModel','CitadelProgress']);
function scene(id){
  const el=()=>({style:{},replaceChildren(){},append(){}});
  return run(new URL('http://localhost/?field=1&scene='+id),{getElementById:el,createTextNode:el,createElement:el},{},class{},568,320,{start(){}},C,M,P);
}
const start=scene('session'),rally=scene('rally'),earned=scene('standards'),final=scene('victory');
assert.deepEqual([start,rally,earned,final].map(p=>P.collection(p).count),[0,5,15,20]);
assert.deepEqual([start,rally,earned,final].map(C.keepTier),[0,1,3,4]);
assert.equal(P.collection(final).name,'加冕王城');
assert.deepEqual(P.collection(earned).owned,['snow','sun','oak']);
assert.equal(P.collection(earned).raised,undefined);
const old=copy(earned);
delete old.arsenal.standards;
const restored=storage(2,old).reopen().load();
assert.deepEqual(P.collection(restored).owned,[]);
assert.equal(P.collection(restored).stars,P.collection(earned).stars);
assert.equal(C.keepTier(restored),3);
for(const flags of [['snow','snow'],['unknown'],[null]]){
  const p=copy(earned);p.arsenal.standards=flags;assert.ok(!P.valid(p));
}
const wrongMode=copy(earned);delete wrongMode.fieldRecords;assert.ok(!P.valid(wrongMode));
const locked=storage(2,start);
assert.ok(!locked.store.raiseStandard(start.active,'snow').ok);
const bad=copy(start);bad.arsenal.raised=bad.active.standard='snow';assert.ok(!P.valid(bad));
const db=storage(2,earned);
db.block(true);
assert.throws(()=>db.store.raiseStandard(earned.active,'sun'),/保存失败/);
assert.equal(db.reopen().load().active.standard,undefined);
db.block(false);
const equipped=db.store.raiseStandard(earned.active,'sun').profile;
assert.equal(db.reopen().load().active.standard,'sun');
assert.equal(db.store.raiseStandard(equipped.active,null).profile.active.standard,undefined);

const idle=fight(rally,2,{autoplay:true});
const burst=fight(rally,2,{autoplay:true,onTick:s=>{if(!s.morale.uses)M.rally(s);}});
assert.equal(idle.s.phase,'won');
assert.equal(idle.s.standardReward,undefined);
assert.equal(burst.s.phase,'won');
assert.ok(burst.s.morale.best>=20);
assert.equal(burst.s.standardReward,'snow');
assert.ok(!P.flagChallenge({...burst.s,morale:{kills:30,best:19}}).met);
const saved=storage(2,burst.p);
saved.store.save(burst.s);saved.store.save(burst.s);
const replay=saved.reopen().load();
assert.deepEqual(P.collection(replay).owned,['snow']);
assert.equal(P.collection(replay).count,6);
assert.equal(replay.arsenal.journal.filter(v=>v.includes('霜羽旗')).length,1);
for(const [cutSupply,reinforcements,met] of [[true,3,true],[false,0,false],[true,4,false]]){
  assert.equal(P.flagChallenge({level:9,field:{cutSupply},stats:{reinforcements}}).met,met);
}
for(const lanes of [['n'],['n','s']]){
  assert.equal(P.flagChallenge({level:14,field:{disarmedBatteries:lanes},stats:{}}).met,lanes.length===2);
}

// Isolate each effect from other equipment, with a live target inside and outside range.
function field(id){
  const {store}=storage(2,earned);
  const p=store.raiseStandard(earned.active,id).profile,s=p.active;
  assert.ok(M.begin(s,p));
  s.phase='wave';s.queue=[];s.morale.points=s.morale.cost;
  const lane=s.lanes[0],r=M.route(s,lane),d=C.entryDistance(r,180);
  M.spawn(s,{lane,hp:10000,d});M.spawn(s,{lane,hp:10000,d:0});
  assert.ok(M.withinRange(s,s.enemies[0])&&!M.withinRange(s,s.enemies[1]));
  return {s,lane,r,d,store};
}
{
  const {s,lane,d,store}=field('snow');
  M.makeMachine(s,{lane,d,hp:10000,shield:1000,horn:0});
  assert.ok(M.rally(s));
  assert.equal(s.enemies[0].frozen,.8);
  assert.equal(s.enemies[1].frozen,undefined);
  assert.equal(s.machines[0].frozen,undefined);
  assert.equal(store.save(s).active.enemies[0].frozen,.8);
  assert.ok(!store.raiseStandard(s,'sun').ok);
}
for(const id of ['sun',null]){
  const {s,lane,d}=field(id);
  M.makeMachine(s,{lane,d,hp:10000,shield:1000,horn:1000,fire:4});
  const hit=t=>{const before=t.hp;M.damage(s,t,100,{kind:'blast'});return before-t.hp;};
  const [hull,...parts]=s.machines[0].parts;
  assert.equal(hit(parts[0]),100);
  assert.ok(M.rally(s));
  assert.equal(hit(s.enemies[0]),100);
  assert.equal(hit(hull),100);
  for(const part of parts)assert.equal(hit(part),id==='sun'?135:100);
}
{
  const {s,lane,r,store}=field('oak');
  M.spawn(s,{lane,hp:1000,d:r.length-46});
  assert.ok(M.rally(s));M.advance(s,.02);
  assert.equal(s.lives,29);
  assert.equal(store.save(s).active.morale.guarding,true);
  const impact=state=>{M.makeMachine(state,{lane,d:C.entryDistance(r,70),hp:10000,shield:0,horn:0,impact:10});M.advance(state,.02);};
  impact(s);assert.equal(s.lives,27);
  const resumed=store.save(s).active;
  assert.equal(resumed.morale.guarding,undefined);
  impact(resumed);assert.equal(resumed.lives,17);
  assert.equal(resumed.losses[lane].vehicle,12);
}

const sizes=[[568,320],[667,375]];
for(const [width,height] of sizes){
  const memory=storage(2,earned).data;memory.set(P.key,'untouched');
  const ui=await sourceUI({width,height,siegeGrowth:true,memory});
  ui.touch('shop');ui.touch('flags');
  const buttons=ui.controls();
  for(const a of buttons){
    assert.ok(a.w>=44&&a.h>=44&&a.x>=0&&a.y>=32&&a.x+a.w<=width&&a.y+a.h<=height-4);
    for(const b of buttons)if(a!==b)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
  }
  for(const id of ['snow','sun','oak']){
    ui.touch('flag:'+id);assert.equal(ui.value().active.standard,id);
  }
  ui.touch('flags-back');ui.touch('shop-close');ui.touch('begin');
  ui.touch('levels');ui.touch('flags');
  assert.throws(()=>ui.control('flag:sun'),/unavailable/);
  assert.equal(memory.get(P.key),'untouched');
}
const result=await sourceUI({siegeGrowth:true,memory:storage(2,rally).data});
result.touch('resume');result.touch('rally');result.step(1300);
result.touch('flags');result.touch('flag:snow');result.touch('flags-back');result.touch('next');
assert.equal(result.value().active.level,6);
assert.equal(result.value().active.standard,'snow');

const dir=await mkdtemp(path.join(tmpdir(),'citadel-standards-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [w,h] of sizes){
    const memory=storage(2,earned).data;memory.set(P.key,'untouched');
    const launch=()=>launchExpedition(bundle,memory,key,w,h);
    const game=await launch();
    game.tap('工坊');game.tap('战旗收藏');game.tap('装备坚城旗');game.handlers.Hide();
    assert.deepEqual(game.errors,[]);
    const again=await launch();
    assert.equal(again.value().active.standard,'oak');
    again.tap('工坊');again.tap('战旗收藏');again.tap('卸下坚城旗');
    assert.equal(again.value().active.standard,undefined);
    assert.equal(memory.get(P.key),'untouched');assert.deepEqual(again.errors,[]);
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Earned standards, keep tiers, legacy saves, effects, rewards and WeChat touch passed.');
