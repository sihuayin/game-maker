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
  const modifier = state.levelConfig.enemyModifiers?.[spec.combatId ?? spec.sprite];
  if (modifier) spec = { ...spec, ...modifier };
  const waveModifier = state.levelConfig.waves?.[state.wave - 1]?.enemyModifiers?.[spec.combatId ?? spec.sprite];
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

function defenseGateAvailable(state, allowPaused = false) {
  const gate = state.routeGate;
  return !!gate && state.phase === 'wave' && !state.done && (allowPaused || !state.paused) && !gate.used &&
    (state.queue.some(spawn => spawn.route === undefined) ||
     state.enemies.some(enemy => enemyBeforeDefenseFork(enemy, gate)));
}

function switchDefenseRouteGate(state, allowPaused = false) {
  if (!defenseGateAvailable(state, allowPaused)) return false;
  const gate = state.routeGate;
  gate.route = gate.routes.find(route => route !== gate.route);
  gate.used = true;
  for (const enemy of state.enemies) {
    if (enemyBeforeDefenseFork(enemy, gate)) enemy.route = gate.route;
  }
  return true;
}

// A barricade is a per-battle obstacle, not a tower slot or a persistent upgrade.
function createDefenseBarricade(config) {
  return { route: config.route, distance: config.distance, max: config.maxHp,
    hp: config.initialHp ?? 0, repairCost: config.repairCost, normalDamage: config.normalDamage };
}

function repairDefenseBarricade(state) {
  const barricade = state?.barricade;
  if (!barricade || state.done || state.paused || state.phase !== 'build') return { ok: false, reason: 'inactive' };
  if (barricade.hp >= barricade.max) return { ok: false, reason: 'full' };
  if (state.coins < barricade.repairCost) return { ok: false, reason: 'insufficient-coins' };
  state.coins -= barricade.repairCost;
  barricade.hp = barricade.max;
  return { ok: true, cost: barricade.repairCost };
}

// Advances enemies in order; contact causes immediate defeat before later enemies act.
function advanceDefenseEnemies(state, dt, tileSize, emit = () => {}) {
  const contacts = [];
  for (const enemy of state.enemies) {
    const path = enemy.route === undefined ? state.l.path : state.l.paths[enemy.route];
    const before = enemy.d;
    enemy.previous = positionAlongPath(path, before);
    enemy.previousDistance = before;
    const bossThreshold = enemy.a.bossSpeedMultiplier ? enemy.hp < enemy.max / 2 : enemy.hp <= enemy.max / 2;
    if (!enemy.bossEnraged && (enemy.a.boss || enemy.a.bossSpeedMultiplier) && enemy.hp > 0 && bossThreshold) {
      enemy.bossEnraged = true;
      emit({ kind: 'boss-phase', enemy });
    }
    const factor = Math.min(enemy.slow > 0 ? (enemy.slowFactor ?? 1) : 1, enemy.nearbySlow > 0 ? enemy.nearbySlowFactor : 1) *
      (enemy.bossEnraged ? (enemy.a.bossSpeedMultiplier ?? 1) : 1);
    enemy.walkTime = (enemy.walkTime || 0) + dt * factor;
    if (!enemy.blockedBy) {
      const travel = enemy.a.speed * dt * factor, barricade = state.barricade;
      if (barricade && barricade.hp > 0 && enemy.route === barricade.route && enemy.d <= barricade.distance && enemy.d + travel >= barricade.distance) {
        enemy.d = barricade.distance;
        enemy.barricadeCooldown = (enemy.barricadeCooldown ?? 0) - dt;
        if (enemy.barricadeCooldown <= 0) {
          enemy.barricadeCooldown = enemy.a.attackInterval ?? 1;
          const previous = barricade.hp;
          barricade.hp = Math.max(0, barricade.hp - (enemy.a.barricadeDamage ?? barricade.normalDamage));
          const treasureGuardTriggered = !barricade.hp && !!barricade.treasureGuard;
          if (treasureGuardTriggered) { barricade.hp=1; barricade.treasureGuard=false; }
          emit({ kind: barricade.hp ? 'barricade-hit' : 'barricade-broken', enemy, previous, hp: barricade.hp, ...(treasureGuardTriggered ? { treasureGuardTriggered: true } : {}) });
        }
      } else enemy.d += travel;
    }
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
