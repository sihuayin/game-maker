import {commandController,applyOrder} from './helpers/citadel-command.mjs';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const file of ['config','model','progress','playtest'])vm.runInContext(await readFile(new URL(`../citadel/${file}.js`,import.meta.url),'utf8'),scope);
const {C,M,P,T}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress,T:CitadelPlaytest})',scope),copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(C.levels.length,20);assert.equal(C.replayGoals.length,3);
const results=[],control=commandController(M);
for(const goal of C.replayGoals)for(const [gear,parts]of Object.entries(C.loadouts))for(const seed of [1,2,3,4,5,6,7,8])for(const focus of ['hull',goal.level===14?'cannon':'horn']){
  const profile={...P.empty(),attack:12,speed:12,heads:4,...parts,cleared:[goal.level]},s=M.create(goal.level,profile,'compare',seed);
  assert.deepEqual(copy(s.objective),{id:goal.id,limit:goal.limit,advancedLimit:goal.advancedLimit});
  for(let n=0;n<15000&&!['won','lost'].includes(s.phase);n++){if(s.phase==='workshop'){M.begin(s,profile);M.focus(s,focus);}applyOrder(M,s,control(s));M.advance(s,.02);}
  assert.ok(['won','lost'].includes(s.phase));assert.ok(M.valid(s));
  results.push({goal:goal.id,gear,seed,focus,result:s.phase,value:C.goalValue(s,goal),limit:s.objective.limit,advancedLimit:s.objective.advancedLimit,achieved:s.phase==='won'&&C.goalValue(s,goal)<=s.objective.limit,advancedAchieved:s.phase==='won'&&C.goalValue(s,goal)<=s.objective.advancedLimit,lives:s.lives});
}
// Permanent cannon growth can make early goals easy at the cap. Verify their
// basic/advanced distinction at earned intermediate growth as well.
const progressionResults=[];
for(const goal of C.replayGoals)for(const [gear,parts]of Object.entries(C.loadouts))for(const focus of ['hull',goal.level===14?'cannon':'horn']){
  const profile={...P.empty(),attack:9,speed:9,heads:4,...parts,cleared:[goal.level]},s=M.create(goal.level,profile,'growth-compare',2);
  for(let n=0;n<15000&&!['won','lost'].includes(s.phase);n++){if(s.phase==='workshop'){M.begin(s,profile);M.focus(s,focus);}applyOrder(M,s,control(s));M.advance(s,.02);}
  const value=C.goalValue(s,goal);progressionResults.push({goal:goal.id,gear,focus,rank:9,result:s.phase,value,achieved:s.phase==='won'&&value<=goal.limit,advancedAchieved:s.phase==='won'&&value<=goal.advancedLimit});
}
for(const goal of C.replayGoals){
  const rows=results.filter(r=>r.goal===goal.id);
  assert.ok(new Set(rows.filter(r=>r.achieved).map(r=>r.gear)).size>=2,'a challenge is not locked to one prescribed loadout');
  assert.ok(new Set(rows.filter(r=>r.advancedAchieved).map(r=>r.gear)).size>=2,'advanced goals also have more than one equipment solution');
  assert.ok([...rows,...progressionResults.filter(r=>r.goal===goal.id)].some(r=>r.achieved&&!r.advancedAchieved),'advanced goals distinguish ordinary successes along growth; capped cannon may exceed early goals');
}
const armed={...P.empty(),attack:8,speed:8,heads:4,...C.loadouts.control,cleared:[9]},a=M.create(9,armed,'invariant',2),b=copy(a);delete b.objective;
for(let i=0;i<1200;i++){
  if(a.phase==='workshop'){M.begin(a,armed);M.begin(b,armed);}
  M.advance(a,.02);M.advance(b,.02);
}
const compared=copy(a);delete compared.objective;assert.deepEqual(compared,copy(b),'optional objectives do not change the combat model');
assert.equal(M.create(9,{...armed,cleared:[]},'first').objective,undefined,'first clear remains ordinary campaign play');
const resumed=M.restore(copy(a));for(let i=0;i<250;i++){M.advance(a,.02);M.advance(resumed,.02);}assert.deepEqual(copy(a),copy(resumed));
for(const value of [null,[],{id:'silence-stones',limit:12},{id:'cut-supply',limit:NaN},{id:'cut-supply',limit:-1},{id:'cut-supply',limit:12,extra:1},...[-1,NaN,12,13,'6'].map(advancedLimit=>({id:'cut-supply',limit:12,advancedLimit}))]){const bad=copy(a);bad.objective=value;assert.equal(M.valid(bad),false);}

