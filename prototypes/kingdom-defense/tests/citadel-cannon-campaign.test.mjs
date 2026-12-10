import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
import {naturalCampaign} from './helpers/citadel-balance.mjs';
const source=await readFile(new URL('../citadel/config.js',import.meta.url),'utf8'),api=await model(),arrows=await model(source.replace('const artillery={enabled:true','const artillery={enabled:false'));
assert.equal(arrows.C.artillery.enabled,false);
const pairs=[],lowLoot=[];
const compact=r=>r.levels.map(l=>({level:l.level,result:l.result,lives:l.lives,seconds:l.seconds,attack:l.end.attack,heads:l.end.heads,cannonShots:l.stats.cannonShots??0,maxCannonKills:l.stats.maxCannonKills??0,reinforcements:l.stats.reinforcements,stoneHits:l.stats.castleHits}));
for(const gear of Object.keys(api.C.loadouts)){
  const before=naturalCampaign(arrows,{gear,seed:2,sample:false}),after=naturalCampaign(api,{gear,seed:2,sample:false});
  assert.equal(after.levels.length,20);assert.ok(after.levels.every(l=>l.result==='won'));
  assert.deepEqual(compact(before).slice(0,4),compact(after).slice(0,4),'the opening before cannon unlock stays identical');
  assert.ok(after.levels.some(l=>(l.stats.maxCannonKills??0)>=2),'normal earned encounters produce real multi-kill impacts');
  pairs.push({gear,before:compact(before),after:compact(after)});
  const low=naturalCampaign(api,{gear,seed:1997,sample:false});lowLoot.push({gear,seed:1997,levels:compact(low)});
  assert.equal(low.levels.length,20);assert.ok(low.levels.every(l=>l.result==='won'),'low loot does not lock cannon progress or completion');
}
await writeFile(new URL('../evidence/citadel-cannon-validation-2026-12-10/campaign-comparison.json',import.meta.url),JSON.stringify({method:'Command pilots 7/10/15 use a once-per-second visible-threat controller, maximum two four-second orders per wave, and free shield-equipment adaptation where needed. Three paired earned campaigns with only artillery enabled/disabled in current config, plus three low-loot campaigns. No injected currency, human play, phone or ad claim. The separate experience suite covers the 24 fresh campaigns.',pairs,lowLoot},null,2)+'\n');
console.log('Citadel cannon campaigns: 3 paired arrow-only controls and 3 low-loot campaigns; unchanged opening and earned multi-kill impacts passed.');
