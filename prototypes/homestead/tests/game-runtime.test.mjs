import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const context = vm.createContext({});
for (const file of ['wave-schedule.js', 'collision-geometry.js', 'enemy-animation.js', 'home-damage.js', 'core/combat-rules.js', 'core/tower-actions.js', 'core/wave-rules.js', 'core/projectile-rules.js', 'core/outcome-rules.js', 'core/enemy-rules.js', 'core/tower-fire.js', 'core/game-runtime.js']) {
  vm.runInContext(await readFile(new URL('../' + file, import.meta.url), 'utf8'), context);
}
const { createDefenseState, buildTower, beginDefenseWave, advanceDefenseGame } = context;
const base = { path: [[0, 0], [1000, 0]], cells: [['build']], slots: [[100, 20]], obstacles: [], waves: 2 };
const level = { initialCoins: 100, initialLives: 10, hpMultiplier: 1, spawnInterval: 0.5, waveReward: 7, waves: [['bot'], ['bot']], countdown: { enabled: true, firstWaveSeconds: 0.1, betweenWavesSeconds: 0.1 } };
const rules = { tileSize: 60, enemies: { bot: { hp: 10, speed: 30, reward: 3 } }, towers: { cannon: { cost: 20, levels: [{ range: 200, damage: 10, interval: 0.3, projectileSpeed: 200, projectileLifetime: 3, attack: 'single', color: '#fff' }] } } };
const state = createDefenseState(0, base, level);
assert.equal(buildTower(state, 0, 'cannon', rules.towers).ok, true);
assert.equal(state.coins, 80);
state.paused = true;
advanceDefenseGame(state, 1, rules);
assert.equal(state.wave, 0, '暂停时倒计时和战斗均不推进');
state.paused = false;
let events = [];
for (let i = 0; i < 1000 && !state.done; i++) advanceDefenseGame(state, 0.05, rules, e => events.push(e.kind));
assert.equal(state.done, true, '完整流程达到胜利');
assert.equal(state.phase, 'done');
assert.equal(state.wave, 2);
assert.equal(state.lives, 10);
assert.equal(state.coins, 100, '两次击杀和波次奖励各结算一次');
assert.equal(events.filter(e => e === 'wave-started').length, 2);
assert.equal(events.filter(e => e === 'hit').length, 2);
assert.equal(events.filter(e => e === 'wave-ended').length, 1);
assert.equal(events.filter(e => e === 'finished').length, 1);
assert.ok(events.indexOf('fired') < events.indexOf('impact'));
assert.ok(events.indexOf('impact') < events.indexOf('hit'));
assert.equal(base.cells[0][0], 'build');
assert.equal(base.slots.length, 1, '每局地图状态独立');
const loss = createDefenseState(0, { ...base, waves: 1 }, { ...level, initialLives: 1, waves: [['bot']], countdown: { enabled: false } });
assert.equal(beginDefenseWave(loss), true);
events = [];
for (let i = 0; i < 1500 && !loss.done; i++) advanceDefenseGame(loss, 0.05, rules, e => events.push(e.kind));
assert.equal(loss.done, true);
assert.equal(loss.lives, 0);
assert.equal(events.filter(e => e === 'finished').length, 1);
assert.ok(events.indexOf('goal-contact') < events.indexOf('finished'));
console.log('统一运行入口覆盖真实波次、命中、胜利、失败和暂停');

for(const [attack,shape] of [['pierce',{pierce:{targets:2,halfWidth:13,secondaryDamage:.6}}],['cone',{coneDegrees:60}],['splash',{splashRadius:35}]]){
 const paths={north:[[0,80],[1000,80]],south:[[0,360],[1000,360]]};
 const battle=createDefenseState(0,{...base,path:paths.north,paths,slots:[[30,80],[30,360]],waves:1},
  {...level,waves:[{spawns:[{enemy:'bot',at:10}]}]});
 const stats={...rules.towers.cannon.levels[0],range:145,damage:20,attack,...shape};
 const combat={...rules,towers:{siege:{cost:20,levels:[stats]}}};
 for(const slot of [0,1])assert.ok(buildTower(battle,slot,'siege',combat.towers).ok);
 beginDefenseWave(battle);
 for(const route of Object.keys(paths))for(const distance of [102,115]){
  context.spawnDefenseEnemy(battle,combat.enemies.bot,route).d=distance;
 }
 const trace=[];
 advanceDefenseGame(battle,.05,combat,event=>trace.push(event));
 assert.deepEqual(trace.filter(event=>event.kind==='fired').map(event=>event.shot.sourceSlot),[0,1],`${attack} 两座同类塔能同时开火`);
 if(attack==='splash'){
  assert.ok(!trace.some(event=>event.kind==='multi-kill'),'炮弹出膛时还未结算多杀');
  assert.ok(context.removeTower(battle,battle.towers[1]).ok,'炮弹飞行时可以拆除原出手塔');
  for(let i=0;i<10;i++)advanceDefenseGame(battle,.05,combat,event=>trace.push(event));
 }
 const kills=trace.filter(event=>event.kind==='multi-kill').map(event=>[event.sourceSlot,event.count]);
 assert.deepEqual(kills,[[0,2],[1,2]],`${attack} 的多杀逐次关联自己的出手地基`);
 assert.equal(battle.coins,72,'四名敌人的赏金各结算一次');
}
