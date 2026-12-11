import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));

for(const attack of [6,10,15,18]){
 const from={attack:attack-1,speed:attack-1,heads:4},to={...from,attack},g={from,to};
 const bow=C.growthReward(g,{weapon:'pierce',battery:'bows'}),mixed=C.growthReward(g,{weapon:'pierce',battery:'mixed'});
 if(attack===6){assert.equal(bow.title,'守城炮已解锁');assert.match(bow.lines[0],/当前继续全弩/);assert.match(C.growthSummary(g,{battery:'bows'}).title,/当前继续全弩/);}
 else{assert.equal(bow.title,C.appearance(to).name+'成型');assert.equal(mixed.title,C.cannonForm(to).name+'成型');assert.ok(!bow.lines.some(l=>/重炮/.test(l)));}
 const profile={...P.empty(),...from,materials:0,cleared:[14],battery:'bows'};
 if(attack===15||attack===18)assert.equal(C.growthOutlook(profile).milestone.title,C.appearance(to).name);
}

// Rearrange only regular foot soldiers. All machines, troop species, health,
// armour, elites, counts and normal flag travel survive the one-time trial.
const signature=q=>JSON.stringify(Object.fromEntries(Object.entries(q).filter(([k])=>!['at','lane','flank'].includes(k))));
const budgets=[];
for(const id of Object.keys(C.showcases))for(const seed of [1,2,3,4]){
 const kind=C.showcases[id].kind,level=id==='heads-2'?1:id==='heads-3'?2:id==='heads-4'?6:id==='evolution'?2:kind==='breaker'?15:kind==='bomb'?17:19;
 const profile={...P.empty(),attack:kind==='heads'?6:12,speed:6,heads:id.startsWith('heads')?Number(id.at(-1)):4,weapon:'pierce',core:'return',item:['breaker','bomb','frost'].includes(kind)?kind:'none',itemTier:2,showcases:{[id]:'pending'}};
 const plan=C.assault(level,id==='heads-3'||id==='heads-4'?3:1,seed),result=C.showcasePlan(plan,profile,C.levels[level].home);assert.ok(result,`${id} fits an existing encounter`);
 assert.equal(result.queue.length,plan.queue.length);assert.deepEqual(result.queue.map(signature).sort(),plan.queue.map(signature).sort());
 assert.deepEqual(copy(result.queue.filter(q=>q.kind==='vehicle')),copy(plan.queue.filter(q=>q.kind==='vehicle')));
 assert.deepEqual(copy(result.queue.filter(q=>q.elite)),copy(plan.queue.filter(q=>q.elite)));
 profile.showcases[id]='done';assert.equal(C.showcasePlan(plan,profile,C.levels[level].home),null);
 budgets.push({id,seed,level:level+1,count:plan.queue.length});
}

// First facts, no invented player history, one strongest highlight, persistence
// across duplicate saves/reload, and no partial achievement on failed write.
const memory=new Map([['kingdom-defense-siege-progress-v1','keep']]);let refuse=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(refuse)throw Error('full');memory.set(k,v);}};
const initial={...P.empty(),materials:0,attack:6,speed:6,heads:4,unlocked:14,cleared:[0,6,9,14],bestLives:{0:24,6:28,9:26,14:22}};
memory.set(P.key,JSON.stringify(initial));let store=P.create(storage,()=>2),p=store.load();assert.equal(memory.get(P.key),JSON.stringify(initial));
p=store.launch(0);p.active.phase='won';p.active.wave=3;p.active.lives=28;const raw=memory.get(P.key);refuse=true;assert.throws(()=>store.save(p.active),/保存失败/);refuse=false;assert.equal(memory.get(P.key),raw);assert.equal(store.value().bestLives[0],24);
p=store.save(p.active);assert.equal(P.highlight(p.active).detail,'城防最佳 24 → 28');const mark=copy(p.active.resultMark);p=store.save(p.active);assert.deepEqual(copy(p.active.resultMark),mark);const stale=copy(p.active);delete stale.resultMark;p=store.save(stale);assert.deepEqual(copy(p.active.resultMark),mark,'a duplicate old checkpoint cannot erase the saved highlight');
store=P.create(storage,()=>2);p=store.load();assert.equal(P.highlight(p.active).detail,'城防最佳 24 → 28');
p=store.launch(0);p.active.phase='won';p.active.wave=3;p.active.lives=30;p=store.save(p.active);assert.equal(P.highlight(p.active).title,'首次完美守城');
p=store.launch(0);p.active.phase='won';p.active.wave=3;p.active.lives=30;p=store.save(p.active);assert.equal(P.highlight(p.active),null,'equal records are not celebrated as new improvements');
p=store.launch(14);p.active.phase='won';p.active.wave=3;p.active.lives=26;p.active.stats.castleHits=3;p=store.save(p.active);assert.equal(P.highlight(p.active).title,'压制投石 · 首次进阶','challenge tier outranks a smaller health improvement');
p=store.launch(9);p.active.phase='lost';p.active.lives=0;p=store.save(p.active);assert.equal(P.highlight(p.active),null);
const old=copy(p);old.active.phase='won';delete old.active.finishedBattle;delete old.active.resultMark;memory.set(P.key,JSON.stringify(old));store=P.create(storage,()=>2);p=store.load();p=store.save(p.active);assert.equal(P.highlight(p.active),null,'an old finished record does not fabricate an old improvement');
const unknown={...initial,bestLives:{}};memory.set(P.key,JSON.stringify(unknown));store=P.create(storage,()=>2);p=store.load();p=store.launch(0);p.active.phase='won';p.active.wave=3;p.active.lives=30;p=store.save(p.active);assert.equal(P.highlight(p.active),null,'a cleared legacy map without saved health cannot prove its first perfect');
for(const resultMark of [{priorLives:31,perfect:true,basic:false,advanced:false},{priorLives:0,perfect:'yes',basic:false,advanced:false}]){const bad=copy(p.active);bad.resultMark=resultMark;assert.equal(M.valid(bad),false);}
assert.equal(P.valid({...p,showcases:{unknown:'done'}}),false);assert.equal(memory.get('kingdom-defense-siege-progress-v1'),'keep');

