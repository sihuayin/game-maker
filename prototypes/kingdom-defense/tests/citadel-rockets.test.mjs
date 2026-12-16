import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
const base={...P.empty(),attack:6,speed:5,heads:3,weapon:'pierce',core:'return',item:'none',rockets:C.rocketStock(2)};
function battle(battery='mixed',stock=base.rockets){const s=M.create(3,{...base,battery,rockets:copy(stock)},'rocket-test');s.routeVersion=1;s.phase='wave';s.wave=1;s.guardCooldown=999;s.queue=[{at:999,lane:'west',hp:1}];return s;}
function enemy(s,distance,hp=10000,lane='west',flank=0){M.spawn(s,{lane,d:M.route(s,lane).length-distance,hp,flank});const e=s.enemies.at(-1);e.speed=0;return e;}
function car(s,extra={}){return M.makeMachine(s,{lane:'west',type:'supply',d:M.route(s,'west').length-210,hp:5000,shield:1000,horn:1000,...extra});}
function destroy(s,m,kind='hull'){M.damage(s,m.parts.find(p=>p.kind===kind),100000,{kind:'guard'});}
function tick(s,n=1){for(let i=0;i<n;i++)M.advance(s,.02);}
function firstRocket(s){for(let i=0;i<300&&!s.bullets.some(b=>b.rocket);i++)tick(s);const b=s.bullets.find(b=>b.rocket);assert.ok(b);return b;}
const drop=battle(),first=car(drop);destroy(drop,first,'shield');assert.equal(drop.rockets.ammo,3);assert.equal(drop.rockets.boxes,1);assert.equal(first.rocketRolled,true);
const stock=copy(drop.rockets);destroy(drop,first,'horn');destroy(drop,first);assert.deepEqual(copy(drop.rockets),stock,'same car cannot award additional boxes');
const full=car(drop);destroy(drop,full);assert.deepEqual(copy(drop.rockets),stock,'full ammo never rerolls or discards remaining shots');

// Find an ordinary nonzero xorshift seed with three consecutive misses; the
// fourth eligible vehicle must drop even if its next random result misses too.
let missSeed=1;const next=r=>{let x=r;x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0;};
for(;missSeed<100000;missSeed++){let r=missSeed,miss=true;for(let i=0;i<4;i++){r=next(r);if(r%100<25)miss=false;}if(miss)break;}
assert.ok(missSeed<100000);const pity=battle('mixed',{...C.rocketStock(missSeed),boxes:1});
for(let i=0;i<3;i++){destroy(pity,car(pity));assert.equal(pity.rockets.ammo,0);assert.equal(pity.rockets.misses,i+1);}
destroy(pity,car(pity));assert.equal(pity.rockets.ammo,3);assert.equal(pity.rockets.misses,0);assert.equal(pity.events.filter(e=>e.kind==='rocket-roll').at(-1).guaranteed,true);
const random=battle('mixed',{...C.rocketStock(1),boxes:1});destroy(random,car(random));assert.equal(random.rockets.ammo,0,'non-initial drop is not guaranteed');
const resumedRoll=M.restore(copy(random));destroy(random,car(random));destroy(resumedRoll,car(resumedRoll));assert.deepEqual(copy(random),copy(resumedRoll),'saved drop stream cannot be rerolled by reopening');

