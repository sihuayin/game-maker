import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope);
const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
let store=P.create(storage,()=>1),profile=store.load();
// rng=0 is a deliberately synthetic all-repeat frost roll stream, proving the
// other items still come from challenges/first clear rather than lucky drops.
profile.arsenal.rng=0;memory.set(P.key,JSON.stringify(profile));store=P.create(storage,()=>1);profile=store.load();
const levels=[],acquired={};
for(let level=0;level<C.levels.length;level++){
  const before={attack:profile.attack,speed:profile.speed,heads:profile.heads};profile=store.launch(level);let s=profile.active;
  for(let n=0;n<15000&&!['won','lost'].includes(s.phase);n++){
    if(s.phase==='workshop'){for(const [slot,id]of [['weapon','pierce'],['core','return'],['item','breaker']])if(profile.unlocks.includes(id)){profile=store.equip(s,slot,id).profile;s=profile.active;}M.begin(s,profile);}
    const old=s.phase;M.advance(s,.02);if(old!==s.phase){profile=store.save(s);s=profile.active;for(const id of profile.unlocks)acquired[id]??={level:level+1,wave:s.wave};}
  }
  assert.equal(s.phase,'won');const increments=profile.attack-before.attack+profile.speed-before.speed+profile.heads-before.heads;
  const alreadyCapped=before.attack===C.maxRank&&before.speed===C.maxRank&&before.heads===4;
  assert.ok(increments>0||alreadyCapped||level>=15,`stage ${level+1} contains growth until its permanent attributes are capped`);
  levels.push({level:level+1,attack:profile.attack,speed:profile.speed,heads:profile.heads,increments,lives:s.lives});
}
assert.ok(acquired.frost.level===1);assert.ok(acquired.bomb.level===1);assert.ok(acquired.breaker.level<=3);
const original={...profile.bestLives};profile=store.launch(3);assert.deepEqual(JSON.parse(JSON.stringify(profile.bestLives)),original,'replay retains best castle health');
const experience=JSON.parse(await readFile(new URL('../evidence/citadel-rhythm-experience-2026-12-10.json',import.meta.url),'utf8'));
const aggregate=Array.from({length:15},(_,i)=>{const rows=experience.runs.map(r=>r.levels[i]);return {level:i+1,minGrowthEvents:Math.min(...rows.map(r=>r.growth.length)),maxGrowthEvents:Math.max(...rows.map(r=>r.growth.length)),attack:[Math.min(...rows.map(r=>r.loadout.attack)),Math.max(...rows.map(r=>r.loadout.attack))],heads:[Math.min(...rows.map(r=>r.loadout.heads)),Math.max(...rows.map(r=>r.loadout.heads))]};});
assert.ok(aggregate.every(r=>r.minGrowthEvents>=1),'reference campaigns have no map with no growth event');
await writeFile(new URL('../evidence/citadel-rhythm-growth-cadence-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'Command pilots 7/10/15 use a once-per-second visible-threat controller, maximum two four-second orders per wave, and free shield-equipment adaptation where needed. one actual earned campaign with deliberately repeated frost loot; aggregate from 24 deterministic reference campaigns; not human retention or perceived pacing',acquired,levels,aggregate,conclusion:'Reference campaigns keep stage growth until capped. Repeated salvage can cap attributes before map 15. Frost, bomb and iron have deterministic acquisition. Hide growth-currency ads at cap; keep current rewards pending first-player feedback.'},null,2)+'\n');
console.log('Citadel cadence: fifteen stages keep earned growth, challenge equipment does not need lucky drops, replay retains best health.');
