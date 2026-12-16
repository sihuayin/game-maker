// Deterministic exploratory runs; these observe mechanics, not player enjoyment.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const path=new URL('../kingdom-salvage-loop-prototype.html',import.meta.url),html=await readFile(path,'utf8'),source=html.match(/<script id="assembly-model">([\s\S]*?)<\/script>/)[1];
const world=vm.createContext({structuredClone});new vm.Script(html.match(/<script id="assembly-view">([\s\S]*?)<\/script>/)[1]);vm.runInContext(source+';this.M=AssemblyModel',world);const M=world.M;
const hash=x=>createHash('sha256').update(x).digest('hex');
function drive(s,build,priority='hull',finalPriority='ammo'){
 const [barrel,core]=build.split('-');let steps=0;
 while(!['won','lost'].includes(s.phase)&&steps++<15000){
  if(s.phase==='intro'){M.begin(s);M.start(s);}
  if(s.phase==='choose-barrel')M.equip(s,barrel);
  if(s.phase==='choose-core')M.equip(s,core);
  if(s.phase==='choose-evolution')M.evolve(s);
  if(s.phase==='wave')M.prioritize(s,s.wave===4?finalPriority:priority);
  M.advance(s,.02);
 }
 return {build,priority,finalPriority,steps,phase:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),stats:s.stats,loot:s.loot,results:s.results,events:s.events};
}
const out={format:'kingdom-salvage-loop-probe/1',date:'2026-12-09',sourceSha256:hash(html),modelSha256:hash(source),method:'0.02-second deterministic stepping, 4 legal builds × 2 opening priorities × 2 final priorities. UI transition time advances separately from combat clock. No inference of player fun, retention, ad conversion or real-device performance.',runs:[]};
for(const b of ['pierce-return','fan-split','pierce-split','fan-return'])for(const p of ['hull','pods'])for(const f of ['hull','ammo'])out.runs.push(drive(M.loop(),b,p,f));
// Legal state checks and demonstration isolation.
const b=M.loop();out.boundaries={equipBeforeVictory:M.equip(b,'pierce'),evolveBeforeReward:M.evolve(b)};M.begin(b);M.start(b);while(b.phase==='wave')M.advance(b,.02);out.boundaries.afterFirstFight={phase:b.phase,pending:b.pendingLoot};while(b.phase==='recover')M.advance(b,.02);out.boundaries.choicePhase=b.phase;out.boundaries.firstChoice=M.equip(b,'fan');out.boundaries.doubleChoice=M.equip(b,'pierce');while(b.phase==='installing')M.advance(b,.02);out.boundaries.afterInstall={phase:b.phase,wave:b.wave,barrel:b.barrel,loot:b.loot};
const quiet=M.loop();quiet.wave=3;quiet.barrel='fan';quiet.core='split';quiet.evolved=true;quiet.phase='ready';M.start(quiet);quiet.queue=[];quiet.boss.fireEvery=0;for(const p of quiet.boss.parts)if(p.kind==='pod')p.spawnIn=999;M.prioritize(quiet,'ammo');for(let i=0;i<800&&quiet.phase==='wave';i++)M.advance(quiet,.02);out.chain={stats:quiet.stats,events:quiet.events.filter(e=>['powder-ignited','powder-explosion','part-destroyed','machine-defeated'].includes(e.kind)),parts:quiet.boss.parts};
out.preview=M.demo('fan');for(let i=0;i<100;i++)M.advance(out.preview,.02);out.preview={mode:out.preview.mode,powderParts:out.preview.boss.parts.filter(p=>p.kind==='ammo').length,summoned:out.preview.stats.summoned};
const repeat=M.loopFinal('pierce-return');out.repeat={mode:repeat.mode,wave:repeat.wave,ammo:repeat.boss.parts.filter(p=>p.kind==='ammo').length,loot:repeat.loot.length};
const off=M.loopFinal('fan-split','ammo');off.queue=[];off.boss.fireEvery=0;for(const p of off.boss.parts)if(p.kind==='pod')p.spawnIn=999;const distant=off.boss.parts.find(p=>p.kind==='pod');distant.x=100;distant.y=20;for(let i=0;i<400&&off.stats.chainExplosions<2;i++)M.advance(off,.02);out.blastDistance={distantHp:distant.hp,maxHp:distant.maxHp,unaffected:distant.hp===distant.maxHp,explosions:off.stats.chainExplosions};
out.summary={wins:out.runs.filter(r=>r.phase==='won').length,losses:out.runs.filter(r=>r.phase==='lost').length,unfinished:out.runs.filter(r=>!['won','lost'].includes(r.phase)).length,allRewardsEarnedFromMachines:out.runs.every(r=>r.loot.every(l=>r.events.some(e=>e.kind==='machine-defeated'&&e.wave===l.wave)&&r.events.some(e=>e.kind==='loot-earned'&&e.machineId===l.machineId))),allInstalledExactlyThree:out.runs.filter(r=>r.phase==='won').every(r=>r.loot.length===3),ammoRuns:out.runs.filter(r=>r.finalPriority==='ammo').map(r=>({build:r.build,priority:r.priority,phase:r.phase,lives:r.lives,explosions:r.stats.chainExplosions,blastDamage:r.stats.blastDamage,final:r.results.at(-1)?.seconds})),chainIgnitedByBlast:out.chain.events.some(e=>e.kind==='powder-ignited'&&e.by==='blast')};
await writeFile(new URL('../evidence/kingdom-salvage-loop-probe-2026-12-09.json',import.meta.url),JSON.stringify(out,null,2));console.log(JSON.stringify(out.summary,null,2));
