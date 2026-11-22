import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';
const root = new URL('../', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const manifest = await json('stellar/config/manifest.json');
const config = { version: manifest.version };
for (const key of ['towers', 'enemies', 'levels', 'themes']) config[key] = await json('stellar/config/' + manifest[key]);
const html = await readFile(new URL('playable-slice-prototype.html', root), 'utf8');
const makeLevel = html.slice(html.indexOf('function makeLevel('), html.indexOf('const levels=[]'));
const ctx = vm.createContext({});
vm.runInContext(makeLevel, ctx);
for (const file of ['tiled-slice.js', 'config-validator.js', 'wave-schedule.js', 'collision-geometry.js', 'enemy-animation.js', 'home-damage.js', 'core/combat-rules.js', 'core/tower-actions.js', 'core/wave-rules.js', 'core/projectile-rules.js', 'core/outcome-rules.js', 'core/enemy-rules.js', 'core/tower-fire.js', 'core/game-runtime.js']) {
  vm.runInContext(await readFile(new URL(file, root), 'utf8'), ctx);
}
ctx.validateGameConfig(config, manifest);
ctx.validateMapThemes(config.themes);
const map = await json('stellar/' + config.levels[0].map);
const level = ctx.importSliceMap(map, config.levels[0].map);
assert.equal(level.theme, 'outpost');
assert.ok(level.path[0][0] > level.path.at(-1)[0], '星际关使用独立的反向路径');
for (const tower of Object.values(config.towers)) {
  await access(new URL(tower.icon, root));
  assert.notEqual(tower.levels[0].base, tower.levels[1].base, `${tower.name} 升级后应使用不同外观`);
  for (const level of tower.levels) for (const key of ['base','barrel']) await access(new URL(`assets/${level[key]}.png`, root));
}
for (const enemy of Object.values(config.enemies)) {
  await access(new URL(`assets/${enemy.sprite}.png`, root));
  assert.equal(enemy.walk?.frames.length, 4, `${enemy.name} 应有四帧移动动画`);
  assert.equal(new Set(enemy.walk.frames).size, 4, `${enemy.name} 的帧素材应独立配置`);
  for (const frame of enemy.walk?.frames || []) await access(new URL(`assets/${frame}.png`, root));
}
const theme = config.themes.outpost;
assert.equal(theme.goal, 'stellar-energy-core-v1', '星际守护目标使用独立配置素材');
await access(new URL(`assets/${theme.goal}.png`, root));
const obstacles = ctx.bindObstacleSprites(level, theme, 'stellar');
const decorations = ctx.bindDecorations(level, theme, 'stellar');
assert.ok(obstacles.some(item => item.kind === 'tree' && item.sprite === 'stellar-beacon-v1'), '星际设施使用独立信标素材');
assert.ok(obstacles.some(item => item.kind === 'rock' && item.sprite === 'stellar-supply-v1'), '星际固定障碍使用独立补给箱素材');
assert.ok(obstacles.every(item => !item.clearable), '星际验证关的设施当前是固定障碍');
assert.ok(decorations.some(item => item.kind === 'beacon' && item.sprite === 'stellar-beacon-v1'), '星际装饰使用独立信标素材');
assert.ok(decorations.some(item => item.kind === 'supply' && item.sprite === 'stellar-supply-v1'), '星际装饰使用独立补给箱素材');
await access(new URL('assets/stellar-beacon-v1.png', root));
await access(new URL('assets/stellar-supply-v1.png', root));
ctx.bindThemeTilesets(level, theme, 'stellar');
const state = ctx.createDefenseState(0, level, config.levels[0]);
assert.equal(ctx.buildTower(state, 0, 'pulse', config.towers).ok, true);
assert.equal(ctx.beginDefenseWave(state), true);
const rules = { towers: config.towers, enemies: config.enemies, tileSize: 60 };
let fired = 0, hits = 0, ended = false;
for (let i = 0; i < 2000 && !state.done && !ended; i++) ctx.advanceDefenseGame(state, 0.05, rules, event => { if (event.kind === 'fired') fired++; if (event.kind === 'hit') hits++; if (event.kind === 'wave-ended') ended = true; });
assert.ok(fired > 0 && hits > 0, '独立配置须通过共享运行入口实际发射并命中');
assert.ok(state.done || ended, '首波能结束');
// Exercise the actual stellar level and economy end-to-end, independent of browser presentation.
const win = ctx.createDefenseState(0, level, config.levels[0]);
const winEvents = [];
for (let i = 0; i < 15000 && !win.done; i++) {
  for (let slot = 0; slot < level.slots.length; slot++) {
    if (win.coins >= config.towers.nova.cost && !win.towers.some(t => t.slot === slot)) ctx.buildTower(win, slot, 'nova', config.towers);
  }
  for (const tower of win.towers) {
    if (tower.level === 0 && win.coins >= config.towers.nova.levels[1].upgradeCost) ctx.upgradeTower(win, tower, config.towers);
  }
  ctx.advanceDefenseGame(win, 0.05, rules, e => { if (e.kind === 'finished') winEvents.push(e.win); });
}
assert.deepEqual(winEvents, [true], '正常资源和配置可通过四波');
assert.equal(win.wave, config.levels[0].waves.length);
const loss = ctx.createDefenseState(0, level, config.levels[0]);
const lossEvents = [];
for (let i = 0; i < 15000 && !loss.done; i++) ctx.advanceDefenseGame(loss, 0.05, rules, e => { if (e.kind === 'finished') lossEvents.push(e.win); });
assert.deepEqual(lossEvents, [false], '不布防时会按真实关卡配置失败');
const retry = ctx.createDefenseState(0, level, config.levels[0]);
assert.equal(retry.coins, config.levels[0].initialCoins);
assert.equal(retry.lives, config.levels[0].initialLives);
assert.equal(retry.wave, 0);
assert.equal(retry.towers.length, 0);
assert.equal(retry.enemies.length, 0);
console.log('星际独立配置、反向地图、四波胜利、失败及重开规则检查通过');
