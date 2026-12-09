import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';

const scope=vm.createContext({});
for(const file of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${file}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),clone=v=>JSON.parse(JSON.stringify(v));
function battle(heads=1,item='none') {const s=M.create(3,{...P.empty(),heads,item},'battery');s.phase='wave';s.wave=1;s.guardCooldown=999;s.queue=[{at:999,lane:'west',hp:1}];return s;}
function enemy(s,lane,distance=240){M.spawn(s,{lane,d:C.route(s.home,lane).length-distance,hp:10000});const e=s.enemies.at(-1);e.speed=0;return e;}
function tick(s,seconds){for(let i=0;i<Math.round(seconds/.02);i++)M.advance(s,.02);}
const volleys=s=>s.events.filter(e=>e.kind==='battery-fired');
function untilFired(s,n=1){for(let i=0;i<600&&volleys(s).length<n;i++)M.advance(s,.02);assert.ok(volleys(s).length>=n);}

const one=battle();enemy(one,'west',150);enemy(one,'north',190);enemy(one,'east',245);untilFired(one,3);
assert.deepEqual(clone(volleys(one).slice(0,3).map(v=>v.lanes)),[['west'],['north'],['east']],'one head visits each road, nearest first, despite targets surviving');
const two=battle(2);for(const [lane,d]of [['west',150],['north',190],['east',245]])enemy(two,lane,d);untilFired(two,2);
assert.deepEqual(clone(volleys(two)[0].lanes),['west','north']);assert.ok(volleys(two)[1].lanes.includes('east'),'next volley covers the missed road');
assert.equal(two.stats.headShots,4);assert.equal(two.stats.crossfires,2);

const four=battle(4),victims=['west','north','east','south'].map(l=>enemy(four,l,210));untilFired(four);
assert.equal(new Set(volleys(four)[0].lanes).size,4);assert.equal(new Set(four.bullets.map(b=>b.head)).size,4);
assert.ok(new Set(four.heads.map(h=>Math.round(h.angle*10))).size>=3,'independent heads point toward different roads');
tick(four,.6);assert.ok(victims.every(e=>e.hp<e.maxHp),'four roads receive real projectile damage');

const spare=battle(4);enemy(spare,'west',170);enemy(spare,'east',240);untilFired(spare);
assert.deepEqual(clone(volleys(spare)[0].lanes),['west','east','west','west']);assert.equal(spare.stats.salvos,2);
assert.equal(new Set(spare.heads.map(h=>h.firedAt)).size,1,'all aligned heads fire in the same simulation step');
const pinned=battle(3);enemy(pinned,'west',170);enemy(pinned,'east',240);M.selectLane(pinned,'east');untilFired(pinned);
assert.deepEqual(clone(volleys(pinned)[0].lanes),['east','west','west'],'manual priority does not divert the spare head away from the nearest enemy');
const all=battle(4,'bomb'),single=enemy(all,'west',230);untilFired(all);
assert.equal(volleys(all)[0].lanes.length,4);assert.equal(new Set(all.bullets.map(b=>b.shot)).size,4);
assert.equal(new Set(all.bullets.map(b=>`${b.ox},${b.oy}`)).size,4,'arrows start at four separate mounts');
tick(all,.6);assert.ok(single.mark>0);assert.equal(all.stats.marked,4,'each head has one first-hit mark, not one mark per barrel');

const rescue=battle();enemy(rescue,'east',220);M.advance(rescue,.02);assert.equal(rescue.volley.jobs[0].lane,'east');
enemy(rescue,'north',85);untilFired(rescue);assert.equal(volleys(rescue)[0].lanes[0],'north','near-gate threat interrupts a rotating plan');
const closest=battle();M.makeMachine(closest,{lane:'west',type:'supply',d:C.route(closest.home,'west').length-230,hp:500,shield:150,horn:70});
const pedestrian=enemy(closest,'west',180);M.focus(closest,'horn');assert.equal(M.targets(closest,'west')[0].id,pedestrian.id,'nearer infantry wins over a more distant focused vehicle');

const out=battle(4);enemy(out,'west',310);tick(out,2);assert.equal(out.stats.headShots,0);assert.equal(out.volley,null);
enemy(out,'east',240);M.selectLane(out,'west');untilFired(out);assert.ok(volleys(out)[0].lanes.every(l=>l==='east'),'an out-of-range pinned road never holds any head idle');
const retarget=battle(2);const doomed=enemy(retarget,'east',240);enemy(retarget,'north',220);M.advance(retarget,.02);M.damage(retarget,doomed,20000,{kind:'guard'});
untilFired(retarget);assert.ok(volleys(retarget)[0].lanes.every(l=>l==='north'),'a target dying during rotation reallocates the idle head');

const rotating=battle(3,'frost');enemy(rotating,'east',240);enemy(rotating,'north',210);enemy(rotating,'south',190);M.advance(rotating,.02);
assert.ok(rotating.volley);const resumed=M.restore(clone(rotating));tick(rotating,5);tick(resumed,5);assert.deepEqual(clone(rotating),clone(resumed));
assert.ok(M.valid(rotating));const invalid=clone(resumed);invalid.heads.pop();assert.equal(M.valid(invalid),false);
const badJob=clone(resumed);badJob.volley={jobs:[{head:0,lane:'west'},{head:0,lane:'east'},{head:2,lane:'north'}],served:[]};assert.equal(M.valid(badJob),false);

