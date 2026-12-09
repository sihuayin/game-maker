// Read-only exploration of the independent prototype's real projectile model.
// Prints observations, not a gameplay acceptance verdict or a player study.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const path=new URL('../weapon-assembly-prototype.html',import.meta.url);
const html=await readFile(path,'utf8');
const source=html.match(/<script id="assembly-model">([\s\S]*?)<\/script>/)[1];
new vm.Script(source);
new vm.Script(html.match(/<script id="assembly-view">([\s\S]*?)<\/script>/)[1]);
const world=vm.createContext({structuredClone});
vm.runInContext(source+';this.model=AssemblyModel;',world);
const M=world.model;
const builds=['base','pierce-none','fan-none','pierce-return','pierce-split','fan-return','fan-split',
 'pierce-return-evolved','pierce-split-evolved','fan-return-evolved','fan-split-evolved'];
const result={format:'weapon-assembly-model-probe/2',date:'2026-12-09',
 source:'prototypes/kingdom-defense/weapon-assembly-prototype.html',
 sourceSha256:createHash('sha256').update(html).digest('hex'),
 method:'Fixed 0.02s steps, deterministic waves and projectile collisions. No simulated UI time, human enjoyment, advertising, or device-performance inference.',
 range:[],campaign:[],evolutionComparison:[],boundaries:{},withoutAssembly:null};

function runWave(s){let steps=0;while(s.phase==='wave'&&steps++<8000)M.advance(s,.02);return steps;}
for(const mount of ['front','flank'])for(const formation of ['line','spread','mixed','final'])for(const build of builds){
 const s=M.range(build,formation,mount);
 const inputSha256=createHash('sha256').update(JSON.stringify({formation,mount,queue:s.queue})).digest('hex');
 const steps=runWave(s);
 result.range.push({mount,formation,build,inputSha256,steps,phase:s.phase,seconds:+s.clock.toFixed(3),stats:s.stats});
}
for(const mount of ['front','flank'])for(const barrel of ['pierce','fan'])for(const core of ['return','split']){
 const s=M.create({mount});
 for(let wave=0;wave<4&&s.phase!=='lost';wave++){
  if(wave===1)M.equip(s,barrel);
  if(wave===2)M.equip(s,core);
  if(wave===3)M.evolve(s);
  M.start(s);runWave(s);
 }
 result.campaign.push({mount,barrel,core,phase:s.phase,lives:s.lives,seconds:+s.clock.toFixed(3),stats:s.stats,waves:s.results,actions:s.events});
}
// A counterfactual for growth: replay the same campaign without either part.
// Bypasses the mandatory choice screen only in this in-memory simulation.
{
 const s=M.create();
 for(let wave=0;wave<4&&s.phase!=='lost';wave++){
  if(s.phase.startsWith('choose-'))s.phase='ready';
  M.start(s);runWave(s);
 }
 result.withoutAssembly={phase:s.phase,lives:s.lives,seconds:+s.clock.toFixed(3),stats:s.stats,waves:s.results};
}
for(const mount of ['front','flank'])for(const barrel of ['pierce','fan'])for(const core of ['return','split']){
 const rows=result.range.filter(r=>r.mount===mount&&r.formation==='final'&&[`${barrel}-${core}`,`${barrel}-${core}-evolved`].includes(r.build));
 result.evolutionComparison.push({mount,barrel,core,sameInput:rows[0].inputSha256===rows[1].inputSha256,
  runs:rows.map(({build,seconds,stats})=>({build,seconds,kills:stats.kills,leaks:stats.leaks,maxShotKills:stats.maxShotKills,firstHit:stats.firstHit,returnHits:stats.returnHits,fragmentHits:stats.fragmentHits}))});
}
{
 const s=M.create();result.boundaries.evolveWithoutParts=M.evolve(s);
 const r=M.replay();result.boundaries.replayBarrel=M.equip(r,'pierce');result.boundaries.replayAfterBarrel=r.phase;
 result.boundaries.replayCore=M.equip(r,'return');result.boundaries.replayAfterCore=r.phase;
 result.boundaries.evolve=M.evolve(r);result.boundaries.doubleEvolve=M.evolve(r);
 M.start(r);const benchmark=M.range('pierce-return-evolved','final');
 result.boundaries.replayStartsFinal=r.wave===4;
 result.boundaries.replayHasIdenticalFinal=JSON.stringify(r.queue)===JSON.stringify(benchmark.queue);
}
console.log(JSON.stringify(result,null,2));
