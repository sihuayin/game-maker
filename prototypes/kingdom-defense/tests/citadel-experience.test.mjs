import {commandController,applyOrder} from './helpers/citadel-command.mjs';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {meter} from './helpers/citadel-balance.mjs';
const context=vm.createContext({});for(const f of ['config','model','progress','playtest'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),context);
const {C,M,P,T}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress,T:CitadelPlaytest})',context),clone=v=>JSON.parse(JSON.stringify(v));
const control=commandController(M);
const routes={pierce:['pierce','return','bomb'],frost:['pierce','return','frost'],fan:['fan','split','bomb']};
const runs=[];
for(const [route,order]of Object.entries(routes))for(let seed=1;seed<=8;seed++){
  const memory=new Map(),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>seed);let p=store.load(),totalSeconds=0;const levels=[];
  for(let level=0;level<C.levels.length;level++){
    p=store.launch(level);let s=p.active,wall=0,peakMarching=0,observation;const growth=[],waveObservations=[],engagedRoads=new Set();
    for(let n=0;n<20000&&!['won','lost'].includes(s.phase);n++){
      if(s.phase==='workshop'){
        const chosen=level===6&&route==='fan'?['pierce','return','breaker']:order;for(const [slot,id]of [['weapon',chosen[0]],['core',chosen[1]],['item',chosen[2]]])if(p.unlocks.includes(id)){p=store.equip(s,slot,id).profile;s=p.active;}
        M.begin(s,p);
        observation=meter(C,M,s);observation.row.materials=p.materials;
      }
      applyOrder(M,s,control(s));const before=s.phase;M.advance(s,.02);wall+=.02;
      observation?.sample(s);if(before==='wave'&&s.phase!=='wave')waveObservations.push(observation.finish(s));
      peakMarching=Math.max(peakMarching,M.marching(s).total);
      if(level===1)for(const threat of M.threats(s))engagedRoads.add(threat.lane);
      if(s.phase!==before){const prior=p;p=store.save(s);s=p.active;if(p.attack!==prior.attack||p.speed!==prior.speed||p.heads!==prior.heads)growth.push({wave:s.wave,attack:p.attack,speed:p.speed,heads:p.heads,materials:p.materials});}
    }
    assert.equal(s.phase,'won',`${route}, seed ${seed}, map ${level+1} can progress with automatic growth`);
    for(const u of C.armoryUpgrades)assert.equal(p.arsenal.ranks?.[u.item]??1,level>=u.level?2:1,`map ${level+1} guarantees the earned military tier without premature grants`);
    assert.ok(s.clock<180,'short stages cannot leave long idle periods');
    const outcome=M.debrief(s),sum=Object.values(outcome.totals).reduce((n,v)=>n+v,0);
    assert.equal(sum,30-s.lives,'loss summary accounts for actual lost health');
    if(level===0){assert.ok(s.milestones.firstShot>=10&&s.milestones.firstShot<20,'the first army genuinely marches in from the distant camp');assert.ok(s.milestones.firstKill<24);assert.ok(s.milestones.firstVehicle<35);}
    if(level===1)assert.equal(engagedRoads.size,3,'all three real armies reach the firing area; long roads need not arrive simultaneously');
    if(level===17&&order[2]==='bomb')assert.ok(s.stats.relays>0,'bomb II changes real reward-map combat');
    if(level===19&&order[2]==='frost')assert.ok(s.stats.freezes>0,'frost II changes real chapter-end combat');
    levels.push({level:level+1,lives:s.lives,combatSeconds:+s.clock.toFixed(2),simulationSeconds:+wall.toFixed(2),peakMarching,loadout:clone(s.loadout),waveObservations,first:clone(s.milestones),losses:clone(outcome),growth,armyRanks:clone(p.arsenal.ranks??{}),fractures:s.stats.fractures??0,relays:s.stats.relays??0,freezes:s.stats.freezes??0,rocket:{stock:clone(p.rockets??null),boxes:s.stats.rocketBoxes??0,shots:s.stats.rocketShots??0,kills:s.stats.rocketKills??0,peakKills:s.stats.maxRocketKills??0}});
    totalSeconds+=wall;
  }
  runs.push({route,seed,totalSimulationSeconds:+totalSeconds.toFixed(2),levels});
}
assert.ok(runs.some(r=>r.levels.at(-1).lives<30),'finale creates real damage in reference play; well-matched growth may still finish intact');
for(let rank=0;rank<=C.maxRank;rank++)for(let heads=1;heads<=4;heads++){
  if(heads<4)assert.ok((heads+1)/C.interval(rank,heads+1)>heads/C.interval(rank,heads),'expansion increases total firing capacity');
  if(rank<C.maxRank)assert.ok(C.interval(rank+1,heads)<C.interval(rank,heads),'speed upgrades shorten actual reload');
}
assert.ok(C.interval(0,4)/C.interval(0,1)<=1.37,'expansion reload penalty is capped near 36 percent');

