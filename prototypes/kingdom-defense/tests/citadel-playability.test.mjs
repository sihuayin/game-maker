import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
import {earnCampaign,playEarned} from './helpers/citadel-finish.mjs';
const api=await model(),{M,P}=api,opening=[],runs=[],decisions=[],entries=[];
for(const gear of ['control','swarm','siege'])for(const seed of [2,1997]){
 const run=earnCampaign(api,gear,seed);runs.push({gear,seed,levels:run.levels});
 for(const level of [6,9,11,14,16,19]){
  const entry=run.entries.find(e=>e.level===level&&e.profile.active.wave===0);entries.push(entry);
  for(const policy of ['idle','prompt','delay2','delay5'])decisions.push({gear,seed,level:level+1,policy,...playEarned(api,entry.profile,policy).row});
 }
 assert.ok(run.levels.every(r=>r.result==='won')); 
}
for(const seed of [2,1997]){
 const mem=new Map(),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>seed);let p=store.load();p=store.launch(0);let s=p.active,wall=0,first={},growth=[];
 for(let i=0;i<20000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop')M.begin(s,p);
  const prior=s.phase;wall+=.02/M.marchRate(s);M.advance(s,.02);
  for(const k of ['firstShot','firstKill','firstPart','firstVehicle'])if(s.milestones[k]!==undefined)first[k]??=+wall.toFixed(2);
  if(prior!==s.phase){const before=[p.attack,p.speed,p.heads];p=store.save(s);s=p.active;if(before.some((v,i)=>v!==[p.attack,p.speed,p.heads][i]))growth.push({wall:+wall.toFixed(2),wave:s.wave,from:before,to:[p.attack,p.speed,p.heads]});}
 }
 opening.push({seed,first,growth,lives:s.lives,wall:+wall.toFixed(2)});
}
for(const row of opening){assert.ok(row.first.firstKill<15);assert.ok(row.growth[0].wall<30);assert.equal(row.lives,30);}
for(const row of decisions.filter(r=>r.policy==='delay2'))assert.equal(row.result,'won',`map${row.level}/${row.gear}/${row.seed} allows two-second observation`);
assert.ok(decisions.some(r=>r.policy==='idle'&&r.result==='lost'),'pressure maps still require an answer in some builds');
assert.ok(decisions.some(r=>r.policy==='delay5'&&r.result==='lost'),'late reaction can lose a pressure map');
for(const run of runs)for(const level of [15,17])assert.ok(run.levels[level].lives>=25,'post-upgrade relief remains');
const out=new URL('../evidence/citadel-journey-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('playability-audit.json',out),JSON.stringify({method:'Six actual earned campaigns (three gear routes × two seeds) and144 same-entry probes: idle/prompt/two-second delay/five-second delay at7/10/12/15/17/20. Original RNG/ammo, no gifted strength or ads. Policy is limited visible-only sampling, not optimal human play. Opening wall-time estimate includes march-rate acceleration but excludes player thinking and rendering cost.',opening,runs,decisions},null,2)+'\n');
console.log('Citadel playability: opening timing, natural growth, two-second decisions and pressure/relief audit passed.');
