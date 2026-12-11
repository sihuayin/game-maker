import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const file of ['citadel/config','citadel/model','citadel/progress','citadel/playtest','kingdom-ui-skin','siege/art','citadel/art'])vm.runInContext(await readFile(new URL(`../${file}.js`,import.meta.url),'utf8'),scope);
const {C,M,P,T,A}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress,T:CitadelPlaytest,A:CitadelArt})',scope),copy=x=>JSON.parse(JSON.stringify(x));
const memory=new Map();let full=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(full)throw new Error('full');memory.set(k,v);}};
let store=P.create(storage,()=>1);store.load();let p=store.launch(0),s=p.active;
assert.match(C.growthSummary(s.growth).title,/28 → 40/);
const initial=copy(s.growth);store=P.create(storage,()=>1);p=store.load();assert.deepEqual(copy(p.active.growth),initial,'cold start retains earned growth explanation');
M.begin(p.active,p);assert.equal(p.active.growth,undefined,'starting the next wave dismisses the card without another button');
// Natural wave rewards produce the first new head and its explanation.
const growth=[];
for(let level=0;level<2;level++){
  p=store.launch(level);s=p.active;
  for(let i=0;i<12000&&!['won','lost'].includes(s.phase);i++){
    if(s.phase==='workshop')M.begin(s,p);
    const phase=s.phase;M.advance(s,.02);
    if(phase!==s.phase){p=store.save(s);s=p.active;if(s.growth)growth.push(copy(s.growth));}
  }
  assert.equal(s.phase,'won');
}
assert.ok(growth.some(g=>g.to.heads>g.from.heads&&/新增/.test(C.growthSummary(g).title)));
assert.ok(growth.some(g=>!C.evolved(g.from)&&C.evolved(g.to)&&/进化/.test(C.growthSummary(g).title)));
// Start an actual preparation state for a failed-write check; a frozen result
// cannot be turned back into the same run's preparation by changing its phase.
p=store.launch(1);const before=store.value(),raw=memory.get(P.key);s=copy(before.active);s.growth=initial;
full=true;assert.throws(()=>store.save(s),/保存失败/);full=false;assert.deepEqual(copy(store.value()),copy(before));assert.equal(memory.get(P.key),raw);

const learning=M.create(0,P.empty(),'learning');learning.phase='wave';learning.wave=1;learning.clock=2;
const machine=M.makeMachine(learning,{type:'supply',lane:'west',hp:500,shield:1,horn:1});
M.damage(learning,machine.parts.find(p=>p.kind==='shield'),2,{kind:'guard'});assert.equal(learning.insights.shield,2);
learning.clock=3;M.damage(learning,machine.parts.find(p=>p.kind==='horn'),2,{kind:'guard'});assert.equal(learning.insights.horn,3);
assert.deepEqual(copy(M.restore(copy(learning)).insights),{shield:2,horn:3});
const bad=copy(learning);bad.insights.shield=4;assert.equal(M.valid(bad),false);

// Dense feedback filtering draws only a bounded subset; all combat effects and
// targets stay intact, including explosions that still apply full damage.
const effects=Array.from({length:300},(_,i)=>({kind:i%3?'hit':'frost',x:i*5,y:i%7*10,life:.3,remaining:.2}));
effects.push({kind:'break',name:'投石架',x:250,y:150,life:1,remaining:.9},{kind:'explosion',x:400,y:200,life:.75,remaining:.5,radius:92,kills:5});
const original=copy(effects),normal=A.visibleEffects(effects),reduced=A.visibleEffects(effects,true);
assert.ok(normal.length<=28);assert.ok(reduced.length<=12);assert.ok(normal.some(f=>f.kind==='break'));assert.ok(normal.some(f=>f.kind==='explosion'));assert.deepEqual(copy(effects),original);
const canvas=new Proxy({measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
const combat=M.create(3,{...P.empty(),heads:4},'render');M.spawn(combat,{lane:'west',hp:100});M.makeMachine(combat,{type:'siege',lane:'north',hp:1000,shield:100,horn:80,fire:2});combat.effects=effects;
const snapshot=copy(combat);A.battle(canvas,combat,{x:0,y:0,w:568,h:320},{view:{x:0,y:0,k:1,squash:1}});assert.deepEqual(copy(combat),snapshot,'readability and target highlights never mutate combat');
const annotations=A.labelLayout(Array.from({length:20},(_,i)=>({x:160+i%2*20,y:230,w:90,value:'投石架'})),{left:0,top:20,right:320,bottom:300},[{x:120,y:190,w:100,h:30}]);
assert.ok(annotations.length>0&&annotations.length<=8);
for(let i=0;i<annotations.length;i++){const a=annotations[i];assert.ok(a.y>=20&&a.y+a.h<=300);for(const b of annotations.slice(i+1))assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'part labels never cover each other');}

const d=T.create(storage,()=>10,true);d.count('start');d.count('bonus-request');d.count('bonus-skipped');d.count('unknown');
const restored=T.create(storage,()=>20);assert.equal(restored.report().funnel.start,1);assert.equal(restored.report().funnel['bonus-skipped'],1);assert.equal(restored.report().funnel.unknown,undefined);
full=true;assert.doesNotThrow(()=>d.count('retry'));full=false;
await writeFile(new URL('../evidence/citadel-onboarding-2026-12-09.json',import.meta.url),JSON.stringify({date:'2026-12-09',method:'real first-two-map earned growth plus synthetic density/restore/error cases; not human comprehension or phone FPS',growth: growth.map(C.growthSummary),feedback:{input:effects.length,normal:normal.length,reduced:reduced.length},checks:['initial attack delta','new head and evolution from earned waves','growth card cold resume and dismissal','atomic write failure','first dismantle facts persisted','bounded effects preserve combat','actual renderer leaves targets and damage intact','local counters restore without blocking storage']},null,2)+'\n');
console.log('Citadel onboarding: earned growth explanations, exact saves, first dismantles, bounded feedback and local counters passed.');