// Real loss events, including a lethal hit with overkill, use health actually lost.
const s=M.create(1,P.empty(),'loss');s.phase='wave';s.wave=1;s.lives=6;s.legacyDamage=24;s.cooldown=999;s.guardCooldown=999;s.queue=[{at:999,lane:'west',hp:1}];
M.makeMachine(s,{type:'ram',lane:'west',d:C.route(s.home,'west').length-71,hp:999,shield:0,horn:0});
M.spawn(s,{lane:'east',d:C.route(s.home,'east').length-47,hp:999,heavy:true});
for(let i=0;i<20&&s.phase!=='lost';i++)M.advance(s,.02);
assert.equal(s.phase,'lost');const loss=M.debrief(s);assert.equal(loss.totals.vehicle,5);assert.equal(loss.totals.infantry,1);assert.equal(loss.worst.lane,'west');assert.match(loss.advice,/铁矢/);
const saved=M.restore(clone(s));assert.deepEqual(clone(M.debrief(saved)),clone(loss),'debrief survives cold restore');
const old=clone(s);old.version=4;delete old.losses;delete old.legacyDamage;delete old.milestones;const migrated=M.restore(old);assert.equal(migrated.legacyDamage,30);assert.deepEqual(clone(M.debrief(migrated).totals),{infantry:0,vehicle:0,stone:0},'old losses are not assigned invented causes');

// Diagnostics exclude hidden time and never block gameplay if storage is full.
let now=0,full=false;const local=new Map(),storage={getItem:k=>local.get(k)??null,setItem(k,v){if(full)throw new Error('full');local.set(k,v);}};
const d=T.create(storage,()=>now);d.event('ready');now=1000;d.event('upgrade');now=2000;d.event('hide');now=602000;d.event('show');now=603000;d.event('firstShot');now=604000;d.event('firstShot');
assert.equal(d.report().first.firstShot,3);for(const ms of [16,17,20,1000])d.sample('frame',ms);assert.equal(d.report().performance.frame.count,4);
assert.equal(d.report().frameHealth.over250,1,'long foreground pauses must remain visible in the report');
full=true;assert.doesNotThrow(()=>d.flush());assert.ok(d.report().storageError);full=false;d.flush();assert.equal(d.report().storageError,'');
const beforeClose=d.report().elapsedSeconds;now+=3600000;const cold=T.create(storage,()=>now);assert.equal(cold.report().first.firstShot,3);assert.equal(cold.report().elapsedSeconds,beforeClose,'closed-app time is excluded after restoring local diagnostics');assert.deepEqual(clone(cold.report().samples),clone(d.report().samples));
assert.deepEqual(clone(T.create(storage,()=>now,true).report().first),{},'confirmed trial reset begins a fresh measurement');
const primary=P.create(storage,()=>1);primary.load();const profile=primary.launch(0),mainRaw=local.get(P.key);const trial=P.create(storage,()=>1,P.key+'-playtest');assert.equal(trial.load().materials,40);const trialProfile=trial.launch(0);assert.equal(local.get(P.key),mainRaw);assert.equal(profile.attack,1);
assert.throws(()=>primary.resetTrial(),/只能/);const previousTrial=local.get(P.key+'-playtest');const reset=trial.resetTrial();assert.equal(reset.attack,1);assert.equal(reset.materials,0);assert.equal(local.get(P.key+'-playtest-backup'),previousTrial);assert.equal(local.get(P.key),mainRaw);

await writeFile(new URL('../evidence/citadel-rhythm-experience-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'Command pilots 7/10/15 use a once-per-second visible-threat controller, maximum two four-second orders per wave, and free shield-equipment adaptation where needed. 24 fresh-profile deterministic model campaigns (three equipment loadouts × eight seeds), automatic attribute growth, earned money and guaranteed unlocks; diagnostics/storage checks are synthetic. Not human win rates or phone performance.',reloadPenalty:[1,2,3,4].map(heads=>({heads,baseInterval:C.interval(0,heads),totalHeadsPerSecond:heads/C.interval(0,heads)})),checks:['first fire/kill/vehicle timing','twenty-map fresh progression','earned II-tier nodes and actual relay/freeze','three-road pressure','automatic growth and retained loadouts','damage attribution and lethal overkill','legacy damage stays unattributed','separate playtest save preserves main profile','hidden time excluded from local timings','full diagnostic storage never blocks game'],runs},null,2)+'\n');
console.log('Citadel experience: 24 fresh campaigns, first-action timing, reload growth, real loss causes, isolation and local diagnostics passed.');
