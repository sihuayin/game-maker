// Helpers live inside the bundle that contains the baseline rule functions.
export function fordEngine() {
  const originalSpawn = spawnDefenseEnemy;
  const originalAdvanceEnemies = advanceDefenseEnemies;
  return {
    buildBarracks, buildTower, upgradeTower, createDefenseState, advanceDefenseGame,
    beginDefenseWave, defenseGateAvailable, enemyBeforeDefenseFork, switchDefenseRouteGate,
    positionAlongPath, stepDefenseGame,
    install(instrument) {
      spawnDefenseEnemy = (...args) => {
        const enemy = originalSpawn(...args);
        instrument.spawn(enemy);
        return enemy;
      };
      advanceDefenseEnemies = (...args) => {
        const contacts = originalAdvanceEnemies(...args);
        instrument.move(args[0]);
        return contacts;
      };
    }
  };
}

export function createFordsReplay(engine, content, base) {
  const spawns = (enemy, times, route) => times.map(at => ({ enemy, at, ...(route ? { route } : {}) }));
  const newWave = (index, units) => ({
    ...base.waves[index], timing: { front: 'brute', rear: 'goblin' },
    spawns: units.flat().sort((a, b) => a.at - b.at)
  });
  const formations = {
    current: base.waves.slice(3),
    opposed: [
      newWave(3, [
        spawns('brute', [0, .8]),
        spawns('raider', [.2, 1.05, 2.8]),
        spawns('raider', [2.6, 3.45], 'north'),
        spawns('goblin', [5.75, 6.11, 6.47, 6.83, 8.05, 8.41, 8.77, 9.13])
      ]),
      newWave(4, [
        spawns('brute', [0, .68, 1.36]),
        spawns('raider', [.45, 1.2, 2.05]),
        spawns('raider', [2.65, 3.35, 4.05], 'south'),
        spawns('brute', [1.85], 'south'),
        spawns('goblin', [7.85, 8.02, 8.19, 8.36, 8.53, 9.48, 9.65, 9.82, 9.99])
      ])
    ]
  };

  // Preserve both waves' total enemy counts, with one wave-four raider reassigned to the fixed side.
  formations.compact = [
    newWave(3, [
      spawns('brute', [0, .75]),
      spawns('raider', [.1, .98]),
      spawns('raider', [1.85, 2.18, 2.52], 'north'),
      spawns('goblin', [5.45, 5.68, 5.91, 6.14, 7.65, 7.88, 8.11, 8.34])
    ]),
    newWave(4, [
      spawns('brute', [0, .68, 1.36]),
      spawns('raider', [.45, 1.2, 2.05]),
      spawns('raider', [.55, 2.05, 3.45], 'south'),
      spawns('brute', [.9], 'south'),
      spawns('goblin', [7.72, 7.86, 8, 8.14, 8.28, 8.42, 9.40, 9.54, 9.68])
    ])
  ];

  const dt = 1 / 60;
  const rules = { tileSize: 60, towers: content.towers, enemies: content.enemies };
  let capture = null;
  engine.install({
    spawn(enemy) {
      if (capture) capture.units.set(enemy, {
        id: capture.units.size, type: enemy.a.sprite, fixed: !enemy.gateControlled, at: capture.time, route: enemy.route
      });
    },
    move(state) {
      if (!capture) return;
      for (const enemy of state.enemies) {
        const unit = capture.units.get(enemy);
        unit.route = enemy.route;
        if (enemy.d >= state.routeGate.forkDistance) unit.fork ??= capture.time;
        if (enemy.d >= bridgeDistances[enemy.route].bank && !enemy.remove) unit.bank ??= capture.time;
        if (enemy.d >= bridgeDistances[enemy.route].mid && !enemy.remove) unit.bridge ??= capture.time;
      if (enemy.blockedBy && enemy.d >= state.routeGate.forkDistance) unit.block ??= capture.time;
      }
    }
  });

  const bridgeDistances = Object.fromEntries(Object.entries(base.paths).map(([route,path]) => {
    const bridge = base.routeGate.bridges[route];
    const distanceToBank = path.slice(1,5).reduce((sum, point, i) =>
      sum + Math.hypot(point[0] - path[i][0], point[1] - path[i][1]), 0);
    return [route, { bank: distanceToBank, mid: distanceToBank + Math.hypot(bridge[0] - path[4][0], bridge[1] - path[4][1]) }];
  }));

  const initial = [
    [[3, 'barracks'], [4, 'flame']],
    [[0, 'barracks'], [1, 'ballista']]
  ];
  const plans = {
    merge: { third: [[2,'cannon']], buys: [[],[]] },
    north: { third: [[2,'archer']], buys: [[[1,'upgrade']],[[6,'ballista']]] },
    south: { third: [[2,'archer']], buys: [[[4,'upgrade']],[[5,'cannon']]] },
    both: { third: [[2,'archer']], buys: [[[1,'upgrade'],[4,'upgrade']],[]] },
    lean: { third: [[2,'archer']], buys: [[],[]] },
    repair: { third: [[2,'archer']], buys: [[],[[6,'archer']]] }
  };

  function setup(formation) {
    const waves = [...base.waves.slice(0, 3), ...formations[formation]];
    const level = { ...base, waves };
    return engine.createDefenseState(3, { ...level, cells: [], obstacles: [], waves: waves.length }, level);
  }

  function buy(game, items) {
    const before = game.coins;
    const list = items.map(([slot, type]) => {
      const owned = game.towers.find(tower => tower.slot === slot);
      const coins = game.coins;
      const result = type === 'barracks' ? engine.buildBarracks(game, slot, content.barracks)
        : type === 'upgrade' ? engine.upgradeTower(game, owned, content.towers)
        : engine.buildTower(game, slot, type, content.towers);
      if (!result.ok) throw new Error(`第 ${game.wave + 1} 波 ${slot} ${type} ${result.reason}`);
      return { slot, type: type === 'upgrade' ? owned.type : type, level: type === 'upgrade' ? owned.level + 1 : 1, cost: coins - game.coins };
    });
    return { before, spent: before - game.coins, list };
  }

  function play(game, choice, items, { frames = false, speed = 1, previewAt = Infinity } = {}) {
    const budget = buy(game, items);
    const wave = game.levelConfig.waves[game.wave];
    const livesBefore = game.lives;
    const prep = game.countdown;
    const towers = [...game.barracks.map(b => ({ slot: b.slot, type: 'barracks', level: b.level + 1, rally: b.rally })),
      ...game.towers.map(t => ({ slot: t.slot, type: t.type, level: t.level + 1 }))];
    // The production countdown runs in real time. The battle simulation uses the shared 60-Hz substep.
    while (game.countdown > dt + 1e-7) engine.advanceDefenseGame(game, dt, { ...rules, speed });
    if (!engine.beginDefenseWave(game)) throw new Error('无法开波');
    const info = { time: 0, units: new Map() };
    const kills = [], multi = [], replay = [], leaks = { north: 0, south: 0 };
    const windows = { split: [], ideal: [] };
    const startRoute = game.routeGate.route;
    let openThrough = null, turn = null, settled = null, stocks = [], attackers = [], nextFrame = 0, readyStart = null, bestUntil = null;
    const frontCount = wave.spawns.filter(unit => !unit.route && unit.enemy === 'brute').length;
    capture = info;

    for (let tick = 0; game.phase === 'wave' && !game.done; tick++) {
      if (tick > 60 * 160) throw new Error('回放超时');
      const t = info.time;
      const available = engine.defenseGateAvailable(game);
      const previewing = Array.isArray(previewAt)
        ? previewAt.some(([start, end]) => t + 1e-8 >= start && (end === null || t < end - 1e-8))
        : t + 1e-8 >= previewAt;
      const active = game.enemies.filter(unit => unit.gateControlled);
      const movable = game.queue.filter(unit => !unit.route).length
        + active.filter(unit => engine.enemyBeforeDefenseFork(unit, game.routeGate)).length;
      const crossed = [...info.units.values()].filter(unit => !unit.fixed && unit.fork !== undefined);
      const locked = active.length + game.queue.filter(unit => !unit.route).length - movable;
      const ready = available && crossed.filter(unit => unit.type === 'brute').length === frontCount
        && !crossed.some(unit => unit.type === 'goblin');
      if (available) openThrough = t;
      if (available && locked) windows.split.push(t);
      if (ready) {
        windows.ideal.push(t);
        readyStart ??= t;
        bestUntil = t;
      }
      if (!turn && (typeof choice === 'number' && t + 1e-8 >= choice
          || choice === 'early' && t + 1e-8 >= 1
          || choice === 'late' && available && locked > 0 && crossed.some(unit => unit.type === 'goblin')
          || choice === 'split' && ready)) {
        if (engine.switchDefenseRouteGate(game)) turn = { t, route: game.routeGate.route, locked, movable };
        else if (typeof choice === 'number') turn = { t, rejected: true };
      }
      if (frames && t + 1e-8 >= nextFrame) {
        nextFrame += .1;
        replay.push([t, game.lives, game.coins, available && !game.routeGate.used ? locked : -1, movable, game.routeGate.route, ready, game.enemies.map(enemy => {
          const point = engine.positionAlongPath(game.l.paths[enemy.route], enemy.d);
          return [info.units.get(enemy).id, Math.round(point.x), Math.round(point.y), Math.round(100 * enemy.hp / enemy.max), Boolean(enemy.blockedBy)];
        }), attackers, stocks]);
        attackers = [];
        stocks = [];
      }
      const step = available && !turn && previewing ? dt / 2 : dt;
      info.time += step;
      engine.stepDefenseGame(game, step, rules, event => {
        if (event.kind === 'goal-contact') {
          leaks[event.contact.route]++;
          if (frames) stocks.push([event.contact.route, game.lives]);
        }
        if ((event.kind === 'hit' || event.kind === 'soldier-hit') && event.hit?.kind === 'enemy-defeated') {
          const unit = info.units.get(event.target);
          const type = event.towerType || 'barracks';
          const point = engine.positionAlongPath(game.l.paths[event.target.route], event.target.d);
          kills.push({ t: info.time, route: unit.route, type, enemy: unit.type });
          if (frames) attackers.push([type, Math.round(point.x), Math.round(point.y), 1]);
        }
        if (event.kind === 'multi-kill') {
          multi.push({ t: info.time, type: event.towerType, count: event.count, slot: event.sourceSlot });
          if (frames) attackers.push([event.towerType, Math.round(event.impact.x), Math.round(event.impact.y), event.count]);
        }
        if (event.kind === 'wave-ended' || event.kind === 'finished') settled = event;
      });
    }
    if (frames) replay.push([info.time, game.lives, game.coins, -1, 0, game.routeGate.route, false, [], attackers, stocks]);
    capture = null;
    const maxAttack = multi.reduce((best, event) => !best || event.count > best.count ? event : best, null);
    const peak = Math.max(0, ...kills.map((kill, i) => kills.slice(i).filter(next => next.t - kill.t <= .8 + 1e-8).length));
    const intervals = times => times.reduce((runs, t) => {
      const last = runs.at(-1);
      if (last && t - last[1] < dt * 1.5) last[1] = t;
      else runs.push([t, t]);
      return runs;
    }, []);
    return {
      wave: game.wave, budget, prep, livesBefore, lives: game.lives, endCoins: game.coins, leaks, towers,
      startRoute, turn, openThrough, ideal: intervals(windows.ideal), split: intervals(windows.split), duration: info.time, readyStart, bestUntil,
      arrivals: [...info.units.values()], firstKill: kills[0]?.t, lastKill: kills.at(-1)?.t, kills: kills.length, peak,
      maxAttack, multi, supply: settled?.baseReward ?? 0, clean: settled?.bonus ?? 0, won: settled?.win ?? false,
      ...(frames ? { replay } : {})
    };
  }

  function simulate(formation, plan, choices, { frames = false, speed = 1, debug = false, previews = [] } = {}) {
    const layout = plans[plan], game = setup(formation);
    const start = [
      play(game, 1, initial[0], { speed }),
      play(game, 'keep', initial[1], { speed }),
      play(game, 11.75, layout.third, { speed })
    ];
    const fourth = play(game, choices[0], layout.buys[0], { frames, speed, previewAt: previews[0] });
    const fifth = game.done ? null : play(game, choices[1], layout.buys[1], { frames, speed, previewAt: previews[1] });
    return { ...(debug ? { start } : {}), fourth, fifth };
  }
  return { base, formations, plans, simulate };
}
