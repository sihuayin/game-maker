import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';
import vm from 'node:vm';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {commandController} from './helpers/citadel-command.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';

// Run the unchanged player scripts in the current realm for the campaign grid.
// The independent field-growth and WeChat checks also run in sandboxed contexts.
const files=await Promise.all(['config','model','progress'].map(f=>readFile(new URL('../citadel/'+f+'.js',import.meta.url),'utf8')));
const api=vm.compileFunction(files.join('\n;\n')+'\nreturn {C:CitadelConfig,M:CitadelModel,P:CitadelProgress}')();
const {C,M,P}=api,{storage,fight,fitKit,copy,key}=fieldHarness(api);
const seeds=[1,2,4,13,66,1997],kits=['control','swarm','siege'];
const targetGear=['siege','siege','swarm','siege','control'];
const audit=[],pairs=[],moments=new Map();
let finalProfile,fortress,combat;

function orders(style,seed){
  let rng=seed,ready=0,seen=new Map();
  const early=commandController(M);
  return s=>{
    if(style==='normal'&&!s.assault?.expedition)return early(s);
    if(!s.command?.charges||s.command.remaining||s.phase!=='wave')return;
    if(style==='random'){
      if(s.clock<ready)return;
      const options=M.threats(s),focus=M.focusOptions(s);
      if(!options.length)return;
      const pick=list=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return list[rng%list.length];};
      ready=s.clock+4;
      return {lane:pick(options).lane,focus:pick(focus)};
    }
    const parts=M.activeParts(s).filter(({p})=>M.withinRange(s,p));
    const threats=parts.filter(({p,m})=>s.level===16?p.kind==='horn':s.level===18?
      p.kind==='shield'&&m.rush?.phase==='windup'||p.kind==='horn':p.kind==='cannon');
    threats.sort((a,b)=>(b.m.stoneDamage??b.m.impact)-(a.m.stoneDamage??a.m.impact));
    for(const {p} of threats)if(!seen.has(p.id))seen.set(p.id,s.clock);
    const target=threats.find(({p})=>s.clock-seen.get(p.id)>=1.5);
    if(target)return {lane:target.m.lane,focus:target.p.kind==='shield'?'hull':target.p.kind};
  };
}
function record(s,p){
  for(const f of s.effects){
    if(!['tier-moment','supply','flagship-fall'].includes(f.kind))continue;
    const id=f.metric??f.kind;
    if(!moments.has(id))moments.set(id,copy({...p,active:s}));
  }
  if(!combat&&s.level===19&&s.wave===3&&s.command?.remaining>0)combat=copy({...p,active:s});
}

