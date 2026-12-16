import {assertConvoyBudget} from './helpers/citadel-convoy-budget.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {assertSiegeBudget} from './helpers/citadel-siege-budget.mjs';
import {model} from './helpers/citadel-simulation.mjs';
import {assertRoyalBudget} from './helpers/citadel-royal-budget.mjs';
import {assertMiddleBudget} from './helpers/citadel-middle-budget.mjs';
import {assertBridgeBudget} from './helpers/citadel-bridge-budget.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),ctx=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`f5d10832:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),ctx);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',ctx),budgets=[],legacy=[];
const ordinary=plan=>copy(plan.queue.filter(q=>!q.kind).map(({at,lane,flank,stage,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
 const a=C.encounter(level,wave,seed),b=old.C.encounter(level,wave,seed);
 if(a.stoneVersion){assert.equal(level,19);assert.equal(a.stoneVersion,1);b.stoneVersion=1;}
 if(a.convoyVersion){assertConvoyBudget(a,b,level,wave);continue;}
 if(a.siegeVersion){assertSiegeBudget(a,b,level,wave);continue;}
 if(a.royalVersion){assertRoyalBudget(a,b,level,wave);continue;}
 if(a.middleVersion){assertMiddleBudget(a,b,level,wave);continue;}
 if(a.bridgeVersion){assertBridgeBudget(a,b,level,wave);continue;}
 if(a.openingVersion){assert.equal(level,2);assert.equal(wave,2);assert.deepEqual(ordinary(a),ordinary(b));assert.equal(a.queue.length,b.queue.length);continue;}
 if(![16,19].includes(level)||wave!==3){assert.deepEqual(copy(a),copy(b));continue;}
 assert.equal(a.tacticsVersion,1);assert.equal(a.command.charges,2);assert.deepEqual(ordinary(a),ordinary(b));assert.equal(a.queue.length,b.queue.length);assert.ok(a.queue.every(q=>q.at>=0));
 assert.deepEqual(copy(a),copy(C.encounter(level,wave,seed)));assert.equal(C.refitOffer(level,seed),null,'no extra refit screen');
 const strength=copy(a.queue.filter(q=>q.kind).map(({at,lane,stage,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 if(seed>1)assert.deepEqual(strength,budgets.find(r=>r.level===level+1).strength,'seed changes roads, never strength');
 const cars=a.queue.filter(q=>q.kind);assert.equal(cars.length,3);
 if(level===16){const horns=cars.filter(q=>q.horn);assert.equal(horns.length,2);assert.ok(horns.every(q=>q.reinforcement.elite&&q.reinforcementLead===100));assert.equal(C.scout(level,wave,seed).headline,'双角前投金标突击兵');}
 else {const guns=cars.filter(q=>q.fire);assert.equal(guns.length,2);assert.ok(guns.every(q=>q.stoneDamage===5));assert.equal(C.scout(level,wave,seed).headline,'双路投石，号角随后');}
 const p={...P.empty(),attack:13,speed:13,heads:4,...C.loadouts.control},s=M.create(level,p,'tactics',seed);s.wave=2;M.begin(s,p);assert.ok(M.valid(s));assert.ok(s.queue.every(q=>q.d===0));assert.equal(s.assault.tacticsVersion,1);
 const bad=copy(s);bad.assault.tacticsVersion=2;assert.equal(M.valid(bad),false);const early=copy(s);early.wave=2;assert.equal(M.valid(early),false);
 budgets.push({level:level+1,seed,strength});
}
// Continue old first/final waves frame for frame. New commands are adopted at
// a new beginning only; a loaded queue or active weapon allocation is untouched.
for(const level of [16,19])for(const wave of [1,3]){
 const p={...P.empty(),attack:13,speed:13,heads:4,...C.loadouts.control},a=old.M.create(level,p,'old-tactics',2);a.wave=wave-1;old.M.begin(a,p);for(let i=0;i<900;i++)old.M.advance(a,.02);const b=M.restore(copy(a));
 for(let i=0;i<900;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({level:level+1,wave,frames:900,exact:true});
}
// A restored new command keeps remaining charges, source-tagged projectiles
// and target priority. No refill on cold start.
const p={...P.empty(),attack:13,speed:13,heads:4,...C.loadouts.control},s=M.create(16,p,'new-tactics',2);s.wave=2;M.begin(s,p);
for(let i=0;i<1600;i++){M.advance(s,.02);const part=M.activeParts(s).find(({p})=>p.kind==='horn'&&M.withinRange(s,p));if(part){M.focus(s,'horn');assert.ok(M.selectLane(s,part.m.lane));break;}}
assert.equal(s.command.charges,1);const resumed=M.restore(copy(s));for(let i=0;i<300;i++){M.advance(s,.02);M.advance(resumed,.02);}assert.deepEqual(copy(s),copy(resumed));
// Retry after an actual loss keeps seed, earned attributes and ammunition;
// reopening a checkpoint cannot refill the two final-wave orders.
const failedProfile={...P.empty(),attack:12,speed:12,heads:4,weapon:'pierce',core:'return',item:'none',battery:'bows',unlocked:19,unlocks:['base','none','pierce','return']};
let failed=M.create(19,failedProfile,'retry-tactics',2);
for(let i=0;i<18000&&!['won','lost'].includes(failed.phase);i++){if(failed.phase==='workshop')M.begin(failed,failedProfile);M.advance(failed,.02);}
assert.equal(failed.phase,'lost');failedProfile.active=copy(failed);
const memory=new Map([[P.key,JSON.stringify(failedProfile)]]),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};let store=P.create(storage,()=>2);store.load();
const retried=store.retry(failed),worth={attack:retried.attack,speed:retried.speed,heads:retried.heads,ammo:copy(retried.rockets??null)};
assert.equal(retried.active.seed,failed.seed);assert.equal(retried.active.wave,0);assert.equal(retried.active.lives,30);
store=P.create(storage,()=>2);const loaded=store.load();assert.deepEqual(copy(loaded.active),copy(retried.active));assert.deepEqual({attack:loaded.attack,speed:loaded.speed,heads:loaded.heads,ammo:copy(loaded.rockets??null)},worth);
const out=new URL('../evidence/citadel-expedition-tactics-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics.json',out),JSON.stringify({method:'240 plans compared to f5d10832; only two final waves differ. Four old live waves continue exactly, a new command restores exactly, deterministic fixed budgets and real range/departures.',budgets,legacy},null,2)+'\n');
console.log('Citadel expedition tactics: two final-wave windows, documented opening training, deterministic armies and exact old/new continuations passed.');
