import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../bridge-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],rows=[];
for(const scene of ['flank','cannon','training','exam','salvage','bombard','charge','splinters','relief'])for(const gear of ['control','swarm'])for(const moment of scene==='salvage'?['prepare']:scene==='training'?['prepare','battle','result']:['prepare','battle']){
 const url=new URL(`http://localhost/bridge-trial.html?scene=${scene}&gear=${gear}&moment=${moment}&w=568`),els=new Map(),element=()=>({style:{},replaceChildren(){},append(){}}),document={getElementById:k=>{if(!els.has(k))els.set(k,element());return els.get(k);},createTextNode:t=>t,createElement:element};
 const scope=vm.createContext({URL,URLSearchParams,location:{href:url.href,search:url.search},document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start(){return {dispatch(){}};}}});
 for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);vm.runInContext(source,scope);
 const r=JSON.parse(vm.runInContext('JSON.stringify({found,level:trialProfile.active.level+1,wave:trialProfile.active.wave,phase:trialProfile.active.phase,attack:trialProfile.attack,heads:trialProfile.heads,command:trialProfile.active.command,refit:trialProfile.active.refit,loot:trialProfile.active.lootReward,lesson:trialProfile.cannonLesson,bridge:trialProfile.active.assault?.bridgeVersion,result:CitadelModel.commandResult(trialProfile.active)?.text,valid:CitadelProgress.valid(trialProfile),cleared:trialProfile.cleared})',scope));
 assert.ok(r.found&&r.valid);if(scene!=='salvage')assert.equal(r.level,{flank:4,cannon:5,training:6,exam:7,bombard:5,charge:7,splinters:8,relief:10}[scene]);assert.equal(r.cleared.length,r.level-1);
 if(moment==='prepare')assert.equal(r.phase,'workshop');else assert.equal(r.phase,'wave');
 if(scene==='cannon')assert.equal(r.lesson,moment==='prepare'?'pending':'done');if(scene==='exam'&&moment==='prepare')assert.equal(r.refit.selected,null);if(scene==='salvage')assert.equal(r.loot.duplicate,true);if(scene==='training'&&moment==='battle'){assert.equal(r.bridge,1);assert.equal(r.command.charges,2);}if(moment==='result'){assert.ok(r.command.charges<2);assert.match(r.result,/击破金标疾跑兵/);}
 if(scene==='bombard'||scene==='charge'){
  assert.ok(vm.runInContext('trialProfile.fieldRecords!==undefined',scope));
  assert.equal(r.wave,moment==='battle'?3:2);
  if(moment==='battle'){
   assert.equal(vm.runInContext('trialProfile.active.assault.fieldPressure',scope),scene==='bombard'?1:2);
   assert.equal(r.command.charges,scene==='bombard'?1:2);
  }
 }
 if(scene==='splinters'){
  assert.ok(vm.runInContext("trialProfile.unlocks.includes('splinter')",scope));
  assert.equal(r.wave,moment==='battle'?1:0);
  if(moment==='battle')assert.equal(vm.runInContext('trialProfile.active.loadout.item',scope),'splinter');
 }
 if(scene==='relief'&&moment==='battle')assert.equal(vm.runInContext('trialProfile.active.assault.fieldRelief',scope),1);
 rows.push({scene,gear,moment,...r});
}
const out=new URL('../evidence/citadel-bridge-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('trial-bootstrap.json',out),JSON.stringify({method:'Actual bridge-trial script with earned isolated-memory progression and DOM stub. No formal storage or granted growth; not a visible browser, physical device or human playtest.',rows},null,2)+'\n');
console.log('Citadel bridge trial: earned flank, cannon, training, exam and salvage checkpoints passed.');
