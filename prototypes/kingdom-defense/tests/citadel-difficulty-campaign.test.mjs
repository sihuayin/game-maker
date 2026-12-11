import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {naturalCampaign} from './helpers/citadel-balance.mjs';

const api=await model(),{C}=api;
const normal=JSON.parse(await readFile(new URL('../evidence/citadel-rhythm-experience-2026-12-10.json',import.meta.url),'utf8'));
assert.equal(normal.runs.length,24);
for(const run of normal.runs){
  assert.equal(run.levels.length,20);
  for(const [index,level]of run.levels.entries()){
    assert.equal(level.waveObservations.length,3);
    for(const wave of level.waveObservations){
      assert.ok(wave.firstContact>0);assert.ok(wave.firstShot>=wave.firstContact-.1);assert.ok(wave.peakMarching>0);assert.ok(wave.peakRoads>0);
      const power=C.power(wave.entry.attack)*({base:1.2,pierce:1.08,fan:.67}[wave.entry.weapon]);
      assert.ok(Math.ceil(C.levels[index].waves[wave.wave-1].hp/power)<=3,'ordinary infantry health stays within three effective direct arrow hits at earned entry strength');
    }
  }
}
const scenarios=[];
// These are actual non-zero loot seeds, selected from 1..4096 for low drop
// counts (8 and 9 across 60 waves). No RNG override, gifted gear or materials.
for(const gear of Object.keys(C.loadouts))for(const seed of [1997,549]){
  const run=naturalCampaign(api,{gear,seed});
  assert.equal(run.levels.length,20);assert.ok(run.levels.every(l=>l.result==='won'),`low-loot ${gear}/${seed} remains playable without ads`);
  assert.ok(run.levels[2].unlocks.includes('breaker'),'deterministic shield challenge provides armour-piercing gear');
  scenarios.push({kind:'low-loot',...run});
}
for(const gear of Object.keys(C.loadouts)){
  const run=naturalCampaign(api,{gear,seed:2,replayAfter:[4,9]});
  assert.equal(run.levels.length,20);assert.ok([...run.levels,...run.replays].every(l=>l.result==='won'),'earned repeat rewards do not cause enemies to scale up');
  assert.equal(run.replays.length,4);scenarios.push({kind:'earned-replays',...run});
}

const paired=[],retained=[];
const scope=vm.createContext({});for(const file of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`922e2c5a:prototypes/kingdom-defense/citadel/${file}.js`],{encoding:'utf8'}),scope);
const prior=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope);
const baseline=JSON.parse(await readFile(new URL('../evidence/citadel-difficulty-baseline-2026-12-10.json',import.meta.url),'utf8'));
for(const gear of Object.keys(C.loadouts)){
  const after=naturalCampaign(api,{gear,seed:2}),before=baseline.campaigns.find(r=>r.gear===gear&&r.seed===2);
  assert.ok(after.levels.every(l=>l.result==='won'));assert.ok(before);
  paired.push({gear,before,after});
  const unchanged=naturalCampaign(prior,{gear,seed:2});
  for(let i=0;i<18;i++)assert.deepEqual(JSON.parse(JSON.stringify(after.levels[i])),JSON.parse(JSON.stringify(unchanged.levels[i])),'first18 current campaign combat remains unchanged');
  retained.push({gear,reference:'922e2c5a',levels:18,exact:true,changedMaps:[19,20]});
}
const mean=(rows,value)=>rows.reduce((n,row)=>n+value(row),0)/rows.length;
const sumWaves=(level,key)=>level.waves.reduce((n,w)=>n+w[key],0);
const summary=Array.from({length:20},(_,index)=>{
  const rows=normal.runs.map(r=>r.levels[index]),first=rows.map(l=>l.waveObservations[0].entry),last=rows.map(l=>l.waveObservations[2].entry);
  const range=values=>[Math.min(...values),Math.max(...values)],entry=rows=>({attack:range(rows.map(r=>r.attack)),speed:range(rows.map(r=>r.speed)),heads:range(rows.map(r=>r.heads))});
  return {level:index+1,name:C.levels[index].name,firstWaveGrowth:entry(first),lastWaveGrowth:entry(last),heavyArmor:C.levels[index].waves[0].heavyArmor,lives:range(rows.map(l=>l.lives)),seconds:range(rows.map(l=>l.combatSeconds)),peakRoads:Math.max(...rows.flatMap(l=>l.waveObservations.map(w=>w.peakRoads))),overlapSeconds:range(rows.map(l=>l.waveObservations.reduce((n,w)=>n+w.overlapSeconds,0))),peakInRange:Math.max(...rows.flatMap(l=>l.waveObservations.map(w=>w.peakInRange))),peakMarching:Math.max(...rows.map(l=>l.peakMarching))};
});
for(const index of [3,14,17,19])assert.equal(summary[index].peakRoads,4,'late battles contain real four-road contact, not only distant flags');
assert.ok(summary[8].peakRoads>=3,'map9 main-road crowd and staggered flanks overlap on at least three roads');
assert.ok(summary[14].overlapSeconds[0]>summary[0].overlapSeconds[0],'the guard finale has more concurrent pressure than the opening');
assert.ok(normal.runs.some(r=>r.levels[17].relays>0),'the high-count reward map uses real second-generation clearing');
assert.ok(normal.runs.some(r=>r.levels[19].freezes>0),'the final earned frost ability changes actual battle');
const comparisons=Array.from({length:20},(_,index)=>({level:index+1,before:{seconds:+mean(paired,r=>r.before.levels[index].seconds).toFixed(2),overlap:+mean(paired,r=>sumWaves(r.before.levels[index],'overlapSeconds')).toFixed(2),quiet:+mean(paired,r=>sumWaves(r.before.levels[index],'quietAfterContact')).toFixed(2)},after:{seconds:+mean(paired,r=>r.after.levels[index].seconds).toFixed(2),overlap:+mean(paired,r=>sumWaves(r.after.levels[index],'overlapSeconds')).toFixed(2),quiet:+mean(paired,r=>sumWaves(r.after.levels[index],'quietAfterContact')).toFixed(2)}}));
// Pre-cannon timing is descriptive: map11 later gained an earned heavy-cannon
// lesson. Exact first18 retention against922e2c5a above prevents new slowdowns.
// This older pre-cannon baseline is descriptive. Faster earned artillery and
// bonus rockets can remove a road sooner, so increasing overlap relative to
// weaker weapons no longer isolates encounter quality. The current four-road
// checks above and exact prior-release campaigns enforce the actual promise.

await writeFile(new URL('../evidence/citadel-difficulty-campaign-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'24 current natural campaigns read from this pass; 6 low-loot and 3 earned-replay twenty-map campaigns; 3 descriptive pre-cannon comparisons and 3 prior-release 922e2c5a comparisons with exact first-eighteen-map retention; authored command pilots use bounded orders and earned shield-gear adaptation. Normal-speed simulation on full roads, no ad/granted growth. Pressure sampled every 100ms. Not human win rates or phone results.',summary,comparisons,scenarios,paired,retained},null,2)+'\n');
console.log('Citadel difficulty campaigns: 24 normal, 6 low-loot, 3 earned-replay and 3 paired twenty-map runs; actual entry growth, four-road contact and II-tier payoff passed.');
