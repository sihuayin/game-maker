// Text follows configured combat properties, including newly configured towers.
function towerRole(level) {
  const attack = ({single:'单体', splash:'范围', slow:'减速'}[level.attack] || level.attack) + (level.slowEffect ? '+减速' : '');
  return `${attack}·${level.canAttackObstacles ? '可清障' : '不清障'}`;
}

function towerMenuSummary(towers, coins) {
  return Object.values(towers).filter(tower => coins >= tower.cost)
    .map(tower => `${tower.name}：${towerRole(tower.levels[0])}`).join('　');
}

function towerUpgradeSummary(tower, levelIndex, coins) {
  const current = tower.levels[levelIndex], next = tower.levels[levelIndex + 1];
  const stat = number => Math.round(number * 100) / 100;
  const change = (label, key, unit = '') => `${label} ${stat(current[key])}${next && next[key] !== current[key] ? `→${stat(next[key])}` : ''}${unit}`;
  const details = [change('伤害', 'damage')];
  if (current.attack === 'splash') details.push(change('范围', 'splashRadius'));
  if (current.attack === 'slow') details.push(change('减速', 'slowDuration', '秒'));
  if (current.slowEffect) {
    const duration = stat(current.slowEffect.duration);
    const nextDuration = next?.slowEffect?.duration;
    details.push(`减速 ${duration}${nextDuration !== undefined && nextDuration !== current.slowEffect.duration ? `→${stat(nextDuration)}` : ''}秒`);
  }
  const upgrade = next ? `升级 ${next.upgradeCost} 金币${coins < next.upgradeCost ? '（不足）' : ''}` : '已满级';
  return `${tower.name} ${levelIndex + 1}级 · ${towerRole(current)} · ${details.join(' · ')} · ${upgrade}`;
}
