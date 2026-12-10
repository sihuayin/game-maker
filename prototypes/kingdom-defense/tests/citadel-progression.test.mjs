import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));

// Expected benefits and milestone budgets are player-facing promises. Check
// known early/late states without spending or silently applying previewed growth.
const early={...P.empty(),attack:1,materials:0},before=copy(early),a=C.growthOutlook(early);
assert.equal(a.next.name,'攻速');assert.equal(a.next.remaining,40);assert.equal(a.next.effect,'装填 0.86 → 0.74秒');
assert.equal(a.milestone.title,'第2座弩头');assert.equal(a.milestone.remaining,280);assert.deepEqual(copy(early),before);
const evolved=C.growthOutlook({...early,attack:2,speed:2,heads:2,materials:20});
assert.equal(evolved.milestone.title,'弩台进化');assert.equal(evolved.milestone.remaining,70);
const fourth=C.growthOutlook({...early,attack:3,speed:3,heads:3,materials:0});
assert.equal(fourth.milestone.title,'第4座弩头');assert.equal(fourth.milestone.remaining,1190);
const late=C.growthOutlook({...early,attack:11,speed:11,heads:4,materials:100});
assert.equal(late.next.effect,'箭力 190 → 208');assert.equal(late.next.remaining,315);
assert.equal(late.milestone.title,'城防满级');assert.equal(late.milestone.remaining,730);
assert.deepEqual(copy(C.growthOutlook({...early,attack:12,speed:12,heads:4})),{next:null,steps:[],milestone:null});
assert.equal(C.growthOutlook({...early,materials:1000}).next.remaining,0);
for(let rank=0;rank<=12;rank++)for(let heads=1;heads<=4;heads++){
  const p={...early,attack:rank,speed:rank,heads},original=copy(p),o=C.growthOutlook(p);
  assert.deepEqual(copy(p),original);assert.ok(o.next===null||o.next.remaining>=0&&o.milestone.remaining>=o.next.remaining);
}

// Old bests can already beat a new advanced threshold. They remain old bests,
// never evidence of completing an advanced run that did not exist at the time.
const memory=new Map(),key=P.key;let refuse=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(refuse)throw new Error('full');memory.set(k,v);}};
const loadout={attack:12,speed:12,heads:4,...C.loadouts.control};
const record={value:3,limit:12,runId:'old-best',seed:2,lives:30,loadout};
let p={...P.empty(),...loadout,materials:0,unlocked:14,cleared:[6,9,14],bestLives:{6:30,9:30,14:30},unlocks:['base','none','pierce','return','frost'],replays:{'cut-supply':{best:copy(record),last:copy(record)}}};
p.active=M.create(9,p,'legacy-live',2);delete p.active.objective.advancedLimit;
const legacy=copy(p.active);memory.set(key,JSON.stringify(p));const raw=memory.get(key);
let store=P.create(storage,()=>2);p=store.load();assert.equal(memory.get(key),raw);assert.deepEqual(copy(p.active),legacy);
assert.deepEqual(copy(P.replayStatus(p,C.replayGoal(9))),{base:true,advanced:false});
let s=p.active;s.phase='won';s.wave=3;s.stats.reinforcements=0;p=store.save(s);
assert.equal(p.replays['cut-supply'].best.value,0);assert.equal(p.replays['cut-supply'].advanced,undefined,'finishing a legacy in-flight run only records its original goal');
const oldBest=copy(p.replays['cut-supply'].best);
p=store.launch(9);s=p.active;assert.equal(s.objective.advancedLimit,6);
s.phase='won';s.wave=3;s.stats.reinforcements=9;
const beforeWrite=memory.get(key);refuse=true;assert.throws(()=>store.save(s),/保存失败/);refuse=false;
assert.equal(memory.get(key),beforeWrite);assert.equal(store.value().replays['cut-supply'].advanced,undefined);
p=store.save(s);assert.deepEqual(copy(p.replays['cut-supply'].best),oldBest);
assert.equal(p.replays['cut-supply'].advanced.best.value,9);assert.equal(P.replayStatus(p,C.replayGoal(9)).advanced,false);
const once=copy(p.replays);p=store.save(p.active);assert.deepEqual(copy(p.replays),once);
store=P.create(storage,()=>3);p=store.load();assert.deepEqual(copy(p.replays),once);
p=store.launch(9);s=p.active;s.phase='won';s.wave=3;s.stats.reinforcements=6;p=store.save(s);
assert.equal(p.replays['cut-supply'].advanced.best.limit,6);assert.equal(P.campaign(p).advancedGoals,1);
const achieved=copy(p.replays['cut-supply'].advanced.best);
p=store.launch(9);s=p.active;s.phase='lost';s.wave=3;s.stats.reinforcements=0;p=store.save(s);
assert.deepEqual(copy(p.replays['cut-supply'].advanced.best),achieved);
p=store.launch(9);s=p.active;delete s.objective.advancedLimit;s.phase='won';s.wave=3;s.stats.reinforcements=0;p=store.save(s);
assert.deepEqual(copy(p.replays['cut-supply'].advanced.best),achieved,'a later legacy-only checkpoint cannot erase or improve advanced history');
for(const badTrack of [null,{},[],{best:{...achieved,value:-1},last:achieved},{best:achieved,last:{...achieved,loadout:{}}}]){
  const bad=copy(p);bad.replays['cut-supply'].advanced=badTrack;assert.equal(P.valid(bad),false);
}

