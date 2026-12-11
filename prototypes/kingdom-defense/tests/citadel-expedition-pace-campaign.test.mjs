import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {meter} from './helpers/citadel-balance.mjs';
import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';
const api=await model(),ctx=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`ce4fb8e7:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),ctx);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',ctx),copy=x=>JSON.parse(JSON.stringify(x)),entries=[],campaigns=[],paired=[];
function campaign(api,gear,formation,seed,version){
 const {C,M,P}=api,mem=new Map(),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>seed);let p=store.load();const levels=[];
 for(let index=0;index<20;index++){
  p=store.launch(index);let s=p.active;const control=commandController(M);
  if(version==='old'&&[16,18,19].includes(index))entries.push({gear,formation,seed,index,profile:copy(p),enemySeed:s.seed});
  for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
   if(s.phase==='workshop'){const preset=C.loadouts[commandGear(gear,index,formation)];for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot])){p=store.equip(s,slot,preset[slot]).profile;s=p.active;}if(C.artilleryCount(p)){p=store.formation(s,formation).profile;s=p.active;}M.begin(s,p);}
   applyOrder(M,s,control(s));const before=s.phase;M.advance(s,.02);if(before!==s.phase){p=store.save(s);s=p.active;}
  }
  assert.equal(s.phase,'won',`${version}/${gear}/${formation}/${seed}/map${index+1}`);levels.push({level:index+1,lives:s.lives,seconds:+s.clock.toFixed(2),growth:{attack:p.attack,speed:p.speed,heads:p.heads},reinforcements:s.stats.reinforcements,stoneHits:s.stats.castleHits,II:{fractures:s.stats.fractures??0,relays:s.stats.relays??0,freezes:s.stats.freezes??0}});
 }
 return {version,gear,formation,seed,levels};
}
for(const gear of ['siege','swarm','control'])for(const formation of ['bows','mixed'])for(const seed of [2,1997])for(const [version,model]of [['old',old],['current',api]])campaigns.push(campaign(model,gear,formation,seed,version));
function fight(api,entry,focus,seed){
 const {C,M}=api,p={...copy(entry.profile),...C.loadouts[entry.gear],battery:entry.formation},s=M.create(entry.index,p,'paired-arrivals',seed),waves=[],control=commandController(M);let o,wall=0;
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){M.begin(s,p);M.focus(s,focus);o=meter(C,M,s);}const controlOrder=s.assault?.tacticsVersion&&focus!=='hull'?control(s):null;if(controlOrder)applyOrder(M,s,controlOrder);const before=s.phase;if(before==='wave')wall+=.02/M.marchRate(s);M.advance(s,.02);o.sample(s);if(before==='wave'&&s.phase!=='wave')waves.push(o.finish(s));
 }
 assert.ok(['won','lost'].includes(s.phase));return {result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),wallSeconds:+wall.toFixed(2),reinforcements:s.stats.reinforcements,stones:s.stats.castleHits,quiet:+waves.reduce((n,w)=>n+w.quietAfterContact,0).toFixed(2),peak:Math.max(...waves.map(w=>w.peakInRange)),blast:s.stats.maxBlastKills,II:{fractures:s.stats.fractures??0,relays:s.stats.relays??0,freezes:s.stats.freezes??0},waves};
}
for(const entry of entries)for(const focus of ['hull',entry.index===19?'cannon':'horn']){
 const before=fight(old,entry,focus,entry.enemySeed),after=fight(api,entry,focus,entry.enemySeed);if(![16,19].includes(entry.index)||focus!=='hull')assert.equal(after.result,'won',`earned paired ${entry.index+1}/${entry.gear}/${entry.formation}/${focus}`);paired.push({level:entry.index+1,gear:entry.gear,formation:entry.formation,seed:entry.seed,enemySeed:entry.enemySeed,focus,entry:{attack:entry.profile.attack,speed:entry.profile.speed,heads:entry.profile.heads,rockets:copy(entry.profile.rockets??null)},before,after});
}
for(const gear of ['siege','swarm','control'])for(const formation of ['bows','mixed']){
 const rs=paired.filter(r=>r.level===19&&r.gear===gear&&r.formation===formation&&r.focus==='hull');const sum=k=>rs.reduce((n,r)=>n+r[k].seconds,0),quiet=k=>rs.reduce((n,r)=>n+r[k].quiet,0);
 assert.ok(sum('after')<sum('before')*.85,'escort pacing is materially shorter at the same earned strength');assert.ok(quiet('after')<quiet('before'),'less empty post-contact time for all three gear routes and both formations');
}
assert.ok(paired.some(r=>r.level===17&&r.focus==='horn'&&r.after.reinforcements<paired.find(a=>a.level===r.level&&a.gear===r.gear&&a.formation===r.formation&&a.seed===r.seed&&a.focus==='hull').after.reinforcements),'persistent horn focus has an actual payoff');
assert.ok(paired.some(r=>r.level===20&&r.focus==='cannon'&&r.after.stones<paired.find(a=>a.level===r.level&&a.gear===r.gear&&a.formation===r.formation&&a.seed===r.seed&&a.focus==='hull').after.stones),'wasting artillery opportunities costs actual castle health');
assert.ok(paired.some(r=>r.level===20&&r.after.lives<30),'finale retains actual pressure');assert.ok(paired.some(r=>r.after.blast>=3),'packed troops offer a real clearing payoff');
const out=new URL('../evidence/citadel-expedition-pace-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('campaign-comparisons.json',out),JSON.stringify({method:'24 old/current naturally earned 20-map campaigns, normal/low-loot seeds and both formations. 72 same-entry comparisons (144 battles), frozen previous-release attributes, ammunition and encounter seed, two persistent focus choices, no gifts or ads. WallSeconds discounts only existing safe marching fast-forward; no human/device claim.',campaigns,paired},null,2)+'\n');
console.log('Citadel expedition pace campaigns: 24 earned full campaigns, 72 paired timing/focus comparisons, reduced escort waits and II-tier clearing passed.');
