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

test('双桥夹击能凭两套常规收入打法通关，也能在第四波漏怪后补救', () => {
  const waves = levels[3].waves.slice(3);
  assert.deepEqual(waves.map(wave => [wave.gateRoute, wave.reward, wave.spawns.length]), [['south', 63, 15], ['north', 69, 19]]);
  assert.deepEqual(waves[0].spawns.filter(spawn => spawn.route).map(spawn => [spawn.enemy, spawn.route, spawn.at]), [
    ['raider', 'north', 2.6], ['raider', 'north', 3.45],
  ]);
  assert.deepEqual(waves[1].spawns.filter(spawn => !spawn.route && spawn.enemy === 'goblin').map(spawn => spawn.at),
    [7.85, 8.02, 8.19, 8.36, 8.53, 9.48, 9.65, 9.82, 9.99]);
  assert.equal(levels[3].killRewardMultiplier, .68);

  const dt = 1 / 60;
  const play = (game, turnAt = Infinity, speed = 1) => {
    const leaks = [0, 0], kills = [], attacks = [];
    const crossed = new Map();
    const wave = game.levelConfig.waves[game.wave];
    const front = wave.spawns.filter(spawn => !spawn.route && spawn.enemy === 'brute').length;
    let fullWindowStart, fullWindowEnd, lastAvailable;
    let moved = 0;
    while (game.countdown > dt + 1e-7) engine.advanceDefenseGame(game, dt, rules);
    assert.ok(engine.beginDefenseWave(game));
    let tick = 0;
    for (; game.phase === 'wave' && tick < 6000; tick++) {
      const available = engine.defenseGateAvailable(game);
      if (available) {
        lastAvailable = tick;
        const locked = [...crossed.values()];
        if (locked.filter(kind => kind === 'brute').length === front && !locked.includes('goblin')) {
          fullWindowStart ??= tick;
          fullWindowEnd = tick;
        }
      }
      if (tick === Math.round(turnAt / dt)) {
        moved = game.queue.filter(spawn => spawn.route === undefined).length +
          game.enemies.filter(enemy => engine.enemyBeforeDefenseFork(enemy, game.routeGate)).length;
        const fixed = game.enemies.filter(enemy => !enemy.gateControlled).map(enemy => [enemy, enemy.route]);
        assert.ok(engine.switchDefenseRouteGate(game));
        assert.ok(fixed.every(([enemy, route])=>enemy.route === route));
        assert.ok(!engine.switchDefenseRouteGate(game));
      }
      engine.advanceDefenseGame(game, dt / speed, { ...rules, speed }, event => {
        if (event.kind === 'goal-contact') leaks[event.contact.route === 'north' ? 0 : 1]++;
        if (game.wave >= 4 && event.kind === 'step-end') for (const enemy of game.enemies) {
          if (enemy.gateControlled && enemy.d >= game.routeGate.forkDistance) crossed.set(enemy, enemy.a.sprite);
        }
        if (['hit', 'soldier-hit'].includes(event.kind) && event.hit?.kind === 'enemy-defeated') kills.push(tick);
        if (event.kind === 'multi-kill') attacks.push([event.towerType, event.sourceSlot, event.count]);
      });
    }
    assert.notEqual(game.phase, 'wave');
    return { leaks, moved, tick, attacks, window:[fullWindowStart,fullWindowEnd,lastAvailable],
      peak: Math.max(0, ...kills.map(a => kills.filter(b => b >= a && b - a <= 48).length)) };
  };
  const game = openLevel(3);
  buy(game, [3, 'barracks'], [4, 'flame']); play(game, 1);
  buy(game, [0, 'barracks'], [1, 'ballista']); play(game);
  assert.equal(game.coins, 164);
  buy(game, [2, 'archer']);
  assert.deepEqual(play(game, 11.75).leaks, [0, 0]);
  assert.equal(game.coins, 307);

  for (const plan of [
    { fourth: [1, 'up'], fourthTurn: 10.8, fifth: [6, 'ballista'] },
    { fourth: [4, 'up'], fourthTurn: Infinity, fifth: [5, 'cannon'] },
  ]) {
    const defended = structuredClone(game);
    buy(defended, plan.fourth);
    if (plan.fourthTurn === 10.8) {
      const keep = play(structuredClone(defended));
      const early = play(structuredClone(defended), 1);
      assert.deepEqual(keep.leaks, [0, 1]);
      assert.deepEqual(early.leaks, [0, 0]);
      assert.equal(early.moved, 13);
      assert.deepEqual(keep.window, [648, 771, 973]);
      for(const speed of [2, .5]){
        const timed = play(structuredClone(defended), Infinity, speed);
        assert.deepEqual(timed.window,keep.window);
      }
    }
    assert.deepEqual(play(defended, plan.fourthTurn).leaks, [0, 0]);
    buy(defended, plan.fifth);
    const lateStart = structuredClone(defended);
    const original = play(structuredClone(defended));
    const split = play(defended, 11.35);
    assert.deepEqual(split.leaks, [0, 0]);
    assert.equal(defended.lives, 9);
    assert.equal(split.moved, 9);
    assert.deepEqual(split.attacks.find(([, , count]) => count === 3), ['flame', 4, 3]);
    if (plan.fourthTurn === 10.8) {
      const early = play(structuredClone(lateStart),1);
      assert.deepEqual(early.leaks,[0,0]);
      assert.equal(early.moved,15);
      assert.ok(early.tick>original.tick);
      assert.deepEqual(original.window,[681,897,1025]);
      for(const speed of [2,.5]){
        const timed = play(structuredClone(lateStart),Infinity,speed);
        assert.deepEqual(timed.window,original.window);
      }
      assert.equal(split.peak, 5);
      assert.equal(split.tick, 1630);
      assert.ok(original.tick - split.tick >= 2 * 60);
    }
  }
  const repair = structuredClone(game);
  assert.deepEqual(play(repair).leaks, [0, 1]);
  assert.equal(repair.coins, 511, '漏怪后照常发放 63 金固定补给');
  assert.deepEqual(play(structuredClone(repair)).leaks, [3, 0]);
  buy(repair, [6, 'archer']);
  assert.deepEqual(play(repair).leaks, [0, 0]);
  assert.equal(repair.lives, 8);
});

