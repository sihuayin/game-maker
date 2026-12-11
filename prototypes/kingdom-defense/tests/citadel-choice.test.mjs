import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {earnCampaign} from './helpers/citadel-finish.mjs';
import {choiceFight} from './helpers/citadel-choice.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),scope=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`56ee5b04:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),scope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),budget=plan=>copy(plan.queue.map(({at,stage,lane,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),legacy=[],patterns=[],choices=[],shieldRows=[],campaigns=[];
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++)for(let seed=1;seed<=4;seed++)assert.deepEqual(copy(C.encounter(level,wave,seed)),copy(old.C.encounter(level,wave,seed)),'all 240 first-clear plans exact');
for(const level of [14,19])for(let wave=1;wave<=3;wave++)for(let seed=1;seed<=4;seed++)for(const id of [0,1]){
 const saved={version:1,id};assert.deepEqual(copy(C.encounter(level,wave,seed,saved)),copy(old.C.encounter(level,wave,seed,saved)),'saved patterns retain exact future waves');
 const pattern={...C.battlePattern(level,seed),id},plan=C.encounter(level,wave,seed,pattern),base=old.C.encounter(level,wave,seed,saved);assert.deepEqual(budget(plan),budget(base));assert.deepEqual(copy(plan.command??null),copy(base.command??null));
 const without=p=>{p=copy(p);delete p.pattern;return p;};
 if(level!==19||wave!==3||id!==0)assert.deepEqual(without(plan),without(base));
 else {const travel=q=>C.entryDistance(C.route(C.levels[level].home,q.lane),C.attackRange)/C.vehicles[q.type].speed,cars=plan.queue.filter(q=>q.kind),horn=cars.find(q=>q.horn&&!q.fire),first=Math.min(...cars.filter(q=>q.fire).map(q=>q.at+travel(q)));assert.ok(Math.abs(horn.at+travel(horn)-first-2)<.002);assert.ok(horn.at<base.queue.find(q=>q.horn&&!q.fire).at);assert.match(C.scout(level,wave,seed,pattern).headline,/号角夹击/);}
 const p=P.empty(),s=M.create(level,p,'pattern-cold',seed);s.pattern=pattern;s.wave=wave-1;M.begin(s,p);assert.ok(s.queue.every(q=>q.d===0));const cold=M.restore(copy(s));for(let i=0;i<100;i++){M.advance(s,.02);M.advance(cold,.02);}assert.deepEqual(copy(s),copy(cold));patterns.push({level:level+1,wave,seed,id,budget:true,cold:true});
}
for(const v of [1,2])for(const id of Object.keys(C.refits))assert.deepEqual(copy(C.refitSpec(id,v)),copy(old.C.refitSpec(id,v)));
assert.equal(C.refitSpec('chisel',3).shield,3);assert.equal(C.refitSpec('chisel',3).hull,.92);
for(const gear of ['siege','swarm','control'])for(const seed of [2,1998]){
 const run=earnCampaign(api,gear,seed);campaigns.push(run);
 const mem=new Map([[P.key,JSON.stringify(run.end)]]),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>2);store.load();const entry=store.launch(19);assert.equal(entry.active.pattern.version,2);
 for(const id of [0,1])for(const policy of ['idle','cannon','horn']){const p=copy(entry);p.active.pattern.id=id;const {profile,parts,...r}=choiceFight(api,p,{policy,finalOnly:true});assert.ok(P.valid(profile));assert.ok(r.commands<=2);const orders=r.orders.filter(o=>o.wave===3);if(orders.length)assert.equal(orders[0].focus,policy,'first choice cannot silently spend on another threat');choices.push({gear,seed,id,policy,...r});}
}
const matched=(r,policy)=>choices.find(b=>['gear','seed','id'].every(k=>r[k]===b[k])&&b.policy===policy);
assert.ok(choices.some(r=>r.id===0&&r.policy==='horn'&&r.result==='won'&&matched(r,'cannon').result==='won'&&r.recruits<matched(r,'cannon').recruits&&r.stones>matched(r,'cannon').stones),'cutting supply and suppressing batteries have different costs and both can win');
assert.ok(choices.some(r=>r.policy==='cannon'&&r.result==='won'&&matched(r,'idle').result==='lost'),'bounded commands can rescue a normal-ammo run');
for(const id of [0,1])assert.ok(new Set(choices.filter(r=>r.id===id&&r.policy!=='idle'&&r.result==='won').map(r=>r.gear)).size>=2);
for(const gear of ['siege','swarm','control']){
 const run=earnCampaign(api,gear,1,{through:6}),entry=copy(run.entries.find(e=>e.level===6&&e.profile.active.wave===0).profile);assert.ok(entry.active.refit.offer.includes('chisel'));
 // Free, already-earned loadouts, including the deliberate shield mismatch.
 for(const slot of ['weapon','core','item']){assert.ok(entry.unlocks.includes(C.loadouts[gear][slot]));entry[slot]=C.loadouts[gear][slot];}M.equip(entry.active,entry);
 for(const policy of ['idle','shield'])for(const choice of ['stock','chisel']){const p=copy(entry),{profile,parts,...r}=choiceFight(api,p,{policy,choice});assert.ok(P.valid(profile));shieldRows.push({gear,policy,choice,...r,shields:parts.filter(e=>e.part==='shield').map(e=>({wave:e.wave,lane:e.lane,at:e.at})),rushes:parts.filter(e=>e.kind==='rush-charged').length});}
}
const stock=r=>shieldRows.find(b=>b.gear===r.gear&&b.policy===r.policy&&b.choice==='stock');
assert.ok(shieldRows.some(r=>r.choice==='chisel'&&r.shields.some(p=>{const before=stock(r).shields.find(b=>b.wave===p.wave&&b.lane===p.lane);return before&&before.at-p.at>=1;})),'shield exposure improves by at least a visible second');
assert.ok(shieldRows.some(r=>r.choice==='chisel'&&r.result==='won'&&r.commands<stock(r).commands),'specialist refit can save a real bounded order');
// Live v2 modifiers, including slowFactor, remain exact after loading and on retry.
for(const id of ['chisel','resin']){
 const p={...P.empty(),attack:6,speed:6,heads:4,...C.loadouts.control};let seed=1;while(!C.refitOffer(6,seed).includes(id))seed++;
 const a=old.M.create(6,p,'legacy-refit-'+id,seed);a.wave=1;old.M.chooseRefit(a,id);old.M.begin(a,p);for(let i=0;i<1000;i++)old.M.advance(a,.02);const b=M.restore(copy(a));for(let i=0;i<600;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({kind:'refit-v2',id,frames:600,exact:true});
}
// An old complete pattern retains v1 after rematch; only a fresh launch gets v2.
const run=campaigns.find(r=>r.gear==='siege'&&r.seed===2),mem=new Map([[P.key,JSON.stringify(run.end)]]),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>2);store.load();let p=store.launch(19);p.active.pattern={version:1,id:0};p=store.save(p.active);p=choiceFight(api,p,{policy:'cannon',finalOnly:true}).profile;assert.equal(p.active.phase,'won');mem.set(P.key,JSON.stringify(p));store.load();const rematch=store.rematch(p.active);assert.deepEqual(copy(rematch.active.pattern),{version:1,id:0});assert.equal(store.launch(19).active.pattern.version,2);
for(const [level,pattern]of [[14,{version:2,id:0}],[19,{version:3,id:0}],[19,{version:2,id:2}],[19,{version:2,id:0,extra:1}]]){const s=M.create(level,P.empty(),'invalid',2);s.pattern=pattern;assert.equal(M.valid(s),false);}
const out=new URL('../evidence/citadel-choice-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics-and-choices.json',out),JSON.stringify({baseline:'56ee5b04',method:'240 exact first-clear plans;96 saved-pattern/army comparisons;6 earned20 campaigns,36 postclear priority policies with a true first-choice wait and visible-only once-per-second orders;3 earned chapter7 entries and12 loadout/refit cases. Normal per-wave growth/ammo/drop retained. Legacy v2 effects and v1 rematch preserved. No human/phone/ad claim.',patterns,choices,shieldRows,legacy,campaigns:campaigns.map(({entries,end,...r})=>r)},null,2)+'\n');console.log('Citadel choice: real first-order tradeoffs, faster shields, earned campaigns, budget and old version continuity passed.');
