// Target eligibility and positions are provided by the map adapter.
function advanceTowerFire(state, dt, towerTypes, canAttack, positionOf) {
  const fired = [];
  for (const tower of state.towers) {
    tower.cool -= dt * (state.towerAttackRate ?? 1);
    tower.flash = Math.max(0, (tower.flash || 0) - dt);
    const [x, y] = state.l.slots[tower.slot];
    const spec = towerTypes[tower.type].levels[tower.level];
    const firstScore = enemy => {
      if (!state.l.paths) return enemy.d;
      const path = enemy.route === undefined ? state.l.path : state.l.paths[enemy.route];
      const length = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
      return enemy.d - length;
    };
    const target = selectCombatTarget(state.focus, state.enemies, candidate => canAttack(tower, candidate), spec.targetMode, firstScore, spec.attribute);
    if (!target) continue;
    const aim = positionOf(target);
    tower.angle = Math.atan2(aim.y - (y - 7), aim.x - x);
    if (Math.abs(aim.x - x) > 1) tower.facing = aim.x < x ? -1 : 1;
    const direct = spec.attack === 'pierce' || spec.attack === 'cone';
    if (tower.cool > (direct ? 1e-9 : 0)) continue;
    tower.cool = spec.interval;
    tower.flash = 0.12;
    if (direct) tower.angle = Math.atan2(aim.y - y, aim.x - x);
    const shot = {
      x: direct ? x : x + Math.cos(tower.angle) * 27,
      y: direct ? y : y - 7 + Math.sin(tower.angle) * 27,
      target, type: tower.type, damage: spec.damage, life: spec.projectileLifetime,
      speed: spec.projectileSpeed, color: spec.color, attack: spec.attack,
      splashRadius: spec.splashRadius, slowDuration: spec.slowDuration,
      slowFactor: spec.slowFactor, slowEffect: spec.slowEffect ? { ...spec.slowEffect } : undefined,
      attribute: spec.attribute, armorPierce: spec.armorPierce, nearbySlow: spec.nearbySlow,
      level: tower.level, justFired: true
    };
    if (direct) Object.assign(shot, { direct, angle: tower.angle, range: spec.range, pierce: spec.pierce, coneDegrees: spec.coneDegrees });
    else state.shots.push(shot);
    fired.push({ tower, shot });
  }
  return fired;
}
