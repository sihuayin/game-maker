import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../finale-trial.html',import.meta.url),'utf8'),source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],rows=[];
const cases=['lesson','finale','reward','fracture'].flatMap(scene=>['control','swarm','siege'].flatMap(gear=>(scene==='reward'?['won']:['prepare','battle','result']).map(moment=>({scene,gear,moment,field:false}))));
cases.push(
 {scene:'flanks',gear:'swarm',moment:'battle',field:true},
 {scene:'armor',gear:'control',moment:'battle',field:true},
 {scene:'armor',gear:'siege',moment:'battle',field:true},
 {scene:'armor',gear:'control',moment:'prepare',field:true},
 {scene:'armor',gear:'siege',moment:'prepare',field:true},
 {scene:'lesson',gear:'control',moment:'battle',field:true},
 {scene:'finale',gear:'control',moment:'battle',field:true},
 {scene:'reward',gear:'siege',moment:'won',field:true},
 {scene:'fracture',gear:'siege',moment:'battle',field:true},
);
for(const {scene,gear,moment,field} of cases){
 const url=new URL(`http://localhost/finale-trial.html?scene=${scene}&gear=${gear}&moment=${moment}&w=568${field?'&field=1':''}`),els=new Map(),element=()=>({style:{},replaceChildren(){},append(){}}),document={getElementById:k=>{if(!els.has(k))els.set(k,element());return els.get(k);},createTextNode:t=>t,createElement:element};
 const scope=vm.createContext({URL,URLSearchParams,location:{href:url.href,search:url.search},document,window:{},Image:class{},requestAnimationFrame(){},innerWidth:568,innerHeight:320,CitadelApp:{start(){return {dispatch(){}};}}});for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
 try{vm.runInContext(source,scope);}catch(e){throw new Error(`${scene}/${gear}/${moment}: ${e.message}`);}
 const r=JSON.parse(vm.runInContext('JSON.stringify({found,level:trialProfile.active.level+1,wave:trialProfile.active.wave,phase:trialProfile.active.phase,rank:trialProfile.attack,item:trialProfile.item,cleared:trialProfile.cleared,valid:CitadelProgress.valid(trialProfile),command:trialProfile.active.command,siege:trialProfile.active.assault?.siegeVersion,result:CitadelModel.commandResult(trialProfile.active)?.text,dismantle:CitadelModel.dismantleNotice(trialProfile.active)?.kind,fractures:trialProfile.active.stats.fractures,iron:trialProfile.arsenal.ranks?.breaker,reward:trialProfile.active.armoryReward,limit:CitadelConfig.growthLimit(trialProfile)})',scope));
 assert.ok(r.found&&r.valid);assert.equal(r.level,{flanks:11,armor:12,lesson:14,finale:15,reward:15,fracture:16}[scene]);assert.equal(r.phase,moment==='prepare'?'workshop':moment==='won'?'won':'wave');
 assert.equal(vm.runInContext('!!trialProfile.fieldRecords',scope),field);
 if(scene==='flanks'){
  assert.equal(r.item,'bomb');
  assert.equal(vm.runInContext('trialProfile.active.assault.fieldFlanks',scope),1);
 }
 if(scene==='armor'){
  assert.equal(r.item,gear==='siege'?'breaker':'splinter');
  r.start=JSON.parse(vm.runInContext('JSON.stringify({seed:trialProfile.active.seed,lives:trialProfile.active.lives,heads:trialProfile.heads,speed:trialProfile.speed,materials:trialProfile.materials})',scope));
 }
 if(scene==='finale'&&field)assert.equal(vm.runInContext('trialProfile.active.assault.fieldBatteries',scope),1);
 if(scene==='reward'){assert.equal(r.iron,2);assert.equal(r.limit,18);assert.ok(r.reward.some(x=>x.item==='breaker'));}
 if(moment==='result')assert.ok(scene==='lesson'?r.dismantle==='cannon':scene==='fracture'?r.fractures>0:/废炮|整车停工/.test(r.result));
 if(scene==='fracture'&&moment!=='prepare')assert.ok(r.fractures>0);
 rows.push({scene,gear,moment,field,...r});
}
const armor=rows.filter(r=>r.scene==='armor'&&r.moment==='prepare');
assert.deepEqual([armor[0].rank,armor[0].start],[armor[1].rank,armor[1].start]);
const out=new URL('../evidence/citadel-finale-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('trial-bootstrap.json',out),JSON.stringify({method:'Actual finale-trial bootstrap, earned previous maps in isolated memory. No granted stats, formal storage, rendering or phone claim.',rows},null,2)+'\n');
console.log('Citadel finale trial: siege lesson, dual guns, earned chapter reward and real ironII fracture passed.');
