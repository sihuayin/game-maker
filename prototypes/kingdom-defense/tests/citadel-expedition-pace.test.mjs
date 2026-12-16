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
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),scope=vm.createContext({});
for(const file of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`ce4fb8e7:prototypes/kingdom-defense/citadel/${file}.js`],{encoding:'utf8'}),scope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),budgets=[],continuations=[];
const strength=plan=>copy(plan.queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
for(let index=0;index<20;index++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
 const a=C.encounter(index,wave,seed),b=old.C.encounter(index,wave,seed);if(a.stoneVersion){assert.equal(index,19);assert.equal(a.stoneVersion,1);b.stoneVersion=1;}if(a.convoyVersion){assertConvoyBudget(a,b,index,wave);continue;}if(a.siegeVersion){assertSiegeBudget(a,b,index,wave);continue;}if(a.royalVersion){assertRoyalBudget(a,b,index,wave);continue;}if(a.middleVersion){assertMiddleBudget(a,b,index,wave);continue;}if(a.bridgeVersion){assertBridgeBudget(a,b,index,wave);continue;}if(a.openingVersion){assert.equal(index,2);assert.equal(wave,2);assert.deepEqual(strength({queue:a.queue.filter(q=>!q.kind)}),strength({queue:b.queue.filter(q=>!q.kind)}));assert.equal(a.queue.length,b.queue.length);continue;}if(a.tacticsVersion){assert.deepEqual(strength({queue:a.queue.filter(q=>!q.kind)}),strength({queue:b.queue.filter(q=>!q.kind)}),'tactical finale retains the ordinary army');assert.equal(a.queue.length,b.queue.length);}else assert.deepEqual(strength(a),strength(b),'non-tactical waves retain whole-army strength');
 if(![16,18,19].includes(index)){assert.deepEqual(copy(a),copy(b));continue;}
 assert.equal(a.pacingVersion,1);assert.equal(a.queue.filter(q=>!q.kind).length,C.levels[index].waves[wave-1].count);assert.ok(a.queue.every(q=>q.at>=0));assert.deepEqual(copy(a),copy(C.encounter(index,wave,seed)));
 const travel=q=>C.entryDistance(C.route(C.levels[index].home,q.lane),C.attackRange)/(q.kind?C.vehicles[q.type].speed:C.troops[q.type].speed),arrival=q=>q.at+travel(q);
 assert.deepEqual(copy(a.groups.map(g=>g.id)),['advance','escort','surge']);
 const cars=a.queue.filter(q=>q.kind);
 if(index===16){const horns=cars.filter(q=>q.horn).sort((a,b)=>arrival(a)-arrival(b));const gap=arrival(horns[1])-arrival(horns[0]);assert.ok(a.tacticsVersion?gap>4.5&&gap<4.9:gap>.7&&gap<1.2);}
 if(index===18){const convoy=cars.map(arrival);assert.ok(Math.max(...convoy)-Math.min(...convoy)<1,'shield and recruitment arrive as one escort threat');const troops=a.queue.filter(q=>q.stage==='escort'&&!q.kind);assert.ok(troops.every(q=>Math.abs(arrival(q)-Math.min(...convoy))<3));}
 if(index===19){const cannon=cars.find(q=>q.fire),horn=cars.find(q=>q.horn);assert.ok(arrival(horn)-arrival(cannon)>5);assert.ok(a.queue.filter(q=>q.stage==='surge').every(q=>arrival(q)>arrival(horn)));}
 const state=M.create(index,P.empty(),'schedule',seed);state.wave=wave-1;M.begin(state,P.empty());assert.ok(M.valid(state));assert.ok(state.queue.every(q=>q.d===0));budgets.push({level:index+1,wave,seed,groups:copy(a.groups)});
}
for(const index of [16,18,19]){
 const p={...P.empty(),attack:13,speed:13,heads:4,...C.loadouts.control},a=old.M.create(index,p,'legacy',2);old.M.begin(a,p);for(let i=0;i<650;i++)old.M.advance(a,.02);const b=M.restore(copy(a));
 for(let i=0;i<900;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}continuations.push({level:index+1,frames:900,exact:true});
 b.phase='workshop';b.wave=0;M.begin(b,p);assert.equal(b.assault.pacingVersion,1);
}
// Stage display follows actual contact, not distant early escort departures.
const p={...P.empty(),attack:13,speed:13,heads:4,...C.loadouts.siege},s=M.create(18,p,'contact',2);M.begin(s,p);assert.equal(M.cue(s),null);
for(let i=0;i<100;i++)M.advance(s,.02);assert.equal(M.cue(s),null,'early vehicle departure cannot falsely announce battle');
const heard=new Set();for(let i=0;i<2000&&M.live.includes(s.phase);i++){
 M.advance(s,.02);const cue=M.cue(s);if(cue&&!heard.has(cue.id)){heard.add(cue.id);assert.ok([...s.enemies,...s.machines].some(u=>!u.dead&&u.stage===cue.id&&(u.parts?u.parts.some(p=>!p.dead&&M.withinRange(s,p)):M.withinRange(s,u))));}
 if(i===700){const resumed=M.restore(copy(s));for(let j=0;j<100;j++){M.advance(s,.02);M.advance(resumed,.02);}assert.deepEqual(copy(s),copy(resumed));}
}
assert.equal(heard.size,3);
for(const index of [16,18,19])for(const item of ['bomb','frost','breaker']){const profile={...p,item,itemTier:2,showcases:{[item+'-2']:'pending'}};const state=M.create(index,profile,'showcase',2);M.begin(state,profile);assert.ok(M.valid(state),'earned showcase preserves readable pacing metadata');}
const pressure=M.create(19,p,'pressure',2);M.begin(pressure,p);pressure.phase='wave';pressure.queue=[];const gun=M.makeMachine(pressure,{type:'siege',lane:'north',hp:10000,shield:0,horn:0,fire:1.7,stop:260});gun.d=gun.stopD;assert.match(M.pressureNotice(pressure).text,/投石/);gun.dead=true;assert.equal(M.pressureNotice(pressure),null);
for(const [index,title]of [[16,'双号角错峰增援'],[18,'快兵与护送车合击'],[19,'投石先至，号角随后']])assert.equal(C.scout(index,1,2).headline,title);
const badStage=M.create(18,p,'badstage',2);M.begin(badStage,p);badStage.queue[0].stage='wrong';assert.equal(M.valid(badStage),false);
const spoiled=copy(s);spoiled.assault.contactAt=spoiled.waveClock+1;assert.equal(M.valid(spoiled),false);
const out=new URL('../evidence/citadel-expedition-pace-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics.json',out),JSON.stringify({method:'Current versus frozen ce4fb8e7 armies: all 240 wave/seed budgets (tactical finales retain ordinary infantry and vehicle count, with authored parts/recruits tested separately), 36 authored schedules, 3 exact old live continuations and actual contact/resume fixtures. No human or device claim.',budgets,continuations},null,2)+'\n');
console.log('Citadel expedition pace: retained non-tactical budgets, authored arrival differences, factual stage contact and legacy exact continuation passed.');