for(const seed of seeds){
  let p=storage(seed).store.load();
  for(let i=0;i<20;i++){
    const entry=storage(seed,p).store.launch(i);
    const gear=i>=15?targetGear[i-15]:[6,11].includes(i)?'siege':i===12?'swarm':'control';
    const prepared=i>=15?fitKit(entry,seed,gear):entry;
    const respond=(s,profile)=>{
      if(i>=15)record(s,profile);
      if([5,7,10,12,17].includes(i)&&s.wave===3&&s.enemies.filter(e=>!e.dead&&e.elite&&M.withinRange(s,e)).length>=6)M.rally(s);
      if(i!==8)return;
      if(s.wave===3&&M.activeParts(s).some(({p})=>p.kind==='horn'&&M.withinRange(s,p)))M.rally(s);
    };
    const right=fight(prepared,seed,{gear:i<15?gear:undefined,
      onTick:respond,
      orderPolicy:i>=15?orders('normal',seed):undefined});
    assert.equal(right.s.phase,'won',JSON.stringify({seed,level:i+1,lives:right.s.lives,gear}));
    if(i===16)assert.equal(right.p.arsenal.ranks.bomb,2);
    if(i===18)assert.equal(right.p.arsenal.ranks.frost,2);
    if(i===19){finalProfile??=right.p;fortress??=prepared;assert.ok(right.s.machines.some(m=>m.flagship&&m.dead));}
    const row={seed,level:i+1,prepared:right.s.lives};
    for(const style of ['idle','random','normal','immediate','timed']){
      // Idle, immediate and timed keep the same aim and equipment throughout.
      // Random also tries the button at irregular intervals. The separate
      // matched-kit comparison below isolates commands without any rallies.
      const burst=style==='immediate'||style==='timed';
      let rng=seed,attempt=0;
      const onTick=s=>{
        if(style==='random'){
          if(s.phase!=='wave'||s.clock<attempt)return;
          rng=(Math.imul(rng,1664525)+1013904223)>>>0;
          attempt=s.clock+2+rng%6;
          M.rally(s);
          return;
        }
        if(!M.canRally(s))return;
        const near=s.enemies.filter(e=>!e.dead&&M.withinRange(s,e));
        if(style==='immediate'||near.filter(e=>e.elite).length>=3||near.length>=10||
          s.machines.some(m=>!m.dead&&(m.rush?.phase==='windup'||m.fire&&m.d===m.stopD||m.spawnArmed&&m.parts.some(p=>p.kind==='horn'&&!p.dead))))M.rally(s);
      };
      const run=fight(entry,seed,{autoplay:style==='idle'||burst,customOpening:style==='random',
        orderPolicy:orders(style,seed),onTick:burst||style==='random'?onTick:undefined});
      if(burst)row[style+'Uses']=run.s.morale.uses;
      row[style]=run.s.lives;
    }
    // Compare the same entry, including the rolled cards and pocket item.
    // The idle baseline keeps stock. Random spends without waiting for a pack.
    // Keep the previous general-purpose policy for direct comparisons. On
    // gold-armour maps the new planner reserves its volley for the rear group.
    const ranks=[7,12,17].includes(i);
    for(const style of ranks?['tap','beforeRanks','planned']:['tap','planned']){
      const deliberate=style!=='tap';
      let attempt=0,rng=seed^Math.imul(i+1,1009);
      const roll=()=>rng=(Math.imul(rng,1664525)+1013904223)>>>0;
      const selectRefit=s=>s.refit.offer[deliberate?([2,4,6,9,11,13,14,15,16,18,19].includes(i)?2:[5,10].includes(i)?1:0):roll()%3];
      const onTick=s=>{
        if(s.phase!=='wave'||s.clock<attempt)return;
        attempt=s.clock+(deliberate?.4:1+roll()%5);
        if(!deliberate){M.useCargo(s);M.rally(s);return;}
        const pack=s.enemies.filter(e=>!e.dead&&M.withinRange(s,e));
        const urgent=pack.filter(e=>e.elite).length>=3||s.machines.some(m=>!m.dead&&(m.rush?.phase==='windup'||m.d===m.stopD&&m.fire||m.spawnArmed&&m.parts.some(p=>p.kind==='horn'&&!p.dead)));
        if(s.wave===3&&(urgent||pack.length>=6||s.haul?.held==='horn'))M.useCargo(s);
        if(ranks&&style==='planned'){
          if(s.wave===3&&M.rankCount(s)>=6&&!s.morale.uses)M.rally(s);
        }else if(urgent||pack.length>=10)M.rally(s);
      };
      const run=fight(entry,seed,{customOpening:!deliberate,selectRefit,onTick,orderPolicy:orders(deliberate?'normal':'random',seed)}).s;
      assert.ok(M.valid(run));
      row[style]=run.lives;
      if(style==='planned'){
        if(ranks)row.broken=run.field.rankArmor===false;
        row.card=run.refit?.selected;row.item=run.haul?.used;row.chain=run.stats.bestCombo;
        row.loot=Number(!!(run.haul?.used||run.haul?.held))+Number(!!run.haul?.found)+(run.stats.supplies??0)+(run.stats.rocketBoxes??0);
      }
    }
    if([16,18,19].includes(i)){
      for(const kit of kits){
        const initial=fitKit(entry,seed,kit);
        const run=style=>fight(initial,seed,{autoplay:style==='idle',customOpening:style==='random',orderPolicy:orders(style,seed)}).s;
        const idle=run('idle'),random=run('random'),normal=kit===gear?right.s:run('normal');
        pairs.push({level:i+1,seed,kit,idle:idle.lives,random:random.lives,normal:normal.lives,commands:normal.stats.commands??0});
      }
    }
    audit.push(row);
    p=right.p;
  }
  assert.equal(p.cleared.length,20);
  console.log('campaign',seed,audit.slice(-5).map(r=>r.prepared));
}

