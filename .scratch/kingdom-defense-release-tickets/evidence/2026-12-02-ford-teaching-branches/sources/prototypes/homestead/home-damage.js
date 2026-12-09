// Damage visuals follow the proportion of health lost, regardless of level settings.
function homeDamageStage(lives, initialLives) {
  const ratio = Math.max(0, lives) / initialLives;
  if (ratio <= 0.3) return 2;
  if (ratio <= 0.6) return 1;
  return 0;
}

// Legacy monster definitions omit homeDamage and retain the original one-life cost.
function livesAfterEnemyContact(lives, enemy) {
  return Math.max(0, lives - (enemy.homeDamage ?? 1));
}
