import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {assertBridgeBudget} from './helpers/citadel-bridge-budget.mjs';
import {commandController,applyOrder} from './helpers/citadel-command.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
const p={...P.empty(),materials:0,attack:7,speed:6,heads:4,unlocked:9,weapon:'pierce',core:'return',item:'none',unlocks:['base','none','pierce','fan','return','split','bomb','frost','breaker']};
const offers=new Set();
for(const level of [6,9,14])for(let seed=1;seed<=32;seed++){
 const a=C.refitOffer(level,seed);assert.equal(a.length,3);assert.equal(new Set(a.map(id=>C.refits[id].family)).size,3);assert.deepEqual(copy(a),copy(C.refitOffer(level,seed)));offers.add(a.join(','));
 assert.deepEqual(copy(M.create(level,p,'another-id',seed).refit.offer),copy(a));
}
assert.ok(offers.size>=6);for(const level of [0,5,7,19])assert.equal(C.refitOffer(level,2),null);
function fixture(id,gear={}){
 let seed=1;while(!C.refitOffer(6,seed).includes(id))seed++;
 const s=M.create(6,{...p,...gear},'unit',seed);s.routeVersion=1;s.wave=1;
 assert.equal(M.refit(s),null);assert.ok(M.chooseRefit(s,id));assert.equal(M.chooseRefit(s,id),false);
 M.begin(s,{...p,...gear});s.phase='wave';s.queue=[{at:999,lane:'north',hp:1}];s.guardCooldown=999;s.cooldown=999;s.cannonReadyAt=999;return s;
}
function victim(s,offset=0){M.spawn(s,{lane:'north',d:M.route(s,'north').length-190,hp:10000});const e=s.enemies.at(-1);e.x+=offset;e.speed=0;return e;}
for(const [id,partScale,infantryScale]of [['hammer',1.4,.9],['chisel',1.65,1]]){
 const s=fixture(id),e=victim(s),m=M.makeMachine(s,{type:'ram',lane:'east',d:M.route(s,'east').length-190,hp:10000,shield:10000});
 const t=m.parts.find(p=>p.kind==='shield');M.damage(s,t,100,{kind:'main',shot:1});assert.equal(10000-t.hp,100*partScale);
 M.damage(s,e,100,{kind:'main',shot:2});assert.equal(10000-e.hp,100*infantryScale);
 const hull=m.parts[0];M.damage(s,hull,100,{kind:'main',shot:3});assert.equal(10000-hull.hp,id==='chisel'?92:140);
 const old=e.hp;M.damage(s,e,100,{kind:'main',rocket:true});assert.equal(old-e.hp,100,'bonus rockets keep their original damage');
}
for(const id of ['chill','resin']){
 const s=fixture(id,{item:'frost'}),e=victim(s),r=C.refits[id];M.damage(s,e,100,{kind:'main',shot:1});assert.equal(e.slow,2+r.frostExtra);assert.equal(10000-e.hp,100*r.power);
 const plain=fixture(id),a=victim(plain);M.damage(plain,a,100,{kind:'main',shot:1});assert.equal(a.slow,r.slow);
}
for(const id of ['shards','sparks']){
 const s=fixture(id),primary=victim(s),near=[victim(s,12),victim(s,24),victim(s,36)],far=victim(s,150);
 M.damage(s,primary,100,{kind:'main',shot:1});assert.equal(near.filter(e=>e.hp<10000).length,2);assert.equal(far.hp,10000);const hp=near.map(e=>e.hp);
 M.damage(s,primary,100,{kind:'main',shot:1});M.damage(s,primary,100,{kind:'main',shot:2,phase:'back'});assert.deepEqual(near.map(e=>e.hp),hp,'no repeat splash from another rail, returning arrow or recursive damage');assert.equal(s.stats.refitSplashes,1);
 const restored=M.restore(copy(s));for(let i=0;i<40;i++){M.advance(s,.02);M.advance(restored,.02);}assert.deepEqual(copy(s),copy(restored));assert.ok(M.valid(s));
 // Geometry-independent horizontal scene: surviving wood shields occlude splash.
 const blocked=fixture(id),target=victim(blocked),other=victim(blocked);target.x=blocked.home.x-100;target.y=blocked.home.y;other.x=blocked.home.x-160;other.y=blocked.home.y;
 const machine=M.makeMachine(blocked,{type:'ram',lane:'north',hp:1000,shield:1000});const shield=machine.parts.find(t=>t.kind==='shield');Object.assign(shield,{x:blocked.home.x-130,y:blocked.home.y,angle:0});M.damage(blocked,target,100,{kind:'main',shot:1});assert.equal(other.hp,10000);
 shield.dead=true;M.damage(blocked,target,100,{kind:'main',shot:2});assert.ok(other.hp<10000);
}
// Actual firing cadence bears the downside for both bow volleys and cannon.
for(const battery of ['bows','mixed']){
 const s=fixture('shards',{battery}),e=victim(s);s.cooldown=0;s.cannonReadyAt=0;
 for(let i=0;i<150&&!(battery==='mixed'?s.stats.cannonShots:s.stats.headShots);i++)M.advance(s,.02);
 assert.ok(s.stats.shots);if(battery==='mixed')assert.ok(s.cannonReadyAt-s.clock>C.cannonReload(s.loadout)*1.04);else assert.ok(s.cooldown>C.interval(s.loadout.speed,4)*1.04);
}
const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>{if(refuse)throw Error('full');memory.set(k,v);}};let refuse=false;
let profile=copy(p);profile.active=M.create(6,p,'saved',2);profile.active.wave=1;memory.set(P.key,JSON.stringify(profile));let store=P.create(storage),loaded=store.load(),stale=copy(loaded.active);const before=copy(loaded),choice=loaded.active.refit.offer[0];
refuse=true;assert.throws(()=>store.chooseRefit(loaded.active,choice),/保存失败/);assert.deepEqual(copy(store.value()),before);refuse=false;
let result=store.chooseRefit(loaded.active,choice);assert.ok(result.ok);loaded=result.profile;assert.equal(loaded.materials,before.materials);assert.deepEqual(copy(loaded.arsenal),before.arsenal);assert.equal(store.chooseRefit(stale,choice).ok,false);
result=store.equip(stale,'weapon','fan');assert.equal(result.profile.active.refit.selected,choice,'free equipment changes cannot erase an authoritative selection');loaded=result.profile;
store=P.create(storage);loaded=store.load();assert.equal(loaded.active.refit.selected,choice);loaded.active.phase='lost';loaded.active.lives=0;loaded=store.save(loaded.active);const seed=loaded.active.seed,offer=copy(loaded.active.refit.offer),growth={attack:loaded.attack,speed:loaded.speed,heads:loaded.heads};loaded=store.retry(loaded.active);
assert.equal(loaded.active.seed,seed);assert.deepEqual(copy(loaded.active.refit.offer),offer);assert.equal(loaded.active.refit.selected,null);for(const k of Object.keys(growth))assert.equal(loaded[k],growth[k]);
loaded.active.wave=1;loaded=store.save(loaded.active);assert.ok(store.chooseRefit(loaded.active,'stock').ok);assert.equal(store.value().active.refit.selected,'stock');
for(const mutate of [s=>s.refit.offer.reverse(),s=>s.refit.selected='bad',s=>s.refit.refresh=1,s=>s.refitShots=[-1],s=>s.stats.refitHits=NaN]){const bad=M.create(6,p,'bad',2);mutate(bad);assert.equal(M.valid(bad),false);}
// Exact command-era live continuation: refits never appear retroactively.
const ctx=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`e1186623:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),ctx);const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel})',ctx);
for(const level of [6,9]){const a=old.M.create(level,p,'old',2);old.M.begin(a,p);for(let i=0;i<650;i++)old.M.advance(a,.02);const b=M.restore(copy(a));assert.equal(b.refit,undefined);for(let i=0;i<850;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}}
// Low-pressure trial: unchanged enemy budget, real redistribution and automatic end.
const trainingProfile={...p,battery:'bows'};let s=M.create(5,trainingProfile,'training');M.begin(s,trainingProfile);assert.equal(s.command.training,true);assertBridgeBudget(C.encounter(5,1,2),C.assault(5,1,2),5,1);
s.phase='wave';s.queue=[{at:999,lane:'north',hp:1}];for(const lane of s.lanes)M.spawn(s,{lane,d:M.route(s,lane).length-210,hp:100000});assert.ok(M.selectLane(s,'north'));assert.equal(M.allocation(s).jobs.filter(j=>j.lane==='north').length,3);for(let i=0;i<201;i++)M.advance(s,.02);assert.equal(s.priority,'auto');assert.equal(s.command.remaining,0);assert.match(M.commandNotice(s).text,/恢复分守/);s.phase='workshop';M.begin(s,p);assert.equal(s.command,undefined);
const out=new URL('../evidence/citadel-refit-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics.json',out),JSON.stringify({method:'Real deterministic combat, actual storage failure/cold restore, exact e1186623 live continuation. No human fun or device claims.',offerPatterns:offers.size,cards:Object.keys(C.refits),checks:['family offers independent of inventory','six gains and costs','splash cap, deduplication, shields and range','actual reload cost for bows/cannon','atomic selection, stale preparation, same-seed retry','legacy live continuation','training redistribution and automatic recovery']},null,2)+'\n');
console.log('Citadel refit: six real effects/tradeoffs, seeded choices, failure recovery, legacy compatibility and training passed.');
