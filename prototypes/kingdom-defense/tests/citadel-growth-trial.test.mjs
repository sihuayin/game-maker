import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../growth-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],rows=[];
for(const moment of ['heads-2','evolution','breaker-2','bomb-2','frost-2','result','failure']){
 const url=new URL(`http://localhost/growth-trial.html?moment=${moment}&w=568`),els=new Map(),element=()=>({style:{},replaceChildren(){},append(){}});
 const document={getElementById:k=>{if(!els.has(k))els.set(k,element());return els.get(k);},createTextNode:t=>t,createElement:element};
 const ctx=vm.createContext({URL,URLSearchParams,location:{href:url.href,search:url.search},document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start(){return {dispatch(){}};}}});
 for(const name of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${name}.js`,import.meta.url),'utf8'),ctx);
 vm.runInContext(source,ctx);const r=JSON.parse(vm.runInContext('JSON.stringify({found,valid:CitadelProgress.valid(trialProfile),level:trialProfile.active.level+1,phase:trialProfile.active.phase,highlight:CitadelProgress.highlight(trialProfile.active),pending:trialProfile.showcases,rank:CitadelConfig.itemRank(trialProfile)})',ctx));
 assert.ok(r.found&&r.valid);if(moment==='result')assert.equal(r.highlight.title,'首次完美守城');else if(moment==='failure')assert.equal(r.phase,'lost');else assert.equal(r.pending[moment],'pending');rows.push({moment,...r});
}
const out=new URL('../evidence/citadel-growth-payoff-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('trial-bootstrap.json',out),JSON.stringify({method:'Actual growth-trial inline bootstraps with real model/earned in-memory progression, DOM stub, no player storage or human claims.',rows},null,2)+'\n');
console.log('Citadel growth trial: seven earned milestone/result/failure previews create valid isolated profiles.');
