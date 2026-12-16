import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
import {applyOrder} from './helpers/citadel-command.mjs';
import {valueController} from './helpers/citadel-value.mjs';
const {C,M,P}=await model();
const prior=JSON.parse(await readFile(new URL('../evidence/citadel-command-validation-2026-12-10/mechanics-comparisons.json',import.meta.url),'utf8'));
const rows=[];
for(const policy of ['prompt','delayed','near-gate'])for(const level of [6,9,14])for(const gear of ['siege','swarm','control'])for(const seed of [1,2])for(const choice of ['stock','siege','crowd','control']){
 const earned=prior.comparisons.find(r=>r.level===level+1&&r.gear===gear).entry,p={...P.empty(),...earned,...C.loadouts[gear]},s=M.create(level,p,'refit-paired',seed),control=valueController(M,policy);let actions=0;
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){if(s.wave===1)assert.ok(M.chooseRefit(s,choice==='stock'?'stock':s.refit.offer.find(id=>C.refits[id].family===choice)));M.begin(s,p);}
  actions+=applyOrder(M,s,control(s));M.advance(s,.02);
 }
 assert.ok(['won','lost'].includes(s.phase));assert.ok(M.valid(s));assert.ok((s.stats.commands??0)<=6);assert.equal(s.heads.length,p.heads);if(s.wave>=2&&choice!=='stock')assert.ok(s.stats.refitHits>0);
 rows.push({policy,level:level+1,gear,seed,choice,selected:s.refit.selected,result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),actions,reinforcements:s.stats.reinforcements,losses:M.debrief(s).totals,stats:{hits:s.stats.refitHits??0,splashes:s.stats.refitSplashes??0,slows:s.stats.refitSlows??0},entry:earned});
}
for(const level of [7,10,15])assert.ok(rows.some(r=>r.level===level&&r.result==='won'));
const stock=r=>rows.find(a=>a.policy===r.policy&&a.level===r.level&&a.gear===r.gear&&a.seed===r.seed&&a.choice==='stock');
assert.ok(rows.some(r=>r.choice!=='stock'&&r.lives<stock(r).lives),'temporary refits have a real downside');
assert.ok(rows.some(r=>r.choice!=='stock'&&(r.lives>stock(r).lives||r.reinforcements<stock(r).reinforcements)),'a matching refit changes the actual outcome');
const useful=Object.keys(C.refits).map(id=>({id,cases:rows.filter(r=>r.selected===id&&r.result==='won'&&(r.lives>stock(r).lives||r.reinforcements<stock(r).reinforcements||r.seconds<stock(r).seconds-1)).map(r=>({policy:r.policy,level:r.level,gear:r.gear,seed:r.seed,lives:r.lives,stockLives:stock(r).lives,seconds:r.seconds,stockSeconds:stock(r).seconds}))}));
for(const card of useful)assert.ok(card.cases.length,`${card.id} has an actual matching use among common gear and threats`);
assert.ok(rows.some(r=>r.gear==='control'&&r.choice==='control'&&r.lives>stock(r).lives),'stronger slow has a benefit even with frost already equipped');
const out=new URL('../evidence/citadel-value-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('choices-comparisons.json',out),JSON.stringify({useful,method:'216 real battles with three bounded visible-threat policies, same frozen earned entry attributes/ammunition as command comparisons. No in-fight permanent growth; bounded offline orders, stock or one seeded family choice. First-clear/showcase bonuses absent; this is a mechanical comparison, not natural campaign completion or human fun data.',rows},null,2)+'\n');
console.log('Citadel refit campaign: 216 frozen earned-entry choice comparisons; both gains and costs affect real outcomes.');
