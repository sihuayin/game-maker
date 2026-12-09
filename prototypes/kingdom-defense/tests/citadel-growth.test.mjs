import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';

const scope=vm.createContext({});
for(const name of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${name}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope);
const clone=v=>JSON.parse(JSON.stringify(v));
const memory=new Map([['kingdom-defense-siege-progress-v1','old-save']]);
let failWrite=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(failWrite)throw new Error('disk');memory.set(k,v);}};
let store=P.create(storage,()=>1765267200000),p=store.load();
assert.equal(p.materials,40);
assert.throws(()=>store.launch(4),/尚未解锁/);
p=store.launch(0);let s=p.active;
failWrite=true;assert.throws(()=>store.upgrade(s,'attack'),/保存失败/);failWrite=false;
assert.equal(store.value().attack,0);assert.equal(store.value().materials,40);
assert.ok(store.upgrade(s,'attack').ok);p=store.value();s=p.active;
assert.equal(p.attack,1);assert.equal(p.materials,0);
assert.equal(store.upgrade(s,'speed').ok,false,'cannot overspend');
const reports=[];
for(let level=0;level<C.levels.length;level++) {
  p=store.launch(level);s=p.active;
  let steps=0;
  while(!['won','lost'].includes(s.phase)&&steps++<16000) {
    if(s.phase==='workshop') {
      for(let i=0;i<2;i++){const edit=store.upgrade(s,p.attack<=p.speed?'attack':'speed');if(edit.ok){p=edit.profile;s=p.active;}}
      // A single-head investment path switches to vehicle-focused arrows for
      // the final siege maps rather than retaining its crowd-clearing setup.
      for(const [slot,id]of [['core',level>=13?'return':'split'],['item',level>=13?'breaker':'bomb']])if(p.unlocks.includes(id)){p=store.equip(s,slot,id).profile;s=p.active;}
      assert.ok(M.begin(s,p));
      assert.deepEqual(clone(s.loadout),clone(M.loadout(p)),'each wave uses the same permanent weapon');
      const money=p.materials;assert.equal(store.upgrade(s,'attack').ok,false,'upgrade unavailable during combat');assert.equal(store.value().materials,money);
    }
    const phase=s.phase;M.advance(s,.02);
    if(s.phase!==phase) {
      p=store.save(s);s=p.active;
      const materials=p.materials;const again=store.save(s);assert.equal(again.materials,materials,'repeated checkpoint never duplicates rewards');p=again;s=p.active;
    }
  }
  assert.equal(s.phase,'won',`normal earned-upgrade path clears level ${level+1}`);
  assert.equal(s.stats.machines+s.stats.vehicleLeaks,C.levels[level].waves.reduce((n,w)=>n+w.vehicles.length,0),'every scheduled vehicle is destroyed or reaches the castle');
  assert.ok(M.valid(s));
  const rank=p.attack,speed=p.speed,weapon=p.weapon,core=p.core,item=p.item;
  store=P.create(storage);p=store.load();
  assert.equal(p.attack,rank);assert.equal(p.speed,speed);assert.equal(p.weapon,weapon);assert.equal(p.core,core);assert.equal(p.item,item);
  reports.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),attack:p.attack,speed:p.speed,materials:p.materials,stats:clone(s.stats)});
}
assert.deepEqual(clone(p.cleared),Array.from({length:C.levels.length},(_,i)=>i));
assert.equal(memory.get('kingdom-defense-siege-progress-v1'),'old-save');
const permanent=clone(M.loadout(p));p=store.launch(0);assert.deepEqual(clone(p.active.loadout),permanent,'replaying does not reset growth');

