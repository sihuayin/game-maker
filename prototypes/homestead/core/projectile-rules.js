// Swept contact follows each segment when a moving enemy turns within a step.
function projectileHitTime(shot, nx, ny, targetPosition, dt, path) {
  const span = Math.min(dt, shot.life);
  const fraction = dt > 0 ? span / dt : 0;
  const target = shot.target;
  const previous = target.previousDistance ?? target.d;
  const parts = target.a && !shot.justFired
    ? pathSegmentsFor(path, previous, previous + (target.d - previous) * fraction)
    : [{ from: targetPosition, to: targetPosition, start: 0, end: 1 }];
  const start = target.previousDistance ?? 0;
  const total = target.a && !shot.justFired ? (target.d - start) * fraction : 0;
  const radius = target.a ? 18 : 22;
  if (!parts.length) return sweptCircleTime({ x: shot.x, y: shot.y }, { x: nx, y: ny }, targetPosition, targetPosition, radius);
  for (const part of parts) {
    const u0 = total > 0 ? (part.start - start) / total : 0;
    const u1 = total > 0 ? (part.end - start) / total : 1;
    if (u1 < u0) continue;
    const a = { x: shot.x + (nx - shot.x) * u0, y: shot.y + (ny - shot.y) * u0 };
    const b = { x: shot.x + (nx - shot.x) * u1, y: shot.y + (ny - shot.y) * u1 };
    const t = sweptCircleTime(a, b, part.from, part.to, radius);
    if (Number.isFinite(t)) return u0 + (u1 - u0) * t;
  }
  return Infinity;
}

// Returns the impact for rule settlement; invalid or expired shots never hit later.
function advanceProjectile(shot, dt, targetPosition, path) {
  if (shot.done) return { kind: 'inactive' };
  if (!targetPosition || !shot.target || shot.target.remove || shot.target.removed) {
    shot.done = true;
    return { kind: 'invalid-target' };
  }
  const dx = targetPosition.x - shot.x, dy = targetPosition.y - shot.y;
  const dist = Math.hypot(dx, dy);
  const travel = Math.min(shot.speed * Math.min(dt, shot.life), dist);
  const nx = dist ? shot.x + dx / dist * travel : shot.x;
  const ny = dist ? shot.y + dy / dist * travel : shot.y;
  const hitTime = projectileHitTime(shot, nx, ny, targetPosition, dt, path);
  shot.justFired = false;
  if (Number.isFinite(hitTime)) {
    const impact = { x: shot.x + (nx - shot.x) * hitTime, y: shot.y + (ny - shot.y) * hitTime };
    shot.x = impact.x;
    shot.y = impact.y;
    shot.done = true;
    return { kind: 'hit', impact };
  }
  shot.x = nx;
  shot.y = ny;
  shot.life -= dt;
  if (shot.life <= 0) {
    shot.done = true;
    return { kind: 'expired' };
  }
  return { kind: 'moving' };
}
