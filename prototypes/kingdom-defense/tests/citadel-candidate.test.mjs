import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {performance} from 'node:perf_hooks';
import {model} from './helpers/citadel-simulation.mjs';
import {earnCampaign,playEarned} from './helpers/citadel-finish.mjs';
import {commandController,applyOrder} from './helpers/citadel-command.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
const api=await model(),{C,M,P}=api,copy=v=>JSON.parse(JSON.stringify(v));
const campaign=earnCampaign(api,'swarm',2),captures=[];
for(const level of [8,14,17,19]){
 const p=copy(campaign.entries.find(e=>e.level===level&&e.profile.active.wave===2).profile),s=p.active;M.begin(s,p);const controller=commandController(M);let weight=-1,snapshot;
 for(let n=0;n<12000&&M.live.includes(s.phase);n++){
  applyOrder(M,s,controller(s));M.advance(s,.02);const w=s.enemies.length+s.bullets.length+s.effects.length;
  if(w>weight){weight=w;snapshot=copy({...p,active:s});}
 }
 captures.push({level:level+1,profile:snapshot});
}
async function renderer(prior=false){const scope=vm.createContext({});for(const f of ['citadel/config','citadel/model','citadel/progress','kingdom-ui-skin','kingdom-hud','siege/art','citadel/view','citadel/art'])vm.runInContext(prior&&f==='citadel/art'?execFileSync('git',['show','fa579695:prototypes/kingdom-defense/citadel/art.js'],{encoding:'utf8'}):await readFile(new URL(`../${f}.js`,import.meta.url),'utf8'),scope);return vm.runInContext('({M:CitadelModel,A:CitadelArt})',scope);}
function canvas(trace=false){const ops=[],ctx=new Proxy({measureText:t=>({width:String(t).length*7}),createPattern:()=>null},{get:(o,k)=>o[k]??((...a)=>{if(trace)ops.push([k,...a]);}),set(o,k,v){if(trace)ops.push(['style',k,v]);o[k]=v;return true;}});return {ctx,ops};}
const prior=await renderer(true),current=await renderer(),renderRows=[];
for(const entry of captures){
 const s=entry.profile.active,rows=[];for(const reduced of [false,true])for(const planning of [false,true]){
  const a=canvas(true),b=canvas(true),before=copy(s),options={view:{x:0,y:0,k:1,squash:1},reduced,planning};
  prior.A.battle(a.ctx,s,{x:0,y:0,w:667,h:375},options);current.A.battle(b.ctx,s,{x:0,y:0,w:667,h:375},options);assert.deepEqual(copy(b.ops),copy(a.ops),'exact drawing operations');assert.deepEqual(s,before,'render does not mutate combat');rows.push({reduced,planning,operations:a.ops.length});
 }
 const measurements=[];for(const [name] of [['baseline'],['current']]){const api=await renderer(name==='baseline'),counts={};for(const fn of ['commandCoverage','threats']){const original=api.M[fn];api.M[fn]=(...args)=>{counts[fn]=(counts[fn]??0)+1;return original(...args);};}const ctx=canvas().ctx;api.A.battle(ctx,s,{x:0,y:0,w:667,h:375},{view:{x:0,y:0,k:1,squash:1}});const calls=copy(counts),times=[];for(let n=0;n<100;n++){const t=performance.now();api.A.battle(ctx,s,{x:0,y:0,w:667,h:375},{view:{x:0,y:0,k:1,squash:1}});times.push(performance.now()-t);}times.sort((a,b)=>a-b);measurements.push({name,calls,p50:times[50],p95:times[95]});}
 assert.equal(measurements[1].calls.commandCoverage,1,'one road-coverage query per rendered frame');assert.equal(measurements[1].calls.threats,1,'one explicit threat query per rendered frame');const updateTimes=[],saveTimes=[],state=copy(s),mem=new Map([[P.key,JSON.stringify(entry.profile)]]),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>2);store.load();for(let n=0;n<60;n++){const probe=copy(state),start=performance.now();M.advance(probe,.02);updateTimes.push(performance.now()-start);}for(let n=0;n<15;n++){const start=performance.now();store.save(state);saveTimes.push(performance.now()-start);}updateTimes.sort((a,b)=>a-b);saveTimes.sort((a,b)=>a-b);renderRows.push({updateP95:updateTimes[57],saveP95:saveTimes[14],saveBytes:mem.get(P.key).length,level:entry.level,enemies:s.enemies.length,bullets:s.bullets.length,effects:s.effects.length,rows,measurements});
}
const ui=await sourceUI();ui.tap('begin');ui.step(400);ui.hide();const saved=copy(ui.value());ui.step(300);assert.deepEqual(ui.value(),saved);ui.show();assert.match(ui.summary(),/第1\/3波/,'paused return tells current wave');assert.ok(ui.draws().some(d=>d.t.includes('第1/3波')));const cold=await sourceUI({memory:ui.memory});assert.deepEqual(cold.value(),saved);cold.tap('resume');cold.step(25);cold.hide();assert.ok(cold.value().active.clock>saved.active.clock);
// Actual earned checkpoints, including a pending reward and an active order.
const control=earnCampaign(api,'control',2),states=[];
const recover=copy(control.entries.find(e=>e.level===0&&e.profile.active.wave===0).profile);M.begin(recover.active,recover);for(let n=0;n<6000&&recover.active.phase!=='recovery';n++)M.advance(recover.active,.02);assert.equal(recover.active.phase,'recovery');states.push({name:'wave-reward-before-save',profile:recover});
const commander=copy(control.entries.find(e=>e.level===19&&e.profile.active.wave===2).profile);M.begin(commander.active,commander);for(let n=0;n<2500&&!M.activeParts(commander.active).some(({p})=>p.kind==='cannon'&&M.withinRange(commander.active,p));n++)M.advance(commander.active,.02);const gun=M.activeParts(commander.active).find(({p})=>p.kind==='cannon'&&M.withinRange(commander.active,p));assert.ok(gun);M.focus(commander.active,'cannon');M.selectLane(commander.active,gun.m.lane);states.push({name:'active-command',profile:commander});for(const reduced of [false,true]){const a=canvas(true),b=canvas(true),s=commander.active;prior.A.battle(a.ctx,s,{x:0,y:0,w:667,h:375},{reduced,view:{x:0,y:0,k:1,squash:1}});current.A.battle(b.ctx,s,{x:0,y:0,w:667,h:375},{reduced,view:{x:0,y:0,k:1,squash:1}});assert.deepEqual(copy(a.ops),copy(b.ops),'active command drawing stays exact');}
const refit=copy(control.entries.find(e=>e.level===6&&e.profile.active.wave===1).profile);states.push({name:'refit-awaits-choice',profile:refit});
const reward=playEarned(api,control.entries.find(e=>e.level===14&&e.profile.active.wave===0).profile,'campaign').profile;assert.ok(reward.active.armoryReward);states.push({name:'rank-II-result',profile:reward});
for(const entry of control.entries.filter(e=>e.level>=4&&e.level<8)){const p=copy(entry.profile),s=p.active;M.begin(s,p);for(let n=0;n<5000&&M.live.includes(s.phase);n++){M.advance(s,.02);if(s.effects.some(f=>f.kind==='rocket-crate')){states.push({name:'rocket-collected',profile:copy({...p,active:s})});break;}}if(states.some(x=>x.name==='rocket-collected'))break;}
assert.ok(states.some(x=>x.name==='rocket-collected'));
const lifecycle=[];
for(const width of [568,667])for(const {name,profile} of states){
 const memory=new Map([[P.key,JSON.stringify(profile)]]),ui=await sourceUI({width,height:width===568?320:375,memory});
 if(name==='active-command'){assert.match(ui.summary(),/余4.0秒/);assert.ok(ui.draws().some(d=>d.t.includes('余4.0秒')));}
 if(name==='refit-awaits-choice'){ui.tap('refit:stock');}
 if(name==='rank-II-result'){ui.tap('reward-equip');}
 const priorRaw=memory.get(P.key);ui.refuse(true);ui.hide();ui.show();assert.ok(ui.controls().some(c=>c.id==='save-retry'),name+' displays save recovery');assert.equal(memory.get(P.key),priorRaw);ui.refuse(false);ui.tap('save-retry');ui.hide();const saved=copy(ui.value());ui.step(120);assert.deepEqual(ui.value(),saved);const restored=await sourceUI({width,height:width===568?320:375,memory});assert.deepEqual(restored.value().active,saved.active);
 if(name==='rocket-collected')assert.deepEqual(restored.value().rockets,saved.rockets);
 if(name==='refit-awaits-choice')assert.equal(restored.value().active.refit.selected,'stock');
 if(name==='rank-II-result')assert.equal(restored.value().item,'breaker');
 if(name==='wave-reward-before-save'){const again=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2);again.load();const next=again.save(saved.active);for(const key of ['materials','attack','speed','heads'])assert.equal(next[key],saved[key]);assert.deepEqual(copy(next.arsenal),saved.arsenal);}
 lifecycle.push({width,name,failedWrite:true,hiddenFrozen:true,coldExact:true});
}
const hub=await readFile(new URL('../candidate.html',import.meta.url),'utf8');const links=[...hub.matchAll(/href="([^"]+)"/g)].map(m=>m[1].split('?')[0]);for(const link of links)assert.ok((await readFile(new URL('../'+link,import.meta.url),'utf8')).length>0);
const out=new URL('../evidence/citadel-candidate-validation-2026-12-12/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('performance-and-resume.json',out),JSON.stringify({method:'Actual earned9/15/18/20 wave3 maximum-object snapshots. Exact canvas trace equality in normal/reduced/planning variants. Count calls deterministically; CPU timings use no-op canvas and exclude raster/GPU, not phone FPS. Source UI hide/cold resume.',renderRows,lifecycle},null,2)+'\n');console.log('Citadel candidate: exact render traces, bounded repeated queries and contextual cold resume passed.');
