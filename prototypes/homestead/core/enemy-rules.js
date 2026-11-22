// Distance and speeds use the current map's logical coordinates and seconds.
function positionAlongPath(path, distance) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (distance <= length) return { x: a[0] + (b[0] - a[0]) * distance / length, y: a[1] + (b[1] - a[1]) * distance / length };
    distance -= length;
  }
  return null;
}

function spawnDefenseEnemy(state, spec) {
  const hp = spec.hp * state.levelConfig.hpMultiplier;
  const enemy = { a: spec, hp, max: hp, d: 0, slow: 0, facing: enemyInitialFacing(state.l.path) };
  state.enemies.push(enemy);
  return enemy;
}

// Advances enemies in order; contact causes immediate defeat before later enemies act.
function advanceDefenseEnemies(state, dt, tileSize) {
  const contacts = [];
  for (const enemy of state.enemies) {
    const before = enemy.d;
    enemy.previous = positionAlongPath(state.l.path, before);
    enemy.previousDistance = before;
    const factor = enemy.slow > 0 ? (enemy.slowFactor ?? 1) : 1;
    enemy.walkTime = (enemy.walkTime || 0) + dt * factor;
    enemy.d += enemy.a.speed * dt * factor;
    enemy.slow -= dt;
    if (enemy.slow <= 0) enemy.slowFactor = 1;
    enemy.hurt = Math.max(0, (enemy.hurt || 0) - dt);
    const travelled = pathSegmentsFor(state.l.path, before, enemy.d);
    enemy.facing = enemyFacingAfterTravel(travelled, enemy.facing);
    if (travelled.some(segment => segmentHitsHome(segment.from, segment.to, state.l.path.at(-1), tileSize, 28))) {
      const contact = resolveGoalContact(state, enemy);
      if (contact) {
        contacts.push(contact);
        if (contact.kind === 'defeat') break;
      }
    }
  }
  return contacts;
}
