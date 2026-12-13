import assert from 'node:assert/strict';
import {model} from './helpers/citadel-simulation.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';

const {C,M,P}=await model(),key=P.key+'-siege-growth';
const copy=v=>JSON.parse(JSON.stringify(v));
const stats=p=>[p.attack,p.speed,p.heads,p.materials];
function storage(seed,profile){
  const data=new Map(profile?[[key,JSON.stringify(profile)]]:[]);
  let blocked=false;
  const io={getItem:id=>data.get(id)??null,setItem(id,v){if(blocked)throw Error('full');data.set(id,v);}};
  const store=P.create(io,()=>seed,key);
  store.load();
  return {store,data,block:value=>blocked=value,reopen:()=>P.create(io,()=>seed,key)};
}

function fight(start,seed,{delay=2,finish='cannon',loot=true,equip=true,autoplay=false,gear,orderPolicy,resetFinalFocus=false}={}){
  const {store}=storage(seed,start);
  let p=store.load(),s=p.active,seen=null,salvageWorkshop;
  const orders=[],upgrades=[],parked=new Map(),controller=commandController(M);
  const workshops=[];
  for(let tick=0;tick<24000&&!['won','lost'].includes(s.phase);tick++){
    if(s.phase==='workshop'){
      if(s.field?.salvage&&p.unlocks.includes('breaker')){
        salvageWorkshop??=copy(p);
        if(equip)p=store.equip(s,'item','breaker').profile;
      }
      if(gear&&s.level>2){
        const preset=C.loadouts[commandGear(gear,s.level,'mixed')];
        for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot]))p=store.equip(p.active,slot,preset[slot]).profile;
      }
      s=p.active;seen=null;
      if(resetFinalFocus&&s.wave===2)M.focus(s,'hull');
      workshops.push(copy(p));
      assert.ok(M.begin(s,p));p=store.save(s);s=p.active;
    }
    if(!autoplay&&s.level===2&&s.phase==='wave'&&s.command?.charges){
      const kind=s.wave===2&&loot?'horn':s.wave===3?finish:null;
      const part=M.activeParts(s).find(({p})=>p.kind===kind&&M.withinRange(s,p));
      if(part){
        seen??=s.clock;
        if(s.clock-seen>=delay){
          M.focus(s,kind);
          assert.ok(M.selectLane(s,part.m.lane));
          orders.push({wave:s.wave,kind});
        }
      }
    }else if(!autoplay&&s.level>2)applyOrder(M,s,(orderPolicy??controller)(s));
    for(const m of s.machines){
      if(m.dead||!m.stopD||m.d!==m.stopD)continue;
      const d=parked.get(m.id);
      if(d!==undefined)assert.equal(m.d,d);
      parked.set(m.id,m.d);
    }
    const phase=s.phase,count=s.stats.fieldUpgrades??0;
    M.advance(s,.02);
    if((s.stats.fieldUpgrades??0)!==count)upgrades.push(s.events.findLast(e=>e.kind==='field-upgrade'));
    if(phase!==s.phase||(s.stats.fieldUpgrades??0)!==count){p=store.save(s);s=p.active;}
  }
  return {p,s,orders,upgrades,salvageWorkshop,workshops,parked:parked.size};
}

let workshop;
const audit=[],wins=[];
for(const seed of [1,2,3,4,13,66,1997,84743]){
  const first=storage(seed).store;
  const one=fight(first.launch(0),seed,{autoplay:true});
  assert.equal(one.s.phase,'won');
  assert.equal(one.s.lives,30);
  assert.ok(one.upgrades.some(e=>e.from.heads===1&&e.to.heads===2));
  assert.equal(one.p.heads,2);
  const two=fight(storage(seed,one.p).store.launch(1),seed,{autoplay:true});
  assert.equal(two.s.phase,'won');
  assert.equal(two.p.unlocks.includes('breaker'),false);
  const entry=storage(seed,two.p).store.launch(2);
  const idle=fight(entry,seed,{autoplay:true});
  const correct=fight(entry,seed);
  const late=fight(entry,seed,{delay:4});
  const wrong=fight(entry,seed,{finish:'horn'});
  const plain=fight(entry,seed,{loot:false,equip:false});
  workshop??=correct.salvageWorkshop;
  assert.equal(idle.s.phase,'lost');
  assert.equal(idle.s.stats.castleHits,4);
  assert.ok(idle.parked>=2);
  assert.ok(idle.s.stats.reinforcements>0);
  assert.deepEqual(correct.orders,[{wave:2,kind:'horn'},{wave:3,kind:'cannon'}]);
  assert.equal(correct.p.item,'breaker');
  assert.ok(correct.p.arsenal.journal.includes('断援战利品：破城铁矢'));
  assert.equal(correct.s.phase,'won');
  assert.ok(correct.s.lives>=24);
  assert.ok(late.s.lives<correct.s.lives);
  assert.ok(wrong.s.lives<late.s.lives);
  assert.equal(plain.s.phase,'won','the earned drop improves the solution without locking out a free retry');
  audit.push({seed,idle:idle.s.lives,correct:correct.s.lives,late:late.s.lives,wrong:wrong.s.lives,plain:plain.s.lives});
  wins.push(correct.p);
}

