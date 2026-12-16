import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),p={...P.empty(),attack:7,speed:6,heads:4,weapon:'pierce',core:'split',item:'none',battery:'bows'};
function scene(level=6){const s=M.create(level,p,'payoff',2);M.begin(s,p);s.phase='wave';s.queue=[{at:999,lane:s.lanes[0],hp:1}];s.cooldown=999;s.guardCooldown=999;return s;}
for(const [level,part]of [[6,'shield'],[9,'horn'],[14,'cannon']]){
 const s=scene(level),lane=s.lanes[0],q=C.encounter(level,1,2).queue.find(q=>q.kind==='vehicle'&&(part==='shield'?q.rush:part==='horn'?q.horn:q.fire));
 const m=M.makeMachine(s,{...q,lane,d:C.entryDistance(M.route(s,lane),220),shield:part==='shield'?120:0,horn:part==='horn'?120:0,cannonHp:120});m.speed=0;
 M.advance(s,.02);M.focus(s,part==='shield'?'hull':part);assert.ok(M.selectLane(s,lane));s.cooldown=0;
 let result;for(let i=0;i<180&&!result;i++){M.advance(s,.02);result=M.commandResult(s);}
 assert.ok(result,`${part}: real projectiles produce a command result`);assert.equal(result.part,part);assert.equal(result.order,1);
 assert.match(result.text,part==='shield'?/冲锋已止/:part==='horn'?/停止出兵/:/停止投石/);assert.ok(s.stats.commandParts>0);
 const nextWave=copy(s);nextWave.wave++;assert.equal(M.commandResult(nextWave),null,'the previous wave result is never repeated at the next opening');
 const frozen=copy(s);M.commandResult(s);M.commandCoverage(s);assert.deepEqual(copy(s),frozen);
 const a=M.restore(copy(s)),b=M.restore(copy(s));for(let i=0;i<30;i++){M.advance(a,.02);M.advance(b,.02);}assert.deepEqual(copy(a),copy(b));
 const plain=scene(level),car=M.makeMachine(plain,{...q,lane,d:C.entryDistance(M.route(plain,lane),220),shield:part==='shield'?120:0,horn:part==='horn'?120:0,cannonHp:120});M.advance(plain,.02);M.selectLane(plain,lane);M.damage(plain,car.parts.find(p=>p.kind===part),1e5,{kind:'main',shot:1});assert.equal(M.commandResult(plain),null,'an unrelated untagged shot is never credited to the order');
}
const coverage=scene();for(const lane of coverage.lanes)M.spawn(coverage,{lane,d:M.route(coverage,lane).length-200,hp:100000});M.selectLane(coverage,'north');M.advance(coverage,.02);
const facts=M.commandCoverage(coverage);assert.equal(facts.find(r=>r.focused).heads,3);assert.equal(facts.filter(r=>!r.focused).reduce((n,r)=>n+r.heads,0),1);assert.ok(facts.some(r=>!r.focused&&r.heads===0));
// Exact previous refit release snapshots, including every v1 card. New runs use
// v2, while saved choices and same-encounter retries keep their original rules.
const ctx=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`1abcb6fa:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),ctx);const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',ctx),legacy=[];
for(const id of Object.keys(C.refits)){
 let seed=1;while(!C.refitOffer(9,seed).includes(id))seed++;
 const profile={...p,...C.loadouts.control},a=old.M.create(9,profile,'old-card',seed);a.wave=1;old.M.chooseRefit(a,id);old.M.begin(a,profile);for(let i=0;i<900;i++)old.M.advance(a,.02);const b=M.restore(copy(a));assert.equal(b.refit.version,1);
 for(let i=0;i<700;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}
 a.phase='lost';a.lives=0;const record={...P.empty(),...profile,unlocked:9,active:copy(a),unlocks:['base','none','pierce','return','frost']},mem=new Map([[P.key,JSON.stringify(record)]]),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)});store.load();const retry=store.retry(record.active);assert.equal(retry.active.refit.version,1);assert.deepEqual(copy(retry.active.refit.offer),copy(a.refit.offer));assert.equal(retry.active.refit.selected,null);legacy.push({id,frames:700,exact:true});
}
// Stronger slow changes actual travelled distance, not only a longer timer.
for(const id of ['chill','resin']){
 let seed=1;while(!C.refitOffer(6,seed).includes(id))seed++;
 const s=M.create(6,p,'slow',seed);s.wave=1;M.chooseRefit(s,id);M.begin(s,p);s.phase='wave';s.queue=[{at:999,lane:'north',hp:1}];s.cooldown=999;s.guardCooldown=999;
 M.spawn(s,{lane:'north',d:M.route(s,'north').length-220,hp:100000});const e=s.enemies[0];M.damage(s,e,100,{kind:'main',shot:1});const d=e.d;for(let i=0;i<25;i++)M.advance(s,.02);assert.ok(Math.abs(e.d-d-e.speed*C.refits[id].slowFactor*.5)<1e-6);e.slow=.01;M.advance(s,.02);assert.equal(e.slowFactor,undefined,'expired slow leaves no hidden movement multiplier');
}
const out=new URL('../evidence/citadel-value-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('command-payoff.json',out),JSON.stringify({method:'Real fired projectiles/physical vehicle parts, factual coverage, stronger slow movement and exact previous six v1 card continuations; no human or device claims.',legacy},null,2)+'\n');
console.log('Citadel command payoff: factual orders/results/remaining mounts, slow movement and six exact v1 refit continuations passed.');