for(const level of [17,19,20]){
  const rows=pairs.filter(r=>r.level===level),wins=style=>rows.filter(r=>r[style]>0).length;
  console.log('same start',level,'runs',rows.length,'idle',wins('idle'),'random',wins('random'),'normal',wins('normal'));
  assert.ok(wins('normal')>=rows.length*.8);
  assert.ok(wins('normal')>wins('random'));
  assert.ok(wins('idle')<=({17:6,19:3,20:1})[level]);
}
for(let i=1;i<=20;i++){
  const rows=audit.filter(r=>r.level===i);
  const tally=key=>rows.filter(r=>r[key]>0).length;
  console.log('map',i,...['idle','random','normal','prepared','immediate','timed'].map(tally),'uses',rows.map(r=>r.immediateUses).join('/'));
}
assert.ok(audit.filter(r=>r.immediateUses>=2&&r.immediateUses<=4).length>=audit.length*.9);
for(const level of [3,5,10,15,19,20]){
  const rows=audit.filter(r=>r.level===level);
  assert.ok(rows.every(r=>r.idle===0)&&rows.some(r=>r.normal>0),'unattended breakthrough on '+level);
}
assert.equal(new Set(audit.map(r=>r.card).filter(Boolean)).size,6);
const usedItems=new Set(audit.map(r=>r.item).filter(Boolean));
for(const id of C.carryable)assert.ok(usedItems.has(id),'missing item '+id);
assert.ok(audit.some(r=>r.chain>=30));
for(let level=1;level<=20;level++){
  const sample=audit.filter(r=>r.level===level);
  assert.ok(sample.every(r=>r.loot>=2&&r.loot<=4));
  assert.ok(sample.some(r=>r.planned>0));
  if([8,13,18].includes(level)){
    const wins=k=>sample.filter(r=>r[k]>0).length;
    console.log('gold armour',level,wins('beforeRanks'),wins('tap'),wins('planned'));
    assert.ok(sample.every(r=>r.broken&&r.planned>0));
    assert.ok(wins('planned')>wins('beforeRanks'));
  }
  console.log('cargo',level,...['idle','tap','planned'].map(k=>sample.filter(r=>r[k]>0).length),'drops',...sample.map(r=>r.loot));
}
const totals=['idle','tap','planned'].map(style=>audit.filter(r=>r[style]>0).length);
console.log('policies',JSON.stringify(audit));
console.log('victories',totals,'of',audit.length);
assert.ok(totals[0]<=audit.length*.30,'waiting through the waves must not clear most maps');
assert.ok(totals[2]>=audit.length*.85&&totals[2]-totals[1]>=audit.length*.20,'thoughtful choices should beat button mashing');
console.log('paired',JSON.stringify(pairs));

// Every highlight must be reachable without a granted inventory. Resuming
// inside a flash or an active order must produce the same next two seconds.
console.log('earned effects',[...moments.keys()]);
for(const id of ['fractures','relays','freezes','flagship-fall','supply'])assert.ok(moments.has(id),id);
for(const profile of [...moments.values(),combat]){
  const live=copy(profile.active),restored=M.restore(copy(live));
  for(let i=0;i<100;i++){M.advance(live,.02);M.advance(restored,.02);}
  assert.deepEqual(copy(restored),copy(live));
}
for(const width of [568,667]){
  const opts={width,height:width===568?320:375,siegeGrowth:true};
  const ui=await sourceUI({...opts,memory:storage(1,finalProfile).data});
  assert.match(ui.summary(),/王国守护者勋章/);
  ui.touch('campaign');
  assert.match(ui.summary(),/王国守护者勋章/);
  const pause=await sourceUI({...opts,memory:storage(1,combat).data});
  assert.equal(pause.value().active.command.remaining,combat.active.command.remaining);
  pause.touch('resume');pause.step(4);pause.hide();pause.show();
  assert.ok(pause.value().active.command.remaining<combat.active.command.remaining);
  assert.ok(pause.control('resume'));
}
for(const id of [0,1])for(const wave of [1,2,3]){
  const pattern={version:2,id},plan=C.fieldEncounter(19,wave,2,pattern,true);
  assert.deepEqual(C.fieldEncounter(19,wave,2,pattern,false),C.encounter(19,wave,2,pattern));
  assert.equal(plan.queue.filter(q=>q.fire).length,wave===3?2:0);
  assert.equal(plan.queue.filter(q=>q.flagship).length,Number(wave===3));
  assert.equal(plan.queue.some(q=>q.horn>0),wave>1);
  assert.ok(plan.groups.every((g,i)=>!i||g.at>plan.groups[i-1].at),JSON.stringify(plan.groups));
  const s=copy(fortress.active);
  s.wave=wave-1;s.pattern=pattern;
  assert.ok(M.begin(s,fortress)&&M.valid(s));
}

