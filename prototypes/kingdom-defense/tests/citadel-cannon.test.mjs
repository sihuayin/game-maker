import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
const gear={...P.empty(),attack:6,speed:6,heads:3,weapon:'pierce',core:'return'};
assert.equal(M.loadout({...gear,attack:5}).artillery,undefined);
assert.equal(M.loadout({...gear,heads:1}).artillery,undefined);
assert.equal(M.loadout(gear).artillery,1);
assert.equal(C.growthReward({from:{attack:5,speed:5,heads:3},to:{attack:6,speed:5,heads:3}},gear).title,'首炮就位');
assert.equal(C.growthOutlook({...gear,attack:5,speed:5,materials:0}).milestone.title,'首门守城炮');

function battle(item='none'){
  const s=M.create(3,{...gear,item},'cannon-test');s.routeVersion=1;s.phase='wave';s.wave=1;s.guardCooldown=999;s.queue=[{at:999,lane:'west',hp:1}];return s;
}
function enemy(s,distance,hp=80,flank=0,lane='west'){
  M.spawn(s,{lane,d:M.route(s,lane).length-distance,hp,flank});const e=s.enemies.at(-1);e.speed=0;return e;
}
function tick(s,n=1){for(let i=0;i<n;i++)M.advance(s,.02);}
function shellOnly(s){
  for(let i=0;i<200&&!s.bullets.some(b=>b.shell);i++)tick(s);
  assert.ok(s.bullets.some(b=>b.shell));s.bullets=s.bullets.filter(b=>b.shell);s.cooldown=999;s.volley=null;return s.bullets[0];
}
function impact(s){for(let i=0;i<200&&!(s.stats.cannonBursts>0);i++)tick(s);assert.ok(s.stats.cannonBursts>0);}
const group=battle();enemy(group,160);const near=enemy(group,180,80,20),far=enemy(group,240),outside=enemy(group,290);
const b=shellOnly(group);assert.equal(b.head,0);assert.equal(b.left,1);assert.ok(!b.return&&!b.split,'cannon never inherits piercing/return/split trajectories');
impact(group);assert.equal(group.stats.cannonBursts,1);assert.equal(group.stats.maxCannonKills,2);assert.equal(near.hp,0);assert.equal(far.hp,80);assert.equal(outside.hp,80);
assert.equal(group.stats.explosions,0,'impact explosions do not invent death-bomb activations');
const frost=battle('frost'),chilled=enemy(frost,160,10000);shellOnly(frost);impact(frost);assert.ok(chilled.slow>0,'direct cannon hit applies the equipped frost');
const iron=battle('breaker'),armored=enemy(iron,160,10000);armored.armor=100;shellOnly(iron);impact(iron);assert.equal(armored.hp,9640,'direct cannon hit uses iron arrows to ignore infantry armor');

const shield=battle(),m=M.makeMachine(shield,{lane:'west',type:'supply',d:M.route(shield,'west').length-180,hp:5000,shield:10000,horn:5000});m.speed=0;
const protectedTroop=enemy(shield,170,200,20);shellOnly(shield);
const openTroop=enemy(shield,112,200,-35);impact(shield);
assert.ok(m.parts.find(p=>p.kind==='shield').hp<10000,'real collision hits the shield first');
assert.equal(protectedTroop.hp,200,'living shield blocks splash into troops behind it');
assert.ok(openTroop.hp<200,'nearby troops on the exposed side take splash');
assert.equal(m.parts.find(p=>p.kind==='hull').hp,5000);assert.equal(m.parts.find(p=>p.kind==='horn').hp,5000,'splash cannot erase several machine parts');

const chain=battle('bomb');enemy(chain,150);const marked=enemy(chain,178,80,15);marked.mark=6;enemy(chain,232,200);
shellOnly(chain);impact(chain);assert.equal(chain.stats.explosions,0);assert.ok(chain.blasts.length>=2,'direct hit applies a mark; splash can kill another marked enemy');
tick(chain,12);assert.ok(chain.stats.explosions>=2,'real delayed death explosions follow the cannon hit');

