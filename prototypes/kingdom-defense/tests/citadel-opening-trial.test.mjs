import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../opening-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],rows=[];
for(const scene of ['growth','choice','command'])for(const gear of ['control','swarm'])for(const moment of scene==='command'?['prepare','battle','result']:['prepare']){
 const url=new URL(`http://localhost/opening-trial.html?scene=${scene}&gear=${gear}&moment=${moment}&w=568`),els=new Map(),element=()=>({style:{},replaceChildren(){},append(){}}),document={getElementById:k=>{if(!els.has(k))els.set(k,element());return els.get(k);},createTextNode:t=>t,createElement:element};
 const scope=vm.createContext({URL,URLSearchParams,location:{href:url.href,search:url.search},document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start(){return {dispatch(){}};}}});
 for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);vm.runInContext(source,scope);
 const r=JSON.parse(vm.runInContext('JSON.stringify({found,level:trialProfile.active.level+1,wave:trialProfile.active.wave,phase:trialProfile.active.phase,lives:trialProfile.active.lives,heads:trialProfile.heads,rank:trialProfile.attack,command:trialProfile.active.command,gear:trialProfile.item,cleared:trialProfile.cleared,result:CitadelModel.commandResult(trialProfile.active)?.text,valid:CitadelProgress.valid(trialProfile)})',scope));
 assert.ok(r.found&&r.valid);assert.equal(r.level,{growth:1,choice:2,command:3}[scene]);assert.equal(r.cleared.length,r.level-1);
 if(moment==='prepare')assert.equal(r.phase,'workshop');else {assert.equal(r.wave,2);assert.equal(r.command.training,true);assert.equal(r.command.charges,moment==='result'?0:1);if(moment==='result')assert.match(r.result,/断援|整车停工/);}
 if(scene==='choice'){assert.equal(r.heads,2);assert.equal(r.rank,2);}if(scene==='command')assert.equal(r.heads,3);rows.push({scene,gear,moment,...r});
}
const out=new URL('../evidence/citadel-opening-loop-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('trial-bootstrap.json',out),JSON.stringify({method:'Actual opening-trial bootstrap with earned isolated-memory progression, DOM stub. No access to formal browser storage. Not visible-rendering or human evidence.',rows},null,2)+'\n');
console.log('Citadel opening trial: earned growth, first choice and first order prepare/battle/result checkpoints passed.');
