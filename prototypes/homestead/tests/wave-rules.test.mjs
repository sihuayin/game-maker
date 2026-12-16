import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const context = vm.createContext({});
for (const file of ['../wave-schedule.js', '../core/wave-rules.js']) {
  vm.runInContext(await readFile(new URL(file, import.meta.url), 'utf8'), context);
}
const { beginDefenseWave, settleDefenseWave, advanceWaveSchedule } = context;
const state = {
  levelConfig: { spawnInterval: 1, waveReward: 5, countdown: { enabled: true, firstWaveSeconds: 3, betweenWavesSeconds: 7 }, waves: [ ['rabbit'], { reward: 9, groups: [{ enemy: 'fox', count: 1, interval: 1, after: 0 }] } ] },
  l: { waves: 2 }, wave: 0, phase: 'build', coins: 10, queue: [], enemies: [], shots: [], countdown: 3, done: false, paused: false
};
state.paused = true;
assert.equal(beginDefenseWave(state), false);
state.paused = false;
assert.equal(beginDefenseWave(state), true);
assert.equal(state.phase, 'wave');
assert.equal(state.wave, 1);
assert.equal(state.countdown, null);
assert.equal(settleDefenseWave(state), null, '未生成的敌人阻止结算');
const spawned = [];
advanceWaveSchedule(state, 0, id => spawned.push(id));
assert.deepEqual(spawned, ['rabbit']);
state.enemies.push({});
assert.equal(settleDefenseWave(state), null, '存活敌人阻止结算');
state.enemies.length = 0;
assert.equal(settleDefenseWave(state).kind, 'between-waves');
assert.equal(state.coins, 15);
assert.equal(state.phase, 'build');
assert.equal(state.countdown, 7);
assert.equal(settleDefenseWave(state), null, '奖励不能重复结算');
assert.equal(beginDefenseWave(state), true);
advanceWaveSchedule(state, 0, id => spawned.push(id));
assert.deepEqual(spawned, ['rabbit', 'fox']);
state.shots.push({});
state.paused = true;
assert.equal(settleDefenseWave(state), null);
state.paused = false;
assert.equal(settleDefenseWave(state).kind, 'victory');
assert.equal(state.coins, 24);
assert.equal(state.shots.length, 0);
assert.equal(settleDefenseWave(state), null, '胜利奖励不能重复结算');
console.log('波次开始、出怪、奖励与胜利衔接检查通过');
