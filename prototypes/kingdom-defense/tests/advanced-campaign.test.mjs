import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

const engine = vm.createContext({});
const shared = new URL('../../homestead/', import.meta.url);
for (const file of ['wave-schedule.js', 'collision-geometry.js', 'enemy-animation.js', 'home-damage.js',
  'core/combat-rules.js', 'core/tower-actions.js', 'core/wave-rules.js', 'core/projectile-rules.js',
  'core/outcome-rules.js', 'core/enemy-rules.js', 'core/tower-fire.js', 'core/barracks-rules.js', 'core/game-runtime.js']) {
  vm.runInContext(await readFile(new URL(file, shared), 'utf8'), engine, { filename: file });
}
const { levels, towers, barracks, enemies } = JSON.parse(await readFile(new URL('../config/game.json', import.meta.url)));
const rules = { tileSize: 60, towers, enemies };

function openLevel(index) {
  const level = levels[index];
  return engine.createDefenseState(index, { ...level, cells: [], obstacles: [], waves: level.waves.length }, level);
}

function buy(game, ...orders) {
  for (const [slot, kind] of orders) {
    const result = kind === 'up' ? engine.upgradeTower(game, game.towers.find(tower => tower.slot === slot), towers)
      : kind === 'barracks' ? engine.buildBarracks(game, slot, barracks)
      : engine.buildTower(game, slot, kind, towers);
    assert.equal(result.ok, true, `第 ${game.wave + 1} 波 ${slot} ${kind}`);
  }
}

function fight(game, turnTick = -1) {
  const leaks = { north: 0, south: 0 };
  const attacks = [], armoredHits = [];
  let turn;
  assert.ok(engine.beginDefenseWave(game));
  let ticks = 0;
  while (game.phase === 'wave' && ticks < 2000) {
    if (ticks === turnTick) {
      const fixed = game.enemies.filter(enemy => !enemy.gateControlled);
      const locked = game.enemies.filter(enemy => enemy.gateControlled && !engine.enemyBeforeDefenseFork(enemy, game.routeGate));
      const movable = game.queue.filter(spawn => !spawn.route).length +
        game.enemies.filter(enemy => engine.enemyBeforeDefenseFork(enemy, game.routeGate)).length;
      assert.ok(engine.switchDefenseRouteGate(game));
      assert.ok(!engine.switchDefenseRouteGate(game), '每波只能确认一次');
      assert.ok(fixed.every(enemy => enemy.route === 'south') || game.wave !== 3);
      turn = { moved: movable, heavy: locked.filter(enemy => enemy.a.sprite === 'brute' && enemy.route === 'north').length };
    }
    engine.advanceDefenseGame(game, .05, rules, event => {
      if (event.kind === 'goal-contact') leaks[event.contact.route]++;
      if (event.kind === 'multi-kill') attacks.push([event.towerType, event.count]);
      if (event.kind === 'direct-hit' && event.hit && event.shot.type === 'ballista' && event.target.a?.sprite === 'brute') armoredHits.push(ticks);
    });
    ticks++;
  }
  assert.notEqual(game.phase, 'wave');
  return { leaks: [leaks.north, leaks.south], turn, ticks, attacks, armoredHits };
}

test('双渡口正式第三波的保留原路、早拨和过线分流各有零漏布防', () => {
  const level = levels[3], wave = level.waves[2];
  assert.deepEqual(wave.spawns.filter(spawn => spawn.enemy === 'brute').map(spawn => spawn.at), [0, .62]);
  assert.deepEqual(wave.spawns.filter(spawn => spawn.route).map(spawn => [spawn.route, spawn.at]), [['south', 4.03], ['south', 5.34]]);
  for (const scenario of [
    { opening: [[0, 'barracks'], [1, 'ballista']], second: [[2, 'cannon']], turns: [-1, 20],
      third: [[1, 'up'], [4, 'flame'], [6, 'archer']], good: -1, wrong: 20, wrongLeaks: [0, 2] },
    { opening: [[3, 'barracks'], [4, 'flame']], second: [[2, 'cannon']], turns: [20, -1],
      third: [[4, 'up'], [5, 'archer']], good: 20, wrong: -1, wrongLeaks: [4, 0] },
    { opening: [[3, 'barracks'], [4, 'flame']], second: [[0, 'barracks'], [1, 'ballista']], turns: [20, -1],
      third: [[2, 'cannon']], good: 235, wrong: -1, wrongLeaks: [1, 0] },
  ]) {
    const game = openLevel(3);
    buy(game, ...scenario.opening); fight(game, scenario.turns[0]);
    buy(game, ...scenario.second); fight(game, scenario.turns[1]);
    buy(game, ...scenario.third);
    assert.deepEqual(fight(structuredClone(game), scenario.wrong).leaks, scenario.wrongLeaks);
    const result = fight(game, scenario.good);
    assert.deepEqual(result.leaks, [0, 0]);
    if (scenario.good === 235) {
      assert.deepEqual(result.turn, { moved: 9, heavy: 2 });
      assert.deepEqual(fight(game).leaks, [0, 0]);
      assert.deepEqual(fight(game).leaks, [0, 0]);
      assert.equal(game.lives, 9);
    }
  }
});