// All-perfect campaign directs the next action to an unfinished earned tier.
const complete={...P.empty(),unlocked:14,cleared:Array.from({length:15},(_,i)=>i),bestLives:Object.fromEntries(Array.from({length:15},(_,i)=>[i,30]))};
for(const goal of C.replayGoals)complete.replays[goal.id]={best:{...record,limit:goal.limit,value:goal.limit},last:{...record,limit:goal.limit,value:goal.limit}};
assert.equal(P.campaign(complete).goals,3);assert.equal(P.campaign(complete).advancedGoals,0);assert.equal(P.campaign(complete).nextGoal,'convoy-time');
complete.replays['convoy-time'].advanced={best:{...record,limit:50,value:50},last:{...record,limit:50,value:50}};
assert.equal(P.campaign(complete).nextGoal,'cut-supply');

// Actual natural campaigns from this same validation pass still contain growth
// at every map until capped. No change in fees, rewards or combat is needed.
const experience=JSON.parse(await readFile(new URL('../evidence/citadel-rhythm-experience-2026-12-10.json',import.meta.url),'utf8'));
const progression=experience.runs.map(r=>({route:r.route,seed:r.seed,levels:r.levels.map(l=>({level:l.level,growth:l.growth.length,attack:l.loadout.attack,speed:l.loadout.speed,heads:l.loadout.heads,lives:l.lives}))}));
assert.equal(progression.length,24);assert.ok(progression.every(r=>r.levels.length===C.levels.length&&r.levels.slice(0,15).every(l=>l.growth>0)));
await writeFile(new URL('../evidence/citadel-progression-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'Read-only growth previews, synthetic legacy/transaction fixtures, and 24 real-model natural campaigns from this same validation pass. Not human enjoyment or phone results.',previews:{early:a,evolved,fourth,late},progression,checks:['exact next benefit and cumulative milestone budget','previewing never spends or upgrades','same reward/fee curve preserves natural growth','old scores and live goals do not invent advanced achievements','new basic and advanced records settle atomically','failed saves, duplicate checkpoints, cold resume and defeats preserve results','later legacy checkpoints retain advanced history','all-perfect campaign points to an earned unfinished tier']},null,2)+'\n');
console.log('Citadel progression: growth promises, 24 earned campaigns, legacy-safe advanced records and next goals passed.');
