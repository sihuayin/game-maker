// Creates an independent runtime state from a validated, already-adapted level.
function createDefenseState(index, base, levelConfig) {
  const level = { ...base, cells: base.cells.map(row => row.slice()), slots: base.slots.map(slot => slot.slice()) };
  return {
    i: index, l: level, obstacles: base.obstacles.map(o => ({ ...o, max: o.hp, removed: false, hurt: 0 })),
    focus: null, levelConfig, coins: levelConfig.initialCoins, lives: levelConfig.initialLives,
    wave: 0, phase: 'build', towers: [], barracks: [], enemies: [], shots: [], deaths: [], queue: [], clock: 0,
    speed: 1, done: false, homeHurt: 0, bursts: [], paused: false,
    countdown: waveCountdown(levelConfig, 0),
    ...(levelConfig.support ? { supportCharges: levelConfig.support.charges, support: null } : {}),
    ...(levelConfig.routeGate ? { routeGate: createDefenseRouteGate(levelConfig) } : {}),
    ...(levelConfig.barricade ? { barricade: createDefenseBarricade(levelConfig.barricade) } : {})
  };
}

// A substep emits ordered events as rules change state. The caller handles only presentation.
function stepDefenseGame(state, dt, rules, emit) {
  if (!state || state.done) return;
  emit({ kind: 'step-start', dt });
  if(state.barricade)state.barricade.hurt=Math.max(0,(state.barricade.hurt??0)-dt);
  if (state.phase === 'wave') {
    advanceWaveSchedule(state, dt, (id, route) => spawnDefenseEnemy(state, rules.enemies[id], route));
    for (const contact of advanceDefenseEnemies(state, dt, rules.tileSize, emit)) {
      emit({ kind: 'goal-contact', contact });
      if (contact.kind === 'defeat') {
        finishDefenseGame(state, false);
        state.shots.length = 0;
        emit({ kind: 'finished', win: false });
        return;
      }
    }
  }
  const positions = new Map();
  const positionOf = target => {
    if (!target.a) return { x: target.x * rules.tileSize + rules.tileSize / 2, y: target.y * rules.tileSize + rules.tileSize / 2 };
    const path = target.route === undefined ? state.l.path : state.l.paths[target.route];
    const cached = positions.get(target);
    if (cached?.path === path && cached.distance === target.d) return cached.point;
    const point = positionAlongPath(path, target.d);
    positions.set(target, { path, distance: target.d, point });
    return point;
  };
  for (const enemy of state.enemies) {
    if (!enemy.markEffects) continue;
    for (const [tower, effect] of enemy.markEffects) {
      effect.remaining -= dt;
      if (effect.remaining <= 0) enemy.markEffects.delete(tower);
    }
    updateDefenseMarks(enemy);
  }
  if (state.barracks.length) advanceBarracks(state, dt, positionOf, emit);
  if (state.phase === 'wave' && state.support) advanceDefenseSupport(state, dt, positionOf, emit);
  const valid = target => Boolean(target && !target.remove && !target.removed && (!target.a || positionOf(target)));
  const canAttack = (tower, target) => {
    const spec = rules.towers[tower.type].levels[tower.level];
    if (!valid(target) || (!target.a && !spec.canAttackObstacles)) return false;
    const p = positionOf(target), [x, y] = state.l.slots[tower.slot];
    return Math.hypot(p.x - x, p.y - y) <= spec.range;
  };
  for (const event of advanceTowerFire(state, dt, rules.towers, canAttack, positionOf)) {
    if (event.marked) {
      const { marked, tower, markDuration, markMultiplier } = event;
      if (!marked.remove) {
        marked.markEffects ??= new Map();
        marked.markEffects.set(tower, { remaining: markDuration, multiplier: markMultiplier });
        updateDefenseMarks(marked);
        emit({ kind: 'marked', ...event });
      }
      continue;
    }
    emit({ kind: 'fired', ...event });
    const { shot } = event;
    if (!shot.direct) continue;
    const targets = selectDirectTowerTargets(shot, state.enemies, positionOf, valid);
    const secondary = shot.pierce ? { ...shot, damage: shot.damage * shot.pierce.secondaryDamage } : shot;
    const protection = defenseProtectionSnapshot(state, targets, positionOf);
    let defeated = 0, firstDefeat;
    for (const [index, target] of targets.entries()) {
      const impact = positionOf(target), strike = index === 0 ? shot : secondary;
      const hit = resolveCombatHit(state, target, strike, rules.tileSize, protection.get(target));
      emit({ kind: 'direct-hit', shot: strike, impact, target, hit });
      emit({ kind: 'hit', towerType: shot.type, target, hit });
      if (hit?.kind === 'enemy-defeated') {
        firstDefeat ??= impact;
        defeated++;
      }
    }
    if (defeated > 1) emit({ kind: 'multi-kill', towerType: shot.type, sourceSlot: shot.sourceSlot, count: defeated, impact: firstDefeat });
  }
  for (const shot of state.shots) {
    const path = shot.target?.route === undefined ? state.l.path : state.l.paths[shot.target.route];
    const result = advanceProjectile(shot, dt, valid(shot.target) ? positionOf(shot.target) : null, path);
    if (result.kind !== 'hit') continue;
    emit({ kind: 'impact', shot, impact: result.impact });
    const targets = shot.attack === 'splash'
      ? selectSplashTargets(shot.target, state.enemies, result.impact, shot.splashRadius, positionOf, valid)
      : [shot.target];
    const protection = defenseProtectionSnapshot(state, targets, positionOf);
    let defeated = 0;
    for (const target of targets) {
      if (!valid(target)) continue;
      const hit = resolveCombatHit(state, target, shot, rules.tileSize, protection.get(target));
      emit({ kind: 'hit', towerType: shot.type, target, hit });
      if (hit?.kind === 'enemy-defeated') defeated++;
    }
    if (defeated > 1) emit({ kind: 'multi-kill', towerType: shot.type, sourceSlot: shot.sourceSlot, count: defeated, impact: result.impact });
    if (shot.nearbySlow) spreadCombatSlow(shot.target, state.enemies, result.impact, shot.nearbySlow, positionOf, valid);
  }
  state.shots = state.shots.filter(shot => !shot.done);
  state.enemies = state.enemies.filter(enemy => !enemy.remove);
  const wave = settleDefenseWave(state);
  if (wave?.kind === 'victory') {
    finishDefenseGame(state, true);
    emit({ ...wave, kind: 'finished', win: true });
  } else if (wave) {
    // A caller opening a modal can stop the remaining substeps of this frame.
    const stop = emit({ ...wave, kind: 'wave-ended' }) === false;
    emit({ kind: 'step-end', dt });
    return stop;
  }
  emit({ kind: 'step-end', dt });
}

// Legacy countdowns use real time; games may opt into speed-scaled countdowns.
function advanceDefenseGame(state, elapsed, rules, emit = () => {}) {
  if (!state || state.done || state.paused) return;
  const countdownElapsed = state.levelConfig.countdown?.scaleWithSpeed ? elapsed * state.speed : elapsed;
  if (advanceWaveCountdown(state, countdownElapsed) && beginDefenseWave(state)) emit({ kind: 'wave-started' });
  if (state.done || state.paused) return;
  let remaining = Math.min(elapsed, 0.05) * (rules.speed ?? state.speed);
  while (remaining > 1e-9 && !state.done && !rules.shouldStop?.()) {
    const dt = Math.min(1 / 60, remaining);
    if (stepDefenseGame(state, dt, rules, emit)) break;
    remaining -= dt;
  }
}