const armed=fight(workshop,2);
const stock=fight(workshop,2,{equip:false});
const partTime=s=>s.events.find(e=>e.kind==='part-destroyed'&&e.part==='cannon')?.at;
assert.ok(partTime(armed.s)<partTime(stock.s),'the recovered weapon breaks the same catapult earlier');

function pressureOrder(wrong){
  const seen=new Map(),used=new Set();
  return s=>{
    if(s.wave!==3||s.phase!=='wave'||!s.command?.charges||s.command.remaining>0)return null;
    const kind=s.level===4?'cannon':'shield';
    const parts=M.activeParts(s).filter(({p,m})=>p.kind===kind&&M.withinRange(s,p)&&(kind==='cannon'||m.rush?.phase==='windup'));
    parts.sort((a,b)=>b.m.maxHp-a.m.maxHp);
    for(const {m} of parts)if(!seen.has(m.id))seen.set(m.id,s.clock);
    const ready=parts.find(({m})=>!used.has(m.id)&&s.clock-seen.get(m.id)>=2);
    if(!ready)return null;
    const actual=ready.m.lane,lane=wrong?M.threats(s).find(t=>t.lane!==actual)?.lane:actual;
    if(!lane)return null;
    used.add(ready.m.id);
    return {lane,focus:!wrong&&kind==='cannon'?'cannon':'hull'};
  };
}
function frostRecovery(useSecond){
  let first=false;
  return s=>{
    if(s.wave!==3||s.phase!=='wave'||!s.command?.charges)return null;
    const ram=s.machines.find(m=>!m.dead&&m.rush?.phase==='windup'&&m.impact===28);
    if(!ram)return null;
    if(!first){
      const flank=s.enemies.find(e=>e.type==='runner'&&e.elite&&e.lane!==ram.lane&&M.withinRange(s,e));
      if(!flank)return null;
      first=true;return {lane:flank.lane,focus:'hull'};
    }
    if(useSecond&&ram.rush.left<=1.8){
      if(s.command.remaining>0)M.selectLane(s,'auto');
      return {lane:ram.lane,focus:'hull'};
    }
    return null;
  };
}
function fitKit(p,seed,id){
  const {store}=storage(seed,p);
  return store.equipLoadout(p.active,id).profile;
}

