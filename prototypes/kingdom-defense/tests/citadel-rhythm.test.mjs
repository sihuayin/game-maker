import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {model,simulate} from './helpers/citadel-simulation.mjs';
const api=await model(undefined,{routeVersion:5,encounterVersion:1}),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x));

for(let level=5;level<=9;level++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
  const a=C.assault(level,wave,seed),spec=C.levels[level].waves[wave-1];
  assert.deepEqual(copy(a.groups.map(g=>g.at)),[5,6,9].includes(level)?[0,5,10.5]:[0,6,13]);
  assert.equal(a.groups[0].lanes.length,1,'players can read the first pressure on one road');
  assert.ok(a.groups[1].lanes.every(l=>!a.groups[0].lanes.includes(l)),'the next group introduces a visible flank');
  assert.deepEqual(copy(a.groups[2].lanes).sort(),copy(spec.lanes).sort(),'the largest group combines the current wave roads');
  assert.equal(a.queue.filter(q=>q.kind!=='vehicle').length,spec.count);
  for(let i=1;i<3;i++){
    const previous=a.queue.filter(q=>q.stage===a.groups[i-1].id),next=a.queue.filter(q=>q.stage===a.groups[i].id);
    assert.ok(Math.min(...next.map(q=>q.at))-Math.max(...previous.map(q=>q.at))>=2,'arrivals leave room to read the next pressure without long empty intervals');
  }
  assert.ok(a.queue.filter(q=>q.stage==='surge').length>=spec.count*.45);
}
const names=[5,6,7,8,9].map(l=>C.assault(l,3,2).groups.at(-1).title);
assert.equal(new Set(names).size,5,'each middle-chapter finale announces a different encounter');

// Only live or still-queued structures can be selected. Dismantled structures
// disappear from cycling while an already chosen preference stays saved.
const p={...P.empty(),attack:8,speed:8,heads:4,...C.loadouts.control};
const s=M.create(9,p,'focus-ui',2);M.begin(s,p);
assert.deepEqual(copy(M.focusOptions(s)),['hull','horn']);
assert.equal(M.cycleFocus(s),true);assert.equal(s.focus,'horn');
assert.equal(M.cycleFocus(s),true);assert.equal(s.focus,'hull');
const cannon=M.create(13,p,'cannon-ui');M.begin(cannon,p);assert.ok(M.focusOptions(cannon).includes('cannon'));
const empty=M.create(0,p,'empty');assert.equal(M.cycleFocus(empty),false);
s.queue=[];s.phase='wave';s.clock=10;
const car=M.makeMachine(s,{type:'siege',lane:'north',hp:3000,shield:50,horn:50,fire:2,cannonHp:50});
assert.deepEqual(copy(M.focusOptions(s)),['hull','horn','cannon']);
M.focus(s,'horn');M.damage(s,car.parts.find(p=>p.kind==='horn'),100,{kind:'guard'});
assert.deepEqual(copy(M.focusOptions(s)),['hull','cannon']);
assert.equal(s.focus,'horn','destroyed preference is not silently rewritten by a view query');
const notice=M.dismantleNotice(s),snapshot=copy(s);
assert.match(notice.text,/北路.*停止增援/);assert.equal(notice.kind,'horn');
assert.deepEqual(copy(M.dismantleNotice(M.restore(copy(s)))),copy(notice));
assert.deepEqual(copy(s),snapshot,'feedback queries never change battle state');
assert.ok(s.events.some(e=>e.kind==='part-destroyed'&&e.part==='horn'),'part payload cannot overwrite the event name');
const old=copy(s);old.events=old.events.map(e=>e.kind==='part-destroyed'?{...e,kind:e.part}:e);
assert.deepEqual(copy(M.dismantleNotice(old)),copy(notice),'already-saved legacy part events still show real feedback');
s.queue.push({kind:'vehicle',type:'supply',at:50,lane:'east',hp:1000,shield:0,horn:40});
assert.ok(M.focusOptions(s).includes('horn'),'the future arrival keeps the preference available');
s.queue=[];M.damage(s,car.parts.find(p=>p.kind==='cannon'),100,{kind:'guard'});
assert.deepEqual(copy(M.focusOptions(s)),['hull']);assert.equal(M.cycleFocus(s),false);
s.clock=13.3;assert.equal(M.dismantleNotice(s),null,'a stale fact cannot obscure the next threat');
M.focus(s,'cannon');const kept=copy(s);M.focusOptions(s);assert.deepEqual(copy(s),kept);

const baseline=JSON.parse(await readFile(new URL('../evidence/citadel-rhythm-baseline-2026-12-10.json',import.meta.url),'utf8'));
assert.equal(baseline.commit,'a00dd61');assert.equal(baseline.runs.length,120);
const runs=[];
for(let level=5;level<=9;level++)for(const gear of Object.keys(C.loadouts))for(const seed of [1,2,3,4])for(const strategy of ['hull','horn']){
  const r=simulate(api,level,gear,{rank:[6,6,7,8,8][level-5],seed,strategy});
  assert.equal(r.result,'won',`${r.level}/${gear}/${seed}/${strategy}`);assert.ok(r.seconds<90);
  runs.push(r);
}
const same=(rows,gear,strategy)=>rows.find(r=>r.level===10&&r.seed===2&&r.gear===gear&&r.strategy===strategy);
for(const gear of Object.keys(C.loadouts)){
  const before=same(baseline.runs,gear,'hull'),after=same(runs,gear,'hull');
  assert.ok(after.vehicleOnlySeconds<before.vehicleOnlySeconds*.6,`${gear} has substantially less vehicle-only cleanup`);
}
assert.ok(same(runs,'control','horn').reinforcements<same(runs,'control','hull').reinforcements*.5);
assert.ok(same(runs,'siege','hull').seconds<same(runs,'swarm','hull').seconds,'direct iron dismantling is a faster alternative');
assert.ok(runs.some(r=>r.level===9&&r.gear==='swarm'&&r.maxBlastKills>=6),'the concentrated climax rewards the crowd build with real multi-kills');
await writeFile(new URL('../evidence/citadel-rhythm-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'Legacy short-v5 geometry explicitly retained for historical timing/balance baseline compatibility; current full-road checks live in the march and natural-campaign suites. 120 fixed-growth deterministic middle-chapter battles, compared with a00dd61 encounter configuration; plus real structure destruction, saved-focus availability, legacy feedback and exact restore assertions. Not human fun, retention, phone performance or ad revenue.',runs,checks:['single-road opening, new flank, combined climax on 15 waves × 4 seeds','three arrival groups with at least two-second separation','exact troop budgets and seeded formations','reduced vehicle-only cleanup without removing persistent horn choice','available targets include live and queued parts, exclude destroyed parts','part-event kind no longer overwritten by payload','actual stop-reinforcement feedback survives cold restore','old event shape accepted','queries leave combat and saved preferences unchanged']},null,2)+'\n');
console.log('Citadel legacy-v5 rhythm: 120 middle-chapter runs, actual cleanup reduction, focus availability and persistent dismantling facts passed.');
