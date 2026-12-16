// Enemy contact is settled once before presenting damage or a defeat screen.
function resolveGoalContact(state, enemy) {
  if (!state || state.done || !enemy || enemy.remove || enemy.removed) return null;
  enemy.remove = true;
  if (state.focus === enemy) state.focus = null;
  state.lives = livesAfterEnemyContact(state.lives, enemy.a);
  return { kind: state.lives <= 0 ? 'defeat' : 'goal-hit', lives: state.lives };
}

// Presentation chooses text and effects; the core owns the terminal state.
function finishDefenseGame(state, win) {
  if (!state || state.done) return null;
  if (state.support) {
    for (const soldier of state.support.soldiers) {
      if (soldier.target?.blockedBy === soldier) soldier.target.blockedBy = null;
    }
    state.support = null;
  }
  state.done = true;
  state.phase = 'done';
  return { kind: win ? 'victory' : 'defeat' };
}
