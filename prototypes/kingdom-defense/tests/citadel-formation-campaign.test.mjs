import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
import {naturalCampaign} from './helpers/citadel-balance.mjs';
const api=await model(),runs=[];
for(const gear of Object.keys(api.C.loadouts))for(const formation of ['bows','mixed'])for(const seed of [2,1997]){
  const run=naturalCampaign(api,{gear,formation,seed,sample:false});
  assert.equal(run.levels.length,20);assert.ok(run.levels.every(l=>l.result==='won'),`${gear}/${formation}/${seed} earned progression`);
  if(formation==='bows')assert.ok(run.levels.every(l=>!l.stats.cannonShots),'all-bow formation never secretly fires a cannon');
  else {assert.ok(run.levels.some(l=>l.stats.cannonShots>0));assert.equal(run.levels.at(-1).lesson,'done');}
  runs.push(run);
}
const out=new URL('../evidence/citadel-battery-completion-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('formation-campaigns.json',out),JSON.stringify({method:'Command pilots 7/10/15 use a once-per-second visible-threat controller, maximum two four-second orders per wave, and free shield-equipment adaptation where needed. 12 actual earned campaigns, 3 loadouts × 2 freely selected formations × normal/low-loot seed; no injected growth, phone or human claims',runs},null,2)+'\n');
console.log('Citadel formation campaigns: 12 earned twenty-map runs, both formations, three loadouts, low loot and no secret cannon in all-bow mode passed.');
