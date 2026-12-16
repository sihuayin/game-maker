import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const context = vm.createContext({});
for (const file of ['../collision-geometry.js', '../enemy-animation.js', '../home-damage.js', '../core/outcome-rules.js', '../core/enemy-rules.js']) {
  vm.runInContext(await readFile(new URL(file, import.meta.url), 'utf8'), context);
}
const { positionAlongPath, spawnDefenseEnemy, advanceDefenseEnemies } = context;
const waveState = {
  l: { path: [[0,0],[120,0]] }, wave: 1, enemies: [],
  levelConfig: {
    hpMultiplier: 2, enemyModifiers: { goblin: { hp: 39, reward: 12 } },
    waves: [{ enemyModifiers: { goblin: { hp: 31, speed: 68 } } }, {}]
  }
};
const goblin = { sprite: 'goblin', hp: 55, speed: 45, reward: 10 };
const modified = spawnDefenseEnemy(waveState, goblin);
assert.deepEqual([modified.hp, modified.a.speed, modified.a.reward], [62, 68, 12], '波次覆写继承关卡配置，并在生命倍率之前生效');
waveState.wave = 2;
const regular = spawnDefenseEnemy(waveState, goblin);
assert.deepEqual([regular.hp, regular.a.speed, regular.a.reward], [78, 45, 12], '下一波恢复常规兵种');
assert.deepEqual([goblin.hp, goblin.speed, goblin.reward], [55, 45, 10], '兵种配置未被修改');
const state = { l: { path: [[0,0],[120,0],[120,120],[0,120],[0,240]] }, levelConfig: { hpMultiplier: 2 }, enemies: [], lives: 3, done: false, focus: null };
const spec = { hp: 20, speed: 40, homeDamage: 1 };
const enemy = spawnDefenseEnemy(state, spec);
assert.equal(enemy.hp, 40);
assert.equal(enemy.max, 40);
assert.deepEqual({ ...positionAlongPath(state.l.path, 130) }, { x: 120, y: 10 });
enemy.d = 110;
enemy.slow = 2;
enemy.slowFactor = 0.5;
advanceDefenseEnemies(state, 1, 60);
assert.equal(enemy.d, 130, '减速后按较低速度跨越转角');
assert.equal(enemy.previousDistance, 110);
assert.equal(enemy.walkTime, 0.5);
assert.equal(enemy.facing, 1);
assert.equal(enemy.slow, 1);
advanceDefenseEnemies(state, 1, 60);
assert.equal(enemy.slowFactor, 1, '减速到期后恢复');
enemy.d = 410;
state.focus = enemy;
const contacts = advanceDefenseEnemies(state, 1, 60);
assert.equal(contacts.length, 1);
assert.equal(contacts[0].kind, 'goal-hit');
assert.equal(state.lives, 2);
assert.equal(state.focus, null);
assert.equal(enemy.remove, true);
const nearGoal = spawnDefenseEnemy(state, { hp: 1, speed: 40, homeDamage: 3 });
nearGoal.d = 410;
const untouched = spawnDefenseEnemy(state, spec);
const result = advanceDefenseEnemies(state, 1, 60);
assert.equal(result.at(-1).kind, 'defeat');
assert.equal(state.lives, 0);
assert.equal(untouched.d, 0, '失败发生后不继续推进后续敌人');
console.log('敌人生成、移动、减速与终点接触检查通过');
