import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const f of ['citadel/config','citadel/model','citadel/progress','kingdom-ui-skin','siege/art','citadel/art'])vm.runInContext(await readFile(new URL(`../${f}.js`,import.meta.url),'utf8'),scope);
const {C,M,P,A}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress,A:CitadelArt})',scope),copy=x=>JSON.parse(JSON.stringify(x));
const roads=[],waves=[];
for(const [index,level]of C.levels.entries()){
  for(const lane of level.lanes){
    const road=C.route(level.home,lane),old=C.route(level.home,lane,4),short=C.route(level.home,lane,5);
    assert.deepEqual(copy(road),copy(old),'the full distant approach and every bend are restored');
    assert.ok(road.start.x===25||road.start.x===1015,'enemy camps sit at the outer edge of the map');
    assert.ok(road.length>=short.length);
    const s=M.create(index,P.empty(),'entry-unit');
    M.spawn(s,{lane,hp:100});const e=s.enemies[0];assert.equal(e.d,0);assert.equal(e.x,road.start.x);assert.equal(e.y,road.start.y);
    const car=M.makeMachine(s,{type:'ram',lane,hp:100,shield:100,horn:0});assert.equal(car.d,0);assert.equal(car.x,e.x);assert.equal(car.y,e.y);
    roads.push({level:index+1,lane,entry:copy(road.start),length:road.length,shortLength:short.length});
  }
  for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
    const p={...P.empty(),attack:4,speed:4,heads:2},s=M.create(index,p,`entry-${index}-${wave}-${seed}`,seed);s.wave=wave-1;M.begin(s,p);
    assert.ok(s.queue.every(q=>q.d===0),'every planned troop and vehicle starts at its lane endpoint');
    const queued=copy(s.queue);s.transition=0;M.advance(s,.02);M.advance(s,.02);
    for(const e of [...s.enemies,...s.machines]){assert.ok(e.d>=0&&e.d<=e.speed*.02+1e-7,'new arrivals walk forward from zero without an interior jump');assert.ok(Math.hypot(e.x-M.route(s,e.lane).start.x,e.y-M.route(s,e.lane).start.y)<=Math.hypot(12,e.speed*.02)+1e-7,'first frame remains at the marked entrance, including troop flank offsets');}
    const restored=M.restore(copy(s));for(let i=0;i<30;i++){M.advance(s,.02);M.advance(restored,.02);}assert.deepEqual(copy(s),copy(restored));
    waves.push({level:index+1,wave,seed,queued:queued.length,endpointArrivals:queued.every(q=>q.d===0)});
  }
}
// Existing in-flight v4 queues own their old distances and geometry.
const old=M.create(0,P.empty(),'legacy-entry');old.routeVersion=4;old.phase='wave';old.wave=1;old.cooldown=old.guardCooldown=999;
const road=M.route(old,'west'),d=C.entryDistance(road,345);old.queue=[{at:.04,lane:'west',d,hp:999}];M.spawn(old,{lane:'north',d:C.entryDistance(M.route(old,'north'),345),hp:999});
const saved=copy(old),resume=M.restore(saved);assert.deepEqual(copy(resume),saved);
for(let i=0;i<50;i++){M.advance(old,.02);M.advance(resume,.02);}assert.deepEqual(copy(resume),copy(old));assert.equal(resume.routeVersion,4);assert.ok(resume.enemies.some(e=>e.lane==='west'&&e.d>=d));
resume.phase='workshop';M.begin(resume,P.empty());assert.equal(resume.routeVersion,C.routeVersion);assert.ok(resume.queue.every(q=>q.d===0));

// A saved short-v5 battle also remains exact until a new wave begins.
const short=M.create(0,P.empty(),'legacy-short');short.routeVersion=5;short.phase='wave';short.wave=1;short.cooldown=short.guardCooldown=999;short.queue=[{at:999,lane:'west',d:0,hp:1}];M.spawn(short,{lane:'west',d:40,hp:999});
const shortSaved=copy(short),shortResume=M.restore(shortSaved);assert.deepEqual(copy(shortResume),shortSaved);
for(let i=0;i<80;i++){M.advance(short,.02);M.advance(shortResume,.02);}assert.deepEqual(copy(shortResume),copy(short));assert.equal(shortResume.routeVersion,5);
shortResume.phase='workshop';M.begin(shortResume,P.empty());assert.equal(shortResume.routeVersion,6);assert.ok(M.route(shortResume,'west').length>700);

// The longer vehicle approach cannot produce unavoidable off-range recruits.
// Once its horn can be attacked, the saved countdown starts and can be cut.
const camp=M.create(9,P.empty(),'horn-entry');camp.phase='wave';camp.wave=1;camp.cooldown=camp.guardCooldown=999;camp.queue=[{at:999,lane:'north',hp:1}];
const convoy=M.makeMachine(camp,{type:'supply',lane:'north',hp:10000,shield:0,horn:900,stop:225,spawnIn:.2,spawn:.5,burst:3}),initialTimer=convoy.spawnIn;
M.advance(camp,.02);assert.equal(convoy.spawnArmed,false);assert.equal(convoy.spawnIn,initialTimer);assert.equal(camp.stats.reinforcements,0);
for(let i=0;i<1000&&!convoy.spawnArmed;i++)M.advance(camp,.02);assert.ok(convoy.spawnArmed);assert.ok(M.withinRange(camp,convoy.parts.find(p=>p.kind==='horn')));
const armed=M.restore(copy(camp));for(let i=0;i<30;i++){M.advance(camp,.02);M.advance(armed,.02);}assert.deepEqual(copy(camp),copy(armed));assert.ok(camp.stats.reinforcements>0);
const count=camp.stats.reinforcements;M.damage(camp,convoy.parts.find(p=>p.kind==='horn'),10000,{kind:'guard'});for(let i=0;i<60;i++)M.advance(camp,.02);assert.equal(camp.stats.reinforcements,count);
const invalid=copy(armed);invalid.machines[0].spawnArmed='yes';assert.equal(M.valid(invalid),false);

// Draw the actual flagged roads with no new media and no combat mutation.
const labels=[],ctx=new Proxy({measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),fillText:t=>labels.push(String(t))},{get:(o,k)=>o[k]??(()=>{})});
const sample=M.create(0,P.empty(),'entry-render'),before=copy(sample);
for(const reduced of [false,true]){labels.length=0;A.battle(ctx,sample,{x:0,y:0,w:667,h:375},{view:{x:0,y:0,k:1,squash:1},planning:true,reduced});for(const lane of sample.lanes)assert.equal(labels.filter(t=>t===C.directions[lane].name+'入口').length,1);assert.deepEqual(copy(sample),before);}
await writeFile(new URL('../evidence/citadel-spawn-points-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'actual route/model assertions for all maps and 240 seeded waves; renderer operation check; legacy v4 queue replay. Not human comprehension or physical-device performance.',roads,waves,checks:['all queued troops and vehicles start at road distance zero','shared flagged endpoint and first-frame walk','full distant roads restored with edge camps','future queue and movement restore exactly','in-flight v4 positions remain on saved road until workshop','one entrance label per route in normal/reduced renderer','drawing leaves real combat unchanged']},null,2)+'\n');
console.log('Citadel entrances: true road endpoints for troops and cars, 240 seeded queues, old-v4 continuation and factual flag rendering passed.');
