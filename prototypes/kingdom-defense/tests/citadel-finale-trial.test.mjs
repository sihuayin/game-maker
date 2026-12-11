import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../finale-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],rows=[];
for(const scene of ['lesson','finale','reward','fracture'])for(const gear of ['control','swarm','siege'])for(const moment of scene==='reward'?['won']:['prepare','battle','result']){
 const url=new URL(`http://localhost/finale-trial.html?scene=${scene}&gear=${gear}&moment=${moment}&w=568`),els=new Map(),element=()=>({style:{},replaceChildren(){},append(){}}),document={getElementById:k=>{if(!els.has(k))els.set(k,element());return els.get(k);},createTextNode:t=>t,createElement:element};
 const scope=vm.createContext({URL,URLSearchParams,location:{href:url.href,search:url.search},document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start(){return {dispatch(){}};}}});for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
 try{vm.runInContext(source,scope);}catch(e){throw new Error(`${scene}/${gear}/${moment}: ${e.message}`);}
 const r=JSON.parse(vm.runInContext('JSON.stringify({found,level:trialProfile.active.level+1,wave:trialProfile.active.wave,phase:trialProfile.active.phase,rank:trialProfile.attack,item:trialProfile.item,cleared:trialProfile.cleared,valid:CitadelProgress.valid(trialProfile),command:trialProfile.active.command,siege:trialProfile.active.assault?.siegeVersion,result:CitadelModel.commandResult(trialProfile.active)?.text,dismantle:CitadelModel.dismantleNotice(trialProfile.active)?.kind,fractures:trialProfile.active.stats.fractures,iron:trialProfile.arsenal.ranks?.breaker,reward:trialProfile.active.armoryReward,limit:CitadelConfig.growthLimit(trialProfile)})',scope));
 assert.ok(r.found&&r.valid);assert.equal(r.level,{lesson:14,finale:15,reward:15,fracture:16}[scene]);assert.equal(r.phase,moment==='prepare'?'workshop':moment==='won'?'won':'wave');
 if(scene==='reward'){assert.equal(r.iron,2);assert.equal(r.limit,18);assert.ok(r.reward.some(x=>x.item==='breaker'));}
 if(moment==='result')assert.ok(scene==='lesson'?r.dismantle==='cannon':scene==='fracture'?r.fractures>0:/废炮|整车停工/.test(r.result));
 if(scene==='fracture'&&moment!=='prepare')assert.ok(r.fractures>0);
 rows.push({scene,gear,moment,...r});
}
const out=new URL('../evidence/citadel-finale-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('trial-bootstrap.json',out),JSON.stringify({method:'Actual finale-trial bootstrap, earned previous maps in isolated memory; thirty prepare/battle/result/won cases. No granted stats, formal storage, rendering or phone claim.',rows},null,2)+'\n');
console.log('Citadel finale trial: siege lesson, dual guns, earned chapter reward and real ironII fracture passed.');