// Force just the draw and the pre-hit health for unit checks. Combat and the
// campaign above always use the unmodified rules, actual spoils and upgrades.
function loot(draw,lives=30){
  const s=copy(fortress.active);
  assert.ok(M.begin(s,fortress));
  s.phase='wave';s.lives=lives;
  for(let seed=1;seed<=200;seed++)if(C.expeditionDrop(seed,s.wave)===draw){s.seed=seed;break;}
  if(s.refit?.version===4)s.refit.offer=C.evolutionOffer(s.level,s.seed);
  assert.equal(C.expeditionDrop(s.seed,s.wave),draw);
  const q=s.queue.find(u=>u.kind==='vehicle'&&u.shield),m=M.makeMachine(s,q);
  M.damage(s,m.parts.find(t=>t.kind==='shield'),1e6);
  M.damage(s,m.parts[0],1e6);
  assert.equal(s.stats.supplies??0,draw?1:0);
  assert.equal(s.events.filter(e=>e.kind==='supply-drop').length,draw?1:0);
  assert.ok(M.valid(s));
  return s;
}
for(const draw of [...Object.keys(C.spoils),null]){
  const s=loot(draw,28);
  assert.equal(s.field.supply?.id??null,draw);
  assert.equal(s.lives,draw==='repair'?30:28);
  assert.deepEqual(s.field.supply,loot(draw,28).field.supply);
  if(draw){
    const invalid=copy(s);invalid.field.supply.until+=1;
    assert.ok(!M.valid(invalid));
    assert.equal(s.field.supply.until,C.spoils[draw].duration);
  }
}
assert.equal(loot('repair',20).lives,24);
assert.equal(loot('repair').field.supply.id,'banner');
const boosted=loot('gear');
boosted.cooldown=1;boosted.cannonReadyAt=1;
M.advance(boosted,.02);
assert.ok(Math.abs(boosted.cooldown-.976)<1e-6);
boosted.clock=boosted.field.supply.until;boosted.cooldown=1;
M.advance(boosted,.02);assert.ok(Math.abs(boosted.cooldown-.98)<1e-6);
const frozen=loot('ice');
M.spawn(frozen,{lane:frozen.lanes[0],hp:3000});
M.damage(frozen,frozen.enemies[0],1);
assert.equal(frozen.enemies[0].slowFactor,.45);
function volleyPower(draw){
  const s=loot(draw),lane=s.lanes[0];
  s.queue=[];M.spawn(s,{lane,hp:30000,d:C.entryDistance(M.route(s,lane),200)});
  for(let i=0;i<120;i++){
    M.advance(s,.02);
    const shot=s.bullets.find(b=>!b.shell&&!b.rocket);
    if(shot)return shot.power;
  }
  assert.fail('no volley');
}
assert.ok(Math.abs(volleyPower('banner')-volleyPower(null)*1.25)<1e-6);

// Exercise the player-facing deep links, including the alternate ending.
const html=await readFile(new URL('../expedition-finish-trial.html',import.meta.url),'utf8');
const trial=vm.compileFunction(files.join('\n;')+'\n;'+html.split('<script>').at(-1).split('</script>')[0]+'\nreturn trialProfile;',
  ['location','document','window','Image','innerWidth','innerHeight','CitadelApp']);
const el=()=>({style:{},replaceChildren(){},append(){}});
for(const scene of ['session','iron','horns','relay','pursuit','freeze','finale','victory','loss']){
  const url=new URL('http://localhost/?field=1&scene='+scene+(scene==='freeze'?'':'&moment=battle'));
  const p=trial(url,{getElementById:el,createTextNode:el,createElement:el},{},class{},1280,720,{start(){}});
  assert.ok(P.valid(p)&&p.fieldRecords);
  assert.equal(p.active.phase,({session:'workshop',victory:'won',loss:'lost',freeze:'workshop'})[scene]??'wave');
  if(scene==='session')assert.equal(p.active.level,0);
  if(scene==='finale')assert.ok(p.active.machines.some(m=>m.flagship));
}