for(const battery of ['bows','mixed']){
  const s=battle(battery,{...C.rocketStock(2),ammo:3,boxes:1});enemy(s,190,100000);
  const r=firstRocket(s);assert.equal(r.head,0);assert.equal(r.left,1);assert.ok(!r.shell&&!r.return&&!r.split,'bonus missile has its own homing and blast behavior');assert.equal(s.rockets.ammo,2);
  const cold=M.restore(copy(s));for(let i=0;i<500;i++){tick(s);tick(cold);}assert.deepEqual(copy(s),copy(cold),'homing, ammunition and impact resume exactly');
  assert.equal(s.stats.rocketShots,3);assert.equal(s.rockets.ammo,0);assert.ok(s.stats.rocketBursts<=3);assert.ok(s.stats.headShots>3,'ordinary attacks continue throughout the three temporary shots');
  assert.ok(s.bullets.every(b=>M.withinRange(s,b)));
}
const homing=battle('bows',{...C.rocketStock(2),ammo:1,boxes:1}),doomed=enemy(homing,170,10000),survivor=enemy(homing,200,10000,'west',10),outside=enemy(homing,310);
const missile=firstRocket(homing);homing.bullets=homing.bullets.filter(b=>b.rocket);homing.cooldown=999;M.damage(homing,doomed,20000,{kind:'guard'});
for(let i=0;i<200&&!(homing.stats.rocketBursts>0);i++)tick(homing);assert.equal(homing.stats.rocketBursts,1);assert.ok(homing.stats.rocketRetargets>=1);assert.ok(survivor.hp<10000);assert.equal(outside.hp,10000);

const shield=battle('bows',{...C.rocketStock(2),ammo:1,boxes:1}),m=car(shield,{shield:10000,hp:5000});m.speed=0;
const behind=enemy(shield,200,1000,'west',16);const shell=firstRocket(shield);shield.bullets=shield.bullets.filter(b=>b.rocket);shield.cooldown=999;
const exposed=enemy(shield,140,1000,'west',-35);
for(let i=0;i<200&&!(shield.stats.rocketBursts>0);i++)tick(shield);
assert.equal(shield.stats.rocketBursts,1);assert.ok(m.parts.find(p=>p.kind==='shield').hp<10000);assert.equal(m.parts.find(p=>p.kind==='hull').hp,5000);assert.equal(m.parts.find(p=>p.kind==='horn').hp,1000);assert.equal(behind.hp,1000);assert.ok(exposed.hp<1000,'shield blocks missile and protects troops behind it without deleting its other parts');
assert.equal(shield.stats.explosions,0,'missile explosions are separate from death-bomb triggers');
const chained=battle('bows',{...C.rocketStock(2),ammo:1,boxes:1});chained.loadout.item='bomb';enemy(chained,160,80);const marked=enemy(chained,184,80,'west',10);marked.mark=6;const resistant=enemy(chained,232,1000);
firstRocket(chained);chained.bullets=chained.bullets.filter(b=>b.rocket);chained.cooldown=999;
for(let i=0;i<200&&!(chained.stats.rocketBursts>0);i++)tick(chained);
assert.equal(chained.stats.rocketBursts,1);assert.ok(chained.blasts.length>=2);tick(chained,8);assert.ok(chained.stats.explosions>=2,'rocket impact kills can feed real delayed bomb chains');
assert.ok(resistant.hp<1000);

const storageMap=new Map([['kingdom-defense-siege-progress-v1','keep-first-mode']]);let refuse=false;
const storage={getItem:k=>storageMap.get(k)??null,setItem(k,v){if(refuse)throw Error('full');storageMap.set(k,v);}};
const saved={...base,rockets:{...base.rockets,ammo:2,boxes:1},unlocked:1,cleared:[0],unlocks:['base','none','pierce','return']};storageMap.set(P.key,JSON.stringify(saved));
let store=P.create(storage,()=>2),p=store.load();p=store.launch(0);assert.equal(p.active.rockets.ammo,2);M.begin(p.active,p);const troop=enemy(p.active,160,100000);p.active.phase='wave';const fired=firstRocket(p.active);assert.equal(p.active.rockets.ammo,1);
const raw=storageMap.get(P.key);refuse=true;assert.throws(()=>store.save(p.active),/保存失败/);refuse=false;assert.equal(storageMap.get(P.key),raw);assert.equal(store.value().rockets.ammo,2,'failed write does not partially commit currency or ammo');
p=store.save(p.active);assert.equal(p.rockets.ammo,1);const once=copy(p);p=store.save(p.active);assert.deepEqual(copy(p.rockets),copy(once.rockets));
store=P.create(storage,()=>2);p=store.load();assert.equal(p.active.rockets.ammo,1);p.active.phase='workshop';p=store.save(p.active);assert.equal(p.active.rockets.ammo,1);p=store.formation(p.active,'bows').profile;assert.equal(p.active.rockets.ammo,1);
p=store.launch(1);assert.equal(p.active.rockets.ammo,1,'remaining temporary ammo carries into the next map');p.active.phase='lost';p.active.lives=0;p=store.save(p.active);p=store.launch(1);assert.equal(p.active.rockets.ammo,1,'retry cannot refill used shots or erase unused ones');
assert.equal(storageMap.get('kingdom-defense-siege-progress-v1'),'keep-first-mode');
for(const bad of [{...p,rockets:{...p.rockets,ammo:4}},{...p,rockets:{...p.rockets,rng:0}},{...p,rockets:{...p.rockets,misses:4}}])assert.equal(P.valid(bad),false);
const invalid=copy(homing);invalid.rockets.ammo=4;assert.equal(M.valid(invalid),false);const invalidShot=copy(homing);invalidShot.bullets=[{...missile,radius:999}];assert.equal(M.valid(invalidShot),false);