const peaks=[],earnedShields=[];
let fifthWorkshop,seventhWorkshop;
for(const [index,seed] of [[0,1],[1,2],[2,3],[3,4],[4,13],[5,66],[6,1997],[7,84743]]){
  let p=wins[index];
  for(const level of [3,4,5,6]){
    const entry=storage(seed,p).store.launch(level);
    if(level===3||level===5){
      const easy=fight(entry,seed,{autoplay:true});
      assert.equal(easy.s.phase,'won');
      p=easy.p;
      continue;
    }
    const unchanged=C.encounter(level,3,entry.active.seed),final=C.fieldEncounter(level,3,entry.active.seed,null,true);
    assert.equal(final.queue.length,unchanged.queue.length,'same number of infantry and vehicles');
    for(const wave of [1,2])assert.deepEqual(copy(C.fieldEncounter(level,wave,entry.active.seed,null,true)),copy(C.encounter(level,wave,entry.active.seed)));
    const runs={};
    for(const kit of ['control','siege','swarm']){
      const same=fitKit(entry,seed,kit);
      const idle=fight(same,seed,{autoplay:true});
      const wrong=fight(same,seed,{orderPolicy:pressureOrder(true)});
      const right=fight(same,seed,{orderPolicy:pressureOrder(false)});
      runs[kit]=[idle.s.lives,wrong.s.lives,right.s.lives];
      if(level===4&&kit==='control'){
        assert.ok(idle.s.stats.castleHits>=2);
        assert.ok(right.s.lives>=27&&right.s.lives>=wrong.s.lives+6);
        assert.ok(right.s.events.some(e=>e.kind==='part-destroyed'&&e.part==='cannon'&&e.wave===3));
        fifthWorkshop??=right.workshops.at(-1);
        p=right.p;
      }
      if(level===6&&kit==='siege'){
        assert.ok(right.s.lives>=25,'timely iron bolts are a reliable answer');
        assert.ok(right.s.events.some(e=>e.kind==='part-destroyed'&&e.part==='shield'&&e.wave===3));
        assert.ok(right.p.unlocks.includes('splinter'));
        seventhWorkshop??=right.workshops.at(-1);
      }
      if(level===6&&kit==='control'){
        const flankOnly=fight(same,seed,{orderPolicy:frostRecovery(false)});
        const saved=fight(same,seed,{orderPolicy:frostRecovery(true)});
        assert.ok(idle.s.lives<=13&&right.s.lives>idle.s.lives);
        assert.ok(idle.s.events.some(e=>e.kind==='vehicle-impact'&&e.damage===17),'ordinary frost weakens the blow');
        assert.equal(saved.s.stats.commands,2);
        assert.ok(saved.s.lives>=20&&saved.s.lives>flankOnly.s.lives,`the second order saves the flank-first defence, seed ${seed}: ${flankOnly.s.lives} → ${saved.s.lives}`);
        assert.ok(saved.p.unlocks.includes('splinter'),'both kinds of interruption earn the drop');
        assert.ok(saved.s.events.some(e=>e.kind==='rush-braked'));
        assert.ok(!flankOnly.p.unlocks.includes('splinter'));
        runs.frostFlank=[flankOnly.s.lives,saved.s.lives];
        earnedShields.push(saved.p);
      }
    }
    peaks.push({seed,level:level+1,runs});
  }
}
const shieldComparisons=peaks.filter(r=>r.level===7);
console.log('Citadel field pressure, identical-entry idle/wrong/timed orders:',JSON.stringify(peaks));
assert.ok(shieldComparisons.some(r=>r.runs.swarm[0]===0),'only starting waves can lose the shield finale');
assert.ok(shieldComparisons.filter(r=>r.runs.siege[2]>r.runs.siege[0]).length>=4);
assert.ok(shieldComparisons.filter(r=>r.runs.siege[2]>r.runs.siege[1]).length>=6);

const followThrough=[],chapterEntries=[];
for(const [n,seed] of [[0,1],[1,2],[3,4],[6,1997]]){
  const earned=earnedShields[n],saved=storage(seed,earned);
  const inventory=earned.unlocks.length,journal=earned.arsenal.journal.filter(x=>x.includes('断冲缴获')).length;
  const settled=saved.store.save(earned.active);
  assert.equal(settled.unlocks.length,inventory);
  assert.equal(settled.arsenal.journal.filter(x=>x.includes('断冲缴获')).length,journal);
  assert.ok(saved.reopen().load().unlocks.includes('splinter'));
  for(const [level,wave] of [[7,1],[8,3],[9,3]]){
    const original=C.encounter(level,wave,earned.active.seed);
    const updated=C.fieldEncounter(level,wave,earned.active.seed,null,true);
    assert.equal(updated.queue.filter(q=>!q.kind).length,original.queue.filter(q=>!q.kind).length);
    assert.equal(updated.queue.filter(q=>q.kind).length,original.queue.filter(q=>q.kind).length);
  }
  const eight=saved.store.launch(7);
  const chosen=saved.store.equip(eight.active,'item','splinter');
  assert.ok(chosen.ok);
  const fitted=fight(chosen.profile,seed,{autoplay:true}),plain=fight(eight,seed,{autoplay:true});
  assert.equal(fitted.s.phase,'won');
  assert.ok(fitted.s.stats.splinterHits>=7&&fitted.s.stats.splinterKills>=5);
  assert.equal(plain.s.stats.splinterHits,undefined);
  const nine=fitKit(storage(seed,fitted.p).store.launch(8),seed,'swarm');
  const crowd=fight(nine,seed,{autoplay:true});
  assert.equal(crowd.s.phase,'won');
  assert.equal(crowd.s.stats.peakRoads,4);
  assert.ok(crowd.s.stats.maxCannonKills>=4);
  assert.ok(crowd.s.stats.maxBlastKills>=8);
  const ten=storage(seed,crowd.p).store.launch(9);
  const precision=fitKit(ten,seed,'control'),scatter=fitKit(ten,seed,'swarm');
  const idle=fight(precision,seed,{autoplay:true});
  const cut=fight(precision,seed);
  const clear=fight(scatter,seed,{autoplay:true});
  assert.equal(cut.s.phase,'won');
  assert.ok(cut.s.stats.reinforcements+12<=idle.s.stats.reinforcements);
  assert.ok(cut.s.lives>idle.s.lives);
  assert.ok(clear.s.lives>=25&&clear.s.stats.maxBlastKills>=3);
  chapterEntries.push({seed,profile:cut.p});
  followThrough.push({seed,splinters:[fitted.s.stats.splinterHits,fitted.s.stats.splinterKills],crowd:[crowd.s.stats.peakRoads,crowd.s.stats.maxBlastKills],relief:{
    idle:[idle.s.lives,idle.s.stats.reinforcements,idle.s.stats.leaks],
    cut:[cut.s.lives,cut.s.stats.reinforcements,cut.s.stats.leaks],
    clear:[clear.s.lives,clear.s.stats.reinforcements,clear.s.stats.leaks],
  }});
}
console.log('Citadel field equipment and follow-through:',JSON.stringify(followThrough));

