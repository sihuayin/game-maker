import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {commandController,applyOrder} from './helpers/citadel-command.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
for(const level of [6,9,14])for(let wave=1;wave<=3;wave++){
 let first;
 for(const seed of [1,2,3,4]){const plan=C.encounter(level,wave,seed),base=C.assault(level,wave,seed);
  const infantry=queue=>copy(queue.filter(q=>q.kind!=='vehicle').map(q=>{if(!plan.middleVersion&&!plan.siegeVersion)return q;const {at,lane,stage,flank,...strength}=q;return strength;})).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  assert.deepEqual(infantry(plan.queue),infantry(base.queue),'ordinary strength stays fixed; map ten authors arrivals');
  const strength=copy(plan.queue.filter(q=>q.kind==='vehicle').map(({at,lane,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));first??=strength;assert.deepEqual(strength,first,'seeds rotate roads, never secretly increase the authored pressure');
 }
}
const armed={...P.empty(),attack:6,speed:6,heads:4,...C.loadouts.control,battery:'bows'};
let s=M.create(6,armed,'command-unit');M.begin(s,armed);assert.deepEqual(copy(s.command),{version:1,feedback:1,charges:2,lane:null,remaining:0});
assert.equal(M.selectLane(s,'north'),false);s.phase='wave';s.queue=[];
for(const lane of s.lanes)M.spawn(s,{lane,d:M.route(s,lane).length-200,hp:10000});
const stock=copy(s.rockets??null),power=C.power(armed.attack);assert.ok(M.selectLane(s,'north'));assert.equal(s.command.charges,1);assert.equal(s.command.remaining,4);
const jobs=M.allocation(s).jobs;assert.equal(jobs.filter(j=>j.lane==='north').length,3);assert.equal(jobs.filter(j=>j.lane!=='north').length,1);assert.equal(C.power(armed.attack),power,'orders redistribute unchanged firepower');
assert.equal(M.selectLane(s,'east'),false,'cannot spam a fresh duration or switch the active order');assert.equal(s.command.charges,1);
const resumed=M.restore(copy(s));for(let n=0;n<50;n++){M.advance(s,.02);M.advance(resumed,.02);}assert.deepEqual(copy(s),copy(resumed));assert.deepEqual(copy(s.rockets??null),stock);
assert.ok(M.selectLane(s,'auto'));assert.equal(s.command.remaining,0);assert.equal(s.command.charges,1);assert.equal(s.priority,'auto');
assert.ok(M.selectLane(s,'east'));assert.equal(s.command.charges,0);for(let i=0;i<210;i++)M.advance(s,.02);assert.equal(s.command.remaining,0);assert.equal(s.priority,'auto');assert.equal(M.selectLane(s,'east'),false);
const nullQueue=copy(s);nullQueue.queue=[null];assert.equal(M.valid(nullQueue),false);
const before=copy(s);M.commandNotice(s);M.pressureNotice(s);assert.deepEqual(copy(s),before);
for(const change of [c=>c.charges=3,c=>c.charges=-1,c=>c.remaining=5,c=>{c.remaining=2;c.lane='bad';}]){const bad=copy(s);change(bad.command);assert.equal(M.valid(bad),false);}
// Broken shields cancel a real charge; the timer, speed and actual impact
// are in the saved queue/vehicle, not reconstructed from current config.
s=M.create(6,armed,'ram');M.begin(s,armed);s.phase='wave';s.queue=[{at:999,lane:'north',hp:1}];s.cooldown=999;
const q=C.encounter(6,1,2).queue.find(q=>q.rush),car=M.makeMachine(s,{...q,lane:'north',d:C.entryDistance(M.route(s,'north'),250),shield:100});
M.advance(s,.02);assert.equal(car.rush.phase,'windup');const shield=car.parts.find(p=>p.kind==='shield');M.damage(s,shield,1000,{kind:'main'});const d=car.d;M.advance(s,.02);assert.equal(car.rush.phase,'broken');assert.ok(car.d-d<1,'broken shield resumes ordinary march rather than a charge');
const ctx=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`b726686d:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),ctx);
const prior=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',ctx),legacyFrames=[];
for(const level of [6,9,14]){const a=prior.M.create(level,armed,'old-wave',2);prior.M.begin(a,armed);for(let i=0;i<800;i++)prior.M.advance(a,.02);const b=M.restore(copy(a));for(let i=0;i<900;i++){prior.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacyFrames.push({level:level+1,frames:900,exact:true});}
// Earn entry attributes and stocks from the previous release, then freeze
// them for paired new-encounter comparisons. Nothing is granted or rerolled.
const entries=new Map();for(const gear of ['siege','swarm','control']){const memory=new Map(),store=prior.P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2);let p=store.load();for(let level=0;level<15;level++){p=store.launch(level);let state=p.active;if([6,9,14].includes(level))entries.set(`${gear}/${level}`,copy(p));for(let i=0;i<22000&&!['won','lost'].includes(state.phase);i++){if(state.phase==='workshop'){for(const slot of ['weapon','core','item'])if(p.unlocks.includes(prior.C.loadouts[gear][slot])){p=store.equip(state,slot,prior.C.loadouts[gear][slot]).profile;state=p.active;}prior.M.begin(state,p);}const phase=state.phase;prior.M.advance(state,.02);if(phase!==state.phase){p=store.save(state);state=p.active;}}}}
const comparisons=[];
for(const level of [6,9,14])for(const gear of ['siege','swarm','control'])for(const seed of [1,2,3,4])for(const policy of ['idle','orders']){
 const p=entries.get(`${gear}/${level}`),state=M.create(level,p,'paired',seed),control=commandController(M);let actions=0;
 for(let i=0;i<22000&&!['won','lost'].includes(state.phase);i++){if(state.phase==='workshop')M.begin(state,p);if(policy==='orders')actions+=applyOrder(M,state,control(state));M.advance(state,.02);}
 assert.ok(['won','lost'].includes(state.phase));assert.ok((state.stats.commands??0)<=6);assert.ok(actions<=9);
 comparisons.push({level:level+1,gear,seed,policy,result:state.phase,lives:state.lives,seconds:+state.clock.toFixed(2),orders:state.stats.commands??0,actions,reinforcements:state.stats.reinforcements,losses:copy(M.debrief(state).totals),entry:{attack:p.attack,speed:p.speed,heads:p.heads,rockets:copy(p.rockets??null)}});
}
for(const level of [7,10,15])assert.ok(new Set(comparisons.filter(r=>r.level===level&&r.policy==='orders'&&r.result==='won').map(r=>r.gear)).size>=2,'each encounter has at least two equipment solutions at earned entry growth');
for(const level of [10,15])assert.ok(comparisons.some(a=>a.level===level&&a.policy==='idle'&&a.result==='lost'&&comparisons.some(b=>b.level===level&&b.gear===a.gear&&b.seed===a.seed&&b.policy==='orders'&&b.result==='won')),'bounded orders turn an actual same-state loss into a win');
assert.ok(comparisons.some(a=>a.policy==='orders'&&comparisons.some(b=>b.level===a.level&&b.gear===a.gear&&b.seed===a.seed&&b.policy==='idle'&&b.lives>=a.lives)),'spending every order need not improve the outcome');
const out=new URL('../evidence/citadel-command-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics-comparisons.json',out),JSON.stringify({method:'Real model, frozen b726686d exact live-wave continuations, previously earned entry profiles and 72 paired new battles. Orders sampled once per second, maximum two per wave; no granted growth or ad. Not human difficulty, fun or physical phone data.',legacyFrames,comparisons},null,2)+'\n');
console.log('Citadel command: limited fire redistribution, actual charge cancellation, exact legacy saves and 72 earned-entry paired battles passed.');