// Actual rendering of stocked, flying and exploding rockets must leave the
// simulation exact, including reduced motion and the three visible charges.
const artScope=vm.createContext({});for(const f of ['citadel/config','citadel/model','citadel/progress','kingdom-ui-skin','siege/art','citadel/art'])vm.runInContext(await readFile(new URL(`../${f}.js`,import.meta.url),'utf8'),artScope);
const A=vm.runInContext('CitadelArt',artScope),drawn=[],canvas=new Proxy({measureText:t=>({width:String(t).length*7}),createPattern:()=>({})},{get:(o,k)=>o[k]??((...a)=>drawn.push([k,...a]))});
const render=copy(homing);render.rockets.ammo=3;render.bullets=[copy(missile)];render.effects=[{kind:'rocket-crate',x:render.home.x-160,y:render.home.y,tx:render.home.x,ty:render.home.y-18,life:1.1,remaining:.8},{kind:'rocket-blast',x:render.home.x-180,y:render.home.y,life:.65,remaining:.4,radius:78,kills:3}];
const beforeDraw=copy(render);for(const reduced of [false,true])A.battle(canvas,render,{x:0,y:0,w:568,h:320},{view:{x:0,y:0,k:1,squash:1},reduced});assert.deepEqual(copy(render),beforeDraw);assert.ok(drawn.some(x=>x[0]==='fillText'&&String(x[1]).includes('炼金火箭弹')));

// Existing running battles without temporary-ammo state retain exact rules.
const ctx=vm.createContext({});for(const name of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`1041737:prototypes/kingdom-defense/citadel/${name}.js`],{encoding:'utf8'}),ctx);
const old=vm.runInContext('({M:CitadelModel,P:CitadelProgress})',ctx),oldProfile={...old.P.empty(),...base};delete oldProfile.rockets;
const legacy=old.M.create(4,oldProfile,'pre-rocket',2);old.M.begin(legacy,oldProfile);for(let i=0;i<800;i++)old.M.advance(legacy,.02);const continued=M.restore(copy(legacy));for(let i=0;i<500;i++){old.M.advance(legacy,.02);M.advance(continued,.02);}assert.deepEqual(copy(continued),copy(legacy));
const out=new URL('../evidence/citadel-rockets-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('mechanics.json',out),JSON.stringify({method:'Deterministic collision/drop fixtures, real profile storage, frozen pre-feature model; no human fun or physical-phone claim',missSeed,checks:['first eligible drop guarantees three rounds','single roll per vehicle and no stock overwrite','25 percent seeded probability and three-miss pity','both formations consume exactly three bonus shots alongside ordinary fire','homing retarget and fixed range','shield intercepts and occludes splash; no splash across parts','atomic save rollback and duplicate checkpoint','cold restore, carry across waves/maps/formations and no retry refill','invalid ammo and projectile fields rejected','frozen old live battle remains exact','first-mode storage unaffected']},null,2)+'\n');
console.log('Citadel rockets: drops/pity, both formations, homing and shields, three rounds, carry, exact resume and atomic saves passed.');
