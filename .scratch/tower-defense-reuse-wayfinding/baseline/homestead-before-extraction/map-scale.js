// The renderer and collision code use 60 logical units per cell. Configuration
// distances are world pixels, so convert them when a level is entered.
function scaleCombatForMap(config, tileSize) {
  const factor = 60 / tileSize;
  const towers = Object.fromEntries(Object.entries(config.towers).map(([id, tower]) => [id, {
    ...tower,
    levels: tower.levels.map(level => ({
      ...level,
      range: level.range * factor,
      projectileSpeed: level.projectileSpeed * factor,
      ...(level.splashRadius !== undefined ? { splashRadius: level.splashRadius * factor } : {})
    }))
  }]));
  const enemies = Object.fromEntries(Object.entries(config.enemies).map(([id, enemy]) => [id, {
    ...enemy, speed: enemy.speed * factor
  }]));
  return { towers, enemies };
}
