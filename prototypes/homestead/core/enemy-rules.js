// Distance and speeds use the current map's logical coordinates and seconds.
function positionAlongPath(path, distance) {
  const { lengths } = defensePathGeometry(path);
  for (let i = 1; i < path.length; i++) {
    const length = lengths[i - 1];
    if (distance <= length) {
      const a = path[i - 1], b = path[i];
      return { x: a[0] + (b[0] - a[0]) * distance / length, y: a[1] + (b[1] - a[1]) * distance / length };
    }
    distance -= length;
  }
  return null;
}

function spawnDefenseEnemy(state, spec, route) {
  const modifier = state.levelConfig.enemyModifiers?.[spec.sprite];
  if (modifier) spec = { ...spec, ...modifier };
  const waveModifier = state.levelConfig.waves?.[state.wave - 1]?.enemyModifiers?.[spec.sprite];
  if (waveModifier) spec = { ...spec, ...waveModifier };
  const gateControlled = Boolean(state.routeGate && route === undefined);
  if (gateControlled) route = state.routeGate.route;
  const hp = spec.hp * state.levelConfig.hpMultiplier;
  const path = route === undefined ? state.l.path : state.l.paths?.[route];
  if (!path) throw new Error(`未知敌人路线：${route}`);
  const enemy = { a: spec, hp, max: hp, d: 0, slow: 0, facing: enemyInitialFacing(path), ...(route === undefined ? {} : { route }) };
  if (gateControlled) enemy.gateControlled = true;
  state.enemies.push(enemy);
  return enemy;
}

// Both routes share the exact approach up to the fork, so a waiting enemy can
// change route without changing its travel distance or ground position.
function createDefenseRouteGate(level) {
  if (!level.routeGate) return null;
  const { forkIndex } = level.routeGate;
  const routes = Object.keys(level.paths);
  const approach = level.paths[routes[0]];
  const { lengths } = defensePathGeometry(approach);
  let forkDistance = 0;
  for (let i = 0; i < forkIndex; i++) forkDistance += lengths[i];
  return { routes, forkDistance, route: routes[0], used: false };
}

function enemyBeforeDefenseFork(enemy, gate) {
  return enemy.gateControlled && !enemy.remove && enemy.d < gate.forkDistance;
}

function defenseGateAvailable(state) {
  const gate = state.routeGate;
  return !!gate && state.phase === 'wave' && !state.done && !state.paused && !gate.used &&
    (state.queue.some(spawn => spawn.route === undefined) ||
     state.enemies.some(enemy => enemyBeforeDefenseFork(enemy, gate)));
}

function switchDefenseRouteGate(state) {
  if (!defenseGateAvailable(state)) return false;
  const gate = state.routeGate;
  gate.route = gate.routes.find(route => route !== gate.route);
  gate.used = true;
  for (const enemy of state.enemies) {
    if (enemyBeforeDefenseFork(enemy, gate)) enemy.route = gate.route;
  }
  return true;
}

// Advances enemies in order; contact causes immediate defeat before later enemies act.
function advanceDefenseEnemies(state, dt, tileSize) {
  const contacts = [];
  for (const enemy of state.enemies) {
    const path = enemy.route === undefined ? state.l.path : state.l.paths[enemy.route];
    const before = enemy.d;
    enemy.previous = positionAlongPath(path, before);
    enemy.previousDistance = before;
    const factor = Math.min(enemy.slow > 0 ? (enemy.slowFactor ?? 1) : 1, enemy.nearbySlow > 0 ? enemy.nearbySlowFactor : 1);
    enemy.walkTime = (enemy.walkTime || 0) + dt * factor;
    if (!enemy.blockedBy) enemy.d += enemy.a.speed * dt * factor;
    enemy.slow -= dt;
    if (enemy.nearbySlow > 0) enemy.nearbySlow -= dt;
    if (enemy.slow <= 0) enemy.slowFactor = 1;
    enemy.hurt = Math.max(0, (enemy.hurt || 0) - dt);
    const travelled = pathSegmentsFor(path, before, enemy.d);
    enemy.facing = enemyFacingAfterTravel(travelled, enemy.facing);
    const goal = state.levelConfig.goalContact;
    const goalCenter = goal ? [goal.x, goal.y] : path.at(-1);
    const goalRadius = goal?.radius ?? 28;
    // Explicit contact points already describe their own extent; legacy homes
    // still use the tile footprint plus the historical expansion radius.
    if (!enemy.blockedBy && travelled.some(segment => segmentHitsHome(segment.from, segment.to, goalCenter, goal ? 0 : tileSize, goalRadius))) {
      const contact = resolveGoalContact(state, enemy);
      if (contact) {
        contacts.push(enemy.route === undefined ? contact : {
          ...contact, route: enemy.route,
          ...(state.routeGate && !enemy.gateControlled ? { fixedRaid: true } : {})
        });
        if (contact.kind === 'defeat') break;
      }
    }
  }
  return contacts;
}