test('王城正式末三波对照补塔、升级与留钱，北路漏怪后还能补救', t => {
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
  const plans = [
    { name: '升主力火炮', orders: [[[0, 'up']], [[3, 'up']], [[3, 'up']]], costs: [70, 70, 110], northLeaks: [0, 0, 0], lives: 10 },
    { name: '末波补城前箭塔', orders: [[[0, 'up']], [[3, 'up']], [[7, 'archer']]], costs: [70, 70, 60], northLeaks: [0, 0, 0], lives: 10 },
    { name: '升北路弩炮', orders: [[[0, 'up']], [[3, 'up']], [[8, 'up']]], costs: [70, 70, 80], northLeaks: [0, 0, 0], lives: 10 },
    { name: '先补中段并补救', orders: [[[1, 'cannon']], [[3, 'up']], [[7, 'archer']]], costs: [90, 70, 60], northLeaks: [2, 0, 0], lives: 8 },
    { name: '留钱至末波', orders: [[[0, 'up']], [], [[3, 'up'], [3, 'up']]], costs: [70, 0, 180], northLeaks: [0, 3, 0], lives: 7 },
  ];
  const replays = plans.map(({ name, orders, costs, northLeaks, lives }) => {
    const trial = structuredClone(game);
    const results = orders.map((purchase, index) => {
      const coins = trial.coins;
      buy(trial, ...purchase);
      const spent = coins - trial.coins;
      const { leaks, ticks } = fight(trial);
      assert.equal(spent, costs[index], `${name} 第 ${index + 4} 波支出`);
      assert.deepEqual(leaks, [northLeaks[index], 0], `${name} 第 ${index + 4} 波漏怪`);
      return { coins, spent, leaks, ticks, lives: trial.lives, remaining: trial.coins };
    });
    assert.ok(trial.done&&trial.lives===lives, `${name}通关余命`);
    t.diagnostic(`${name} · ${results.map(({ coins, spent, leaks, ticks, remaining, lives }, index) =>
      `第 ${index + 4} 波 ${coins} 金，花 ${spent}，结余 ${remaining}，北漏 ${leaks[0]} 南漏 ${leaks[1]}，${(ticks*.05).toFixed(1)} 秒，余 ${lives} 命`).join(' / ')}`);
    return results;
  });
  const [cannon, archer, ballista, , save] = replays.map(results => results.at(-1));
  assert.deepEqual([cannon.coins, archer.coins, ballista.coins], [956, 956, 956]);
  assert.equal(replays[3][0].remaining, 603, '漏怪后的实际补防预算');
  assert.equal(save.coins - cannon.coins, 16, '第五波留钱但漏怪，末波可用金币只多 16');
  assert.ok(archer.ticks - cannon.ticks >= 100, '三级火炮比二级火炮配箭塔早至少 5 战斗秒清场');
});
