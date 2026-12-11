import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),runs=[];
for(const seed of [2,549,1997]){
  const memory=new Map(),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>seed);let p=store.load(),unlocked=false,lesson=null;
  for(let level=0;level<8&&!lesson;level++){
    p=store.launch(level);let s=p.active;
    for(let n=0;n<22000&&!lesson&&s.phase!=='won';n++){
      if(s.phase==='workshop'){
        for(const slot of ['weapon','core','item'])if(p.unlocks.includes(C.loadouts.swarm[slot])){p=store.equip(s,slot,C.loadouts.swarm[slot]).profile;s=p.active;}
        if(p.cannonLesson==='pending'){
          unlocked=true;const normal=C.encounter(level,s.wave+1,s.seed),count=normal.queue.length,hp=normal.queue.reduce((n,q)=>n+q.hp,0),vehicles=normal.queue.filter(q=>q.kind==='vehicle');
          const before=copy(s);M.begin(s,p);assert.ok(s.cannonLesson);assert.equal(s.queue.length,count);assert.equal(s.queue.reduce((n,q)=>n+q.hp,0),hp);
          assert.deepEqual(copy(s.queue.filter(q=>q.kind==='vehicle')),copy(vehicles.map(q=>({...q,d:0}))),'showcase never moves or weakens vehicles');
          assert.ok(s.queue.every(q=>q.d===0),'every unit starts at the real distant flag');
          const signature=q=>JSON.stringify([q.kind??'troop',q.type,q.hp,q.armor,q.elite??false]);
          assert.deepEqual(s.queue.map(signature).sort(),normal.queue.map(signature).sort(),'same troop species, armor, health, elites and budget');
          const restored=M.restore(copy(s));for(let i=0;i<300;i++){M.advance(s,.02);M.advance(restored,.02);}assert.deepEqual(copy(s),copy(restored));
          p=store.save(s);assert.equal(p.cannonLesson,'done');
          const wave=s.wave;while(s.phase!=='workshop'&&s.phase!=='won'&&s.phase!=='lost'){M.advance(s,.02);if(s.phase==='recovery')p=store.save(s);}
          p=store.save(s);assert.ok(['workshop','won'].includes(s.phase));
          lesson={seed,level:level+1,wave,count:s.cannonLesson.count,allUnits:count,peakKills:s.stats.maxCannonKills??0};assert.ok(lesson.peakKills>=3,'first-cannon wave earns real clustered kills with the selected loadout');
          const ended=s.phase==='won';if(ended)p=store.launch(level+1);s=p.active;M.begin(s,p);assert.equal(s.cannonLesson,undefined,'next wave is ordinary once the showcase was consumed');assert.equal(s.wave,ended?1:wave+1);assert.notDeepEqual(copy(before.queue),copy(s.queue));break;
        }
        M.begin(s,p);
      }
      const phase=s.phase;M.advance(s,.02);if(phase!==s.phase){p=store.save(s);s=p.active;}
      assert.notEqual(s.phase,'lost');
    }
  }
  assert.ok(unlocked&&lesson);runs.push(lesson);
}
const malformed=M.create(0,P.empty(),'bad');malformed.cannonLesson={lane:'invalid',count:5};assert.equal(M.valid(malformed),false);
const out=new URL('../evidence/citadel-battery-completion-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('first-cannon-lesson.json',out),JSON.stringify({method:'Earned fresh profiles, same actual enemy budget and full normal-speed roads; not human play',runs,checks:['natural unlock follows rewards','single-use lesson flag is saved with actual begin','same count, health, armor, elites and vehicles','every unit starts at d=0','exact cold continuation','ordinary next wave after lesson']},null,2)+'\n');
console.log('Citadel first cannon lesson: natural unlock, unchanged enemy budgets, real marching, one-time settlement and exact continuation passed.');
