// Target eligibility and positions are provided by the map adapter.
function advanceTowerFire(state, dt, towerTypes, canAttack, positionOf) {
  const fired = [];
  for (const tower of state.towers) {
    tower.cool -= dt;
    tower.flash = Math.max(0, (tower.flash || 0) - dt);
    const [x, y] = state.l.slots[tower.slot];
    const spec = towerTypes[tower.type].levels[tower.level];
    const target = selectCombatTarget(state.focus, state.enemies, candidate => canAttack(tower, candidate), spec.targetMode);
    if (!target) continue;
    const aim = positionOf(target);
    tower.angle = Math.atan2(aim.y - (y - 7), aim.x - x);
    if (Math.abs(aim.x - x) > 1) tower.facing = aim.x < x ? -1 : 1;
    if (tower.cool > 0) continue;
    tower.cool = spec.interval;
    tower.flash = 0.12;
    const shot = {
      x: x + Math.cos(tower.angle) * 27,
      y: y - 7 + Math.sin(tower.angle) * 27,
      target, type: tower.type, damage: spec.damage, life: spec.projectileLifetime,
      speed: spec.projectileSpeed, color: spec.color, attack: spec.attack,
      splashRadius: spec.splashRadius, slowDuration: spec.slowDuration,
      slowFactor: spec.slowFactor, slowEffect: spec.slowEffect ? { ...spec.slowEffect } : undefined,
      level: tower.level, justFired: true
    };
    state.shots.push(shot);
    fired.push({ tower, shot });
  }
  return fired;
}
