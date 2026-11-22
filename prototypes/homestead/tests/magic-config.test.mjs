import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const manifest = await json('magic/config/manifest.json');
assert.equal(manifest.version, 1);
assert.deepEqual(Object.keys(manifest).sort(), ['enemies', 'levels', 'themes', 'towers', 'version']);
const config = { version: manifest.version };
for (const key of ['towers', 'enemies', 'levels', 'themes']) config[key] = await json(`magic/config/${manifest[key]}`);
const html = await readFile(new URL('../playable-slice-prototype.html', import.meta.url), 'utf8');
const ctx = vm.createContext({});
vm.runInContext(html.slice(html.indexOf('function makeLevel('), html.indexOf('const levels=[]')), ctx);
for (const file of ['config-validator.js', 'tiled-slice.js', 'wave-schedule.js', 'collision-geometry.js', 'enemy-animation.js', 'home-damage.js', 'core/combat-rules.js', 'core/tower-actions.js', 'core/wave-rules.js', 'core/projectile-rules.js', 'core/outcome-rules.js', 'core/enemy-rules.js', 'core/tower-fire.js', 'core/game-runtime.js']) {
  vm.runInContext(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'), ctx);
}
ctx.validateGameConfig(config, manifest);
ctx.validateMapThemes(config.themes, manifest.themes);
assert.equal(config.levels.length, 1);
assert.equal(config.levels[0].id, 'ruins');
assert.equal(config.levels[0].waves.length, 4);
assert.deepEqual(Object.keys(config.towers).sort(), ['flame', 'frost', 'rune']);
assert.deepEqual(Object.keys(config.enemies).sort(), ['golem', 'sentinel', 'shade']);
const map = await json(`magic/${config.levels[0].map}`);
const level = ctx.importSliceMap(map, config.levels[0].map);
assert.equal(level.theme, 'ruins');
assert.equal(level.path.length > 1, true);
ctx.bindObstacleSprites(level, config.themes.ruins, config.levels[0].map);
ctx.bindDecorations(level, config.themes.ruins, config.levels[0].map);
ctx.bindThemeTilesets(level, config.themes.ruins, config.levels[0].map);
for (const tower of Object.values(config.towers)) {
  await access(new URL(`assets/${tower.icon.replace(/^assets\//, '')}`, root));
  for (const entry of tower.levels) for (const key of ['base', 'barrel']) await access(new URL(`assets/${entry[key]}.png`, root));
}
for (const enemy of Object.values(config.enemies)) await access(new URL(`assets/${enemy.sprite}.png`, root));
const rules = { towers: config.towers, enemies: config.enemies, tileSize: 60 };
const win = ctx.createDefenseState(0, level, config.levels[0]);
const outcomes = [];
for (let i = 0; i < 15000 && !win.done; i++) {
  for (let slot = 0; slot < level.slots.length; slot++) {
    if (win.coins >= config.towers.flame.cost && !win.towers.some(t => t.slot === slot)) ctx.buildTower(win, slot, 'flame', config.towers);
  }
  for (const tower of win.towers) {
    if (tower.level === 0 && win.coins >= config.towers.flame.levels[1].upgradeCost) ctx.upgradeTower(win, tower, config.towers);
  }
  ctx.advanceDefenseGame(win, 0.05, rules, event => { if (event.kind === 'finished') outcomes.push(event.win); });
}
assert.deepEqual(outcomes, [true], '正常资源下使用共享核心可完成四波');
const loss = ctx.createDefenseState(0, level, config.levels[0]);
for (let i = 0; i < 15000 && !loss.done; i++) ctx.advanceDefenseGame(loss, 0.05, rules);
assert.equal(loss.lives, 0, '不布防时可失败');
const retry = ctx.createDefenseState(0, level, config.levels[0]);
assert.equal(retry.lives, config.levels[0].initialLives);
assert.equal(retry.towers.length, 0);
console.log('魔法遗迹独立清单、地图、塔敌人和共享核心配置检查通过');
