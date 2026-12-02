// Shared combat rules. The caller supplies targeting eligibility and keeps presentation separate.
function selectCombatTarget(focus, enemies, canAttack, mode = 'first', firstScore = enemy => enemy.d, attribute) {
  if (canAttack(focus)) return focus;
  const armored = mode === 'armored';
  const armor = enemy => enemy.a?.damageReductionByAttribute?.[attribute] ?? enemy.a?.damageReduction ?? 0;
  const score = armored ? armor : mode === 'strongest' ? enemy => enemy.hp : mode === 'fastest' ? enemy => enemy.a.speed : firstScore;
  let best, bestScore;
  for (const enemy of enemies) {
    if (!canAttack(enemy)) continue;
    const value = score(enemy);
    if (!best || value > bestScore || (armored && value === bestScore && enemy.hp > best.hp)) {
      best = enemy;
      bestScore = value;
    }
  }
  return best;
}

function combatResistance(enemy, shot) {
  return enemy?.damageReductionByTower?.[shot.type] ?? enemy?.damageReductionByAttribute?.[shot.attribute] ?? enemy?.damageReduction ?? 0;
}

function combatDamageAmount(enemy, shot) {
  return shot.damage * (1 - combatResistance(enemy, shot) * (1 - (shot.armorPierce ?? 0)));
}

// A valid hit applies damage before slow; the caller handles deaths, rewards and presentation.
function applyCombatDamage(target, shot, isEnemy, multiplier = 1) {
  target.hp -= combatDamageAmount(isEnemy ? target.a : null, shot) * multiplier;
  const slow = shot.attack === 'slow' ? { duration: shot.slowDuration, factor: shot.slowFactor } : shot.slowEffect;
  const slowResistance = isEnemy ? (target.a?.slowResistance ?? 0) : 0;
  if (isEnemy && slow && slowResistance < 1) {
    const factor = 1 - (1 - slow.factor) * (1 - slowResistance);
    target.slow = Math.max(target.slow, slow.duration);
    target.slowFactor = Math.min(target.slowFactor ?? 1, factor);
  }
  return target.hp <= 0;
}

// Use the same ground angle and range for the combat shape and its preview.
function selectDirectTowerTargets(shot, enemies, positionOf, isValid) {
  const ux = Math.cos(shot.angle), uy = Math.sin(shot.angle);
  const cone = shot.attack === 'cone';
  const edge = cone ? Math.cos(shot.coneDegrees * Math.PI / 360) : 0;
  const targets = [];
  for (const enemy of enemies) {
    if (!isValid(enemy)) continue;
    const p = positionOf(enemy), dx = p.x - shot.x, dy = p.y - shot.y;
    const distance = Math.hypot(dx, dy), forward = dx * ux + dy * uy;
    if (distance > shot.range || forward < 0) continue;
    if (cone ? forward >= distance * edge : Math.abs(dx * uy - dy * ux) <= shot.pierce.halfWidth) {
      targets.push({ enemy, forward });
    }
  }
  if (cone) return targets.map(({ enemy }) => enemy);
  return targets.sort((a, b) => a.forward - b.forward).slice(0, shot.pierce.targets).map(({ enemy }) => enemy);
}

function spreadCombatSlow(primary, enemies, impact, effect, positionOf, isValid) {
  const nearby = [];
  for (const enemy of enemies) {
    if (enemy === primary || !isValid(enemy) || (enemy.a.slowResistance ?? 0) >= 1) continue;
    const p = positionOf(enemy), distance = Math.hypot(p.x - impact.x, p.y - impact.y);
    if (distance <= effect.radius) nearby.push({ enemy, distance });
  }
  nearby.sort((a, b) => a.distance - b.distance);
  for (const { enemy } of nearby.slice(0, effect.targets)) {
    enemy.nearbySlow = effect.duration;
    enemy.nearbySlowFactor = 1 - (1 - effect.factor) * (1 - (enemy.a.slowResistance ?? 0));
  }
}

function updateDefenseMarks(enemy) {
  const effects = [...(enemy.markEffects?.values() ?? [])];
  enemy.markTime = Math.max(0, ...effects.map(effect => effect.remaining));
  enemy.markMultiplier = Math.max(1, ...effects.map(effect => effect.multiplier));
}

// Snapshot once per attack so killing a flag bearer cannot change the same attack's other hits.
function defenseProtectionSnapshot(state, targets, positionOf) {
  const flags = state.enemies.filter(enemy => !enemy.remove && enemy.hp > 0 && enemy.a.bannerProtection)
    .map(enemy => ({ enemy, point: positionOf(enemy), ...enemy.a.bannerProtection }));
  return new Map(targets.map(target => {
    const point = target.a && !target.a.bannerProtection ? positionOf(target) : null;
    const reduction = point ? flags.reduce((best, flag) => flag.point && Math.hypot(point.x - flag.point.x, point.y - flag.point.y) <= flag.range ? Math.max(best, flag.reduction) : best, 0) : 0;
    return [target, reduction];
  }));
}

// Resolves one valid projectile hit; returned events let the presentation show feedback.
function resolveCombatHit(state, target, shot, tileSize, reduction = 0) {
  if (!target || target.remove || target.removed) return null;
  const isEnemy = Boolean(target.a);
  const marked=isEnemy && shot.sourceSlot !== undefined && target.markTime > 0;
  const baseMultiplier = (1 - reduction) * (marked&&shot.attribute==='piercing' ? 1+(state.markPiercingBonus??0) : 1);
  const multiplier = baseMultiplier * (marked ? target.markMultiplier : 1);
  const before=target.hp;
  const killed = applyCombatDamage(target, shot, isEnemy, multiplier);
  const damageWithoutMark = marked ? combatDamageAmount(target.a,shot) * baseMultiplier : 0;
  const markerBonus = marked && target.markMultiplier > 1 && Math.min(before, before-target.hp) > Math.min(before, damageWithoutMark);
  if (markerBonus)
    state.markerHits=(state.markerHits??0)+1;
  const bannerTriggered = marked && shot.attribute==='piercing' && (state.markPiercingBonus??0)>0 && target.hp<before;
  if (bannerTriggered)
    state.bannerHits=(state.bannerHits??0)+1;
  if (shot.spearBonus && isEnemy) {
    state.spearStats ??= {damage:0,kills:0};
    state.spearStats.damage += Math.max(0,Math.min(before,before-target.hp));
    if(killed)state.spearStats.kills++;
  }
  if (!killed) return { kind: 'hit', ...(bannerTriggered ? { bannerTriggered: true } : {}), ...(markerBonus ? { markerBonus: true } : {}) };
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
  if (bannerTriggered) result.bannerTriggered = true;
  if (markerBonus) result.markerBonus = true;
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