// Start with earned equipment and charge from wave two. No command, respec,
// or extra reward distinguishes the three runs. Only the timing changes.
function trialRally(query=''){
  const url=new URL('http://localhost/?field=1&scene=rally'+query);
  const p=trial(url,{getElementById:el,createTextNode:el,createElement:el},{},class{},1280,720,{start(){}});
  assert.ok(P.valid(p));
  return p;
}
const rallyProfile=trialRally(),prepare=trialRally('&moment=prepare');
assert.ok(M.canRally(rallyProfile.active)&&M.canRally(trialRally('&gear=control').active));
assert.equal(prepare.active.morale.points,prepare.active.morale.cost);
function rallyWave(policy){
  const s=M.restore(prepare.active);
  assert.ok(M.begin(s,prepare));
  assert.ok(!M.rally(s));
  assert.equal(s.morale.points,prepare.active.morale.points);
  while(s.phase==='approach')M.advance(s,.02);
  assert.ok(!M.threats(s).length&&!M.rally(s));
  for(let i=0;i<4000&&['approach','wave'].includes(s.phase);i++){
    if(!s.morale.uses&&M.canRally(s)&&(policy==='early'||policy==='late'&&s.enemies.filter(e=>!e.dead&&e.elite&&M.withinRange(s,e)).length>=4)){
      assert.ok(M.rally(s));
    }
    M.advance(s,.02);
  }
  assert.ok(['recovery','won','lost'].includes(s.phase),s.phase);
  return s;
}
const idle=rallyWave('idle'),early=rallyWave('early'),late=rallyWave('late');
console.log('rally timing', [idle,early,late].map(s=>[s.lives,s.morale.uses,s.morale.kills,s.stats.cannonShots]));
assert.equal(early.morale.uses,1);
assert.equal(late.morale.uses,1);
assert.ok(late.lives>=Math.max(early.lives,idle.lives)+12);
assert.ok(late.morale.kills>early.morale.kills&&late.stats.shots>idle.stats.shots&&late.stats.cannonShots>idle.stats.cannonShots);
const liveBurst=M.restore(rallyProfile.active);
assert.ok(M.rally(liveBurst)&&!M.rally(liveBurst));
assert.equal(liveBurst.cooldown,0);
assert.equal(liveBurst.cannonReadyAt,liveBurst.clock);
for(let i=0;i<199;i++)M.advance(liveBurst,.02);
assert.ok(M.rallying(liveBurst)&&liveBurst.morale.kills>0);
assert.equal(liveBurst.morale.points,0);
M.advance(liveBurst,.02);
assert.ok(!M.rallying(liveBurst));
const legacy=copy(rallyProfile.active);
delete legacy.morale;delete legacy.assault.eliteDamage;
assert.ok(!M.valid(legacy),'减速上限需要对应精英配置');
delete legacy.assault.runnerSlowCap;
assert.ok(M.valid(legacy)&&!M.rally(legacy));
for(const bad of [{points:99999},{until:rallyProfile.active.clock+5},{uses:-1},{kills:1e7}]){
  const invalid=copy(rallyProfile.active);
  Object.assign(invalid.morale,bad);assert.ok(!M.valid(invalid));
}
const touch=await sourceUI({siegeGrowth:true,memory:storage(2,rallyProfile).data});
assert.throws(()=>touch.control('rally'),/unavailable/);
touch.touch('resume');
touch.touch('rally',{dx:50});
touch.touch('rally',{cancel:true});
assert.equal(touch.value().active.morale.uses,0);
touch.touch('rally');
assert.equal(touch.value().active.morale.uses,1);
assert.match(touch.summary(),/双倍装填剩4秒/);
assert.throws(()=>touch.control('rally'),/unavailable/);

const dir=await mkdtemp(path.join(tmpdir(),'citadel-field-preview-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [w,h] of [[568,320],[667,375]]){
    const memory=storage(1,combat).data;
    memory.set(P.key,'keep');
    const start=()=>launchExpedition(bundle,memory,key,w,h);
    let ui=await start();
    ui.tap('继续战斗');ui.step();ui.step();ui.handlers.Hide();
    assert.ok(ui.value().active.command.remaining<combat.active.command.remaining);
    const saved=copy(ui.value().active);
    ui=await start();
    assert.deepEqual(ui.value().active,saved);
    assert.deepEqual(ui.errors,[]);
    memory.set(key,JSON.stringify(rallyProfile));ui=await start();
    ui.tap('继续战斗');ui.tap('王国齐射');
    assert.equal(ui.value().active.morale.uses,1);
    ui.step();ui.step();ui.handlers.Hide();
    const during=copy(ui.value().active);
    assert.ok(M.rallying(during));
    ui=await start();
    assert.deepEqual(ui.value().active,during);
    ui.tap('继续战斗');ui.step();ui.step();
    assert.ok(ui.labels().some(t=>t.includes('加速中')));
    assert.deepEqual(ui.errors,[]);
    memory.set(key,JSON.stringify(finalProfile));ui=await start();
    assert.ok(ui.labels().some(t=>t.includes('王国守护者勋章')));
    ui.tap('远征战绩');
    assert.ok(ui.labels().some(t=>t.includes('远征完成 · 王国守护者勋章')));
    assert.equal(memory.get(P.key),'keep');
    assert.deepEqual(ui.errors,[]);
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Field expedition passed: progression, tactics, drops, earned scenes, save/resume, medal and WeChat touch.');
