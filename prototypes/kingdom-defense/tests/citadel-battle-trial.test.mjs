import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../battle-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],rows=[];
for(const scene of ['crowd','shield','siege'])for(const formation of ['bows','mixed']){
 const url=new URL(`http://localhost/battle-trial.html?scene=${scene}&formation=${formation}&w=568`),els=new Map();
 const element=()=>({style:{},replaceChildren(){},append(){}}),document={getElementById:k=>{if(!els.has(k))els.set(k,element());return els.get(k);},createTextNode:t=>t,createElement:element};
 const context=vm.createContext({URL,URLSearchParams,location:{href:url.href,search:url.search},document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start(){return {dispatch(){}};}}});
 for(const name of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${name}.js`,import.meta.url),'utf8'),context);
 vm.runInContext(source,context);
 const result=JSON.parse(vm.runInContext('JSON.stringify({found,level:trialProfile.active.level+1,wave:trialProfile.active.wave,formation:trialProfile.battery,attack:trialProfile.attack,lives:trialProfile.active.lives,valid:CitadelProgress.valid(trialProfile),size:memory.size})',context));
 assert.ok(result.found&&result.valid);assert.equal(result.formation,formation);assert.ok(result.size>0);assert.equal(result.level,{crowd:9,shield:7,siege:15}[scene]);rows.push({scene,...result});
}
const out=new URL('../evidence/citadel-battle-feedback-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('trial-bootstrap.json',out),JSON.stringify({method:'Actual battle-trial bootstrap with real model and earned in-memory progression; browser DOM stub. Does not claim visible rendering, user saves, or human testing.',rows},null,2)+'\n');
console.log('Citadel battle trial: three encounters and both formations prepare valid earned in-memory progress.');