// Starting an earned pending trial is atomic. Only equipped II-tier items
// spend their trial, and the next wave cannot repeat a completed trial.
const prepared={...initial,showcases:{'bomb-2':'pending'},item:'bomb',unlocks:['base','none','bomb'],arsenal:{...P.empty().arsenal,ranks:{bomb:2}},cleared:[0,6,9,14,16],unlocked:17};
memory.set(P.key,JSON.stringify(prepared));store=P.create(storage,()=>2);p=store.load();p=store.launch(17);M.begin(p.active,p);assert.equal(p.active.showcase.id,'bomb-2');assert.equal(p.active.showcase.base.relays,0);assert.equal(M.showcaseNotice(p.active).fulfilled,false);
const begun=copy(p.active);refuse=true;assert.throws(()=>store.save(begun),/保存失败/);refuse=false;assert.equal(store.value().showcases['bomb-2'],'pending');
p=store.save(begun);assert.equal(p.showcases['bomb-2'],'done');const cold=M.restore(copy(p.active));for(let i=0;i<600;i++){M.advance(p.active,.02);M.advance(cold,.02);}assert.deepEqual(copy(p.active),copy(cold));
const observed=copy(p.active);M.showcaseNotice(p.active);assert.deepEqual(copy(p.active),observed);
p.active.stats.relays=1;assert.equal(M.showcaseNotice(p.active).fulfilled,true);p.active.phase='workshop';p=store.save(p.active);M.begin(p.active,p);assert.equal(p.active.showcase,undefined);

// Existing running queues use their saved rules and do not acquire a trial.
const ctx=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`c7232a82:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),ctx);
const prior=vm.runInContext('({M:CitadelModel,P:CitadelProgress})',ctx),legacyProfile={...prior.P.empty(),attack:8,speed:8,heads:4,weapon:'pierce',core:'return',item:'frost'},legacy=prior.M.create(14,legacyProfile,'frozen',2);prior.M.begin(legacy,legacyProfile);for(let i=0;i<900;i++)prior.M.advance(legacy,.02);const resumed=M.restore(copy(legacy));for(let i=0;i<1000;i++){prior.M.advance(legacy,.02);M.advance(resumed,.02);}assert.deepEqual(copy(resumed),copy(legacy));
const out=new URL('../evidence/citadel-growth-payoff-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('growth-payoff-mechanics.json',out),JSON.stringify({method:'Real configuration/model/storage fixtures; 28 same-budget trial plans and frozen c7232a82 continuation. Not human enjoyment, actual skill gain, or phone results.',budgets,checks:['bow/cannon growth names match current formation','head/evolution/II-tier trial preserves budgets and all machines','same-state trials never repeat','first perfect, personal health best and challenge first-tier facts','one strongest highlight and no fabricated old finished history','atomic save failures and duplicate/reload retain the same celebration','equipped tier unlocks are consumed at begin only','read-only trial notice and precise cold resume','pre-update live battle unchanged','first-mode save untouched']},null,2)+'\n');
console.log('Citadel growth payoff: truthful formations, same-budget trials, personal first/best facts, exact old resume and atomic saves passed.');
