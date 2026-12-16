import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
const base={...P.empty(),attack:8,speed:7,heads:3,weapon:'pierce',core:'return',item:'none',battery:'bows'};
function battle(level=3,stock=C.rocketStock(2),gear={}){
 const s=M.create(level,{...base,...gear,rockets:copy(stock)},'rhythm');s.routeVersion=1;s.phase='wave';s.wave=1;s.guardCooldown=999;s.queue=[{at:999,lane:s.lanes[0],hp:1}];return s;
}
function troop(s,d=180,hp=1e7,flank=0){M.spawn(s,{lane:'west',d:M.route(s,'west').length-d,hp,flank});const e=s.enemies.at(-1);e.speed=0;return e;}
function car(s){const lane=s.lanes[0],m=M.makeMachine(s,{lane,type:'supply',d:M.route(s,lane).length-210,hp:1e5,shield:1e5,horn:1e5});m.speed=0;return m;}
function destroy(s,m,kind='hull'){M.damage(s,m.parts.find(p=>p.kind===kind),1e9,{kind:'guard'});}
const tick=(s,n=1)=>{for(let i=0;i<n;i++)M.advance(s,.02);};
// Compare the actual first complete volley before any projectile can hit. IDs
// differ because the extra missile owns one; all ordinary ballistic fields,
// head scheduling and cannon reload must remain identical.
const ordinary=s=>copy(s.bullets.filter(b=>!b.rocket)).map(({id,shot,...b})=>b);
const volleys=[];
for(const battery of ['bows','mixed'])for(const [weapon,core]of [['pierce','return'],['fan','split']]){
 const plain=battle(3,{...C.rocketStock(2),boxes:1},{battery,weapon,core}),bonus=battle(3,{...C.rocketStock(2),boxes:1,ammo:3},{battery,weapon,core});
 troop(plain);troop(bonus);
 for(let i=0;i<250;i++){
  tick(plain);tick(bonus);
  assert.deepEqual(ordinary(bonus),ordinary(plain),`${battery}/${weapon}: no ordinary projectile is replaced`);
  assert.deepEqual(copy(bonus.heads),copy(plain.heads));assert.equal(bonus.cooldown,plain.cooldown);assert.equal(bonus.cannonReadyAt,plain.cannonReadyAt);
  if(bonus.stats.headShots>=3){assert.equal(bonus.stats.headShots,plain.stats.headShots);assert.equal(bonus.stats.rocketShots,1);break;}
 }
 assert.ok(bonus.bullets.some(b=>b.rocket));
 volleys.push({battery,weapon,core,normalProjectiles:plain.bullets.length,bonusProjectiles:bonus.bullets.filter(b=>b.rocket).length,normalHeadShots:plain.stats.headShots});
 const ordinals=[];let lastShots=bonus.stats.rocketShots;
 ordinals.push(...bonus.effects.filter(f=>f.kind==='rocket-launch').map(f=>f.ordinal));
 for(let i=0;i<600;i++){
  tick(plain);tick(bonus);
  if(bonus.stats.rocketShots!==lastShots){lastShots=bonus.stats.rocketShots;ordinals.push(bonus.effects.findLast(f=>f.kind==='rocket-launch').ordinal);}
  if(bonus.effects.some(f=>f.kind==='rocket-empty'))assert.equal(bonus.rockets.ammo,0);
 }
 assert.deepEqual(ordinals,[1,2,3]);assert.equal(bonus.stats.rocketShots,3);assert.equal(bonus.rockets.ammo,0);
 assert.equal(bonus.stats.headShots,plain.stats.headShots,'ordinary cadence remains exact after all bonus launches');
 assert.equal(bonus.stats.cannonShots,plain.stats.cannonShots);assert.ok(bonus.stats.damage>plain.stats.damage,'fixed surviving targets receive strictly more real damage');
}

// Caps are per three-wave defence attempt, and skipped drops consume neither
// RNG nor pity. A vehicle skipped while stocked may still be eligible later.
const cadence=[];
for(const level of [3,4,9,14,19]){
 const s=battle(level),first=car(s);destroy(s,first,'shield');assert.equal(s.rockets.ammo,3);assert.equal(s.rockets.rest,24);
 const full=copy(s.rockets),other=car(s);destroy(s,other,'shield');assert.deepEqual(copy(s.rockets),full);assert.equal(other.rocketRolled,undefined);
 s.rockets.ammo=0;s.cooldown=999;
 const waiting=copy(s.rockets);destroy(s,car(s));assert.deepEqual(copy(s.rockets),waiting,'rest prevents rolling');
 s.phase='workshop';tick(s,200);assert.equal(s.rockets.rest,24,'preparation does not spend the reward gap');
 s.phase='approach';s.transition=4;tick(s,100);assert.equal(s.rockets.rest,24,'approach does not spend combat rest');
 s.phase='recovery';s.transition=4;tick(s,100);assert.equal(s.rockets.rest,24,'recovery does not spend combat rest');
 s.phase='wave';tick(s,1199);assert.ok(s.rockets.rest>0);tick(s,2);assert.equal(s.rockets.rest,0);
 s.rockets.misses=3;const ready=copy(s.rockets);destroy(s,other,'horn');
 const cap=(level+1)%5===0?2:1;
 if(cap===1){assert.deepEqual(copy(s.rockets),ready);assert.equal(other.rocketRolled,undefined);}
 else{assert.equal(s.stats.rocketBoxes,2);assert.equal(s.rockets.ammo,3);assert.equal(other.rocketRolled,true);}
 s.rockets.ammo=0;s.rockets.rest=0;const capped=copy(s.rockets);destroy(s,car(s));assert.deepEqual(copy(s.rockets),capped,'cap suppresses rolls after the last allowed box');
 cadence.push({level:level+1,cap,actualBoxes:s.stats.rocketBoxes});
}