// Isolated mechanics use synthetic battle states, separate from campaign runs.
function isolated(item='none') {
  const profile={...P.empty(),item};const state=M.create(1,profile,'mechanic');
  state.phase='wave';state.wave=1;state.cooldown=999;state.guardCooldown=999;state.queue=[{at:999,lane:'west',hp:10}];return state;
}
const frost=isolated('frost');M.spawn(frost,{lane:'west',d:120,hp:500});
const ordinary=M.restore(clone(frost));ordinary.loadout.item='none';
M.damage(frost,frost.enemies[0],1,{kind:'main',shot:1});
M.damage(ordinary,ordinary.enemies[0],1,{kind:'main',shot:1});
for(let i=0;i<50;i++){M.advance(frost,.02);M.advance(ordinary,.02);}
const slowedDistance=frost.enemies[0].d-120,normalDistance=ordinary.enemies[0].d-120;
assert.ok(Math.abs(slowedDistance/normalDistance-.6)<.01,'frost changes actual movement by 40%');
for(let i=0;i<70;i++)M.advance(frost,.02);
assert.equal(frost.enemies[0].slow,0,'frost expires');

const bomb=isolated('bomb');
for(const d of [120,160,200])M.spawn(bomb,{lane:'west',d,hp:70});
M.damage(bomb,bomb.enemies[0],1,{kind:'main',shot:10});
M.damage(bomb,bomb.enemies[1],1,{kind:'main',shot:11});
M.damage(bomb,bomb.enemies[0],100,{kind:'guard'});
for(let i=0;i<20;i++)M.advance(bomb,.02);
assert.equal(bomb.stats.explosions,2,'marked deaths cause a real explosion cascade');
assert.equal(bomb.stats.kills,3);
assert.ok(bomb.stats.blastDamage>0);
const expired=isolated('bomb');M.spawn(expired,{lane:'west',d:30,hp:500});M.damage(expired,expired.enemies[0],1,{kind:'main',shot:2});
for(let i=0;i<310;i++)M.advance(expired,.02);
M.damage(expired,expired.enemies[0],1000,{kind:'guard'});
for(let i=0;i<20;i++)M.advance(expired,.02);
assert.equal(expired.stats.explosions,0,'expired mark does not explode');
const leaked=isolated('bomb'),length=C.route(leaked.home,'west').length;
M.spawn(leaked,{lane:'west',d:length-47,hp:500});M.damage(leaked,leaked.enemies[0],1,{kind:'main',shot:3});
for(let i=0;i<20;i++)M.advance(leaked,.02);
assert.equal(leaked.stats.leaks,1);assert.equal(leaked.stats.explosions,0,'leaking a marked enemy is not a kill');

const turn=isolated();M.spawn(turn,{lane:'east',d:C.route(turn.home,'east').length-240,hp:999});M.selectLane(turn,'east');
const oldAngle=turn.angle;M.advance(turn,.02);
assert.ok(Math.abs(turn.angle-oldAngle)<=.105&&Math.abs(turn.angle-oldAngle)>0,'turret physically turns instead of teleporting');
assert.equal(M.threatLane(turn),'east');
const resumed=M.restore(clone(turn));for(let i=0;i<120;i++){M.advance(turn,.02);M.advance(resumed,.02);}
assert.deepEqual(clone(turn),clone(resumed),'resume keeps lanes, marks, bullets and rotation');

const current=store.value();s=current.active;s.phase='lost';s.lives=0;
p=store.save(s);const same=clone(M.loadout(p));p=store.launch(0);assert.deepEqual(clone(p.active.loadout),same,'defeat preserves permanent upgrades');
const oldPrimary=memory.get(P.key);memory.set(P.key,'broken');
const recovery=P.create(storage);assert.throws(()=>recovery.load(),/损坏/);assert.equal(memory.get(P.key),'broken');
assert.ok(recovery.recover());assert.equal(memory.get(P.key+'-before-recovery'),'broken');
memory.set(P.key,oldPrimary);

await writeFile(new URL('../evidence/citadel-growth-model-2026-12-09.json',import.meta.url),JSON.stringify({date:'2026-12-09',method:'deterministic model; real earned currency upgrades plus isolated mechanic assertions, not human win rate',campaign:reports,mechanics:{frostRatio:slowedDistance/normalDistance,deathExplosions:bomb.stats.explosions,blastDamage:bomb.stats.blastDamage}},null,2)+'\n');
console.log('Citadel: earned permanent growth across all fifteen maps, reward idempotency, defeat/reload, physical rotation, real slow, expiry and death-explosion cascade passed.');
