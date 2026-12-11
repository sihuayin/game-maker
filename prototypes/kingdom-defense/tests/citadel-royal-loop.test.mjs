import {assertConvoyBudget} from './helpers/citadel-convoy-budget.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {assertSiegeBudget} from './helpers/citadel-siege-budget.mjs';
import {model} from './helpers/citadel-simulation.mjs';
import {meter} from './helpers/citadel-balance.mjs';
import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';
import {assertRoyalBudget} from './helpers/citadel-royal-budget.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),scope=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`ae3bbcc6:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),scope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),entries=[],runs=[],paired=[],legacy=[],resumes=[],budgets=[];
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
 const a=C.encounter(level,wave,seed),b=old.C.encounter(level,wave,seed);
 if(a.stoneVersion){assert.equal(level,19);assert.equal(a.stoneVersion,1);b.stoneVersion=1;}
 if(a.convoyVersion){assertConvoyBudget(a,b,level,wave);continue;}
 if(a.siegeVersion){assertSiegeBudget(a,b,level,wave);continue;}
 if(!a.royalVersion){assert.deepEqual(copy(a),copy(b));continue;}
 assertRoyalBudget(a,b,level,wave);assert.deepEqual(copy(a),copy(C.encounter(level,wave,seed)));assert.equal(C.refitOffer(level,seed),null);
 const p=P.empty(),s=M.create(level,p,'royal-budget',seed);s.wave=wave-1;M.begin(s,p);assert.ok(M.valid(s));assert.ok(s.queue.every(q=>q.d===0));
 for(const mutate of [s=>s.assault.royalVersion=2,s=>delete s.assault.royalVersion,s=>delete s.assault.pacingVersion,s=>{s.wave=2;s.command={version:1,charges:2,remaining:0,lane:null};}]){const bad=copy(s);mutate(bad);assert.equal(M.valid(bad),false);}
 const strength=copy(a.queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 const first=budgets.find(r=>r.level===level+1&&r.wave===wave);if(first)assert.deepEqual(strength,first.strength,'seeds change routes, not strength');
 budgets.push({level:level+1,wave,seed,groups:copy(a.groups),strength});
}
function campaign(api,gear,formation,seed,version){
 const {C,M,P}=api,mem=new Map(),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>seed);let p=store.load();const levels=[],showcases=[];
 for(let level=0;level<13;level++){
  p=store.launch(level);let s=p.active,observation;const control=commandController(M),waves=[];
  for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
   if(s.phase==='workshop'){
    const preset=C.loadouts[commandGear(gear,level,formation)];for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot])){p=store.equip(s,slot,preset[slot]).profile;s=p.active;}
    if(C.artilleryCount(p)){p=store.formation(s,formation).profile;s=p.active;}
    if(version==='old'&&level>=10)entries.push({level,wave:s.wave+1,gear,formation,seed,profile:copy(p)});
    M.begin(s,p);if(level>=10)observation=meter(C,M,s);
    if(s.showcase?.id==='cannon-1')showcases.push({level:level+1,wave:s.wave,fulfilled:false});
   }
   applyOrder(M,s,control(s));const phase=s.phase;M.advance(s,.02);observation?.sample(s);
   if(s.showcase?.id==='cannon-1'&&M.showcaseNotice(s)?.fulfilled)showcases.at(-1).fulfilled=true;
   if(phase==='wave'&&s.phase!=='wave'&&observation)waves.push(observation.finish(s));
   if(s.phase!==phase){p=store.save(s);s=p.active;assert.ok(P.valid(p));}
  }
  assert.equal(s.phase,'won',`${version}/${gear}/${formation}/${seed}/map${level+1}`);
  levels.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),growth:{attack:p.attack,speed:p.speed,heads:p.heads},materials:p.materials,recruits:s.stats.reinforcements,commands:s.stats.commands??0,cannon:s.stats.maxCannonKills??0,blast:s.stats.maxBlastKills,...(level>=10?{waves}:{}),highlight:copy(P.highlight(s))});
 }
 if(version==='current'&&formation==='mixed'){assert.equal(showcases.length,1);assert.ok(showcases[0].fulfilled,'earned heavy cannon still produces a real multikill');}
 return {version,gear,formation,seed,levels,showcases};
}
for(const gear of ['siege','swarm','control'])for(const formation of ['mixed','bows'])for(const seed of [2,1997])for(const [version,a]of [['old',old],['current',api]])runs.push(campaign(a,gear,formation,seed,version));
for(const r of runs.filter(r=>r.version==='current')){const before=runs.find(b=>b.version==='old'&&b.gear===r.gear&&b.formation===r.formation&&b.seed===r.seed);assert.deepEqual(r.levels.slice(0,10),before.levels.slice(0,10),'first ten maps and their exact earned outcomes are untouched');}
function fight(entry,policy,{gear=entry.gear,growth}={}){
 const p=copy(entry.profile),s=p.active;if(growth)Object.assign(p,growth);delete p.rockets;delete s.rockets;
 for(const slot of ['weapon','core','item']){assert.ok(p.unlocks.includes(C.loadouts[gear][slot]));p[slot]=C.loadouts[gear][slot];}
 M.begin(s,p);const control=commandController(M),observation=meter(C,M,s),before=copy(s.stats);let first,result=null;
 for(let i=0;i<12000&&!['won','lost','recovery'].includes(s.phase);i++){
  if(policy==='wrong'&&s.command?.charges&&!s.command.remaining){const target=M.activeParts(s).find(({p})=>p.kind==='hull'&&M.withinRange(s,p));if(target){M.focus(s,'hull');M.selectLane(s,target.m.lane);}}
  else if(policy!=='idle'){const order=control(s);if(order){first??=s.clock;if(s.clock-first>=({prompt:0,delayed:2,late:5}[policy]))applyOrder(M,s,order);}}
  M.advance(s,.02);observation.sample(s);result??=M.commandResult(s)?.text;
 }
 assert.ok(M.valid(s));assert.ok(['won','lost','recovery'].includes(s.phase));assert.ok((s.stats.commands??0)-(before.commands??0)<=2);
 const r=observation.finish(s);return {phase:s.phase,lives:s.lives,seconds:r.seconds,recruits:r.stats.reinforcements,leaks:r.stats.leaks,quiet:r.quietAfterContact,cannon:s.stats.maxCannonKills??0,blast:s.stats.maxBlastKills,orders:(s.stats.commands??0)-(before.commands??0),result,events:copy(s.events.filter(e=>['command-started','command-intercepted','part-destroyed'].includes(e.kind)))};
}
for(const e of entries.filter(e=>e.wave===3))for(const policy of ['idle','wrong','prompt','delayed','late'])paired.push({level:e.level+1,gear:e.gear,formation:e.formation,seed:e.seed,policy,...fight(e,policy)});
const match=(r,policy)=>paired.find(x=>x.level===r.level&&x.gear===r.gear&&x.formation===r.formation&&x.seed===r.seed&&x.policy===policy);
for(const level of [11,12,13]){
 const prompt=paired.filter(r=>r.level===level&&r.policy==='prompt');assert.ok(new Set(prompt.filter(r=>r.lives>0).map(r=>r.gear)).size>=2,'at least two earned equipment routes without temporary ammunition');
 assert.ok(prompt.some(r=>r.lives>match(r,'idle').lives||r.recruits<match(r,'idle').recruits),'decisions change the actual outcome');
 assert.ok(prompt.some(r=>r.lives>match(r,'late').lives||r.recruits<match(r,'late').recruits),'late commands can miss a real window');
}
assert.ok(paired.some(r=>r.level===11&&r.policy==='prompt'&&r.lives>=match(r,'idle').lives+2&&r.result?.includes('金标')));
assert.ok(paired.some(r=>r.level===12&&r.policy==='prompt'&&r.lives>=match(r,'idle').lives+10&&r.result?.includes('冲锋已止')));
assert.ok(paired.some(r=>r.level===13&&r.policy==='prompt'&&r.recruits<=match(r,'idle').recruits-3));
assert.ok(paired.some(r=>r.policy==='prompt'&&r.lives<match(r,'idle').lives),'spending every order is not universally optimal');
assert.ok(paired.some(r=>r.level===13&&r.policy==='prompt'&&new Set(r.events.filter(e=>e.kind==='command-started').map(e=>e.lane)).size===2),'two real horn fronts can demand a turn of fire');
// Restore old live queues exactly; only a fresh beginning gets the new plan.
for(const level of [10,11,12])for(const wave of [1,3]){
 const entry=entries.find(e=>e.level===level&&e.wave===wave&&e.gear==='control'),p=entry.profile,a=old.M.restore(copy(p.active));old.M.begin(a,p);for(let i=0;i<650;i++)old.M.advance(a,.02);const b=M.restore(copy(a));
 for(let i=0;i<700;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({level:level+1,wave,frames:700,exact:true});
 const state=M.restore(copy(p.active));M.begin(state,p);for(let i=0;i<800;i++)M.advance(state,.02);const restored=M.restore(copy(state));for(let i=0;i<400;i++){M.advance(state,.02);M.advance(restored,.02);assert.deepEqual(copy(state),copy(restored));}resumes.push({level:level+1,wave,frames:400,exact:true});
}
// Failed writes do not grant orders, reroll the encounter or alter ammunition.
const e=entries.find(e=>e.level===10&&e.wave===3&&e.gear==='siege'),memory=new Map([[P.key,JSON.stringify(e.profile)]]);let refuse=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(refuse)throw Error('full');memory.set(k,v);}};let store=P.create(storage,()=>2),p=store.load(),s=copy(p.active);M.begin(s,p);
const control=commandController(M);for(let i=0;i<2200;i++){const order=control(s);if(order){applyOrder(M,s,order);break;}M.advance(s,.02);}assert.equal(s.command.charges,1);
const savedBefore=memory.get(P.key);refuse=true;assert.throws(()=>store.save(s),/保存失败/);assert.equal(memory.get(P.key),savedBefore);refuse=false;p=store.save(s);store=P.create(storage,()=>2);assert.deepEqual(copy(store.load().active),copy(p.active));assert.equal(p.active.command.charges,1);
// Ordinary shots cannot claim a command interception, and contact notices
// always refer to a genuinely present unit, even after the one-off trial.
const ordinary=copy(s),target=ordinary.enemies.find(e=>e.elite&&!e.dead&&M.withinRange(ordinary,e));assert.ok(target);const before=ordinary.events.filter(e=>e.kind==='command-intercepted').length;M.damage(ordinary,target,target.hp,{kind:'main',shot:98765});assert.equal(ordinary.events.filter(e=>e.kind==='command-intercepted').length,before);
for(const level of [10,11,12]){
 const p=entries.find(e=>e.level===level&&e.wave===3&&e.gear==='control').profile,s=M.restore(copy(p.active));M.begin(s,p);assert.equal(M.cue(s),null);const heard=new Set();
 for(let i=0;i<4000&&!['recovery','won','lost'].includes(s.phase);i++){M.advance(s,.02);const g=M.cue(s);if(g&&!heard.has(g.id)){assert.ok([...s.enemies,...s.machines].some(u=>!u.dead&&u.stage===g.id&&(u.parts?u.parts.some(p=>!p.dead&&M.withinRange(s,p)):M.withinRange(s,u))));heard.add(g.id);}}
 assert.equal(heard.size,3);
}
const out=new URL('../evidence/citadel-royal-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('mechanics-and-campaigns.json',out),JSON.stringify({method:'240 frozen ae3bbcc6 plan comparisons; 24 old/current naturally earned thirteen-map campaigns across three loadouts, both formations and two seeds. Free iron preparation for the heavy-shield maps, max two existing four-second final-wave orders. 180 fixed-entry wave comparisons remove only temporary ammo; six exact old and six current live continuations, failed/cold saves, real projectile results and actual contact. No player scaling, gifts, ads, human or phone claim.',budgets,runs,paired,legacy,resumes},null,2)+'\n');
console.log('Citadel royal: earned cannon/flank/ram/horn choices, bounded results, retained 51 waves and exact saves passed.');
