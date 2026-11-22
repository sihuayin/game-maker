// Creates an independent runtime state from a validated, already-adapted level.
function createDefenseState(index, base, levelConfig) {
  const level = { ...base, cells: base.cells.map(row => row.slice()), slots: base.slots.map(slot => slot.slice()) };
  return {
    i: index, l: level, obstacles: base.obstacles.map(o => ({ ...o, max: o.hp, removed: false, hurt: 0 })),
    focus: null, levelConfig, coins: levelConfig.initialCoins, lives: levelConfig.initialLives,
    wave: 0, phase: 'build', towers: [], enemies: [], shots: [], deaths: [], queue: [], clock: 0,
    speed: 1, done: false, homeHurt: 0, bursts: [], paused: false,
    countdown: waveCountdown(levelConfig, 0)
  };
}

// A substep emits ordered events as rules change state. The caller handles only presentation.
function stepDefenseGame(state, dt, rules, emit) {
  if (!state || state.done) return;
  emit({ kind: 'step-start', dt });
  if (state.phase === 'wave') {
    advanceWaveSchedule(state, dt, id => spawnDefenseEnemy(state, rules.enemies[id]));
    for (const contact of advanceDefenseEnemies(state, dt, rules.tileSize)) {
      emit({ kind: 'goal-contact', contact });
      if (contact.kind === 'defeat') {
        finishDefenseGame(state, false);
        state.shots.length = 0;
        emit({ kind: 'finished', win: false });
        return;
      }
    }
  }
  const positionOf = target => target.a
    ? positionAlongPath(state.l.path, target.d)
    : { x: target.x * rules.tileSize + rules.tileSize / 2, y: target.y * rules.tileSize + rules.tileSize / 2 };
  const valid = target => Boolean(target && !target.remove && !target.removed && (!target.a || positionAlongPath(state.l.path, target.d)));
  const canAttack = (tower, target) => {
    const spec = rules.towers[tower.type].levels[tower.level];
    if (!valid(target) || (!target.a && !spec.canAttackObstacles)) return false;
    const p = positionOf(target), [x, y] = state.l.slots[tower.slot];
    return Math.hypot(p.x - x, p.y - y) <= spec.range;
  };
  for (const event of advanceTowerFire(state, dt, rules.towers, canAttack, positionOf)) emit({ kind: 'fired', ...event });
  for (const shot of state.shots) {
    const result = advanceProjectile(shot, dt, valid(shot.target) ? positionOf(shot.target) : null, state.l.path);
    if (result.kind !== 'hit') continue;
    emit({ kind: 'impact', shot, impact: result.impact });
    const targets = shot.attack === 'splash'
      ? selectSplashTargets(shot.target, state.enemies, result.impact, shot.splashRadius, positionOf, valid)
      : [shot.target];
    for (const target of targets) {
      if (!valid(target)) continue;
      const hit = resolveCombatHit(state, target, shot, rules.tileSize);
      emit({ kind: 'hit', target, hit });
    }
  }
  state.shots = state.shots.filter(shot => !shot.done);
  state.enemies = state.enemies.filter(enemy => !enemy.remove);
  const wave = settleDefenseWave(state);
  if (wave?.kind === 'victory') {
    finishDefenseGame(state, true);
    emit({ kind: 'finished', win: true, reward: wave.reward });
  } else if (wave) emit({ kind: 'wave-ended', reward: wave.reward });
  emit({ kind: 'step-end', dt });
}

// Countdown uses real elapsed time; combat preserves the existing clamp and fixed substeps.
function advanceDefenseGame(state, elapsed, rules, emit = () => {}) {
  if (!state || state.done || state.paused) return;
  if (advanceWaveCountdown(state, elapsed) && beginDefenseWave(state)) emit({ kind: 'wave-started' });
  let remaining = Math.min(elapsed, 0.05) * state.speed;
  while (remaining > 1e-9 && !state.done) {
    const dt = Math.min(1 / 60, remaining);
    stepDefenseGame(state, dt, rules, emit);
    remaining -= dt;
  }
}