function chapterOrders(level,policy){
  const general=commandController(M),seen=new Map(),used=new Set();
  let first=false;
  return s=>{
    if(s.phase!=='wave')return null;
    if(s.wave!==3)return general(s);
    if(level===13){if(policy!=='idle'&&M.focusOptions(s).includes('cannon'))M.focus(s,'cannon');return null;}
    if(!s.command?.charges||policy==='idle')return null;
    if(level===14&&policy==='recover'&&first&&s.command.remaining>0&&s.command.remaining<=2.6)M.selectLane(s,'auto');
    if(s.command.remaining>0)return null;
    const candidates=level===10?s.enemies.filter(e=>!e.dead&&e.elite&&e.type==='runner'&&M.withinRange(s,e))
      .sort((a,b)=>a.length-a.d-(b.length-b.d)).map(e=>({id:e.lane,lane:e.lane})):
      M.activeParts(s).filter(({p,m})=>M.withinRange(s,p)&&(level===11?p.kind==='shield'&&m.rush?.phase==='windup':p.kind==='cannon'))
        .map(({m})=>m).sort((a,b)=>level===11?a.rush.left-b.rush.left:b.stoneDamage-a.stoneDamage);
    for(const q of candidates)if(!seen.has(q.id))seen.set(q.id,s.clock);
    const target=candidates.find(q=>!used.has(q.id)&&s.clock-seen.get(q.id)>=(level===10?0:2));
    if(!target)return null;
    const wrong=policy==='wrong'||policy==='recover'&&!first;
    const lane=wrong?M.threats(s).find(t=>t.lane!==target.lane)?.lane:target.lane;
    if(!lane)return null;
    first=true;
    if(!wrong||policy==='wrong')used.add(target.id);
    return {lane,focus:level===14&&!wrong?'cannon':'hull'};
  };
}
function compareChapter(entry,seed,kit,policy){
  let prepared=fitKit(entry,seed,kit==='splinter'?'control':kit);
  if(kit==='splinter')prepared=storage(seed,prepared).store.equip(prepared.active,'item','splinter').profile;
  return fight(prepared,seed,{orderPolicy:chapterOrders(entry.active.level,policy),resetFinalFocus:true});
}
const chapterChecks=[];
let chapterReward;
for(const {seed,profile:earned} of chapterEntries){
  let p=earned;
  const row={seed};
  for(let level=10;level<=15;level++){
    const entry=storage(seed,p).store.launch(level);
    const wave=level===15?1:3,base=C.encounter(level,wave,entry.active.seed);
    const field=C.fieldEncounter(level,wave,entry.active.seed,null,true);
    for(const units of [q=>!q.kind,q=>q.kind])assert.equal(field.queue.filter(units).length,base.queue.filter(units).length);
    if(level===10){
      const idle=compareChapter(entry,seed,'swarm','idle'),acted=compareChapter(entry,seed,'swarm','right');
      const frost=compareChapter(entry,seed,'control','idle');
      assert.equal(acted.s.phase,'won');
      assert.ok(acted.s.stats.leaks+2<=idle.s.stats.leaks,'a timely flank order saves at least two leaks');
      assert.equal(frost.s.phase,'won');
      assert.ok(frost.s.stats.leaks<idle.s.stats.leaks,'preparing frost provides another answer to the fast infantry');
      row.flanks={swarm:[idle.s.stats.leaks,acted.s.stats.leaks],frost:frost.s.stats.leaks};
      p=compareChapter(entry,seed,'control','right').p;
    }else if(level===11){
      const salvage=compareChapter(entry,seed,'splinter','right'),wrong=compareChapter(entry,seed,'splinter','wrong'),iron=compareChapter(entry,seed,'siege','right');
      const blast=salvage.s.stats.splinterKills??0;
      assert.ok(blast>=4&&salvage.s.lives>0&&iron.s.lives>0);
      assert.ok(salvage.s.lives>wrong.s.lives);
      assert.equal(M.debrief(salvage.s).totals.infantry,0);
      assert.ok(M.debrief(iron.s).totals.vehicle<M.debrief(salvage.s).totals.vehicle);
      assert.equal(iron.s.stats.splinterKills,undefined);
      row.armor=[wrong.s.lives,salvage.s.lives,iron.s.lives,blast];
      p=salvage.p;
    }else if(level===12){
      const relief=compareChapter(entry,seed,'swarm','idle');
      assert.ok(relief.s.lives>=25&&relief.s.stats.maxBlastKills>=5);
      row.crowd=[relief.s.lives,relief.s.stats.maxBlastKills];
      p=relief.p;
    }else if(level===13){
      const lesson=compareChapter(entry,seed,'control','right');
      assert.equal(field.queue.find(q=>q.fire).fireIn,4.5);
      assert.equal(lesson.s.phase,'won');
      assert.ok(lesson.s.events.some(e=>e.kind==='part-destroyed'&&e.part==='cannon'));
      p=lesson.p;
    }else if(level===14){
      const idle=compareChapter(entry,seed,'control','idle'),wrong=compareChapter(entry,seed,'control','wrong'),quick=compareChapter(entry,seed,'control','right'),recovered=compareChapter(entry,seed,'control','recover'),iron=compareChapter(entry,seed,'siege','right');
      assert.equal(idle.s.phase,'lost',`unanswered catapults, seed ${seed}`);
      assert.ok(quick.s.lives>wrong.s.lives&&quick.s.lives>=18&&iron.s.lives>0);
      assert.ok(recovered.s.lives>wrong.s.lives&&recovered.s.lives>0);
      assert.ok(quick.s.field.delayedBattery);
      assert.equal(quick.p.arsenal.ranks.breaker,2);
      chapterReward??=quick.p;
      row.batteries=[idle.s.lives,wrong.s.lives,recovered.s.lives,quick.s.lives,iron.s.lives];
      p=quick.p;
    }else{
      const result=compareChapter(entry,seed,'siege','right');
      assert.equal(result.workshops[1].active.showcase?.id,'breaker-2');
      assert.ok(M.showcaseNotice(result.workshops[1].active)?.fulfilled);
      assert.ok(result.workshops[1].active.stats.fractureDamage>0);
      assert.ok(result.s.loadout.itemTier===2);
      row.fractures=result.s.stats.fractures;
      p=result.p;
    }
    assert.equal(p.active.phase,'won');
  }
  chapterChecks.push(row);
}
console.log('Citadel chapter: flanks, splinter and iron, clear, twin guns, first iron II round:',JSON.stringify(chapterChecks));

