import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
const memory=new Map([['kingdom-defense-siege-progress-v1','first-mode']]);let refuse=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(refuse)throw Error('full');memory.set(k,v);}};
const start={...P.empty(),attack:6,speed:5,heads:3,weapon:'pierce',core:'return',item:'bomb',unlocks:['base','none','pierce','return','bomb'],cannonLesson:'pending'};
memory.set(P.key,JSON.stringify(start));let store=P.create(storage,()=>2);store.load();let p=store.launch(0);
const attributes=x=>({attack:x.attack,speed:x.speed,heads:x.heads,materials:x.materials,weapon:x.weapon,core:x.core,item:x.item});
const before=attributes(p);p=store.formation(p.active,'bows').profile;
assert.equal(p.battery,'bows');assert.equal(p.active.loadout.artillery,undefined);assert.deepEqual(attributes(p),before);
p=store.equip(p.active,'weapon','pierce').profile;assert.equal(p.battery,'bows');
store=P.create(storage,()=>2);p=store.load();assert.equal(p.battery,'bows');p=store.launch(0);assert.equal(p.active.loadout.artillery,undefined);
p.active.phase='lost';p.active.lives=0;p=store.save(p.active);p=store.launch(0);assert.equal(p.battery,'bows');
const raw=memory.get(P.key);refuse=true;assert.throws(()=>store.formation(p.active,'mixed'),/保存失败/);refuse=false;assert.equal(memory.get(P.key),raw);assert.equal(store.value().battery,'bows');
p=store.formation(p.active,'mixed').profile;assert.equal(p.active.loadout.artillery,1);assert.equal(p.active.loadout.batteryVersion,2);assert.deepEqual(attributes(p),before);
M.begin(p.active,p);const live=copy(p.active);assert.equal(store.formation(p.active,'bows').ok,false);assert.deepEqual(copy(p.active),live);
p=store.save(p.active);assert.equal(p.cannonLesson,'done','lesson is consumed atomically only after actually beginning it');
assert.equal(memory.get('kingdom-defense-siege-progress-v1'),'first-mode');
const finished=copy(p.active);finished.phase='won';finished.wave=3;finished.bullets=[{...finished.bullets[0]}].filter(b=>b.shell);
if(!finished.bullets.length){const combat=M.create(3,start,'pending-shell');combat.routeVersion=1;combat.phase='wave';combat.wave=1;combat.queue=[{at:999,lane:'west',hp:1}];M.spawn(combat,{lane:'west',d:M.route(combat,'west').length-180,hp:10000});for(let i=0;i<300&&!combat.bullets.some(b=>b.shell);i++)M.advance(combat,.02);finished.bullets=copy(combat.bullets.filter(b=>b.shell));}
assert.ok(finished.bullets.length);const switched=store.formation(finished,'bows');assert.equal(switched.ok,true,'finished in-flight shell cannot block switching away from cannon');assert.equal(switched.profile.active.bullets.length,0);
const locked={...P.empty(),materials:0};memory.set(P.key,JSON.stringify(locked));store=P.create(storage,()=>2);store.load();p=store.launch(0);assert.equal(store.formation(p.active,'mixed').ok,false);
assert.equal(P.valid({...start,battery:'unknown'}),false);assert.equal(P.valid({...start,cannonLesson:'unknown'}),false);

// Independent cannon cannot wait for a bow turning to a different road.
const armed={...start,cannonLesson:undefined},s=M.create(3,armed,'independent');s.routeVersion=1;s.phase='wave';s.wave=1;s.guardCooldown=999;s.queue=[{at:999,lane:'west',hp:1}];
function enemy(state,lane,distance=200){M.spawn(state,{lane,d:M.route(state,lane).length-distance,hp:10000});state.enemies.at(-1).speed=0;return state.enemies.at(-1);}
enemy(s,'west',160);enemy(s,'east',230);
const mount=C.mounts(3)[0],target=M.targets(s,'west')[0];s.heads[0].angle=Math.atan2(target.y-s.home.y-mount.y,target.x-s.home.x-mount.x);
s.heads[1].angle=-Math.PI;s.heads[2].angle=-Math.PI;
M.advance(s,.02);assert.equal(s.stats.cannonShots,1);assert.equal(s.stats.headShots,1,'only ready cannon fired while bows still turn');
const resumed=M.restore(copy(s));for(let i=0;i<400;i++){M.advance(s,.02);M.advance(resumed,.02);}assert.deepEqual(copy(s),copy(resumed));assert.ok(s.stats.headShots>s.stats.cannonShots,'bows continue on their own cadence');

