// A missing walk definition preserves the existing single-image animation.
function enemyWalkFrame(enemy, elapsed) {
  const walk = enemy.walk;
  if (!walk) return enemy.sprite;
  return walk.frames[Math.floor(Math.max(0, elapsed) * walk.fps) % walk.frames.length];
}

// Keep the last horizontal direction while traveling vertically; process each
// segment so a frame that crosses a bend uses the most recent movement.
function enemyFacingAfterTravel(segments, previousFacing = 1) {
  let facing = previousFacing === -1 ? -1 : 1;
  for (const segment of segments) {
    const dx = segment.to.x - segment.from.x;
    if (Math.abs(dx) > 1e-9) facing = dx < 0 ? -1 : 1;
  }
  return facing;
}

function enemyInitialFacing(path) {
  if (path.length < 2) return 1;
  const dx = path[1][0] - path[0][0];
  return dx < 0 ? -1 : 1;
}
