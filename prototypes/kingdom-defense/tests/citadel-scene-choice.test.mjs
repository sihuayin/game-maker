import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),rows=[];
// Three representative current encounters, identical attributes and seeds
// within each scene. No extra enemies, stats, grants or reward assumptions.
for(const [scene,level,rank]of [['crowd',8,8],['shield',6,6],['siege',14,11]])for(const gear of ['siege','swarm','control'])for(const formation of ['bows','mixed'])for(const seed of [1,2,3,4])for(const focus of (scene==='siege'?['hull','horn','cannon']:['hull'])){
 const p={...P.empty(),attack:rank,speed:rank,heads:4,...C.loadouts[gear],battery:formation},s=M.create(level,p,'scene',seed);let exposure=0,tail=0;
 for(let i=0;i<15000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){M.begin(s,p);M.focus(s,focus);}M.advance(s,.02);
  if(s.phase==='wave'){exposure+=s.enemies.filter(e=>M.withinRange(s,e)).length*.02;if(!s.queue.length&&!s.enemies.length&&s.machines.some(m=>!m.dead))tail+=.02;}
 }
 assert.ok(['won','lost'].includes(s.phase));
 rows.push({scene,level:level+1,rank,gear,formation,seed,focus,result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),exposure:+exposure.toFixed(2),tail:+tail.toFixed(2),reinforcements:s.stats.reinforcements,stoneHits:s.stats.castleHits,peak:s.stats.peakEnemies,blast:s.stats.maxBlastKills,cannon:s.stats.maxCannonKills??0});
}
const mean=(scene,gear,focus,key,formation)=>{const group=rows.filter(r=>r.scene===scene&&r.gear===gear&&r.focus===focus&&(!formation||r.formation===formation));return group.reduce((n,r)=>n+r[key],0)/group.length;};
for(const formation of ['bows','mixed']){
 assert.ok(mean('crowd','swarm','hull','exposure',formation)<mean('crowd','siege','hull','exposure',formation)*.7,'crowd gear removes actual in-range infantry pressure');
 assert.ok(rows.some(r=>r.scene==='shield'&&r.gear==='swarm'&&r.formation===formation&&r.result==='lost')||mean('shield','siege','hull','seconds',formation)+5<mean('shield','swarm','hull','seconds',formation),'iron breaks through sooner, or survives where unattended crowd gear fails');
 assert.ok(mean('shield','siege','hull','lives',formation)>mean('shield','swarm','hull','lives',formation),'equipment weakness has a visible castle cost');
 assert.ok(rows.some(r=>r.scene==='siege'&&r.formation===formation&&r.focus==='cannon'&&r.result==='won'&&rows.some(a=>a.scene==='siege'&&a.formation===formation&&a.gear===r.gear&&a.seed===r.seed&&a.focus==='hull'&&(a.result==='lost'||r.stoneHits<a.stoneHits))),'persistent artillery targeting has a successful lower-damage path; every preset need not benefit from the same fixed target');
 assert.ok(mean('siege','control','horn','reinforcements',formation)<mean('siege','control','hull','reinforcements',formation),'horn focus reduces actual reinforcements');
}
const summary=[];for(const scene of ['crowd','shield','siege'])for(const gear of ['siege','swarm','control'])for(const focus of (scene==='siege'?['hull','horn','cannon']:['hull']))summary.push({scene,gear,focus,...Object.fromEntries(['lives','seconds','exposure','reinforcements','stoneHits','blast','cannon'].map(k=>[k,+mean(scene,gear,focus,k).toFixed(2)]))});
assert.ok(mean('siege','control','cannon','seconds')>mean('siege','control','hull','seconds'),'safer disable trades against total cleanup time');
const out=new URL('../evidence/citadel-battle-feedback-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('scene-choice.json',out),JSON.stringify({method:'120 current full-road same-growth real-model trials: 3 representative maps, 3 gear presets, 2 formations, 4 seeds; chapter-end 3 focus policies. No rocket stock/ad/random-key requirement. Not human fun or win rates.',summary,rows},null,2)+'\n');
console.log('Citadel scene choice: 120 same-growth trials show crowd clearing, shield breakthrough and artillery/horn tradeoffs; authored losses retained.');
