import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),clone=v=>JSON.parse(JSON.stringify(v));
const memory=new Map([['kingdom-defense-progress-v1','published-save']]);let fail=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(fail)throw new Error('disk');memory.set(k,v);}};
let store=P.create(storage,()=>123);store.load();let p=store.launch(0),s=p.active;
assert.equal(p.attack,1);assert.equal(p.speed,0);assert.equal(p.materials,0);assert.equal(s.loadout.attack,1);assert.equal(store.upgrade,undefined);
// A reward and its automatic spending form one transaction; retries cannot
// consume growth currency or count the same wave twice.
s.phase='recovery';s.wave=1;s.transition=1;s.pending={id:`${s.runId}:1`,wave:1,materials:120};
const before=store.value(),raw=memory.get(P.key);fail=true;assert.throws(()=>store.save(s),/保存失败/);fail=false;
assert.deepEqual(clone(store.value()),clone(before));assert.equal(memory.get(P.key),raw);
p=store.save(s);s=p.active;assert.equal(p.speed,1);assert.equal(p.attack,2);assert.equal(p.materials,15);
const settled=clone(p);p=store.save(s);assert.deepEqual(clone(M.loadout(p)),clone(M.loadout(settled)));assert.equal(p.materials,15);
assert.equal(p.arsenal.totals.waves,1);assert.equal(s.loadout.attack,1,'growth never changes the live volley mid-recovery');
s.phase='workshop';p=store.save(s);s=p.active;assert.equal(s.loadout.attack,2);assert.equal(s.loadout.speed,1);
store=P.create(storage);p=store.load();assert.equal(p.materials,15);assert.equal(p.attack,2);

// Legacy investment is a floor. A loaded live battle resumes byte-equivalent
// combat; surplus currency is applied on its next safe transition.
const legacy={...P.empty(),attack:8,speed:8,heads:4,materials:1000};
legacy.active=M.create(0,legacy,'legacy');M.begin(legacy.active,legacy);
memory.set(P.key,JSON.stringify(legacy));store=P.create(storage);p=store.load();assert.deepEqual(clone(p.active),clone(legacy.active));
p=store.save(p.active);assert.equal(p.attack,8);assert.equal(p.materials,1000);
s=p.active;s.phase='workshop';p=store.save(s);assert.ok(p.attack>=8&&p.speed>=8);assert.equal(p.heads,4);assert.ok(p.materials<C.nextGrowth(p).cost);

// Once all three attributes reach their caps, earning retains the remainder.
const max={...P.empty(),attack:12,speed:12,heads:4,materials:500};memory.set(P.key,JSON.stringify(max));
store=P.create(storage);store.load();p=store.launch(0);assert.equal(p.materials,500);assert.equal(C.nextGrowth(p),null);
const poor={...P.empty(),materials:0};memory.set(P.key,JSON.stringify(poor));store=P.create(storage);store.load();p=store.launch(0);assert.equal(p.attack,0,'no growth without earned materials');
assert.equal(memory.get('kingdom-defense-progress-v1'),'published-save');
console.log('Citadel automatic growth: no purchase action, atomic rewards/spending, one-time settlement, workshop activation, legacy battle preservation, caps and retained currency passed.');
