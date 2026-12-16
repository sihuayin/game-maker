import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../royal-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],rows=[];
for(const scene of ['cannon','flank','armor','horns'])for(const gear of ['control','swarm','siege'])for(const moment of scene==='cannon'?['prepare','battle']:['prepare','battle','result']){
 const url=new URL(`http://localhost/royal-trial.html?scene=${scene}&gear=${gear}&moment=${moment}&w=568`),els=new Map(),element=()=>({style:{},replaceChildren(){},append(){}}),document={getElementById:k=>{if(!els.has(k))els.set(k,element());return els.get(k);},createTextNode:t=>t,createElement:element};
 const scope=vm.createContext({URL,URLSearchParams,location:{href:url.href,search:url.search},document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start(){return {dispatch(){}};}}});for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
 try{vm.runInContext(source,scope);}catch(e){throw new Error(`${scene}/${gear}/${moment}: ${e.message}`);}
 const r=JSON.parse(vm.runInContext('JSON.stringify({found,level:trialProfile.active.level+1,wave:trialProfile.active.wave,phase:trialProfile.active.phase,rank:trialProfile.attack,item:trialProfile.item,cleared:trialProfile.cleared,valid:CitadelProgress.valid(trialProfile),command:trialProfile.active.command,royal:trialProfile.active.assault?.royalVersion,result:CitadelModel.commandResult(trialProfile.active)?.text,cannon:trialProfile.active.stats.maxCannonKills})',scope));
 assert.ok(r.found&&r.valid);assert.equal(r.level,{cannon:11,flank:11,armor:12,horns:13}[scene]);assert.equal(r.cleared.length,r.level-1);assert.equal(r.phase,moment==='prepare'?'workshop':'wave');
 if(moment!=='prepare'){assert.equal(r.royal,1);if(scene==='cannon')assert.ok(r.cannon>=3);else assert.ok(r.command&&r.command.charges<=2);}
 if(moment==='result')assert.match(r.result,scene==='flank'?/金标/:scene==='armor'?/冲锋已止/:/断援|整车停工/);
 rows.push({scene,gear,moment,...r});
}
const out=new URL('../evidence/citadel-royal-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('trial-bootstrap.json',out),JSON.stringify({method:'Actual royal-trial bootstrap earns prior campaign in isolated memory. Three free gear routes and 33 prepare/battle/actual projectile-result cases. No granted stats or formal storage; no rendered or phone claim.',rows},null,2)+'\n');
console.log('Citadel royal trial: four earned scenes, three routes and real cannon/interception/ram/horn results passed.');
