import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../expedition-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],rows=[];
for(const moment of ['prepare','battle','clear','decision','result','intel','won','lost'])for(const scene of ['horns','escort','finale'])for(const formation of ['bows','mixed']){
 if(scene==='escort'&&['decision','result','intel','won','lost'].includes(moment)||scene==='horns'&&moment==='lost')continue;
 const url=new URL(`http://localhost/expedition-trial.html?scene=${scene}&formation=${formation}&w=568&moment=${moment}`),els=new Map();
 const element=()=>({style:{},replaceChildren(){},append(){}}),document={getElementById:k=>{if(!els.has(k))els.set(k,element());return els.get(k);},createTextNode:t=>t,createElement:element};
 const context=vm.createContext({URL,URLSearchParams,location:{href:url.href,search:url.search},document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start(){return {dispatch(){}};}}});
 for(const name of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${name}.js`,import.meta.url),'utf8'),context);
 vm.runInContext(source,context);
 const result=JSON.parse(vm.runInContext('JSON.stringify({phase:trialProfile.active.phase,commands:trialProfile.active.command?.charges,tactical:trialProfile.active.assault?.tacticsVersion,result:CitadelModel.commandResult(trialProfile.active)?.text,review:CitadelModel.battleReview(trialProfile.active),intel:CitadelModel.battleIntel(trialProfile.active).filter(r=>r.facts.some(f=>f.state!=="march")).length,stage:CitadelModel.cue(trialProfile.active)?.id,found,level:trialProfile.active.level+1,wave:trialProfile.active.wave,formation:trialProfile.battery,attack:trialProfile.attack,lives:trialProfile.active.lives,valid:CitadelProgress.valid(trialProfile),size:memory.size})',context));
 assert.ok(result.found&&result.valid);assert.equal(result.formation,formation);assert.ok(result.size>0);assert.equal(result.level,{horns:17,escort:19,finale:20}[scene]);if(moment==='prepare')assert.equal(result.phase,'workshop');if(moment==='clear')assert.equal(result.stage,'surge');if(['decision','result'].includes(moment)){assert.equal(result.wave,3);assert.equal(result.tactical,1);if(moment==='decision')assert.equal(result.commands,2);else assert.ok(result.result);}if(moment==='intel'){assert.equal(result.wave,3);assert.ok(result.intel>=2);}if(['won','lost'].includes(moment)){assert.equal(result.phase,moment);assert.ok(result.review?.fact);}rows.push({moment,scene,...result});
}
const out=new URL('../evidence/citadel-expedition-pace-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('trial-bootstrap.json',out),JSON.stringify({method:'Actual battle-trial bootstrap with real model and earned in-memory progression; browser DOM stub. Does not claim visible rendering, user saves, or human testing.',rows},null,2)+'\n');
console.log('Citadel expedition pace trial: three encounters and both formations prepare valid earned in-memory progress.');
