import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
import {naturalCampaign} from './helpers/citadel-balance.mjs';
const source=await readFile(new URL('../citadel/config.js',import.meta.url),'utf8'),api=await model(),plain=await model(source.replace('const rocket={enabled:true','const rocket={enabled:false'));
assert.equal(plain.C.rocket.enabled,false);const pairs=[];
for(const gear of Object.keys(api.C.loadouts))for(const formation of ['bows','mixed']){
 const options={gear,formation,seed:2,sample:false},before=naturalCampaign(plain,options),after=naturalCampaign(api,options);
 assert.equal(before.levels.length,20);assert.equal(after.levels.length,20);assert.ok([...before.levels,...after.levels].every(l=>l.result==='won'),'both formations complete without temporary rewards');
 assert.ok(after.levels.some(l=>(l.stats.rocketShots??0)>0),'both formations naturally use the temporary reward');
 assert.ok(before.levels.every(l=>!l.stats.rocketShots),'disabled rewards do not silently award missiles');
 pairs.push({gear,formation,before:before.levels.map(l=>({level:l.level,lives:l.lives,seconds:l.seconds})),after:after.levels.map(l=>({level:l.level,lives:l.lives,seconds:l.seconds,boxes:l.stats.rocketBoxes??0,shots:l.stats.rocketShots??0,kills:l.stats.rocketKills??0,peak:l.stats.maxRocketKills??0}))});
}
const output=new URL('../evidence/citadel-rockets-validation-2026-12-10/',import.meta.url);await mkdir(output,{recursive:true});
await writeFile(new URL('reward-optional-campaigns.json',output),JSON.stringify({method:'Command pilots 7/10/15 use a once-per-second visible-threat controller, maximum two four-second orders per wave, and free shield-equipment adaptation where needed. 12 earned twenty-map campaigns, six paired rewards on/off × 3 loadouts × 2 formations. No bonus currency, ad, physical phone or human enjoyment claim.',pairs},null,2)+'\n');
console.log('Citadel temporary rockets: 12 earned campaigns, both formations and all three loadouts complete with rewards on/off passed.');