// A synthetic cleared profile isolates persistence/error cases; battle metric
// results above come from the real unchanged model, not these won fixtures.
const memory=new Map(),key=P.key;let full=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(full)throw new Error('disk full');memory.set(k,v);}};
let p={...P.empty(),attack:8,speed:8,heads:4,...C.loadouts.control,unlocks:['base','none','pierce','return','frost'],unlocked:10,cleared:[6,9],bestLives:{6:30,9:30}};
delete p.replays;memory.set(key,JSON.stringify(p));const legacyRaw=memory.get(key);
let store=P.create(storage,()=>1);p=store.load();assert.deepEqual(copy(p.replays),{});assert.equal(memory.get(key),legacyRaw,'reading legacy progress does not overwrite it');
p=store.launch(9);let s=p.active;s.phase='won';s.wave=3;s.clock=60;s.stats.reinforcements=9;
const battleLoadout=copy(s.loadout),before=memory.get(key);full=true;assert.throws(()=>store.save(s),/保存失败/);full=false;assert.equal(memory.get(key),before);assert.deepEqual(copy(store.value().replays),{});
p=store.save(s);assert.equal(p.replays['cut-supply'].last.value,9);assert.deepEqual(copy(p.replays['cut-supply'].last.loadout),battleLoadout);
const once=copy(p.replays);s=p.active;p=store.save(s);assert.deepEqual(copy(p.replays),once,'repeated won checkpoints cannot recount or rewrite a run');
store=P.create(storage,()=>2);p=store.load();assert.deepEqual(copy(p.replays),once);
p=store.launch(9);s=p.active;s.phase='lost';s.wave=3;s.stats.reinforcements=0;p=store.save(s);assert.deepEqual(copy(p.replays),once,'a defeat cannot set a misleading zero-spawn record');
p=store.launch(9);s=p.active;s.phase='won';s.wave=3;s.clock=61;s.stats.reinforcements=20;p=store.save(s);assert.equal(p.replays['cut-supply'].best.value,9);assert.equal(p.replays['cut-supply'].last.value,20);
p=store.launch(9);s=p.active;s.phase='won';s.wave=3;s.clock=62;s.stats.reinforcements=3;p=store.save(s);assert.equal(p.replays['cut-supply'].best.value,3);
const corrupt=copy(p);corrupt.replays['cut-supply'].best.value=-1;assert.equal(P.valid(corrupt),false);
const old=copy(p);old.active=M.create(9,{...p,cleared:[]},'old-first',2);old.active.phase='won';old.active.wave=3;memory.set(key,JSON.stringify(old));store=P.create(storage,()=>3);p=store.load();const savedRecords=copy(p.replays);p=store.save(p.active);assert.deepEqual(copy(p.replays),savedRecords,'opening an old win does not invent challenge records');

// Voluntary self-report entries are local, bounded, validated and distinct
// from automatic actions. This is a synthetic survey, not human testimony.
const d=T.create(storage,()=>1000,true),answers=Object.fromEntries(T.questions.map(q=>[q.id,q.options[0][0]]));
assert.equal(d.report().feedback.length,0);assert.equal(d.feedback(10,'synthetic-survey',answers),true);
assert.equal(d.report().feedback.length,1);assert.equal(d.report().feedback[0].source,'self-report');
assert.equal(d.feedback(10,'synthetic-survey',answers),true);assert.equal(d.report().feedback.length,1);
assert.equal(d.feedback(10,'invalid',{...answers,memory:'made-up'}),false);
const cold=T.create(storage,()=>2000);assert.deepEqual(copy(cold.report().feedback),copy(d.report().feedback));
full=true;assert.equal(cold.feedback(10,'synthetic-survey',answers),false);assert.ok(cold.report().storageError);full=false;cold.flush();assert.equal(cold.report().storageError,'');
for(let n=0;n<23;n++)cold.feedback(7,'synthetic-'+n,answers);assert.equal(cold.report().feedback.length,20);
cold.count('replay-start');cold.count('focus-change');cold.count('preset-switch');assert.equal(cold.report().funnel['replay-start'],1);
assert.equal(T.create(storage,()=>3000,true).report().feedback.length,0);
await writeFile(new URL('../evidence/citadel-replay-objectives-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'144 capped-growth plus 18 intermediate-growth real-model challenge comparisons. Basic and advanced limits share combat; early goals may be surpassed by permanent cannon growth. Separate synthetic profiles, storage errors and survey choices test persistence; no human survey, real phone or ad-revenue result.',results,progressionResults,checks:['two or more loadouts can achieve each basic and advanced goal','advanced goals distinguish ordinary successes along growth','objective is available only after the map was cleared','objective leaves combat identical','snapshot owns target and resumes exactly','old progress loads without writes or invented records','best and latest won records retain actual battle loadout','failed saves roll back and repeated wins are idempotent','defeats cannot set records','voluntary local-only survey is validated, bounded and cold-restored','survey storage errors do not stop game progress']},null,2)+'\n');
console.log('Citadel replay: 162 growth/challenge comparisons, objective-invariant combat, earned access, records, save rollback and voluntary feedback passed.');