// A shell whose original target disappears detonates at its saved impact
// distance rather than spending another shot across the entire firing circle.
const landing=M.create(3,armed,'landing');landing.routeVersion=1;landing.phase='wave';landing.wave=1;landing.guardCooldown=999;landing.queue=[{at:999,lane:'west',hp:1}];
const vanished=enemy(landing,'west',180);
for(let i=0;i<300&&!landing.bullets.some(b=>b.shell);i++)M.advance(landing,.02);
const shell=landing.bullets.find(b=>b.shell);assert.ok(shell);landing.bullets=landing.bullets.filter(b=>b.shell);landing.cannonReadyAt=999;landing.cooldown=999;M.damage(landing,vanished,20000,{kind:'guard'});
const survivor=enemy(landing,'west',195);let steps=0;while(!(landing.stats.cannonBursts>0)&&steps++<100)M.advance(landing,.02);
assert.ok(landing.stats.cannonBursts>0);assert.ok(survivor.hp<10000);assert.ok(steps*.02<.75,'empty target position still bursts within the original short flight');
const coordinated=M.create(3,armed,'coordinated');coordinated.routeVersion=1;coordinated.phase='wave';coordinated.wave=1;coordinated.guardCooldown=999;coordinated.queue=[{at:999,lane:'west',hp:1}];
for(let i=0;i<6;i++){const e=enemy(coordinated,'west',170+i*2);e.hp=e.maxHp=80;}
const at=M.targets(coordinated,'west')[0],cm=C.mounts(3)[0];coordinated.heads.forEach(h=>{h.angle=Math.atan2(at.y-coordinated.home.y-cm.y,at.x-coordinated.home.x-cm.x);h.aim=h.angle;});
for(let i=0;i<300&&!(coordinated.stats.cannonBursts>0);i++)M.advance(coordinated,.02);
assert.ok(coordinated.stats.maxCannonKills>=3,'bows do not erase the predictable shell clearing before impact');
const four=M.create(3,{...armed,heads:4},'four-road');four.routeVersion=1;four.phase='wave';four.wave=1;four.guardCooldown=999;four.queue=[{at:999,lane:'west',hp:1}];
for(const [i,lane]of ['west','north','east','south'].entries()){const t=enemy(four,lane,i===0?160:210),mount=C.mounts(4)[i];four.heads[i].lane=lane;four.heads[i].angle=Math.atan2(t.y-four.home.y-mount.y,t.x-four.home.x-mount.x);four.heads[i].aim=four.heads[i].angle;}
M.advance(four,.02);assert.equal(four.stats.headShots,4);assert.equal(new Set(four.heads.map(h=>h.lane)).size,4,'ready cannon and three bows cover all four roads without duplicating the cannon road');

// Previous cannon version remains an exact running battle, including old
// shared firing cadence. Upgrading happens only at a safe preparation.
const oldScope=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`b7c5802:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),oldScope);
const old=vm.runInContext('({M:CitadelModel,P:CitadelProgress})',oldScope),legacy=old.M.create(3,armed,'legacy-cannon-cadence');legacy.routeVersion=1;legacy.phase='wave';legacy.wave=1;legacy.guardCooldown=999;legacy.queue=[{at:999,lane:'west',hp:1}];
old.M.spawn(legacy,{lane:'west',d:old.M.route(legacy,'west').length-200,hp:100000});legacy.enemies[0].speed=0;
for(let i=0;i<40;i++)old.M.advance(legacy,.02);const continued=M.restore(copy(legacy));for(let i=0;i<300;i++){old.M.advance(legacy,.02);M.advance(continued,.02);}assert.deepEqual(copy(continued),copy(legacy));
const output=new URL('../evidence/citadel-battery-completion-2026-12-10/',import.meta.url);await mkdir(output,{recursive:true});
await writeFile(new URL('formation-and-cadence.json',output),JSON.stringify({method:'Synthetic earned-capability profile, real model mechanics and frozen prior-model continuation; not human or phone evidence',checks:['free formation choice preserves attributes, currency and equipment','cold reload, defeat and retries retain choice','cannot switch a live battle','locked choice and failed save cannot mutate progress','independent cannon fires while bows rotate','landing burst after target death','exact current mid-flight reload','exact prior cannon-version continuation','first mode storage untouched']},null,2)+'\n');
console.log('Citadel formations: free persistent choice, independent cadence, landing burst, exact old/current resume and save rollback passed.');
