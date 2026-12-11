import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {commandController,applyOrder} from './helpers/citadel-command.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),profile={...P.empty(),attack:13,speed:13,heads:4,...C.loadouts.control,battery:'bows'};
function scene(level=19){const s=M.create(level,profile,'intel',2);s.wave=2;M.begin(s,profile);s.phase='wave';s.queue=[{at:999,lane:s.lanes[0],hp:1}];s.cooldown=999;s.guardCooldown=999;return s;}
const s=scene(),lanes=s.lanes.slice(0,3);
const gun=(lane,extra={})=>M.makeMachine(s,{type:'siege',lane,d:C.entryDistance(M.route(s,lane),200),hp:50000,shield:0,horn:0,fire:1.4,fireIn:1.1,stop:260,cannonHp:5000,...extra});
const a=gun(lanes[0]),b=gun(lanes[1]);a.d=a.stopD;b.d=b.stopD;b.fireIn=2.2;
let intel=M.battleIntel(s);assert.equal(intel.filter(r=>r.facts.some(f=>f.kind==='cannon'&&f.seconds!==null)).length,2,'both independent artillery timers appear');
assert.match(intel.find(r=>r.lane===lanes[0]).brief,/投石2秒/);assert.match(intel.find(r=>r.lane===lanes[1]).brief,/投石3秒/);
b.frozen=.6;assert.match(M.battleIntel(s).find(r=>r.lane===lanes[1]).brief,/冻结中/);assert.equal(M.battleIntel(s).find(r=>r.lane===lanes[1]).facts[0].seconds,null);
b.frozen=0;b.d=b.stopD-5;assert.match(M.battleIntel(s).find(r=>r.lane===lanes[1]).brief,/架设中/);
const far=gun(lanes[2],{d:0});const farFact=M.battleIntel(s).find(r=>r.lane===lanes[2]).facts[0];assert.equal(farFact.state,'march');assert.equal(farFact.seconds,null);
const before=copy(s);for(let i=0;i<10;i++){M.battleIntel(s);M.battleReview(s);}assert.deepEqual(copy(s),before,'intel never consumes a tick, RNG or charge');
// No future queue countdown, no dead cannon, and an unarmed horn has no timer.
s.queue.push({kind:'vehicle',type:'siege',lane:lanes[2],at:1000,hp:100,shield:0,horn:0,fire:1});assert.equal(M.battleIntel(s).find(r=>r.lane===lanes[2]).facts.length,1);
M.damage(s,a.parts.find(p=>p.kind==='cannon'),1e6,{kind:'guard'});assert.equal(M.battleIntel(s).find(r=>r.lane===lanes[0]).facts.length,0);
const horn=M.makeMachine(s,{type:'supply',lane:lanes[0],d:C.entryDistance(M.route(s,lanes[0]),200),hp:50000,shield:0,horn:5000,stop:225,spawnIn:1});horn.spawnArmed=false;assert.match(M.battleIntel(s).find(r=>r.lane===lanes[0]).brief,/增援架设中/);
horn.spawnArmed=true;assert.match(M.battleIntel(s).find(r=>r.lane===lanes[0]).brief,/增援1秒/);
const summoned=M.makeMachine(s,{type:'supply',lane:lanes[0],d:C.entryDistance(M.route(s,lanes[0]),200),hp:50000,shield:0,horn:5000,stop:225,spawnIn:2});summoned.spawnArmed=true;
assert.match(M.battleIntel(s).find(r=>r.lane===lanes[0]).brief,/增援1秒等2处/);
// Bounded actual order redistributes heads; its attribution, including a hull
// disabling a live cannon, survives event-ring eviction and a cold restore.
const ordered=scene();ordered.cooldown=0;const q=C.encounter(19,3,2).queue.find(q=>q.fire),lane=ordered.lanes[0];
const car=M.makeMachine(ordered,{...q,lane,d:C.entryDistance(M.route(ordered,lane),200),shield:0,cannonHp:300});
for(const other of ordered.lanes.filter(l=>l!==lane))M.spawn(ordered,{lane:other,d:M.route(ordered,other).length-210,hp:20000});
M.advance(ordered,.02);M.focus(ordered,'cannon');assert.ok(M.selectLane(ordered,lane));
let result;for(let i=0;i<300&&!result;i++){M.advance(ordered,.02);result=M.commandResult(ordered);}assert.equal(result?.part,'cannon');assert.equal(ordered.review.cannons,1);assert.equal(ordered.review.commands,1);assert.ok(M.valid(ordered));
const report=copy(ordered.review);ordered.events=[];ordered.phase='won';ordered.wave=3;assert.match(M.battleReview(ordered).fact,/废炮1处/);const restored=M.restore(copy(ordered));assert.deepEqual(copy(restored.review),report);assert.deepEqual(copy(M.battleReview(restored)),copy(M.battleReview(ordered)));
const old=copy(ordered);delete old.review;assert.equal(M.battleReview(old).recorded,false);assert.ok(!/集火/.test(M.battleReview(old).fact),'an old result never gains fabricated order attribution');
for(const patch of [{commands:3},{parts:-1},{horns:3},{cannons:1.5},{extra:1}]){const bad=copy(ordered);Object.assign(bad.review,patch);assert.equal(M.valid(bad),false);}
const hull=scene();const vehicle=M.makeMachine(hull,{...q,lane,d:C.entryDistance(M.route(hull,lane),200),shield:0,cannonHp:300});M.advance(hull,.02);M.selectLane(hull,lane);const source={kind:'main',shot:900,commandOrder:1,commandLane:lane,commandWave:3};M.damage(hull,vehicle.parts[0],1e9,source);assert.equal(hull.review.cannons,1,'a commanded hull really silences its live artillery');assert.equal(hull.review.parts,1);
const failed=scene();failed.phase='lost';failed.lives=0;failed.losses[failed.lanes[0]].stone=30;assert.match(M.battleReview(failed).fact,/投石造成30点损失/);assert.match(M.battleReview(failed).advice,/优先废投石/);
// Field recording is passive: stripping only the added review, every frame,
// projectile, damage result and RNG value matches the exact previous release.
const ctx=vm.createContext({});for(const name of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`fcd50b32:prototypes/kingdom-defense/citadel/${name}.js`],{encoding:'utf8'}),ctx);
const prior=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',ctx),continuations=[];
for(const level of [16,19])for(const battery of ['bows','mixed']){
 const p={...profile,battery},a=prior.M.create(level,p,'exact',2),b=M.create(level,p,'exact',2);a.wave=2;b.wave=2;prior.M.begin(a,p);Object.assign(b,M.restore(copy(a)));b.review={version:1,commands:0,parts:0,horns:0,cannons:0};const ca=commandController(prior.M),cb=commandController(M);
 for(let i=0;i<1800;i++){applyOrder(prior.M,a,ca(a));applyOrder(M,b,cb(b));prior.M.advance(a,.02);M.advance(b,.02);M.battleIntel(b);const current=copy(b);delete current.review;assert.deepEqual(current,copy(a));}
 const c=M.restore(copy(b));for(let i=0;i<100;i++){M.advance(b,.02);M.advance(c,.02);}assert.deepEqual(copy(b),copy(c));continuations.push({level:level+1,battery,frames:1800,combatExact:true});
 const legacy=M.restore(copy(a));assert.equal(legacy.review,undefined);prior.M.advance(a,.02);M.advance(legacy,.02);assert.deepEqual(copy(a),copy(legacy));
}
const out=new URL('../evidence/citadel-battle-intel-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics.json',out),JSON.stringify({method:'Actual parked/marching/frozen units, independent timers, physical command projectiles, passive saved review attribution and framewise previous-release comparison. No phone/human claim.',continuations,review:report},null,2)+'\n');
console.log('Citadel battle intel: simultaneous factual timers, passive command review, exact combat and old/new restore passed.');
