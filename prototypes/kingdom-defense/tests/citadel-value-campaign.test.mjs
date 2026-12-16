import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
import {applyOrder,commandGear} from './helpers/citadel-command.mjs';
import {valueController} from './helpers/citadel-value.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),runs=[],revisits=[];
const relevant=[3,6,9,14];
function frozenFight(profile,level,seed,policy='idle'){
 const s=M.create(level,profile,'growth-comparison',seed),control=valueController(M,'prompt');
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){if(s.phase==='workshop')M.begin(s,profile);if(policy!=='idle')applyOrder(M,s,control(s));M.advance(s,.02);}
 return {result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),leaks:s.stats.leaks,stoneHits:s.stats.castleHits,reinforcements:s.stats.reinforcements,orders:s.stats.commands??0};
}
for(const gear of ['siege','swarm','control'])for(const formation of ['bows','mixed'])for(const seed of [2,1997]){
 const mem=new Map(),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>seed),entries=[];let p=store.load();const levels=[],defeats=[];
 for(let level=0;level<20;level++){
  p=store.launch(level);let s=p.active;const entry=copy(p),policy=seed===2?'prompt':'delayed';let control=valueController(M,policy),retry=false;const selected=[];
  if(relevant.includes(level))entries.push({level,profile:entry,seed:s.seed});
  for(let i=0;i<44000&&s.phase!=='won';i++){
   if(s.phase==='lost'){
    assert.ok(!retry,`${gear}/${formation}/${seed}/${level+1}: bounded fallback can finish without an ad`);
    defeats.push({level:level+1,policy,gear:s.loadout,lives:s.lives});p=store.retry(s);s=p.active;retry=true;control=valueController(M,'prompt');
   }
   if(s.phase==='workshop'){
    const chosen=retry?'siege':commandGear(gear,level,formation);for(const slot of ['weapon','core','item'])if(p.unlocks.includes(C.loadouts[chosen][slot])){p=store.equip(s,slot,C.loadouts[chosen][slot]).profile;s=p.active;}
    if(C.artilleryCount(p)){p=store.formation(s,formation).profile;s=p.active;}
    if(s.wave===1&&s.refit&&!s.refit.selected){const family=level===6?'siege':level===9?'crowd':'control',id=s.refit.offer.find(id=>C.refits[id].family===family);p=store.chooseRefit(s,id).profile;s=p.active;selected.push(id);}
    M.begin(s,p);
   }
   applyOrder(M,s,control(s));const phase=s.phase;M.advance(s,.02);if(s.phase!==phase){p=store.save(s);s=p.active;}
  }
  assert.equal(s.phase,'won',`${gear}/${formation}/${seed}/${level+1}`);assert.ok((s.stats.commands??0)<=6);
  levels.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),selected,orders:s.stats.commands??0,entry:{attack:entry.attack,speed:entry.speed,heads:entry.heads},end:{attack:p.attack,speed:p.speed,heads:p.heads},II:{fractures:s.stats.fractures??0,relays:s.stats.relays??0,freezes:s.stats.freezes??0}});
 }
 assert.ok(P.campaign(p).complete);
 // Freeze first-entry and completed-campaign profiles. Same enemy seed,
 // same unlocked base gear, no II items/ammunition injected into the comparison.
 for(const entry of entries){const old={...entry.profile,...C.loadouts[gear],battery:formation},grown={...old,attack:p.attack,speed:p.speed,heads:p.heads};delete old.active;delete grown.active;
  revisits.push({gear,formation,seed,level:entry.level+1,entry:{attack:old.attack,speed:old.speed,heads:old.heads},grown:{attack:grown.attack,speed:grown.speed,heads:grown.heads},first:frozenFight(old,entry.level,entry.seed),revisit:frozenFight(grown,entry.level,entry.seed),revisitOrdered:frozenFight(grown,entry.level,entry.seed,'prompt')});
 }
 runs.push({gear,formation,seed,controller:seed===2?'prompt':'delayed',levels,defeats});
}
for(const level of [7,10,15])assert.ok(revisits.some(r=>r.level===level&&(r.revisit.lives>r.first.lives||r.revisit.seconds<r.first.seconds-3)),'permanent growth makes an old pressure map noticeably easier');
assert.ok(revisits.every(r=>r.revisitOrdered.result==='won'),'earned growth with bounded handling can revisit every old pressure map without ads');
assert.ok(revisits.filter(r=>r.revisit.result==='won').length>=revisits.length*.9,'growth allows most old encounters to resolve automatically while the finale can retain its command pressure');
assert.ok(runs.some(r=>r.levels.slice(15).some(l=>Object.values(l.II).some(v=>v>0))));
const cadence=Array.from({length:20},(_,i)=>{const rows=runs.map(r=>r.levels[i]),range=k=>[Math.min(...rows.map(k)),Math.max(...rows.map(k))];return {level:i+1,name:C.levels[i].name,role:i<3?'认识成长':i===6?'破盾判断':i===9?'断援判断':i===14?'投石决战':i>=15?'Ⅱ阶协同':i===3||i===8?'清群兑现':'成长与混合敌情',lives:range(r=>r.lives),seconds:range(r=>r.seconds),attack:range(r=>r.entry.attack),heads:range(r=>r.entry.heads)};});
const out=new URL('../evidence/citadel-value-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('campaign-cadence.json',out),JSON.stringify({method:'12 naturally earned 20-map runs, two bounded visible-threat policies, both formations, normal/low-loot seeds; one explicit free preparation/retry fallback when needed. 48 paired first-entry versus grown replays hold gear, enemy seed and ammo equal and include idle and bounded-order revisits, no refits. Real model; no gifts/ads, no human or physical phone claim.',cadence,runs,revisits},null,2)+'\n');
console.log('Citadel value campaign: 12 earned campaigns, 48 controlled growth revisits and twenty-map cadence passed.');
