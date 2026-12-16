import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const context = vm.createContext({});
for (const file of ['../wave-schedule.js', '../core/combat-rules.js', '../core/tower-actions.js']) {
  vm.runInContext(await readFile(new URL(file, import.meta.url), 'utf8'), context);
}
const { resolveCombatHit, buildTower } = context;
const state = { coins: 0, levelConfig: { killRewardMultiplier: 0.6 }, focus: null,
  l: { cells: [['obstacle','obstacle']], slots: [] }, towers: [], done: false, paused: false };
const enemy = { a: { reward: 14 }, hp: 10, slow: 0, d: 5 };
const armored = { a: { reward: 14, damageReduction: 0.25, slowResistance: 0.5 }, hp: 100, slow: 0, d: 5 };
assert.equal(resolveCombatHit(state, armored, { damage: 20, attack: 'splash', slowEffect: { duration: 2, factor: 0.4 } }, 60).kind, 'hit');
assert.equal(armored.hp, 85);
assert.equal(armored.slowFactor, 0.7);
state.focus = enemy;
assert.equal(resolveCombatHit(state, enemy, { damage: 5, attack: 'single' }, 60).kind, 'hit');
assert.equal(state.coins, 0);
assert.equal(resolveCombatHit(state, enemy, { damage: 5, attack: 'single' }, 60).kind, 'enemy-defeated');
assert.equal(state.coins, 8);
assert.equal(state.focus, null);
assert.equal(resolveCombatHit(state, enemy, { damage: 5, attack: 'single' }, 60), null);
assert.equal(state.coins, 8, '击败奖励只发放一次');
const obstacle = { hp: 8, reward: 25, cells: [[0, 0], [1, 0]], buildCells: [[1, 0]] };
state.focus = obstacle;
const result = resolveCombatHit(state, obstacle, { damage: 8, attack: 'single' }, 60);
assert.equal(result.kind, 'obstacle-cleared');
assert.equal(state.coins, 33);
assert.deepEqual(state.l.cells, [['grass','build']]);
assert.equal(state.l.slots.length, 1);
assert.deepEqual(Array.from(state.l.slots[0]), [90, 30]);
assert.equal(state.focus, null);
assert.equal(resolveCombatHit(state, obstacle, { damage: 8, attack: 'single' }, 60), null);
assert.equal(state.coins, 33, '清障奖励只发放一次');
assert.equal(buildTower(state, 0, 'tower', { tower: { cost: 20 } }).ok, true);
assert.equal(state.coins, 13, '解锁格可建塔并扣费');
console.log('击败奖励、跨格清障与解锁建造规则检查通过');
