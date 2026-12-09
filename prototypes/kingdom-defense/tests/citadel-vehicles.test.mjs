import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';

const scope=vm.createContext({});
for(const file of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${file}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope);
const clone=x=>JSON.parse(JSON.stringify(x));
function battle(item='none',level=1){const s=M.create(level,{...P.empty(),item},'vehicles');s.routeVersion=1;s.phase='wave';s.wave=1;s.cooldown=999;s.guardCooldown=999;s.queue=[{at:999,lane:s.lanes[0],hp:10}];return s;}
function infantry(s,distance,lane='west',hp=1000){M.spawn(s,{lane,d:M.route(s,lane).length-distance,hp});return s.enemies.at(-1);}
function vehicle(s,type='supply',distance=250,extra={}){return M.makeMachine(s,{type,lane:'west',d:M.route(s,'west').length-distance,hp:500,shield:150,horn:type==='supply'?75:0,fire:type==='siege'?.5:0,...extra});}
function tick(s,seconds){for(let i=0;i<Math.round(seconds/.02);i++)M.advance(s,.02);}
const part=(m,kind)=>m.parts.find(p=>p.kind===kind);

// These isolated interactions use straight routes for exact radial offsets.
// Curved route traversal and turning are covered by citadel-curved-roads.test.mjs.
// Range is independent of map, rank, projectile pattern and device projection.
for(let level=0;level<C.levels.length;level++)for(const weapon of ['base','pierce','fan']) {
  const s=battle('none',level);s.loadout={attack:6,speed:6,weapon,core:'return',item:'none'};
  const e=infantry(s,C.attackRange+1,s.lanes[0]);e.speed=0;s.cooldown=0;
  tick(s,1);assert.equal(s.stats.shots,0);assert.equal(M.targets(s).length,0);
  e.d+=2;Object.assign(e,M.position(s,e.lane,e.d));tick(s,1);
  assert.ok(s.stats.shots>0,`in-range target acquired on map ${level+1} with ${weapon}`);
}
const pin=battle();const outside=infantry(pin,320,'east'),inside=infantry(pin,220,'west');
M.selectLane(pin,'east');assert.equal(M.threatLane(pin),'west','pinned distant lane cannot block eligible threats');
outside.d+=100;Object.assign(outside,M.position(pin,'east',outside.d));assert.equal(M.threatLane(pin),'east');

// A real outgoing projectile and its fragments/return remain inside the circle.
for(const core of ['none','split','return']) {
  const s=battle();s.loadout.weapon='pierce';s.loadout.core=core;s.cooldown=0;s.angle=-Math.PI;
  const a=infantry(s,245),b=infantry(s,295);a.speed=b.speed=0;
  const runner=core==='split'?infantry(s,265):null;if(runner)runner.speed=0;
  let sawFragment=false,sawReturn=false;
  for(let i=0;i<180;i++){
    M.advance(s,.02);assert.ok(s.bullets.every(x=>M.withinRange(s,x)));
    if(!sawFragment&&s.bullets.some(x=>x.kind==='fragment')){
      sawFragment=true;runner.d=runner.length-305;Object.assign(runner,M.position(s,runner.lane,runner.d));
    }
    if(s.bullets.some(x=>x.phase==='back'))sawReturn=true;
  }
  assert.ok(a.hp<a.maxHp);assert.equal(b.hp,b.maxHp,`${core} cannot directly damage a target beyond range`);
  if(core==='split'){assert.ok(sawFragment,'actual homing fragments were created');assert.equal(runner.hp,runner.maxHp,'fragment cannot chase its target beyond range');}
  if(core==='return')assert.ok(sawReturn,'actual returning arrows were tested');
}
// Only the shield has crossed the boundary: it must still be acquired.
const edge=battle();const entering=vehicle(edge,'ram',310);assert.equal(M.targets(edge)[0].kind,'shield');
assert.equal(M.withinRange(edge,entering),false);assert.equal(M.withinRange(edge,part(entering,'shield')),true);

// Shared queue contains actual moving vehicles; local part offsets move with them.
for(let level=0;level<C.levels.length;level++) {
  const s=M.create(level,P.empty(),'queue');M.begin(s,P.empty());
  assert.equal(s.queue.filter(q=>q.kind==='vehicle').length,C.levels[level].waves[0].vehicles.length);
  const firstVehicle=Math.min(...s.queue.filter(q=>q.kind==='vehicle').map(q=>q.at));
  s.transition=0;M.advance(s,.02);tick(s,firstVehicle+.1);assert.ok(s.machines.length>0,'announced escort arrival creates a real moving vehicle');
}
const move=battle('frost'),m=vehicle(move,'supply',350),normal=M.restore(clone(move));
const oldD=m.d,oldPart=part(m,'shield').x;M.damage(move,part(m,'shield'),1,{kind:'main',shot:1});
tick(move,1);tick(normal,1);
assert.ok(Math.abs((m.d-oldD)/(normal.machines[0].d-oldD)-.6)<1e-6);
assert.ok(part(m,'shield').x>oldPart);assert.equal(part(m,'shield').x-m.x,48);
assert.equal(m.slow,move.machines[0].slow);tick(move,1.1);assert.equal(m.slow,0);
const summons=battle(),carrier=vehicle(summons,'supply',340);carrier.spawnIn=.02;tick(summons,.02);
assert.equal(summons.enemies.length,1);assert.ok(Math.abs(summons.enemies[0].d-(carrier.d-35))<1);
M.damage(summons,part(carrier,'horn'),1000,{kind:'guard'});tick(summons,5);
assert.equal(summons.enemies.length,1,'destroyed horn stops subsequent reinforcements');

