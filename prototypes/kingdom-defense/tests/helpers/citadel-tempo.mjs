// Measure combat-time intervals directly from the deterministic model.
// These are comparison metrics, never human attention or phone timings.
export function timeline({C,M,P},level,gear,{rank,seed=2,focus='hull'}={}){
  const p={...P.empty(),attack:rank,speed:rank,heads:4,...C.loadouts[gear]},s=M.create(level,p,'tempo-compare',seed),waves=[];
  let wave;
  for(let n=0;n<18000&&!['won','lost'].includes(s.phase);n++){
    if(s.phase==='workshop'){M.begin(s,p);M.focus(s,focus);wave={wave:s.wave,firstShot:null,idle:0,quiet:0,tail:0,maxIdle:0,idleStart:null,lastKill:0};}
    const before=s.phase,shots=s.stats.shots,kills=s.stats.kills;M.advance(s,.02);
    if(before==='wave'){
      if(s.stats.shots>shots)wave.firstShot??=+s.waveClock.toFixed(2);
      if(s.stats.kills>kills)wave.lastKill=+s.waveClock.toFixed(2);
      const idle=!s.enemies.length&&!s.machines.some(m=>!m.dead)&&!!s.queue.length;
      if(idle){wave.idle+=.02;wave.idleStart??=s.waveClock;}else if(wave.idleStart!==null){wave.maxIdle=Math.max(wave.maxIdle,s.waveClock-wave.idleStart);wave.idleStart=null;}
      if(s.stats.shots===shots&&!M.threats(s).length)wave.quiet+=.02;
      if(!s.queue.length&&!s.enemies.length&&s.machines.some(m=>!m.dead))wave.tail+=.02;
      if(s.phase!==before){for(const k of ['idle','quiet','tail','maxIdle'])wave[k]=+wave[k].toFixed(2);wave.seconds=+s.waveClock.toFixed(2);wave.lives=s.lives;waves.push(wave);}
    }
  }
  return {level:level+1,rank,gear,seed,focus,result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),reinforcements:s.stats.reinforcements,stoneHits:s.stats.castleHits,peakEnemies:s.stats.peakEnemies,maxBlastKills:s.stats.maxBlastKills,waves};
}
