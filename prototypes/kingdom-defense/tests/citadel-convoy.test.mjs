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
const start=scene('gold'),victory=scene('goldwin'),prize=victory.active.field.gold.prize;
for(const [i,id] of [[3,'gold'],[10,'gold11'],[16,'gold17']]){
  const p=i===3?start:scene(id),s=copy(p.active),g=s.field.gold;
  assert.equal(s.level,i);
  assert.equal(g.state,'open');
  assert.equal(g.left,C.goldConvoys[i]);
  assert.ok(M.battleIntel(s).find(r=>r.lane===g.lane).facts.some(f=>f.kind==='gold'));
  const idle=fight(p,2,{autoplay:true});
  assert.equal(idle.s.field.gold.state,'missed');
  assert.equal(idle.p.arsenal.goldClaims,undefined);

  if(i===16){
    const gap=copy(s);
    for(let tick=0;tick<25;tick++)M.advance(gap,.02);
    assert.ok(!M.threats(gap).some(t=>t.lane===g.lane));
    assert.ok(M.selectLane(gap,g.lane));
    M.advance(gap,.02);
    assert.equal(gap.command.lane,g.lane);
    assert.equal(gap.field.gold.state,'marked');
    assert.equal(gap.command.charges,1);
    assert.equal(M.targets(gap,g.lane).length,0);
  }
  const db=storage(2,p);
  assert.ok(M.selectLane(s,g.lane));
  assert.equal(g.state,'marked');
  if(i>3){
    assert.equal(s.command.charges,1);
    const lost=fight(db.store.save(s),2,{autoplay:true});
    assert.equal(lost.s.phase,'lost');
    assert.ok(lost.s.field.gold.prize);
    assert.equal(lost.p.arsenal.goldClaims,undefined);
    const retry=storage(2,lost.p).store.retry(lost.s);
    assert.equal(retry.active.seed,s.seed);
    assert.equal(C.goldPrize(i,s.haul,retry.active.seed),lost.s.field.gold.prize);
    assert.ok(M.rally(s));
    // The west order commits defenders to the convoy. Save the ice for
    // the arriving flank on map 11, or freeze the escorts on map 17.
    if(i===10){
      const greedy=fight(storage(2,p).store.save(s),2,{autoplay:true});
      assert.equal(greedy.s.field.gold.state,'caught');
      assert.equal(greedy.s.phase,'lost');
      assert.equal(greedy.p.arsenal.goldClaims,undefined);
      for(let n=0;n<75;n++)M.advance(s,.02);
    }
    assert.ok(M.useCargo(s));
  }
  for(let n=0;n<10;n++)M.advance(s,.02);
  db.store.save(s);
  const resumed=db.reopen().load();
  assert.deepEqual(resumed.active.field.gold,g);
  const won=fight(resumed,2,{autoplay:true,onTick:s=>{
    if(i!==16||!s.command.charges||s.command.remaining)return;
    const horn=M.activeParts(s).find(({p})=>p.kind==='horn'&&M.withinRange(s,p));
    if(horn){M.focus(s,'horn');M.selectLane(s,horn.m.lane);}
  }});
  assert.equal(won.s.phase,'won');
  assert.ok(C.rareCargo.includes(won.s.field.gold.prize));
  assert.ok(![s.haul.drop,s.haul.reserve].includes(won.s.field.gold.prize));
  assert.deepEqual(won.p.arsenal.goldClaims,[i]);
  assert.equal(won.p.arsenal.reserve,p.arsenal.reserve);
  console.log('convoy',i+1,'lives',won.s.lives,'prize',won.s.field.gold.prize);
}