// Collision order is physical: a single arrow hits the front shield first.
const blocking=battle();blocking.cooldown=0;blocking.angle=-Math.PI;
const shielded=vehicle(blocking,'ram',210);shielded.speed=0;tick(blocking,.6);
assert.ok(part(shielded,'shield').hp<150);assert.equal(shielded.hp,500);
M.damage(blocking,part(shielded,'shield'),1000,{kind:'guard'});tick(blocking,1);
assert.ok(shielded.hp<500);assert.equal(shielded.hp,part(shielded,'hull').hp);

// The mark belongs to the whole vehicle, not each detachable component.
const bomb=battle('bomb'),marked=vehicle(bomb,'supply',240);
M.damage(bomb,part(marked,'shield'),1,{kind:'main',shot:7});
M.damage(bomb,part(marked,'horn'),1,{kind:'main',shot:7});assert.equal(bomb.stats.marked,1);
M.damage(bomb,part(marked,'shield'),1000,{kind:'guard'});tick(bomb,.2);
assert.equal(bomb.stats.explosions,0);assert.ok(marked.mark>0);
const neighbor=infantry(bomb,305);neighbor.speed=0;
M.damage(bomb,part(marked,'hull'),1000,{kind:'guard'});tick(bomb,.2);
assert.equal(bomb.stats.explosions,1);assert.ok(neighbor.hp<neighbor.maxHp,'death blast may splash beyond the tower range');
const leaking=battle('bomb'),ram=vehicle(leaking,'ram',71);M.damage(leaking,part(ram,'shield'),1,{kind:'main',shot:9});tick(leaking,.2);
assert.equal(leaking.lives,25);assert.equal(leaking.stats.vehicleLeaks,1);assert.equal(leaking.stats.machines,0);assert.equal(leaking.stats.explosions,0);

const siege=battle(),catapult=vehicle(siege,'siege',300);tick(siege,3);
assert.equal(siege.stats.castleHits,0,'catapult cannot fire while approaching');tick(siege,2);
assert.equal(catapult.length-catapult.d,205);assert.ok(siege.stats.castleHits>0);
M.damage(siege,part(catapult,'cannon'),1000,{kind:'guard'});const hits=siege.stats.castleHits;tick(siege,2);assert.equal(siege.stats.castleHits,hits);

// Restore mid-approach, mid-slow and mid-mark without moving any entity or clock.
const resume=battle('bomb');const convoy=vehicle(resume,'supply',240);M.damage(resume,part(convoy,'horn'),1,{kind:'main',shot:20});convoy.slow=1.7;
resume.cooldown=0;tick(resume,.3);const restored=M.restore(clone(resume));tick(resume,3);tick(restored,3);
assert.deepEqual(clone(resume),clone(restored));assert.ok(M.valid(resume));

// This fixture was captured using the previous v1 model, not constructed by the current migrator.
const legacy=JSON.parse(await readFile(new URL('./fixtures/citadel-v1.json',import.meta.url),'utf8'));
const raw=JSON.stringify(legacy),memory=new Map([[P.key,raw]]),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)});
const migrated=store.load();assert.equal(migrated.active.version,5);assert.equal(memory.get(P.key),raw,'read does not overwrite old save');
for(const field of ['attack','speed','weapon','core','item','materials','cleared','unlocked','unlocks','revision'])assert.deepEqual(clone(migrated[field]),clone(legacy[field]));
assert.ok(migrated.active.machines.length);assert.ok(migrated.active.queue.some(q=>q.kind==='vehicle'));assert.ok(M.valid(migrated.active));
const saved=store.save(migrated.active);assert.equal(saved.materials,legacy.materials);assert.equal(memory.get(P.key+'-backup'),raw);assert.equal(JSON.parse(memory.get(P.key)).active.version,5);
tick(saved.active,1);assert.ok(saved.active.machines[0].d>migrated.active.machines[0].d,'old stationary vehicle joins movement');

await writeFile(new URL('../evidence/citadel-vehicles-model-2026-12-09.json',import.meta.url),JSON.stringify({date:'2026-12-09',method:'deterministic combat assertions; synthetic states for interaction coverage, legacy fixture from commit 3fd50f3',attackRange:C.attackRange,checks:['fixed range on fifteen maps and three weapon forms','outgoing/return/fragments clipped to range','shield entry acquisition and physical interception','pinned out-of-range fallback','shared wave schedule','vehicle and parts move together','whole-vehicle slow ratio 0.6','moving horn reinforcement and destruction','whole-vehicle mark, component break, death blast and outside-range splash','castle impact without death blast','catapult deployment and cancelled shots','identical resumed simulation','v1 snapshot migration, profile preservation and raw backup']},null,2)+'\n');
console.log('Citadel vehicles: fixed range, moving components, shields, slow, marks, reinforcement, castle impact, catapult, resume and v1 migration passed.');