const rotating=battle('frost');enemy(rotating,200,100000);enemy(rotating,210,100000,0,'east');enemy(rotating,220,100000,0,'north');
for(let i=0;i<500&&!(rotating.stats.cannonShots>0);i++)tick(rotating);
assert.ok(rotating.stats.cannonShots>0);assert.ok(rotating.bullets.some(b=>b.shell));assert.ok(M.valid(rotating));
const resumed=M.restore(copy(rotating));tick(rotating,500);tick(resumed,500);assert.deepEqual(copy(rotating),copy(resumed),'shell flight, loading and partial volleys resume exactly');
assert.ok(rotating.stats.headShots>rotating.stats.cannonShots*2,'bows keep firing while the cannon reloads');
assert.ok(rotating.events.filter(e=>e.kind==='battery-fired').some(e=>e.lanes.length===2),'loading cannon releases its road for other bows');
assert.ok(rotating.bullets.every(b=>M.withinRange(rotating,b)));
const bad=copy(resumed);bad.cannonReadyAt=Infinity;assert.equal(M.valid(bad),false);
const missingBow=copy(resumed);missingBow.volley={jobs:[{head:0,lane:'west'},{head:1,lane:'east'}],served:['west','east']};assert.equal(M.valid(missingBow),false,'only the loading cannon can be omitted from a volley');
const invalidLoadout={...gear,attack:5,artillery:1};assert.equal(M.validLoadout(invalidLoadout),false);
const malformed=copy(resumed);malformed.bullets=[{...b,radius:1000}];assert.equal(M.valid(malformed),false);

// An old live battle retains its saved arrows until its next safe preparation.
const oldScope=vm.createContext({});
for(const file of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`a11fc48:prototypes/kingdom-defense/citadel/${file}.js`],{encoding:'utf8'}),oldScope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',oldScope);
const legacy=old.M.create(3,{...old.P.empty(),...gear,item:'bomb'},'legacy-cannon');old.M.begin(legacy,{...gear,item:'bomb'});
for(let i=0;i<700;i++)old.M.advance(legacy,.02);
const continued=M.restore(copy(legacy));assert.deepEqual(copy(continued),copy(legacy));
for(let i=0;i<700;i++){old.M.advance(legacy,.02);M.advance(continued,.02);}
assert.deepEqual(copy(continued),copy(legacy),'pre-cannon live snapshots keep byte-equivalent combat');
continued.phase='workshop';M.equip(continued,gear);assert.equal(continued.loadout.artillery,1);

const key=P.key,memory=new Map();let refuse=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(refuse)throw Error('disk');memory.set(k,v);}};
const beforeUnlock={...P.empty(),...gear,attack:5,speed:5,materials:0,unlocks:['base','none','pierce','return']};
memory.set(key,JSON.stringify(beforeUnlock));const store=P.create(storage,()=>2);store.load();let earned=store.launch(0),state=earned.active;
state.phase='recovery';state.wave=1;state.transition=1;state.pending={id:`${state.runId}:1`,wave:1,materials:C.cost(5)};
const raw=memory.get(key);refuse=true;assert.throws(()=>store.save(state),/保存失败/);refuse=false;assert.equal(memory.get(key),raw);
earned=store.save(state);assert.equal(earned.attack,6);assert.equal(earned.active.loadout.artillery,undefined,'recovery keeps the finished volley');
state=earned.active;state.phase='workshop';earned=store.save(state);assert.equal(earned.active.loadout.artillery,1);assert.equal(C.growthReward(earned.active.growth,earned).title,'首炮就位');
const once=copy(earned);earned=store.save(earned.active);assert.equal(earned.materials,once.materials);assert.equal(earned.attack,once.attack);
assert.ok(P.valid(earned));

const out=new URL('../evidence/citadel-cannon-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('mechanics.json',out),JSON.stringify({method:'Deterministic model fixtures and pre-cannon live continuation; not human fun or phone performance',checks:['one automatic cannon at attack Lv.7 with at least two mounts','real impact plus infantry splash','living shield occludes troops','no splash across machine parts','separate delayed bomb chains','bows fire and rotate during cannon loading','fixed 280 range','exact mid-shell resume and invalid-data rejection','pre-cannon live snapshots retain exact combat'],group:{kills:group.stats.cannonKills,damage:group.stats.cannonDamage},shield:{protectedHp:protectedTroop.hp,exposedHp:openTroop.hp},loading:{cannonShots:rotating.stats.cannonShots,allHeadShots:rotating.stats.headShots}},null,2)+'\n');
console.log('Citadel cannon: impact, shield occlusion, death chains, independent loading, fixed range, exact resume and old live combat passed.');
