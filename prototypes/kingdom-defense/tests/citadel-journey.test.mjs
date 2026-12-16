import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {model} from './helpers/citadel-simulation.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),memory=new Map();let fail=false;
const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(fail)throw Error('full');memory.set(k,v);}},store=P.create(storage,()=>2);store.load();let p=store.launch(0),s=p.active;
assert.deepEqual(copy(s.growthJourney.from),{attack:0,speed:0,heads:1});
let wall=0,firstKill,firstGrowth;
for(let i=0;i<20000&&s.phase!=='won';i++){
 if(s.phase==='workshop')M.begin(s,p);
 const phase=s.phase;wall+=.02/M.marchRate(s);M.advance(s,.02);
 if(s.milestones.firstKill!==undefined)firstKill??=wall;
 if(phase!==s.phase){if(s.phase==='recovery')firstGrowth??=wall;p=store.save(s);s=p.active;}
}
assert.equal(s.phase,'won');assert.ok(firstKill<=15);assert.ok(firstGrowth<=30);
const summary=P.journey(s,p);assert.match(summary.brief,/攻击1→3级/);assert.match(summary.brief,/攻速1→3级/);assert.match(summary.brief,/弩头1→2座/);assert.equal(summary.to.heads,2);
const frozen=copy(s.growthJourney),raw=memory.get(P.key),before=copy(p);fail=true;assert.throws(()=>store.save(s),/保存失败/);fail=false;assert.equal(memory.get(P.key),raw);assert.deepEqual(copy(store.value()),before);
assert.deepEqual(copy(P.create(storage,()=>2).load().active.growthJourney),frozen);
const ad=store.claimBonus(s,`${s.runId}:bonus`,true);assert.ok(ad.ok);p=ad.profile;s=p.active;assert.deepEqual(copy(s.growthJourney),frozen,'post-result reward is not attributed to combat');assert.deepEqual(copy(P.journey(s,p).to),frozen.to);p=store.save(s);assert.deepEqual(copy(p.active.growthJourney),frozen);const stale=copy(s);delete stale.growthJourney;p=store.equip(stale,'item','bomb').profile;assert.deepEqual(copy(p.active.growthJourney),frozen,'free equipment change cannot erase the frozen journey');
for(const width of [568,667]){
 const ui=await sourceUI({width,height:width===568?320:375,memory:new Map([[P.key,JSON.stringify(p)]])});assert.match(ui.summary(),/本次成长/);assert.ok(ui.draws().some(d=>d.t.includes('本次成长')));assert.ok(ui.control('next'));
}
const rematch=store.rematch(s);assert.deepEqual(copy(rematch.active.growthJourney.from),{attack:p.attack,speed:p.speed,heads:p.heads});assert.equal(rematch.active.growthJourney.to,undefined);
// Loss after a genuinely settled first wave preserves its earned growth.
p=store.launch(0);s=p.active;for(let i=0;i<10000&&!(s.phase==='workshop'&&s.wave===1);i++){if(s.phase==='workshop')M.begin(s,p);const phase=s.phase;M.advance(s,.02);if(phase!==s.phase){p=store.save(s);s=p.active;}}
M.begin(s,p);s.lives=0;s.phase='lost';p=store.save(s);assert.equal(p.active.growthJourney.to.attack,p.attack);const failedJourney=copy(p.active.growthJourney);p=store.retry(p.active);assert.equal(p.active.growthJourney.to,undefined);assert.deepEqual(copy(p.active.growthJourney.from),failedJourney.to);
const legacy=copy(before);delete legacy.active.growthJourney;assert.ok(P.valid(legacy));assert.equal(P.journey(legacy.active,legacy),null);
for(const alter of [s=>s.growthJourney.from.attack=-1,s=>s.growthJourney.from.heads=5,s=>s.growthJourney.to.speed=-1,s=>s.growthJourney.extra=true,s=>s.phase='wave']){const b=copy(before.active);alter(b);assert.equal(M.valid(b),false);}
// A current live legacy record is not given invented entry attributes on save.
const legacyMemory=new Map([[P.key,JSON.stringify(legacy)]]),legacyStore=P.create({getItem:k=>legacyMemory.get(k)??null,setItem:(k,v)=>legacyMemory.set(k,v)},()=>2);legacyStore.load();assert.equal(legacyStore.save(legacy.active).active.growthJourney,undefined);
// Combat and authored enemy plans remain identical to the preceding release.
const oldScope=vm.createContext({});for(const name of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`22f50b47:prototypes/kingdom-defense/citadel/${name}.js`],{encoding:'utf8'}),oldScope);const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel})',oldScope);
let plans=0;for(let l=0;l<20;l++)for(let w=1;w<=3;w++)for(const seed of [1,2,1997,9999]){assert.deepEqual(copy(C.encounter(l,w,seed)),copy(old.C.encounter(l,w,seed)));plans++;}
const a=M.create(9,{...P.empty(),attack:9,speed:8,heads:4,...C.loadouts.control},'exact',2);delete a.growthJourney;const b=old.M.restore(copy(a));const pilot={...P.empty(),...a.loadout};M.begin(a,pilot);old.M.begin(b,pilot);for(let i=0;i<1000;i++){M.advance(a,.02);old.M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}
const html=await readFile(new URL('../opening-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],trials=[];
for(const scene of ['session','summary']){const url=new URL(`http://localhost/opening-trial.html?scene=${scene}&w=568`),element=()=>({style:{},replaceChildren(){},append(){}}),elements=new Map(),document={getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id);},createElement:element,createTextNode:t=>t},scope=vm.createContext({URL,URLSearchParams,location:url,document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start:()=>({dispatch(){}})}});for(const name of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${name}.js`,import.meta.url),'utf8'),scope);vm.runInContext(source,scope);const state=JSON.parse(vm.runInContext('JSON.stringify(trialProfile.active)',scope));assert.equal(state.phase,scene==='summary'?'won':'workshop');assert.ok(M.valid(state));trials.push({scene,phase:state.phase});}
const out=new URL('../evidence/citadel-journey-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('journey.json',out),JSON.stringify({method:'Actual first map earned progression, source UI568/667, cold/failed writes, post-result bonus freeze, loss/retry entry reset, optional old record, authored plans exact and1000 combat frames exact to22f50b47. Simulated times omit player thinking; not human/device evidence.',firstKill:+firstKill.toFixed(2),firstGrowth:+firstGrowth.toFixed(2),firstClear:+wall.toFixed(2),summary,plans,legacyFrames:1000,trials},null,2)+'\n');console.log('Citadel journey: earned whole-run growth, frozen result, atomic/cold persistence, old saves, UI and unchanged combat passed.');
