// Both legacy ID lists and configured groups produce the same timed spawn queue.
function createWaveSchedule(wave, level) {
  if (Array.isArray(wave)) {
    return { reward: level.waveReward, queue: wave.map(id => ({ id, delay: level.spawnInterval })) };
  }
  if (wave.spawns) {
    const spawns=wave.spawns.map((entry,index)=>({...entry,index})).sort((a,b)=>a.at-b.at || a.index-b.index);
    return {reward:wave.reward,initialDelay:spawns[0]?.at??0,queue:spawns.map((entry,index)=>({
      id:entry.enemy,...(entry.route===undefined?{}:{route:entry.route}),delay:index+1<spawns.length?spawns[index+1].at-entry.at:0
    }))};
  }
  return {
    reward: wave.reward,
    queue: wave.groups.flatMap((group, index) => Array.from({ length: group.count }, (_, i) => ({
      id: group.enemy,
      ...(group.route === undefined ? {} : { route: group.route }),
      delay: i === group.count - 1 && index < wave.groups.length - 1 ? group.after : group.interval
    })))
  };
}

function advanceWaveSchedule(state, dt, spawn) {
  state.clock -= dt;
  while (state.queue.length && state.clock <= 0) {
    const entry = state.queue.shift();
    spawn(entry.id, entry.route);
    state.clock += entry.delay;
  }
}

// Missing countdown settings preserve the legacy manual-start behavior.
function waveCountdown(level, wave) {
  const setting = level.countdown;
  if (!setting || !setting.enabled) return null;
  return wave === 0 ? setting.firstWaveSeconds : setting.betweenWavesSeconds;
}

function advanceWaveCountdown(state, elapsed) {
  if (state.phase !== 'build' || state.done || state.countdown === null) return false;
  state.countdown = Math.max(0, state.countdown - Math.max(0, elapsed));
  return state.countdown <= 0;
}

// Enemy rewards are awarded once per kill and rounded to whole coins.
function enemyKillReward(enemy, level) {
  return Math.round(enemy.reward * (level.killRewardMultiplier ?? 1));
}
