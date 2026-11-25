// Orchestrates wave state; scheduling and countdown functions remain independent of the UI.
function beginDefenseWave(state) {
  if (!state || state.phase !== 'build' || state.done || state.paused) return false;
  const wave = state.levelConfig.waves[state.wave];
  const schedule = createWaveSchedule(wave, state.levelConfig);
  if (state.routeGate) {
    state.routeGate.route = wave.gateRoute;
    state.routeGate.used = false;
  }
  state.countdown = null;
  state.wave++;
  state.phase = 'wave';
  state.waveReward = schedule.reward;
  state.waveStartLives = state.lives;
  state.queue = schedule.queue;
  state.clock = schedule.initialDelay ?? 0;
  return true;
}

// Call after removing defeated enemies. An empty queue alone does not end a wave.
function settleDefenseWave(state) {
  if (!state || state.done || state.paused || state.phase !== 'wave' || state.queue.length || state.enemies.length) return null;
  const baseReward = state.waveReward;
  const bonus = state.lives === state.waveStartLives ? (state.levelConfig.cleanWaveBonus ?? 0) : 0;
  const reward = baseReward + bonus;
  state.coins += reward;
  if (state.wave === state.l.waves) {
    state.shots.length = 0;
    state.phase = 'settling';
    // The caller immediately runs the existing victory transition and its presentation.
    return { kind: 'victory', reward, baseReward, bonus };
  }
  state.phase = 'build';
  state.countdown = waveCountdown(state.levelConfig, state.wave);
  return { kind: 'between-waves', reward, baseReward, bonus };
}
