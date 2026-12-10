import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {model,simulate} from './helpers/citadel-simulation.mjs';
// Keep this original bow-only/short-road comparison on its original weapons.
// Current full-road bows AND mixed batteries are checked by scene-choice,
// formation-campaign and the earned twenty-map campaign suites.
const source=await readFile(new URL('../citadel/config.js',import.meta.url),'utf8');
const api=await model(source.replace('const artillery={enabled:true','const artillery={enabled:false'),{routeVersion:5,encounterVersion:1}),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(C.artillery.enabled,false);

// The campaign view is derived from earned records; viewing it never awards
// progress, spends currency, replaces the current battle or fills missing scores.
const fresh=P.empty(),original=copy(fresh);
assert.deepEqual(copy(P.campaign(fresh)),{chapters:copy(C.chapters).map(name=>({name,cleared:0,perfect:0,complete:false})),cleared:0,perfect:0,goals:0,advancedGoals:0,guardCleared:0,expeditionCleared:0,guardComplete:false,complete:false,next:0,nextGoal:null});
assert.deepEqual(copy(fresh),original);
const old={...P.empty(),unlocked:5,cleared:[0,1,2,3,4],bestLives:{0:30,1:28,2:30,3:29,4:20}};delete old.replays;
assert.equal(P.campaign(old).next,5);assert.equal(P.campaign(old).chapters[0].complete,true);assert.equal(P.campaign(old).perfect,2);
const complete={...P.empty(),unlocked:14,cleared:Array.from({length:15},(_,i)=>i),bestLives:Object.fromEntries(Array.from({length:15},(_,i)=>[i,30]))};
assert.equal(P.campaign(complete).guardComplete,true);assert.equal(P.campaign(complete).goals,0);assert.equal(P.campaign(complete).next,15,'old completed guard campaign points to the new expedition');
complete.bestLives[13]=26;complete.bestLives[14]=16;assert.equal(P.campaign(complete).next,15,'new campaign progression precedes replay suggestions');
complete.replays={'cut-supply':{best:{value:10,limit:12}}};assert.equal(P.campaign(complete).goals,1);assert.equal(P.campaign(complete).perfect,13);

let eliteWaves=0;
for(let level=0;level<15;level++)for(let wave=1;wave<=3;wave++){
  const a=C.assault(level,wave,1),b=C.assault(level,wave,2),units=a.queue.filter(q=>!q.kind),elite=units.filter(q=>q.elite);
  assert.equal(units.length,C.levels[level].waves[wave-1].count);
  assert.deepEqual(copy(a.queue.map(q=>[q.type,q.hp,!!q.elite]).sort()),copy(b.queue.map(q=>[q.type,q.hp,!!q.elite]).sort()),'random road order cannot secretly alter squad strength');
  const expected=level>=5&&['rush','armor'].includes(C.levels[level].kind);
  if(expected){eliteWaves++;assert.ok(elite.length>0);assert.ok(elite.every(q=>q.stage==='surge'&&q.type===(C.levels[level].kind==='rush'?'runner':'heavy')));assert.match(a.groups.at(-1).title,/金标/);}
  else assert.equal(elite.length,0,'the first chapter stays familiar and other themes keep their threats');
}
assert.equal(eliteWaves,12);
const p={...P.empty(),attack:6,speed:6,heads:4,...C.loadouts.control},s=M.create(5,p,'elite-resume',2);M.begin(s,p);
for(let i=0;i<760;i++)M.advance(s,.02);
assert.ok(s.enemies.some(e=>e.elite),'gold-marked squad enters the actual battlefield');
const restored=M.restore(copy(s));for(let i=0;i<250;i++){M.advance(s,.02);M.advance(restored,.02);}assert.deepEqual(copy(s),copy(restored));
const broken=copy(s);broken.queue.push({at:999,lane:'west',type:'runner',hp:100,elite:'yes'});assert.equal(M.valid(broken),false);

const runs=[];
for(const level of [5,6,10,11])for(const gear of Object.keys(C.loadouts))for(const seed of [1,2,3,4]){
  const r=simulate(api,level,gear,{rank:level<10?6:10,seed});assert.equal(r.result,'won','a specialist threat never makes a single random item mandatory');assert.ok(r.seconds<90);runs.push(r);
}
const rows=(level,gear)=>runs.filter(r=>r.level===level&&r.gear===gear),sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
assert.ok(sum(rows(6,'control'),'lives')>=sum(rows(6,'swarm'),'lives'),'slowing is useful against a running squad');
for(const level of [7,12]){
  assert.ok(sum(rows(level,'siege'),'lives')>sum(rows(level,'swarm'),'lives'),'heavy squads expose the crowd build tradeoff');
  assert.ok(sum(rows(level,'control'),'lives')>=sum(rows(level,'swarm'),'lives'),'frost is an alternative to iron gear');
  assert.ok(sum(rows(level,'siege'),'seconds')<sum(rows(level,'swarm'),'seconds'));
}
await writeFile(new URL('../evidence/citadel-release-playability-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'Legacy short-v5 geometry explicitly retained for historical timing/balance baseline compatibility; current full-road checks live in the march and natural-campaign suites. 48 same-growth real-model specialist battles, 45-wave seeded budget checks, derived campaign-record and exact-resume assertions; not human enjoyment or physical-device results',eliteWaves,runs,checks:['no new rewards or invented records from campaign view','old completed chapter and missing replay history remain readable','next stage respects real completion; full campaign offers weakest-map replay','gold squads announced before arrival and only in four themed maps','randomness changes roads, not squad HP or count','live gold marker and health survive reload','all three loadouts have a viable specialist path at reference growth','iron and frost both handle heavy squads']},null,2)+'\n');
console.log('Citadel legacy-v5 release: campaign completion, earned next goals, 48 specialist comparisons, visible squads and exact saved battles passed.');
