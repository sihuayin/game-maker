import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const scope=vm.createContext({});
for(const file of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${file}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),clone=v=>JSON.parse(JSON.stringify(v));
assert.equal(C.levels.length,15);assert.equal(new Set(C.levels.map(l=>l.id)).size,15);
assert.deepEqual(clone(C.levels.map(l=>l.chapter)),Array.from({length:15},(_,i)=>Math.floor(i/5)));
for(const level of C.levels){assert.equal(level.waves.length,3);assert.deepEqual(clone(level.waves[2].lanes),clone(level.lanes));}
assert.deepEqual(clone(C.levels.slice(0,5).map(({id,home,lanes})=>({id,home,lanes}))),[
  {id:'river-keep',home:{x:780,y:330},lanes:['west','north']},
  {id:'crossroad',home:{x:520,y:310},lanes:['west','north','east']},
  {id:'horn-height',home:{x:360,y:360},lanes:['north','east','south']},
  {id:'supply-ring',home:{x:530,y:300},lanes:['west','north','east','south']},
  {id:'kingdom-ring',home:{x:535,y:300},lanes:['west','north','east','south']},
],'legacy battle geometry and stage IDs remain stable');
assert.equal(C.maxRank,12);assert.equal(C.power(6),100);assert.equal(C.power(12),208);
assert.ok(C.interval(7)/C.interval(6)>.94,'late reload growth tapers');
assert.ok(C.cost(11)>C.cost(6));
for(const wave of C.levels.at(-1).waves){const siege=wave.vehicles.filter(v=>v.type==='siege');assert.equal(siege.length,2);assert.equal(new Set(siege.map(v=>v.lane)).size,2);}

const legacy={...P.empty(),materials:723,attack:6,speed:6,heads:3,weapon:'pierce',core:'return',item:'breaker',unlocks:['base','none','pierce','fan','return','split','frost','bomb','breaker'],unlocked:4,cleared:[0,1,2,3,4],bestLives:{0:30,1:29,2:28,3:27,4:26}};
delete legacy.campaignVersion;
legacy.active=M.create(4,legacy,'old-five-clear',123);legacy.active.phase='won';legacy.active.wave=3;legacy.active.lives=26;
assert.ok(P.valid(legacy));
const raw=JSON.stringify(legacy),classic='published-mode-save',memory=new Map([[P.key,raw],['kingdom-defense-progress-v1',classic]]);
let fail=false;const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(fail)throw new Error('full');memory.set(k,v);}};
let store=P.create(storage),p=store.load();
assert.equal(p.campaignVersion,2);assert.equal(p.unlocked,5);assert.deepEqual(clone(p.cleared),legacy.cleared);
assert.equal(p.materials,723);assert.deepEqual(clone(M.loadout(p)),clone(M.loadout(legacy)));assert.equal(p.active.level,4);
assert.equal(memory.get(P.key),raw,'reading migration cannot overwrite the original');
fail=true;assert.throws(()=>store.launch(5),/保存失败/);fail=false;
assert.equal(memory.get(P.key),raw);assert.equal(store.value().materials,723);
p=store.launch(5);assert.equal(p.active.level,5);assert.equal(p.heads,4);assert.equal(p.attack,7);assert.equal(p.speed,6);assert.equal(p.materials,183);assert.equal(memory.get(P.key+'-backup'),raw);
store=P.create(storage);p=store.load();assert.equal(p.unlocked,5);assert.equal(p.active.level,5);
assert.equal(memory.get('kingdom-defense-progress-v1'),classic,'published mode save untouched');
assert.throws(()=>store.launch(14),/尚未解锁/);

// A partially completed old campaign keeps its exact stage and pending battle.
const fixture=JSON.parse(await readFile(new URL('fixtures/citadel-v2.json',import.meta.url),'utf8'));
memory.set(P.key,JSON.stringify(fixture));p=P.create(storage).load();
assert.equal(p.active.level,fixture.active.level);assert.equal(p.unlocked,fixture.unlocked);assert.equal(p.attack,fixture.attack);
const future={...legacy,campaignVersion:3};memory.set(P.key,JSON.stringify(future));
assert.throws(()=>P.create(storage).load(),/不完整/);assert.equal(memory.get(P.key),JSON.stringify(future));
console.log('Citadel fifteen levels: chapters, pressure, growth caps, old five-level unlock migration, exact geometry and failure-safe saves passed.');
