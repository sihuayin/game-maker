import assert from 'node:assert/strict';
import{execFileSync}from'node:child_process';import{mkdir,writeFile}from'node:fs/promises';import vm from'node:vm';
import{model}from'./helpers/citadel-simulation.mjs';import{earnCampaign}from'./helpers/citadel-finish.mjs';import{replayFight}from'./helpers/citadel-replay-variety.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),scope=vm.createContext({});for(const f of['config','model','progress'])vm.runInContext(execFileSync('git',['show',`c58895a7:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),scope);const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),runs=[],paired=[],refits=[],legacy=[],storageChecks=[];
const strength=plan=>copy(plan.queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
for(let l=0;l<20;l++)for(let wave=1;wave<=3;wave++)for(let seed=1;seed<=4;seed++)assert.deepEqual(copy(C.encounter(l,wave,seed)),copy(old.C.encounter(l,wave,seed)),'all first-clear plans stay exact');
for(const l of[14,19])for(let w=1;w<=3;w++)for(let seed=1;seed<=8;seed++)for(const id of[0,1]){
 const base=C.encounter(l,w,seed),p=C.encounter(l,w,seed,{version:1,id});assert.deepEqual(strength(p),strength(base));assert.deepEqual(copy(p.command??null),copy(base.command??null));assert.deepEqual(copy(p),copy(C.encounter(l,w,seed,{version:1,id})));for(const car of p.queue.filter(q=>q.kind&&q.fire&&q.horn))assert.equal(car.stage,id===1?'escort':car.stage,'combined vehicle stays together');assert.notEqual(C.scout(l,w,seed,{version:1,id:0}).headline,C.scout(l,w,seed,{version:1,id:1}).headline);
 const profile=P.empty(),s=M.create(l,profile,'patterns',seed);s.pattern={version:1,id};s.wave=w-1;M.begin(s,profile);assert.ok(M.valid(s));assert.ok(s.queue.every(q=>q.d===0));const cold=M.restore(copy(s));for(let i=0;i<100;i++){M.advance(s,.02);M.advance(cold,.02);assert.deepEqual(copy(s),copy(cold));}
}
for(const gear of['siege','swarm','control'])for(const seed of[2,1997]){
 const run=earnCampaign(api,gear,seed);runs.push(run);
 for(const l of[14,19])for(const id of[0,1])for(const policy of['idle','cannon','horn']){
  const p=copy(run.entries.find(e=>e.level===l&&e.profile.active.wave===0).profile);p.active.pattern={version:1,id};const{profile,...r}=replayFight(api,p,{policy});assert.ok(P.valid(profile));paired.push({level:l+1,gear,seed,pattern:id,policy,...r});
 }
 for(const l of[6,9,14])for(const choice of['stock','siege','crowd','control']){
  const p=copy(run.entries.find(e=>e.level===l&&e.profile.active.wave===0).profile);const{profile,...r}=replayFight(api,p,{policy:l===6?'shield':l===9?'horn':'cannon',choice});refits.push({level:l+1,gear,seed,choice,...r});
 }
}
for(const l of[15,20])for(const id of[0,1])assert.ok(new Set(paired.filter(r=>r.level===l&&r.pattern===id&&r.result==='won'&&r.policy!=='idle').map(r=>r.gear)).size>=2);
assert.ok(paired.some(a=>a.pattern===1&&paired.some(b=>b.pattern===0&&a.level===b.level&&a.gear===b.gear&&a.seed===b.seed&&a.policy===b.policy&&(a.lives!==b.lives||a.recruits!==b.recruits||a.stones!==b.stones))),'same troops with different timing change real outcomes');
const stock=r=>refits.find(b=>b.level===r.level&&b.gear===r.gear&&b.seed===r.seed&&b.choice==='stock');
assert.ok(refits.some(r=>r.choice!=='stock'&&(r.lives>stock(r).lives||r.recruits<stock(r).recruits||r.seconds<stock(r).seconds-1)));assert.ok(refits.some(r=>r.choice!=='stock'&&(r.lives<stock(r).lives||r.seconds>stock(r).seconds+1)));
// Both won and lost replays keep the exact pattern/seed, original offer, latest
// earned growth and remaining ammo. Result gear is frozen before free edits.
for(const phase of['won','lost']){
 const run=runs.find(r=>r.gear==='control'&&r.seed===2),entry=copy(run.entries.find(e=>e.level===19&&e.profile.active.wave===0).profile);entry.active.pattern={version:1,id:0};const result=replayFight(api,entry,{policy:phase==='won'?'cannon':'idle'});assert.equal(result.result,phase);
 const mem=new Map([[P.key,JSON.stringify(result.profile)]]);let fail=false;const storage={getItem:k=>mem.get(k)??null,setItem(k,v){if(fail)throw Error('full');mem.set(k,v);}};let store=P.create(storage,()=>2),p=store.load();assert.equal(M.comparison(p.active,p).record.runId,p.active.runId);const before=copy(p),record=copy(p.active.finishedBattle),materials=p.materials,rng=p.arsenal.rng;
 p=store.equipLoadout(p.active,'siege').profile;assert.equal(p.active.finishedBattle.loadout.item,record.loadout.item);assert.equal(p.active.loadout.item,'breaker');
 const action=()=>phase==='won'?store.rematch(p.active):store.retry(p.active),raw=mem.get(P.key);fail=true;assert.throws(action,/保存失败/);assert.equal(mem.get(P.key),raw);fail=false;p=action();
 assert.equal(p.materials,materials);assert.equal(p.arsenal.rng,rng);assert.equal(p.active.seed,before.active.seed);assert.deepEqual(copy(p.active.pattern),copy(before.active.pattern));assert.deepEqual(copy(p.active.previousBattle),record);assert.equal(p.active.loadout.item,'breaker');assert.equal(p.rockets.ammo,before.rockets.ammo);
 store=P.create(storage,()=>2);p=store.load();assert.equal(M.comparison(p.active,p).record.loadout.item,record.loadout.item);const a=copy(p.active);M.begin(a,p);const b=M.restore(copy(a));for(let i=0;i<300;i++){M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}storageChecks.push({phase,samePattern:true,atomic:true,frozenGear:record.loadout.item,ammo:p.rockets.ammo});
}
// Earlier live plans remain exact; new patterns are chosen only by fresh
// post-clear launches. No pattern or historical result invented on load.
const legacyRun=earnCampaign(old,'siege',2);
for(const l of[14,19])for(const w of[1,3]){const p=legacyRun.entries.find(e=>e.level===l&&e.profile.active.wave===w-1).profile,a=old.M.restore(copy(p.active));old.M.begin(a,p);for(let i=0;i<600;i++)old.M.advance(a,.02);const b=M.restore(copy(a));for(let i=0;i<600;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({level:l+1,wave:w,frames:600,exact:true});}
const end=copy(runs[0].end),mem=new Map([[P.key,JSON.stringify(end)]]),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>2);store.load();const ids=new Set();for(let i=0;i<8;i++){const p=store.launch(14);assert.equal(p.active.pattern.id,C.battlePattern(14,p.active.seed).id);ids.add(p.active.pattern.id);}assert.equal(ids.size,2);
// Do not fabricate the equipped gear of an old result already edited in an
// earlier release; loading/saving it stays without a historical gear record.
const unknown=copy(runs[0].end);delete unknown.active.finishedBattle;const historicMem=new Map([[P.key,JSON.stringify(unknown)]]),historic=P.create({getItem:k=>historicMem.get(k)??null,setItem:(k,v)=>historicMem.set(k,v)},()=>2);let historical=historic.load();historical=historic.save(historical.active);assert.equal(historical.active.finishedBattle,undefined);historical=historic.rematch(historical.active);assert.equal(historical.active.previousBattle,undefined);
for(const field of ['previousBattle','finishedBattle']){const bad=M.create(14,P.empty(),'bad-history',2);bad[field]=null;assert.equal(M.valid(bad),false);}
for(const patch of[{version:2,id:0},{version:1,id:2},{version:1,id:0,extra:1}]){const s=M.create(14,P.empty(),'bad');s.pattern=patch;assert.equal(M.valid(s),false);}
const out=new URL('../evidence/citadel-replay-variety-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics-and-campaigns.json',out),JSON.stringify({baseline:'c58895a7',method:'240 exact first-clear plans,96 same-strength variant plans,6 naturally earned20 campaigns,72 fixed-entry normal-ammo pattern/priority policies,72 refit comparisons. Actual won/lost same-pattern rematches, frozen result gear, atomic writes, legacy exact continuation. No phone/human or ad claim.',runs:runs.map(({entries,end,...r})=>r),paired,refits,storageChecks,legacy},null,2)+'\n');console.log('Citadel replay variety: same-army patterns, earned choice tradeoffs, frozen gear rematches, atomic storage and legacy passed.');
