import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const file of ['citadel/config','citadel/model','citadel/progress','kingdom-ui-skin','siege/art','citadel/art'])vm.runInContext(await readFile(new URL(`../${file}.js`,import.meta.url),'utf8'),scope);
const {C,M,P,A}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress,A:CitadelArt})',scope),copy=x=>JSON.parse(JSON.stringify(x));
const s=M.create(3,{...P.empty(),heads:4},'visual-density',2);s.phase='wave';s.wave=1;
for(let i=0;i<160;i++){M.spawn(s,{lane:'west',hp:100,heavy:i%2===0,elite:i%3===0});const e=s.enemies.at(-1);e.x=140+i%20*29;e.y=100+Math.floor(i/20)*8;e.hp=50;}
M.spawn(s,{lane:'south',hp:100});const urgent=s.enemies.at(-1);urgent.hp=30;urgent.x=s.home.x;urgent.y=s.home.y+75;
const snapshot=copy(s),bars=copy(A.healthBars(s));assert.ok(bars.length<=12);assert.ok(bars.includes(urgent.id),'a close damaged unit remains readable among distant elite stacks');
const boxes=bars.map(id=>{const e=s.enemies.find(e=>e.id===id);return {x:e.x-17,y:e.y+8-(e.heavy?64:52)-10,w:34,h:6};});
for(let i=0;i<boxes.length;i++)for(const b of boxes.slice(i+1)){const a=boxes[i];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'chosen health bars never overlap');}
assert.deepEqual(copy(A.healthBars(s)),bars);assert.deepEqual(copy(s),snapshot,'health-bar selection cannot move, damage or hide a combat target');

const images=Object.fromEntries(['castle','ground','tree',...Array.from({length:4},(_,i)=>['light'+i,'heavy'+i]).flat()].map(name=>[name,{width:128,height:128,name}]));
A.setAssets(images);
let draws=[],calls=0;
const ctx=new Proxy({drawImage(image){draws.push(image.name);},measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),createLinearGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]??(()=>{calls++;})});
const depth=M.create(3,{...P.empty(),heads:4},'depth-order');depth.phase='wave';depth.wave=1;
M.spawn(depth,{lane:'north',hp:100});M.spawn(depth,{lane:'south',hp:100});
Object.assign(depth.enemies[0],{x:depth.home.x,y:depth.home.y-90});Object.assign(depth.enemies[1],{x:depth.home.x,y:depth.home.y+90});
const original=copy(depth),at={x:0,y:0,w:667,h:375},view={x:0,y:0,k:1,squash:1};
A.battle(ctx,depth,at,{view});
const troopIndexes=draws.map((name,i)=>name.startsWith('light')?i:-1).filter(i=>i>=0),castle=draws.indexOf('castle');
assert.equal(troopIndexes.length,2);assert.ok(troopIndexes[0]<castle&&castle<troopIndexes[1],'the keep occludes rear troops while front troops appear in front');
assert.deepEqual(copy(depth),original);

// Reuse geometric decoration after its first draw; it must never advance RNG.
const sample=C.sampleRoute;let samples=0;C.sampleRoute=(...args)=>{samples++;return sample(...args);};
const cached=M.create(4,{...P.empty(),heads:4},'cached-ground');cached.phase='wave';cached.wave=1;
const before=copy(cached);A.battle(ctx,cached,at,{view});const first=samples;samples=0;A.battle(ctx,cached,at,{view});const repeat=samples;C.sampleRoute=sample;
assert.ok(first>repeat+20,'road wear and tracks are cached instead of rebuilt every frame');assert.deepEqual(copy(cached),before);
const forms=[];
for(const type of ['ram','supply','siege']){
  const state=M.create(3,{...P.empty(),heads:4,item:'bomb'},'visual-'+type);state.phase='wave';state.wave=1;
  M.makeMachine(state,{type,lane:'east',hp:900,shield:100,horn:type==='supply'?90:0,fire:type==='siege'?2:0});
  state.effects=[{kind:'hit',x:500,y:200,life:.15,remaining:.1},{kind:'explosion',x:500,y:250,life:.75,remaining:.5,radius:92,kills:3}];
  const saved=copy(state);A.battle(ctx,state,at,{view});A.battle(ctx,state,at,{view,reduced:true});assert.deepEqual(copy(state),saved);assert.ok(M.valid(state));forms.push(type);
}
const armourTiers=[];
for(const level of [6,11,19]){
  const state=M.create(level,{...P.empty(),heads:4},'armour-render');state.phase='wave';state.wave=1;
  const q=C.assault(level,3,2).queue.find(q=>q.type==='heavy');M.spawn(state,q);
  const car=C.levels[level].waves[0].vehicles.find(v=>v.armor>0);if(car)M.makeMachine(state,car);
  const before=copy(state);for(const reduced of [false,true]){A.battle(ctx,state,at,{view,reduced});assert.deepEqual(copy(state),before,'armour plates are presentation only');}
  assert.ok(M.valid(state));armourTiers.push({level:level+1,infantry:state.enemies[0].armor,chassis:car?.armor??0});
}
await writeFile(new URL('../evidence/citadel-visual-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'renderer-only synthetic crowd, depth, cache, vehicle, armour-tier and reduced-effect cases; no changes to combat or physical-device performance claims',crowd:s.enemies.length,healthBars:bars.length,urgentVisible:bars.includes(urgent.id),sampling:{first,repeat},vehicleForms:forms,armourTiers,checks:['bounded non-overlapping health bars preserve urgent units','all original combat units remain intact','keep/infantry depth follows ground position','cached road decoration avoids per-frame rebuilds','three vehicle silhouettes and effects leave combat state exact','three new armour tiers render without changing saved combat','reduced effects keep the same hits and damage']},null,2)+'\n');
console.log('Citadel visual: bounded readable health bars, keep depth, cached road wear, three vehicle forms and exact combat state passed.');
