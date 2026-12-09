import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import vm from 'node:vm';

const scope = vm.createContext({});
for (const file of ['campaign', 'model', 'progress']) vm.runInContext(await readFile(new URL(`../siege/${file}.js`, import.meta.url), 'utf8'), scope);
const {M, P, C} = vm.runInContext('({M:KingdomSiegeModel,P:KingdomSiegeProgress,C:KingdomSiegeCampaign})', scope);
const json = value => JSON.parse(JSON.stringify(value));
const builds = ['pierce-return', 'pierce-split', 'fan-return', 'fan-split'];
function drive(levelIndex, build, policy = 'opening', seed = 1) {
  const s = M.create({levelIndex, seed, runId: `test-${levelIndex}-${build}-${policy}-${seed}`});
  const [barrel, core] = build.split('-');
  M.begin(s); M.start(s);
  let steps = 0;
  const snapshots = new Set();
  while (!['won', 'lost'].includes(s.phase) && steps++ < 16000) {
    if (s.phase === 'choose-barrel') M.equip(s, barrel);
    if (s.phase === 'choose-core') M.equip(s, core);
    if (['approach', 'wave'].includes(s.phase)) M.prioritize(s, policy === 'opening' ? s.waveClock < 4 ? 'pods' : 'hull' : policy);
    if (!snapshots.has(s.phase)) { assert.ok(M.validSnapshot(s), `valid ${s.phase}`); snapshots.add(s.phase); }
    M.advance(s, .02);
  }
  assert.ok(['won', 'lost'].includes(s.phase), 'no stalled encounters');
  return s;
}

const runs = [];
for (let level = 0; level < C.levels.length; level++) {
  for (const build of builds) {
    const states = ['hull', 'pods', 'opening'].map(policy => {
      const s = drive(level, build, policy);
      runs.push({level: level + 1, build, policy, phase: s.phase, lives: s.lives, seconds: +s.clock.toFixed(2), leaks: s.stats.leaks, bombardments: s.stats.castleHits});
      return s;
    });
    assert.ok(states.some(s => s.phase === 'won'), `level ${level + 1} has a free viable strategy for ${build}`);
    for (const s of states.filter(s => s.phase === 'won')) {
      assert.equal(s.loot.length, 3);
      assert.ok(s.loot.every(loot => loot.installed));
      assert.equal(s.stats.machinesKilled, 4);
      assert.ok(s.evolved && s.investment === 'helper');
    }
  }
}
// Both authored variants are playable; the choice is stable across serialization.
for (const seed of [0, 1]) for (const build of builds) assert.equal(drive(3, build, 'opening', seed).phase, 'won');

const first = M.create();
assert.equal(M.equip(first, 'fan'), false);
M.begin(first); M.start(first);
for (let i = 0; i < 30; i++) M.advance(first, .02);
assert.equal(first.phase, 'approach');
assert.equal(first.clock, 0);
assert.equal(first.stats.shots, 0);
assert.equal(first.stats.summoned, 0);
assert.equal(first.lives, first.maxLives);
const resumed = M.restore(M.snapshot(first));
for (let i = 0; i < 300; i++) { M.advance(first, .02); M.advance(resumed, .02); }
assert.deepEqual(json(first), json(resumed), 'checkpoint continues the same battle without replaying elapsed time');
// Restore moving projectiles, the reward choice and both installation transitions.
const checkpointed = M.create({levelIndex: 1});
M.begin(checkpointed); M.start(checkpointed);
const recoveredPhases = new Set();
let iterations = 0;
while (!['won', 'lost'].includes(checkpointed.phase) && iterations++ < 14000) {
  const phase = checkpointed.phase;
  if (!recoveredPhases.has(phase) && (phase !== 'wave' || checkpointed.bullets.length)) {
    const restored = M.restore(M.snapshot(checkpointed));
    for (let i = 0; i < 20; i++) { M.advance(checkpointed, .02); M.advance(restored, .02); }
    assert.deepEqual(json(checkpointed), json(restored), `complete ${phase} checkpoint`);
    recoveredPhases.add(phase);
  }
  if (checkpointed.phase === 'choose-barrel') M.equip(checkpointed, 'fan');
  if (checkpointed.phase === 'choose-core') M.equip(checkpointed, 'split');
  M.advance(checkpointed, .02);
}
for (const phase of ['approach', 'wave', 'recover', 'choose-barrel', 'choose-core', 'installing']) assert.ok(recoveredPhases.has(phase));

const storage = new Map([['kingdom-defense-progress-v1', 'classic-save-preserved']]);
const adapter = {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)};
const store = P.create(adapter);
assert.equal(store.load().unlocked, 0);
assert.throws(() => store.save(M.create({levelIndex: 4})), /关卡进度/);
for (let level = 0; level < 5; level++) {
  const s = drive(level, 'pierce-return');
  const a = store.save(s), b = store.save(s);
  assert.deepEqual(json(a.cleared), json(b.cleared), 'repeated result saves do not duplicate wins');
  assert.equal(b.builds[level].length, 1);
  assert.equal(b.unlocked, Math.min(level + 1, 4));
}
const reloaded = P.create(adapter).load();
assert.deepEqual(json(reloaded.cleared), [0, 1, 2, 3, 4]);
assert.equal(reloaded.active.phase, 'won');
store.save(M.create({levelIndex: 0}));
assert.equal(store.value().unlocked, 4, 'replaying the opening keeps chapter progress');
assert.equal(storage.get('kingdom-defense-progress-v1'), 'classic-save-preserved');
storage.set(P.key, '{damaged');
const broken = P.create(adapter);
assert.throws(() => broken.load(), /原始内容已保留/);
assert.equal(storage.get(P.key), '{damaged');
assert.ok(broken.restoreBackup().cleared.includes(4));
assert.equal(storage.get(P.key + '-before-recovery'), '{damaged');

let rejectWrites = true;
const failing = P.create({getItem: () => null, setItem() { if (rejectWrites) throw new Error('quota'); }});
failing.load();
assert.throws(() => failing.save(M.create()), /写入失败/);
assert.equal(failing.value().revision, 0, 'in-memory progress only commits after verified storage');

const malformed = M.snapshot(first);
malformed.encounters[0].machine.hull = 1;
assert.equal(M.validSnapshot(malformed), false, 'save content cannot silently replace authored encounter rules');
const badCounters = M.snapshot(first); badCounters.stats.shots = null;
assert.equal(M.validSnapshot(badCounters), false, 'incomplete numeric counters are rejected');

const report = {format: 'kingdom-siege-chapter-one/1', date: '2026-12-09', method: 'Deterministic model stepping; no inference of human comprehension, win rate or retention.', runs};
await writeFile(new URL('../evidence/siege-chapter-one-model-2026-12-09.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(`Chapter one: ${runs.length} build/target runs; all five levels and four builds have a viable free path; snapshot, unlock, replay, backup and failed-write checks passed.`);