// A saved gap is not reset by changing formation, closing, losing, or moving
// to the next map; failed writes cannot partially migrate an old stock.
const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
const profile={...base,unlocked:4,cleared:[0,1,2,3],unlocks:['base','none','pierce','return'],rockets:{...C.rocketStock(2),boxes:1,ammo:1,rest:17.5}};
data.set(P.key,JSON.stringify(profile));let store=P.create(storage,()=>2),p=store.load();p=store.launch(3);
assert.equal(p.active.rockets.rest,17.5);p=store.formation(p.active,'mixed').profile;assert.equal(p.rockets.rest,17.5);
p.active.phase='lost';p.active.lives=0;p=store.save(p.active);p=store.launch(3);assert.equal(p.active.rockets.rest,17.5);assert.equal(p.active.rockets.ammo,1);
store=P.create(storage,()=>2);p=store.load();assert.equal(p.active.rockets.rest,17.5);p=store.launch(4);assert.equal(p.rockets.rest,17.5);
for(const rest of [-1,25,Infinity,null])assert.equal(C.validRocketStock({...p.rockets,rest}),false);

const scope=vm.createContext({});for(const name of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`3be97568:prototypes/kingdom-defense/citadel/${name}.js`],{encoding:'utf8'}),scope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope);
const oldProfile={...base,unlocked:4,cleared:[0,1,2,3],unlocks:['base','none','pierce','return'],rockets:{...old.C.rocketStock(2),boxes:1,ammo:3}};
const legacy=old.M.create(3,oldProfile,'old-rocket');legacy.routeVersion=1;legacy.phase='wave';legacy.wave=1;legacy.guardCooldown=999;legacy.queue=[{at:999,lane:'west',hp:1}];
old.M.spawn(legacy,{lane:'west',d:old.M.route(legacy,'west').length-200,hp:1e7});legacy.enemies[0].speed=0;
const resumed=M.restore(copy(legacy));for(let i=0;i<600;i++){old.M.advance(legacy,.02);tick(resumed);assert.deepEqual(copy(resumed),copy(legacy),`v1 live frame ${i} keeps exact old rules`);}
assert.equal(resumed.rockets.version,1);assert.equal(resumed.stats.rocketShots,3);
const legacyRaw=JSON.stringify({...oldProfile,active:resumed});data.set(P.key,legacyRaw);store=P.create(storage,()=>2);p=store.load();assert.equal(data.get(P.key),legacyRaw,'read-only load never migrates on disk');
p=store.save(p.active);assert.equal(p.active.rockets.version,1,'checkpoint of a live v1 battle retains old rules');
p.active.phase='workshop';p=store.save(p.active);assert.deepEqual(copy(p.rockets),{...copy(resumed.rockets),version:2,rest:0});assert.deepEqual(copy(p.active.rockets),copy(p.rockets));
const safeOld={...oldProfile,active:null};data.set(P.key,JSON.stringify(safeOld));let refuse=false;
const atomic=P.create({...storage,setItem(k,v){if(refuse)throw Error('full');storage.setItem(k,v);}},()=>2);atomic.load();const raw=data.get(P.key);refuse=true;
assert.throws(()=>atomic.launch(3),/保存失败/);assert.equal(data.get(P.key),raw);assert.equal(atomic.value().rockets.version,1);refuse=false;
assert.equal(atomic.launch(3).rockets.version,2);
const oldPreparation=old.M.create(3,oldProfile,'old-preparation');
data.set(P.key,JSON.stringify({...oldProfile,active:oldPreparation}));store=P.create(storage,()=>2);p=store.load();
p=store.formation(p.active,'mixed').profile;assert.equal(p.rockets.version,2);assert.deepEqual(copy(p.active.rockets),copy(p.rockets),'safe formation migration keeps profile and battle ammo identical');

const out=new URL('../evidence/citadel-rocket-rhythm-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('rhythm-mechanics.json',out),JSON.stringify({method:'Deterministic ballistic comparisons and real storage transitions; frozen 3be97568 live battle checked frame by frame. Not human play or phone performance.',volleys,cadence,legacyFrames:600,checks:['all ordinary bow patterns and cannon reload preserved','strict damage bonus against fixed surviving targets','three ordered bonus launches and exhaustion','one box ordinary/two chapter ending per attempt','24 combat seconds; no prep/approach/recovery countdown','cap and gap never advance RNG or pity','stock and gap survive formations, failures, maps and cold reload','v1 live exact; safe v2 migration with atomic rollback']},null,2)+'\n');
console.log('Citadel rocket rhythm: additive fire, cadence, three launches, gap/caps, carry and frozen v1 compatibility passed.');
