// Tower actions mutate the game state only after all placement and economy checks pass.
function buildTower(state, slot, towerId, towerTypes) {
  if (!state || state.done || state.paused) return { ok: false, reason: 'inactive' };
  if (!Number.isInteger(slot) || slot < 0 || slot >= state.l.slots.length) return { ok: false, reason: 'invalid-slot' };
  const spec = towerTypes[towerId];
  if (!spec) return { ok: false, reason: 'unknown-tower' };
  if (state.towers.some(t => t.slot === slot) || state.barracks?.some(b => b.slot === slot)) return { ok: false, reason: 'occupied' };
  if (state.coins < spec.cost) return { ok: false, reason: 'insufficient-coins', cost: spec.cost };
  const tower = { slot, type: towerId, cool: 0, level: 0, angle: 0, facing: 1 };
  state.coins -= spec.cost;
  state.towers.push(tower);
  return { ok: true, tower };
}

function upgradeTower(state, tower, towerTypes) {
  if (!state || state.done || state.paused || !tower || !state.towers.includes(tower)) return { ok: false, reason: 'inactive' };
  const next = towerTypes[tower.type]?.levels[tower.level + 1];
  if (!next) return { ok: false, reason: 'max-level' };
  if (state.coins < next.upgradeCost) return { ok: false, reason: 'insufficient-coins', cost: next.upgradeCost };
  state.coins -= next.upgradeCost;
  tower.level++;
  return { ok: true, tower };
}

function removeTower(state, tower) {
  if (!state || state.done || state.paused || !tower || !state.towers.includes(tower)) return { ok: false, reason: 'inactive' };
  state.towers = state.towers.filter(item => item !== tower);
  return { ok: true };
}
