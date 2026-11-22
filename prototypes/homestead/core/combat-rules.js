// Shared combat rules. The caller supplies targeting eligibility and keeps presentation separate.
function selectCombatTarget(focus, enemies, canAttack, mode = 'first') {
  if (canAttack(focus)) return focus;
  const score = mode === 'strongest' ? enemy => enemy.hp : mode === 'fastest' ? enemy => enemy.a.speed : enemy => enemy.d;
  return enemies.filter(canAttack).sort((a, b) => score(b) - score(a))[0];
}

// A valid hit applies damage before slow; the caller handles deaths, rewards and presentation.
function applyCombatDamage(target, shot, isEnemy) {
  const reduction = isEnemy ? (target.a?.damageReduction ?? 0) : 0;
  target.hp -= shot.damage * (1 - reduction);
  const slow = shot.attack === 'slow' ? { duration: shot.slowDuration, factor: shot.slowFactor } : shot.slowEffect;
  const resistance = isEnemy ? (target.a?.slowResistance ?? 0) : 0;
  if (isEnemy && slow && resistance < 1) {
    const factor = 1 - (1 - slow.factor) * (1 - resistance);
    target.slow = Math.max(target.slow, slow.duration);
    target.slowFactor = Math.min(target.slowFactor ?? 1, factor);
  }
  return target.hp <= 0;
}

// Resolves one valid projectile hit; returned events let the presentation show feedback.
function resolveCombatHit(state, target, shot, tileSize) {
  if (!target || target.remove || target.removed) return null;
  const isEnemy = Boolean(target.a);
  const killed = applyCombatDamage(target, shot, isEnemy);
  if (!killed) return { kind: 'hit' };
  let result;
  if (isEnemy) {
    target.remove = true;
    const reward = enemyKillReward(target.a, state.levelConfig);
    state.coins += reward;
    result = { kind: 'enemy-defeated', reward };
  } else {
    target.removed = true;
    state.coins += target.reward;
    const unlocked = [];
    for (const [cx, cy] of target.cells) {
      const build = target.buildCells.some(([bx, by]) => bx === cx && by === cy);
      state.l.cells[cy][cx] = build ? 'build' : 'grass';
      if (build) {
        state.l.slots.push([cx * tileSize + tileSize / 2, cy * tileSize + tileSize / 2]);
        unlocked.push([cx, cy]);
      }
    }
    result = { kind: 'obstacle-cleared', reward: target.reward, unlocked };
  }
  if (state.focus === target) state.focus = null;
  return result;
}

// Splash is centered at the impact: it affects the chosen obstacle and nearby enemies only.
function selectSplashTargets(primary, enemies, impact, radius, positionOf, isValid) {
  const targets = [];
  if (!primary.a && isValid(primary)) targets.push(primary);
  for (const enemy of enemies) {
    const position = positionOf(enemy);
    if (isValid(enemy) && position && (enemy === primary || Math.hypot(position.x - impact.x, position.y - impact.y) <= radius)) targets.push(enemy);
  }
  return targets;
}
