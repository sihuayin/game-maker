import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {model,simulate,comparisons} from './helpers/citadel-simulation.mjs';

const api=await model(undefined,{routeVersion:5,encounterVersion:1}),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x));
const baseline=JSON.parse(await readFile(new URL('../evidence/citadel-loadout-baseline-2026-12-10.json',import.meta.url),'utf8'));
assert.equal(baseline.commit,'ef45b01');assert.equal(baseline.runs.length,120);
const runs=[];
for(const spec of comparisons)for(const gear of Object.keys(C.loadouts))for(const seed of [1,2,3,4])for(const strategy of ['hull','tactical']){
  const result=simulate(api,spec.level,gear,{...spec,seed,strategy});
  assert.equal(result.result,'won',`${result.level}/${gear}/${seed}/${strategy} has a viable path`);
  runs.push(result);
}
const row=(level,gear,seed=2,strategy='hull')=>runs.find(r=>r.level===level&&r.gear===gear&&r.seed===seed&&r.strategy===strategy);
assert.ok(row(4,'swarm').maxBlastKills>=3,'early crowd build still earns real multi-kills');
assert.ok(row(7,'swarm').seconds>row(7,'siege').seconds+4,'a late heavy convoy takes the crowd build longer to destroy');
assert.equal(row(7,'control').vehicleLeaks,0,'slowing remains an alternative to iron arrows');
for(const seed of [1,2,3,4]){
  assert.ok(row(10,'siege',seed).seconds<row(10,'swarm',seed).seconds,'iron arrows shorten the siege against the same convoy');
  assert.ok(row(10,'control',seed,'tactical').reinforcements<=row(10,'control',seed).reinforcements-3,'horn targeting removes at least one actual reinforcement batch');
}
const totalReinforcements=strategy=>[1,2,3,4].reduce((sum,seed)=>sum+row(10,'control',seed,strategy).reinforcements,0);
assert.ok(totalReinforcements('tactical')<totalReinforcements('hull')*.6,'horn targeting removes more than forty percent of fast reinforcements across the four road patterns');
// A single persistent focus choice can obtain the benefit; the reactive
// benchmark above is an automated controller, not a required input cadence.
const steadyHorn=simulate(api,9,'control',{rank:8,seed:2,strategy:'horn'});
assert.equal(steadyHorn.actions,1);assert.equal(steadyHorn.result,'won');
assert.ok(steadyHorn.reinforcements<row(10,'control').reinforcements*.5);
const preFinal=[1,2,3,4].map(seed=>simulate(api,13,'control',{rank:11,seed}));
assert.ok(preFinal.some(r=>r.lives<30)&&preFinal.every(r=>r.lives>row(15,'control',r.seed).lives),'the penultimate battle introduces stone losses across road patterns before the final jump');
assert.equal(C.levels[4].kind,'breakthrough');assert.equal(C.levels[9].kind,'relief');assert.equal(C.levels[14].kind,'finale');
assert.ok(C.levels[4].waves.every(w=>w.vehicles.every(v=>v.shield>0&&!v.fire&&!v.horn)));
assert.deepEqual(copy(C.levels[9].waves.map(w=>w.vehicles.filter(v=>v.type==='supply').length)),[1,2,2]);

// The live queue and summoned troop specification survive a config change.
const profile={...P.empty(),attack:6,speed:6,heads:3,...C.loadouts.control};
const original=M.create(9,profile,'new-convoy',2);M.begin(original,profile);
for(let i=0;i<350;i++)M.advance(original,.02);
assert.ok(original.machines.some(m=>m.reinforcement?.type==='runner'));
const restored=M.restore(copy(original)),oldHp=C.levels[9].waves[0].hp;
C.levels[9].waves[0].hp=oldHp+500;
for(let i=0;i<500;i++){M.advance(original,.02);M.advance(restored,.02);}
assert.deepEqual(copy(original),copy(restored));C.levels[9].waves[0].hp=oldHp;
assert.ok(M.valid(restored));
for(const bad of [{type:'unknown',hp:20},{type:'constructor',hp:20},{type:'runner',hp:0},{type:'runner',hp:NaN},{type:'runner',hp:20,lane:'east'}]){
  const damaged=copy(restored);damaged.machines[0].reinforcement=bad;assert.equal(M.valid(damaged),false);
  const queued=copy(restored);queued.queue.push({at:999,lane:queued.lanes[0],hp:20,reinforcement:bad});assert.equal(M.valid(queued),false);
}
function supply(reinforcement){
  const s=M.create(9,P.empty(),'horn-effect',1);s.phase='wave';s.wave=1;s.cooldown=s.guardCooldown=999;s.queue=[{at:999,lane:'north',hp:1}];
  const m=M.makeMachine(s,{type:'supply',lane:'north',d:C.entryDistance(C.route(s.home,'north'),225),hp:99999,shield:0,horn:500,stop:225,spawn:2,spawnIn:.01,burst:3,...(reinforcement?{reinforcement}:{} )});
  M.advance(s,.02);return {s,m};
}
const fast=supply({type:'runner',hp:158});
assert.equal(fast.s.enemies.length,3);assert.ok(fast.s.enemies.every(e=>e.type==='runner'&&e.maxHp===158&&e.speed===C.troops.runner.speed));
M.damage(fast.s,fast.m.parts.find(p=>p.kind==='horn'),1000,{kind:'guard'});
const before=fast.s.stats.reinforcements;for(let i=0;i<120;i++)M.advance(fast.s,.02);
assert.equal(fast.s.stats.reinforcements,before,'a destroyed horn really stops future spawns');
assert.ok(fast.s.enemies.length>0,'cutting reinforcements never deletes troops already deployed');
const legacy=supply();assert.ok(legacy.s.enemies.every(e=>e.type==='foot'&&e.maxHp===oldHp),'old convoy snapshots retain ordinary infantry');

await writeFile(new URL('../evidence/citadel-rhythm-loadouts-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'Legacy short-v5 geometry explicitly retained for historical timing/balance baseline compatibility; current full-road checks live in the march and natural-campaign suites. 120 deterministic fixed-growth comparisons: 5 maps × 3 presets × 4 seeds × 2 target policies. No between-wave growth or ads. Tactical is a reactive automated controller; actions are model focus changes, not measured player touches. Additional steady-horn case uses one persistent choice. Not human win rates or phone performance.',runs,steadyHorn,preFinal,checks:['three chapter finale identities','same-growth heavy-convoy time tradeoff and frost alternative','iron arrows shorten chapter two finale','horn targeting cuts actual runner reinforcements','persistent focus requires one model change','new convoy snapshot preserves troop specification','broken horns stop future spawns but leave existing troops','old convoy infantry unchanged','malformed live and queued specifications rejected']},null,2)+'\n');
console.log('Citadel legacy-v5 chapter balance: 120 comparisons, persistent horn choice, three finales, runner reinforcement effects and snapshot compatibility passed.');