// New permanent heads are bought with actually earned wave rewards.
const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};let store=P.create(storage,()=>1765267200000),p=store.load(),s;
p=store.launch(0);s=p.active;assert.equal(store.upgrade(s,'heads').ok,false,'initial 40 materials cannot buy a 60-material second head');
const reports=[];
for(let level=0;level<C.levels.length;level++){
  p=store.launch(level);s=p.active;
  for(let steps=0;!['won','lost'].includes(s.phase)&&steps<20000;steps++){
    if(s.phase==='workshop'){
      const headUpgrade=store.upgrade(s,'heads');if(headUpgrade.ok){p=headUpgrade.profile;s=p.active;}
      for(let i=0;i<2;i++){const upgrade=store.upgrade(s,p.attack<=p.speed?'attack':'speed');if(upgrade.ok){p=upgrade.profile;s=p.active;}}
      for(const [slot,id]of [['core','split'],['item','bomb']])if(p.unlocks.includes(id)){p=store.equip(s,slot,id).profile;s=p.active;}
      M.begin(s,p);const money=p.materials;assert.equal(store.upgrade(s,'heads').ok,false);assert.equal(store.value().materials,money);
    }
    const phase=s.phase;M.advance(s,.02);if(s.phase!==phase){p=store.save(s);s=p.active;}
  }
  assert.equal(s.phase,'won',`earned head upgrades clear map ${level+1}`);if(level>=1)assert.ok(p.heads>1);assert.equal(s.heads.length,p.heads);
  const expected=clone(M.loadout(p));store=P.create(storage,()=>1765267200000);p=store.load();assert.deepEqual(clone(M.loadout(p)),expected);
  reports.push({level:level+1,heads:p.heads,attack:p.attack,speed:p.speed,lives:s.lives,materials:p.materials,crossfires:s.stats.crossfires,salvos:s.stats.salvos});
}
assert.ok(p.heads>=3);p=store.launch(0);
// Replay earned stages until the fourth mount is affordable; no injected currency.
for(let attempt=0;p.heads<4&&attempt<3;attempt++){
  s=p.active;while(!['won','lost'].includes(s.phase)){if(s.phase==='workshop')M.begin(s,p);const phase=s.phase;M.advance(s,.02);if(s.phase!==phase){p=store.save(s);s=p.active;}}
  const bought=store.upgrade(s,'heads');if(bought.ok)p=bought.profile;if(p.heads<4)p=store.launch(0);
}
assert.equal(p.heads,4);p=store.launch(0);assert.equal(p.active.heads.length,4);assert.equal(store.upgrade(p.active,'heads').ok,false,'four is the head cap');
p.active.phase='lost';p.active.lives=0;p=store.save(p.active);p=store.launch(0);assert.equal(p.heads,4,'defeat preserves mounts');

const legacy=JSON.parse(await readFile(new URL('./fixtures/citadel-v2.json',import.meta.url),'utf8')),raw=JSON.stringify(legacy);
const oldMemory=new Map([[P.key,raw]]),oldStore=P.create({getItem:k=>oldMemory.get(k)??null,setItem:(k,v)=>oldMemory.set(k,v)}),upgraded=oldStore.load();
assert.equal(upgraded.heads,1);assert.equal(upgraded.active.version,5);assert.equal(upgraded.active.heads.length,1);assert.equal(oldMemory.get(P.key),raw);
assert.equal(upgraded.active.rewardStats.kills,legacy.active.stats.kills,'migration sets a baseline instead of recounting earlier kills for new challenges');
for(const key of ['materials','attack','speed','weapon','core','item','unlocked','cleared','unlocks'])assert.deepEqual(clone(upgraded[key]),clone(legacy[key]));
assert.deepEqual(clone(upgraded.active.machines),clone(legacy.active.machines));oldStore.save(upgraded.active);assert.equal(oldMemory.get(P.key+'-backup'),raw);

await writeFile(new URL('../evidence/citadel-battery-model-2026-12-09.json',import.meta.url),JSON.stringify({date:'2026-12-09',method:'deterministic real combat model; isolated scheduling scenarios plus fifteen-map campaign with earned permanent head purchases; not human difficulty data',checks:['nearest-first fair rotation while targets survive','two heads cover missed third road next volley','four independently aimed heads damage four roads','surplus heads join closest-road salvo','separate origins and per-head bomb marks','emergency preemption while turning','nearer infantry before distant vehicle focus','out-of-range fallback','reallocate after target death','identical mid-rotation snapshot resume','reject malformed mounts and duplicate jobs','earned upgrades, head cap and defeat/reload persistence','v2 save migration and raw backup'],campaign:reports},null,2)+'\n');
console.log('Citadel battery: rotation, independent multi-road fire, surplus salvos, nearest targets, physical projectiles, earned head growth, save/resume and v2 migration passed.');
