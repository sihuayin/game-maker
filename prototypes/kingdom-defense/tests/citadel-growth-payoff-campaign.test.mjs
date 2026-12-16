import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),runs=[];
const control=commandController(M);
for(const gear of ['siege','swarm','control'])for(const formation of ['bows','mixed'])for(const seed of [2,1997]){
 const memory=new Map(),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>seed);let p=store.load();const levels=[],trials=[];
 for(let level=0;level<20;level++){
  p=store.launch(level);let s=p.active;const seen=new Set();
  for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
   if(s.phase==='workshop'){
    const choice=commandGear(gear,level,formation);for(const slot of ['weapon','core','item'])if(p.unlocks.includes(C.loadouts[choice][slot])){p=store.equip(s,slot,C.loadouts[choice][slot]).profile;s=p.active;}
    if(C.artilleryCount(p)){p=store.formation(s,formation).profile;s=p.active;}
    M.begin(s,p);
    if(s.showcase){const id=s.showcase.id;assert.ok(!trials.some(t=>t.id===id),'trial appears once per earned profile');seen.add(s.wave);}
   }
   applyOrder(M,s,control(s));const phase=s.phase;M.advance(s,.02);
   if(phase==='wave'&&s.phase!=='wave'&&s.showcase&&seen.has(s.wave))trials.push({id:s.showcase.id,level:level+1,wave:s.wave,fulfilled:M.showcaseNotice(s).fulfilled,seconds:+s.waveClock.toFixed(2)});
   if(s.phase!==phase){p=store.save(s);s=p.active;}
  }
  assert.equal(s.phase,'won',`${gear}/${formation}/${seed}/map ${level+1} viable with earned rewards`);
  levels.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),growth:{attack:p.attack,speed:p.speed,heads:p.heads},highlight:copy(P.highlight(s))});
 }
 for(const id of ['heads-2','heads-3','heads-4','evolution',`${C.loadouts[gear].item}-2`]){const t=trials.find(t=>t.id===id);assert.ok(t,`${gear}/${formation}/${seed}: ${id} was offered`);assert.ok(t.fulfilled,`${gear}/${formation}/${seed}: ${id} had its real effect in the next trial wave`);}
 assert.equal(P.campaign(p).complete,true);assert.equal(P.campaign(p).guardComplete,true);
 runs.push({gear,formation,seed,levels,trials,showcases:copy(p.showcases)});
}
const out=new URL('../evidence/citadel-growth-payoff-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('earned-campaigns.json',out),JSON.stringify({method:'Command pilots 7/10/15 use a once-per-second visible-threat controller, maximum two four-second orders per wave, and free shield-equipment adaptation where needed. 12 real-model fresh earned campaigns, three equipment routes, both formations, normal/low-loot seeds. Each earned head/evolution/equipped II-tier trial must actually take effect. No grants, ads, phone or human enjoyment claim.',runs},null,2)+'\n');
console.log('Citadel growth payoff campaigns: 12 earned twenty-map runs and actual head/evolution/II-tier effects in all trial waves passed.');