for(const [p,seed,gear] of [[wins[1],2,'control'],[wins[6],1997,'swarm']]){
  let profile=p;
  for(let level=3;level<C.levels.length;level++){
    const r=fight(storage(seed,profile).store.launch(level),seed,{gear});
    assert.equal(r.s.phase,'won',`natural ${gear} campaign, map ${level+1}`);
    profile=r.p;
  }
}

const first=storage(2);
let p=first.store.launch(0),s=p.active;
M.begin(s,p);p=first.store.save(s);s=p.active;
while(!s.stats.fieldUpgrades&&s.phase!=='recovery')M.advance(s,.02);
assert.equal(s.phase,'wave');
const live=copy(s),before=stats(first.store.value());
first.block(true);
assert.throws(()=>first.store.save(s),/保存失败/);
assert.deepEqual(stats(first.store.value()),before);
first.block(false);
p=first.store.save(s);
const after=stats(p);
assert.notDeepEqual(after,before);
assert.deepEqual(stats(first.store.save(s)),after,'resaving the same hit pays once');
const resumed=first.reopen().load();
assert.deepEqual(copy(resumed.active),live);
for(let i=0;i<24;i++){M.advance(live,.02);M.advance(resumed.active,.02);}
assert.deepEqual(copy(resumed.active),copy(live));
const replay=fight(storage(2,wins[1]).store.launch(0),2,{autoplay:true});
assert.equal(replay.s.stats.fieldUpgrades??0,0,'a claimed wave does not yield battle growth again');