// Deadline expires even when the cart is frozen. It remains a real threat.
const slow=copy(start.active);
M.selectLane(slow,slow.field.gold.lane);
slow.field.gold.left=.01;
slow.machines.find(m=>m.gold).frozen=1;
M.advance(slow,.02);
assert.equal(slow.field.gold.state,'missed');
assert.equal(slow.machines.find(m=>m.gold).dead,false);
assert.ok(M.valid(slow));
for(const change of [s=>s.field.gold.left=9,s=>s.field.gold.prize='seal',s=>delete s.field.gold,
  s=>s.machines.find(m=>m.gold).gold=false,s=>s.field.gold.state='caught']){
  const bad=copy(start.active);change(bad);assert.equal(M.valid(bad),false);
}
assert.deepEqual(new Set(Array.from({length:64},(_,seed)=>C.goldPrize(3,start.active.haul,seed))),new Set(C.rareCargo));
for(const drop of C.rareCargo){
  const others=C.rareCargo.filter(id=>id!==drop);
  assert.equal(C.goldPrize(16,{drop,reserve:others[0]},2),others[1]);
}
const old=copy(start.active);
delete old.field.gold;delete old.machines.find(m=>m.gold).gold;
assert.ok(M.valid(old));
const bad=copy(victory);bad.arsenal.goldClaims.push(3);
assert.equal(P.valid(bad),false);
const db=storage(2,victory),s=victory.active;
assert.equal(db.store.swapReserve(s,'bogus').ok,false);
for(const id of [prize,s.haul.drop,s.haul.reserve,prize]){
  assert.equal(db.store.swapReserve(s,id).profile.arsenal.reserve,id);
  assert.equal(db.reopen().load().arsenal.reserve,id);
}
const saved=db.store.save(s);
assert.equal(saved.arsenal.reserve,prize);
assert.equal(saved.arsenal.journal.filter(t=>t.includes('截获金车')).length,1);
const next=db.store.launch(4);
assert.ok(M.begin(next.active,next));
assert.equal(next.active.haul.reserve,prize);
const rematch=fight(storage(2,victory).store.rematch(s),2,{autoplay:true});
assert.equal(rematch.s.field.gold,undefined);
assert.deepEqual(rematch.p.arsenal.goldClaims,[3]);

// A consumed local item can never be reselected after a successful interception.
const spent=copy(start.active);
M.selectLane(spent,spent.field.gold.lane);M.rally(spent);
for(let i=0;i<500&&!spent.haul.used;i++){M.advance(spent,.02);M.useCargo(spent);}
assert.equal(spent.haul.used,spent.haul.drop);
const after=fight(storage(2,start).store.save(spent),2,{autoplay:true});
assert.equal(after.s.phase,'won');
assert.ok(after.s.field.gold.prize);
assert.equal(storage(2,after.p).store.swapReserve(after.s,spent.haul.drop).ok,false);

const dir=await mkdtemp(path.join(tmpdir(),'citadel-gold-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [width,height] of [[568,320],[667,375]]){
    const memory=storage(2,start).data;memory.set(P.key,'untouched');
    const ui=await sourceUI({memory,width,height,siegeGrowth:true});
    assert.match(ui.summary(),/夺金箱/);
    ui.touch('resume');
    if(width===568){
      const edge=ui.control('lane:west');assert.ok(edge.w>=44&&edge.h>=44);
      ui.touch(edge.id,{dx:-20});
      assert.equal(ui.value().active.field.gold.state,'open');
      ui.touch(edge.id);
    }else{ui.touch('routes');ui.touch('lane:west');}
    assert.equal(ui.value().active.field.gold.state,'marked');
    ui.step(200);ui.hide();
    assert.equal(ui.value().active.field.gold.prize,prize);
    memory.set(key,JSON.stringify(victory));
    const wx=await launchExpedition(bundle,memory,key,width,height);
    wx.tap('金箱 · 选战利品');wx.tap(C.cargo[prize].name);wx.tap('返回');
    wx.handlers.Hide();
    assert.equal(wx.value().arsenal.reserve,prize);
    assert.equal(memory.get(P.key),'untouched');
    assert.deepEqual(wx.errors,[]);
  }
  for(const [i,id] of ['castle','towers','palace','victory'].entries()){
    const p=scene(id);
    assert.equal(C.keepTier(p),i+1);
    const ui=await sourceUI({memory:storage(2,p).data,siegeGrowth:true});
    for(const label of C.keeps.slice(i,i+2))assert.ok(ui.draws().some(d=>d.t===label));
    assert.ok(ui.control(i<3?'next':'campaign').h>=44);
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Convoys, earned carry, castle tiers and simulated WeChat controls passed.');