test('正式战斗按实际攻击分别报告多杀和弩炮重甲命中', () => {
  const game = openLevel(3);
  buy(game, [3, 'barracks'], [4, 'flame']); fight(game, 20);
  buy(game, [0, 'barracks'], [1, 'ballista']); fight(game);
  buy(game, [2, 'cannon']);
  const north = game.barracks.find(building => building.slot === 0);
  assert.ok(engine.setBarracksRally(game, north, { x: 520, y: 150 }, north.spec).ok);
  const result = fight(game, 235);
  assert.deepEqual(result.leaks, [0, 0]);
  assert.deepEqual(result.attacks, [['cannon', 2], ['ballista', 2]], '相邻攻击的击杀各归各的攻击');
  assert.equal(result.armoredHits.length, 11);
  assert.equal(game.coins, 277, '战斗反馈不改变常规收益');
});

test('双渡口在固定补给下可通过漏怪后补合流火炮，也可留支出到第五波', () => {
  const game = openLevel(3);
  buy(game, [3, 'barracks'], [4, 'flame']); fight(game, 20);
  buy(game, [0, 'barracks'], [1, 'ballista']); fight(game);
  assert.equal(game.coins, 164);

  const repair = structuredClone(game);
  buy(repair, [1, 'up']);
  assert.deepEqual(fight(repair, 235).leaks, [0, 3]);
  assert.equal(repair.coins, 249);
  buy(repair, [2, 'cannon']);
  assert.deepEqual(fight(repair).leaks, [0, 0]);
  assert.deepEqual(fight(repair).leaks, [0, 0]);
  assert.equal(repair.lives, 6);

  buy(game, [2, 'archer']);
  assert.deepEqual(fight(game, 235).leaks, [0, 0]);
  assert.equal(game.coins, 307);
  assert.deepEqual(fight(game).leaks, [0, 0]);
  const unreinforced = structuredClone(game);
  assert.deepEqual(fight(unreinforced).leaks, [2, 0]);
  for (const order of [[2, 'up'], [6, 'archer'], [1, 'up']]) {
    const reinforced = structuredClone(game);
    buy(reinforced, order);
    assert.deepEqual(fight(reinforced).leaks, [0, 0]);
  }
});

test('王城正式末三波有多套满命投资，北路漏怪后还能补救', () => {
  const waves = levels[4].waves.slice(3);
  assert.deepEqual(waves.map(wave => wave.spawns.length), [23, 29, 36]);
  assert.deepEqual(waves.map(wave => wave.reward), [63, 65, 74]);
  for (const route of ['north', 'south']) {
    assert.equal(waves[2].spawns.filter(spawn => spawn.route === route && spawn.enemy === 'brute').length, 6);
  }
  const game = openLevel(4);
  buy(game, [5, 'barracks'], [6, 'cannon'], [4, 'barracks']); fight(game);
  buy(game, [0, 'cannon'], [2, 'barracks']); fight(game);
  buy(game, [3, 'cannon'], [8, 'ballista']); fight(game);
  assert.equal(game.coins, 408);
  const repair = structuredClone(game);
  buy(repair, [1, 'cannon']);
  assert.deepEqual(fight(repair).leaks, [2, 0]);
  assert.equal(repair.coins, 603);
  buy(repair, [3, 'up']); assert.deepEqual(fight(repair).leaks, [0, 0]);
  buy(repair, [7, 'archer']); assert.deepEqual(fight(repair).leaks, [0, 0]);
  assert.equal(repair.lives, 8);

  buy(game, [0, 'up']); assert.deepEqual(fight(game).leaks, [0, 0]);
  const save = structuredClone(game);
  assert.deepEqual(fight(save).leaks, [3, 0]);
  buy(game, [3, 'up']); assert.deepEqual(fight(game).leaks, [0, 0]);
  assert.equal(game.coins, 956);
  assert.equal(save.coins - game.coins, 16);
  const durations = [];
  for (const [slot, kind, spend] of [[3, 'up', 110], [7, 'archer', 60], [8, 'up', 80]]) {
    const trial = structuredClone(game);
    buy(trial, [slot, kind]);
    assert.equal(game.coins - trial.coins, spend);
    const result = fight(trial);
    assert.deepEqual(result.leaks, [0, 0]);
    assert.equal(trial.lives, 10);
    durations.push(result.ticks);
  }
  assert.ok(durations[1] - durations[0] >= 100, '三级火炮比二级火炮配箭塔早至少 5 战斗秒清场');
});