for(const width of [568,667]){
  const ui=await sourceUI({siegeGrowth:true,width,height:width===568?320:375});
  assert.match(ui.summary(),/命中战车积攒工料/);
  ui.touch('begin');
  for(let i=0;i<1800&&!ui.summary().includes('装填提速');i++)ui.step();
  assert.match(ui.summary(),/装填提速/);
  assert.ok(ui.draws().some(d=>d.t==='装填提速'));
  assert.equal(ui.value().speed,1);
  ui.hide();ui.show();
  assert.ok(ui.controls().some(c=>c.id==='resume'));
  const rewarded=await sourceUI({siegeGrowth:true,width,height:width===568?320:375,memory:storage(2,workshop).data});
  assert.match(rewarded.summary(),/永久缴获破城铁矢/);
  assert.ok(rewarded.control('field-equip').h>=44);
  rewarded.touch('field-equip');
  assert.equal(rewarded.value().active.loadout.item,'breaker');
  assert.ok(!rewarded.controls().some(c=>c.id==='field-equip'));
  const pressure=await sourceUI({siegeGrowth:true,width,height:width===568?320:375,memory:storage(1,width===568?fifthWorkshop:seventhWorkshop).data});
  assert.match(pressure.summary(),width===568?/投石驻扎.*四路/:/重盾车领冲.*侧路金标快兵/);
  assert.equal(pressure.control('begin').detail,width===568?'本波1次集火':'本波2次集火');
  pressure.touch('begin');
  for(let i=0;i<2100&&!pressure.controls().some(c=>c.id==='routes'&&c.detail?.startsWith('余'));i++)pressure.step();
  pressure.touch('routes');
  assert.ok(pressure.controls().some(c=>c.id==='lane:auto'));
  assert.equal(pressure.value().active.assault.fieldPressure,width===568?1:2);
  const salvage=await sourceUI({siegeGrowth:true,width,height:width===568?320:375,memory:storage(1,earnedShields[0]).data});
  assert.match(salvage.summary(),/永久缴获碎盾弹头/);
  assert.equal(salvage.control('reward-equip').label,'装备碎盾弹头');
  salvage.touch('reward-equip');
  assert.equal(salvage.value().item,'splinter');
  salvage.touch('next');
  assert.equal(salvage.value().active.level,7);
  assert.equal(salvage.value().active.loadout.item,'splinter');
  const chapter=await sourceUI({siegeGrowth:true,width,height:width===568?320:375,memory:storage(1,chapterReward).data});
  assert.match(chapter.summary(),/首令/);
  assert.equal(chapter.control('reward-equip').label,'装备破城铁矢Ⅱ');
  chapter.touch('reward-equip');
  chapter.touch('next');
  assert.equal(chapter.value().active.level,15);
  assert.equal(chapter.value().active.loadout.itemTier,2);
}

const eligible=wins.find(p=>C.nextGrowth(p).cost-p.materials<=60);
assert.ok(eligible,'a real earned third-level result can offer an upgrade');
let completed='skipped',requests=0;
const app=await sourceUI({siegeGrowth:true,memory:storage(2,eligible).data,watchRewardedVideo:async()=>{requests++;return completed;}});
app.touch('bonus');await new Promise(resolve=>setImmediate(resolve));
assert.deepEqual(stats(app.value()),stats(eligible));
completed='completed';
app.touch('bonus');await new Promise(resolve=>setImmediate(resolve));
assert.equal(requests,2);assert.ok(app.value().bonusClaims.includes(eligible.active.runId+':bonus'));
assert.ok(!app.controls().some(c=>c.id==='bonus'));
app.touch('next');
assert.equal(app.value().active.level,3);
console.log('Citadel field growth, eight three-level policies and two full campaigns:',JSON.stringify(audit));
