import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),rows=[];
const random=seed=>{let x=seed;x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0;};
const seedFor=id=>Array.from({length:2000},(_,i)=>i+1).find(s=>random(s)%100<35&&['frost','bomb','breaker'][(random(s)>>>8)%3]===id);
for(const item of ['frost','bomb','breaker']){
 const seed=seedFor(item),mem=new Map();let refuse=false;
 const storage={getItem:k=>mem.get(k)??null,setItem(k,v){if(refuse)throw Error('full');mem.set(k,v);}};let store=P.create(storage,()=>seed),p=store.load();p=store.launch(0);let s=p.active;M.begin(s,p);p=store.save(s);s=p.active;
 for(let i=0;i<4000&&s.phase!=='recovery';i++)M.advance(s,.02);assert.equal(s.phase,'recovery');
 const before=copy(store.value()),raw=mem.get(P.key);refuse=true;assert.throws(()=>store.save(s),/保存失败/);refuse=false;assert.deepEqual(copy(store.value()),before);assert.equal(mem.get(P.key),raw);
 p=store.save(s);s=p.active;assert.equal(s.lootReward.item,item);assert.equal(s.lootReward.duplicate,item==='frost');assert.equal(s.lootReward.materials,item==='frost'?15:0);assert.ok(P.valid(p));
 const worth={rng:p.arsenal.rng,materials:p.materials,attack:p.attack,speed:p.speed,heads:p.heads,loot:copy(s.lootReward)},notice=P.lootNotice(s,p),snapshot=copy(p);
 assert.match(notice.progress,/下次.*工料\d+\/\d+/);assert.deepEqual(copy(p),snapshot,'notices never spend or advance random state');
 p=store.save(s);assert.deepEqual({rng:p.arsenal.rng,materials:p.materials,attack:p.attack,speed:p.speed,heads:p.heads,loot:copy(p.active.lootReward)},worth,'resaving cannot pay or roll twice');
 store=P.create(storage,()=>seed);p=store.load();assert.deepEqual(copy(P.lootNotice(p.active,p)),copy(notice));
 const live=M.restore(copy(p.active));for(let i=0;i<100;i++)M.advance(live,.02);assert.equal(live.phase,'workshop');M.begin(live,p);assert.equal(live.lootReward,undefined);assert.equal(P.lootNotice(live,p),null);
 for(const change of [r=>r.materials=16,r=>r.item='unknown',r=>r.wave=2,r=>r.duplicate='true',r=>r.extra=1]){const bad=copy(s);change(bad.lootReward);assert.equal(M.valid(bad),false);}
 rows.push({seed,item,notice,...worth});
}
const old=M.create(0,P.empty(),'old-no-loot');old.phase='workshop';assert.equal(P.lootNotice(old,P.empty()),null,'old rewards are never reconstructed from a journal');
const out=new URL('../evidence/citadel-bridge-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('loot-feedback.json',out),JSON.stringify({method:'Three actually won first waves from deterministic new-profile seeds, including a duplicate and two new items; no fabricated reward. Atomic failure/retry, idempotent settlement, cold restore, read-only notices and legacy absence.',rows},null,2)+'\n');
console.log('Citadel loot feedback: real rewards, saved duplicate conversion, actual growth progress, atomic retry and no rerolls passed.');
