import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {commandController,applyOrder} from './citadel-command.mjs';
export async function model(configSource,{routeVersion,encounterVersion}={}){
  const scope=vm.createContext({});
  for(const name of ['config','model','progress']){
    let source=name==='config'&&configSource?configSource:await readFile(new URL(`../../citadel/${name}.js`,import.meta.url),'utf8');
    // Historical timing comparisons retain their original road geometry.
    // Current full roads are covered by the march and natural-campaign suites.
    if(name==='config'&&routeVersion!==undefined)source=source.replace(/const routeVersion=\d+;/,`const routeVersion=${routeVersion};`);
    if(name==='config'&&encounterVersion!==undefined)source=source.replace(/const encounterVersion=\d+;/,`const encounterVersion=${encounterVersion};`);
    vm.runInContext(source,scope);
  }
  return vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope);
}
export function simulate({C,M,P},level,gear,{rank,heads=4,seed=2,strategy='hull'}={}){
  const p={...P.empty(),attack:rank,speed:rank,heads,...C.loadouts[gear]},s=M.create(level,p,'comparison',seed);
  let actions=0,exposure=0,vehicleOnlySeconds=0;const waves=[],control=commandController(M);
  for(let n=0;n<20000&&!['won','lost'].includes(s.phase);n++){
    if(s.phase==='workshop')M.begin(s,p);
    const focus=strategy==='tactical'?(s.machines.some(m=>!m.dead&&m.fire)?'cannon':s.machines.some(m=>!m.dead&&m.parts.some(p=>p.kind==='horn'&&!p.dead))?'horn':'hull'):strategy;
    if(focus!==s.focus){M.focus(s,focus);actions++;}
    if(strategy==='tactical')actions+=applyOrder(M,s,control(s));const before=s.phase;M.advance(s,.02);if(s.phase==='wave'){
      exposure+=s.enemies.length*.02;
      if(!s.queue.length&&!s.enemies.length&&s.machines.some(m=>!m.dead))vehicleOnlySeconds+=.02;
    }
    if(before==='wave'&&s.phase!=='wave')waves.push({wave:s.wave,seconds:+s.waveClock.toFixed(2),lives:s.lives});
  }
  return {level:level+1,gear,rank,heads,seed,strategy,result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),reinforcements:s.stats.reinforcements,stoneHits:s.stats.castleHits,vehicleLeaks:s.stats.vehicleLeaks,peakEnemies:s.stats.peakEnemies,maxBlastKills:s.stats.maxBlastKills,slowed:s.stats.slowed,enemySeconds:+exposure.toFixed(2),vehicleOnlySeconds:+vehicleOnlySeconds.toFixed(2),waves,actions};
}
export const comparisons=[{level:3,rank:4,heads:3},{level:6,rank:6},{level:7,rank:7},{level:9,rank:8},{level:14,rank:11}];
