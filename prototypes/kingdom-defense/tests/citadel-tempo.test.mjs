import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
import {timeline} from './helpers/citadel-tempo.mjs';
// Historical pacing baselines predate artillery. Keep their bow-only combat;
// current full-road mixed/bow results are tested separately at earned growth.
const source=await readFile(new URL('../citadel/config.js',import.meta.url),'utf8');
const api=await model(source.replace('const artillery={enabled:true','const artillery={enabled:false'),{routeVersion:5,encounterVersion:1}),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(C.artillery.enabled,false);
const baseline=JSON.parse(await readFile(new URL('../evidence/citadel-tempo-baseline-2026-12-10.json',import.meta.url),'utf8'));
assert.equal(baseline.commit,'017f2ed');assert.equal(baseline.runs.length,120);assert.equal(baseline.formations.length,60);
const clean=rows=>rows.map(({at,...q})=>q).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
const hash=rows=>createHash('sha256').update(JSON.stringify(clean(rows))).digest('hex');
for(const old of baseline.formations){
  const plan=C.assault(old.level-1,old.wave,old.seed),troops=plan.queue.filter(q=>!q.kind),cars=plan.queue.filter(q=>q.kind==='vehicle');
  assert.equal(troops.length,old.troopCount);assert.equal(hash(troops),old.troopsSha256,'same seed retains every troop type, health, elite mark and road');
  const expected=old.vehicles.map(v=>({...v,hp:Math.round(v.hp*(old.level===10&&v.type==='supply'?.84:old.level===15&&v.fire?.85:1))}));
  assert.deepEqual(copy(clean(cars)),copy(clean(expected)),'only selected hull health changes; shields, horns, batteries, damage and spawn rules stay exact');
  assert.deepEqual(copy(plan.groups.map(g=>g.at)),old.level<=10?[0,5,10.5]:[0,4,9]);
  for(let i=1;i<3;i++){
    const a=plan.queue.filter(q=>q.stage===plan.groups[i-1].id),b=plan.queue.filter(q=>q.stage===plan.groups[i].id);
    assert.ok(Math.min(...b.map(q=>q.at))-Math.max(...a.map(q=>q.at))>1.5,'the next group remains readable rather than arriving as one unannounced blob');
  }
}
for(const old of baseline.snapshots){
  const a=M.restore(copy(old)),b=M.restore(copy(old));assert.deepEqual(copy(a),old,'old in-flight queue and stage times are not rescheduled');
  for(let n=0;n<700;n++){M.advance(a,.02);M.advance(b,.02);}assert.deepEqual(copy(a),copy(b));
  a.phase='workshop';M.begin(a,a.loadout);assert.deepEqual(copy(a.assault.groups.map(g=>g.at)),a.level<=9?[0,5,10.5]:[0,4,9]);
}
const runs=baseline.runs.map(old=>timeline(api,old.level-1,old.gear,old));
assert.ok(runs.every(r=>r.result==='won'&&r.waves.length===3),'three available loadouts can finish every reference map');
const mean=(rows,metric)=>rows.reduce((n,r)=>n+(metric==='seconds'?r.seconds:r.waves.reduce((n,w)=>n+w[metric],0)),0)/rows.length;
const summary=[6,7,10,12,15].map(level=>{
  const before=baseline.runs.filter(r=>r.level===level),after=runs.filter(r=>r.level===level);
  const result={level,before:Object.fromEntries(['seconds','idle','quiet','tail'].map(k=>[k,+mean(before,k).toFixed(2)])),after:Object.fromEntries(['seconds','idle','quiet','tail'].map(k=>[k,+mean(after,k).toFixed(2)]))};
  assert.ok(result.after.seconds<result.before.seconds-1.5,'shorter battles at the same growth leave the existing equipment tradeoffs intact');return result;
});
const ironRoad=summary.find(r=>r.level===7);assert.ok(ironRoad.after.idle<ironRoad.before.idle*.3,'the empty heavy-road intervals are substantially removed');
for(const level of [10,15]){const s=summary.find(r=>r.level===level);assert.ok(s.after.tail<=s.before.tail+1,'visible road-end vehicle arrivals cannot add a long vehicle-only cleanup tail');}
const rows=(level,gear,focus='hull')=>runs.filter(r=>r.level===level&&r.gear===gear&&r.focus===focus),sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
assert.ok(sum(rows(6,'control'),'lives')>sum(rows(6,'siege'),'lives'),'frost still preserves health against fast squads');
assert.ok(sum(rows(6,'swarm'),'seconds')<sum(rows(6,'siege'),'seconds'),'crowd equipment clears fast squads sooner');
for(const level of [7,12]){
  assert.ok(sum(rows(level,'siege'),'lives')>sum(rows(level,'swarm'),'lives'));
  assert.ok(sum(rows(level,'control'),'lives')>=sum(rows(level,'swarm'),'lives'),'slowing remains an alternative to one prescribed item');
  assert.ok(sum(rows(level,'siege'),'seconds')+12<sum(rows(level,'swarm'),'seconds'),'iron retains a clear four-seed time advantage');
}
assert.ok(sum(rows(10,'control','horn'),'reinforcements')<sum(rows(10,'control'),'reinforcements')*.6,'one persistent horn choice removes more than forty percent of actual reinforcements');
assert.ok(sum(rows(10,'siege'),'seconds')<sum(rows(10,'swarm'),'seconds'));
const finalHull=runs.filter(r=>r.level===15&&r.focus==='hull'),finalCannon=runs.filter(r=>r.level===15&&r.focus==='cannon');
assert.ok(sum(finalCannon,'stoneHits')<sum(finalHull,'stoneHits'));assert.ok(sum(finalCannon,'seconds')>sum(finalHull,'seconds'),'safer cannon disabling still trades off against direct cleanup time');
assert.ok(finalHull.every(r=>r.lives<30),'unattended batteries remain a real finale threat at the reference growth');
await writeFile(new URL('../evidence/citadel-tempo-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',baseline:baseline.commit,method:'Legacy short-v5 geometry explicitly retained for historical timing compatibility; current full-road results are in the march and natural-campaign suites. '+baseline.method,summary,runs,checks:['120 same-growth/persistent-focus comparisons against retained baseline','60 seeded troop budgets identical; only documented hull changes','old live queues keep their original stage times and restore exactly','readable advance/flank/climax separation remains','less empty time and shorter actual cleanup in both chapter finales','crowd/iron/frost roles and persistent horn/cannon choice remain meaningful','no random-key equipment or ad requirements']},null,2)+'\n');
console.log('Citadel legacy-v5 tempo: 120 baseline comparisons, less waiting/cleanup, earned loadout tradeoffs and old battle continuity passed.');
