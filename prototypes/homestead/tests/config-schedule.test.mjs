import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const root = new URL('../', import.meta.url);
const read = relative => readFile(new URL(relative, root), 'utf8');
const context = vm.createContext({});
vm.runInContext(await read('config-validator.js'), context);
vm.runInContext(await read('wave-schedule.js'), context);
vm.runInContext(await read('map-scale.js'), context);
vm.runInContext(await read('home-damage.js'), context);
const config = JSON.parse(await read('config/game.json'));
context.validateGameConfig(config);
const manifest = JSON.parse(await read('config/manifest.json'));
const split = { version: manifest.version };
for (const key of ['towers', 'enemies', 'levels']) split[key] = JSON.parse(await read('config/' + manifest[key]));
context.validateGameConfig(split);
const armoredConfig = structuredClone(split);
for (const value of [0, 0.4, 0.99]) {
  armoredConfig.enemies.rabbit.damageReduction = value;
  context.validateGameConfig(armoredConfig);
}
for (const value of [-0.1, 1, '0.2', null]) {
  armoredConfig.enemies.rabbit.damageReduction = value;
  assert.throws(() => context.validateGameConfig(armoredConfig), /rabbit.damageReduction/);
}
const expandedConfig = structuredClone(split);
expandedConfig.enemies.rabbit.slowResistance = 0.5;
expandedConfig.towers.berry.levels[0].targetMode = 'strongest';
expandedConfig.towers.berry.levels[0].slowEffect = { duration: 2, factor: 0.5 };
context.validateGameConfig(expandedConfig);
for (const value of [-1, 1.1, '0.5']) {
  expandedConfig.enemies.rabbit.slowResistance = value;
  assert.throws(() => context.validateGameConfig(expandedConfig), /slowResistance/);
}
expandedConfig.enemies.rabbit.slowResistance = 1;
expandedConfig.towers.berry.levels[0].targetMode = 'invalid';
assert.throws(() => context.validateGameConfig(expandedConfig), /targetMode/);
expandedConfig.towers.berry.levels[0].targetMode = 'fastest';
expandedConfig.towers.berry.levels[0].slowEffect.factor = 1.1;
assert.throws(() => context.validateGameConfig(expandedConfig), /slowEffect.factor/);
expandedConfig.towers.berry.levels[0].slowEffect.factor = 0.5;
expandedConfig.towers.ice.levels[0].slowEffect = { duration: 2, factor: 0.5 };
assert.throws(() => context.validateGameConfig(expandedConfig), /slowEffect/);
assert.equal(context.enemyKillReward({reward: 14}, {}), 14);
assert.equal(context.enemyKillReward({reward: 14}, {killRewardMultiplier: .6}), 8);
assert.equal(context.enemyKillReward({reward: 27}, {killRewardMultiplier: .6}), 16);
assert.equal(context.enemyKillReward({reward: 14}, {killRewardMultiplier: 0}), 0);
const invalidRewardMultiplier = structuredClone(split);
invalidRewardMultiplier.levels[0].killRewardMultiplier = -1;
assert.throws(() => context.validateGameConfig(invalidRewardMultiplier), /killRewardMultiplier/);
const timed = {enabled:true, firstWaveSeconds:30, betweenWavesSeconds:20};
assert.equal(context.waveCountdown({countdown:timed}, 0), 30);
assert.equal(context.waveCountdown({countdown:timed}, 1), 20);
assert.equal(context.waveCountdown({}, 0), null);
assert.equal(context.waveCountdown({countdown:{...timed,enabled:false}}, 0), null);
const timer = {phase:'build',done:false,countdown:2};
assert.equal(context.advanceWaveCountdown(timer, 1.25), false);
assert.equal(timer.countdown, .75);
assert.equal(context.advanceWaveCountdown(timer, .75), true);
timer.phase='wave'; assert.equal(context.advanceWaveCountdown(timer, 10), false);
const disabledTimer = {phase:'build',done:false,countdown:null};
assert.equal(context.advanceWaveCountdown(disabledTimer, 100), false);
const badTimer = structuredClone(split);
badTimer.levels[0].countdown = {...timed, firstWaveSeconds:-1};
assert.throws(() => context.validateGameConfig(badTimer), /countdown.firstWaveSeconds/);
badTimer.levels[0].countdown = {...timed, enabled:'yes'};
assert.throws(() => context.validateGameConfig(badTimer), /countdown.enabled/);
console.log('波次倒计时、手动模式和配置错误检查通过');
const wave = { reward: 7, groups: [
  { enemy: 'rabbit', count: 2, interval: 0.5, after: 2 },
  { enemy: 'fox', count: 2, interval: 0, after: 0 }
] };
config.levels[0].waves[0] = wave;
context.validateGameConfig(config);
const schedule = context.createWaveSchedule(wave, config.levels[0]);
const state = { queue: schedule.queue, clock: 0 }, spawned = [];
context.advanceWaveSchedule(state, 0, id => spawned.push(id));
assert.deepEqual(spawned, ['rabbit']);
context.advanceWaveSchedule(state, 0.5, id => spawned.push(id));
assert.deepEqual(spawned, ['rabbit', 'rabbit']);
context.advanceWaveSchedule(state, 2, id => spawned.push(id));
assert.deepEqual(spawned, ['rabbit', 'rabbit', 'fox', 'fox']);
assert.equal(schedule.reward, 7);
wave.groups[0].enemy = 'missing';
assert.throws(() => context.validateGameConfig(config), /未知怪物/);
console.log('配置兼容、波次调度及错误校验通过');
const mapContext = vm.createContext({
  URL,
  makeLevel: (name, route, builds, obstacles, waves, width, height, tile) => ({ name, route, builds, obstacles, waves, width, height, tile })
});
vm.runInContext(await read('tiled-slice.js'), mapContext);
const map = JSON.parse(await read('maps/forest.json'));
const original = mapContext.importSliceMap(map, 'forest.json');
assert.equal(original.width, 16);
map.height += 2;
for (const layer of map.layers) {
  if (layer.type !== 'tilelayer') continue;
  layer.data.push(...Array(2 * map.width).fill(layer.name === 'ground' ? 1 : 0));
  layer.height = map.height;
}
const expanded = mapContext.importSliceMap(map, 'expanded.json');
assert.equal(expanded.height, 12);
assert.equal(expanded.route.length, original.route.length);
map.tilewidth = 30;
assert.throws(() => mapContext.importSliceMap(map, 'expanded.json'), /瓦片/);
console.log('原始与扩展地图导入通过，未支持的瓦片尺寸被拒绝');

const scaled = context.scaleCombatForMap(split, 90);
assert.equal(scaled.towers.seed.levels[0].range * 1.5, split.towers.seed.levels[0].range);
assert.equal(scaled.enemies.rabbit.speed * 1.5, split.enemies.rabbit.speed);
assert.equal(scaled.towers.seed.cost, split.towers.seed.cost);
console.log('不同瓦片尺寸保留世界像素的射程与速度');

const themes = JSON.parse(await read('config/' + manifest.themes));
context.validateMapThemes(themes);
const decoratedMap = JSON.parse(await read('maps/forest-revised.json'));
const decorated = mapContext.importSliceMap(decoratedMap, 'decorated.json');
const boundDecor = mapContext.bindDecorations(decorated, themes.forest, 'decorated.json');
assert.ok(boundDecor.some(item => item.sprite === 'forest-flower'));
assert.ok(boundDecor.some(item => item.sprite === 'forest-rock-b'));
const conflictingDecor = structuredClone(decoratedMap);
const firstDecor = conflictingDecor.layers.find(layer => layer.name === 'decorations').objects[0];
const buildPoint = conflictingDecor.layers.find(layer => layer.name === 'buildable').objects[0];
firstDecor.x = buildPoint.x; firstDecor.y = buildPoint.y;
assert.throws(() => mapContext.importSliceMap(conflictingDecor, 'conflict.json'), /decorations: 格子冲突/);
const missingDecor = structuredClone(decoratedMap);
missingDecor.layers.find(layer => layer.name === 'decorations').objects[0].name = 'unknown';
assert.throws(() => mapContext.bindDecorations(mapContext.importSliceMap(missingDecor, 'missing.json'), themes.forest, 'missing.json'), /主题缺少/);
console.log('装饰层不占用玩法空间，并校验主题素材与格子冲突');
const custom = { ...themes, desert: { ...themes.forest } };
context.validateMapThemes(custom);
assert.throws(() => context.validateMapThemes({ desert: { ground: '../bad', paving: 'road', objects: { tree: ['tree'], rock: ['rock'] } } }), /素材无效/);
map.tilewidth = 60; map.tileheight = 60;
map.properties.find(p => p.name === 'theme').value = 'desert';
assert.equal(mapContext.importSliceMap(map, 'custom.json').theme, 'desert');
console.log('地图主题配置与引用校验通过');
const originalGid = map.layers.find(layer => layer.name === 'ground').data[0];
map.layers.find(layer => layer.name === 'ground').data[0] = 18;
const changed = mapContext.importSliceMap(map, 'custom.json');
assert.equal(changed.groundTiles[0], 18, 'Tiled ground GID reaches the runtime');
assert.equal(changed.roadTiles.length, map.width * map.height);
map.layers.find(layer => layer.name === 'ground').data[0] = 0;
assert.throws(() => mapContext.importSliceMap(map, 'custom.json'), /ground \(0,0\): 瓦片编号无效/);
map.layers.find(layer => layer.name === 'ground').data[0] = originalGid;
console.log('Tiled 地面和道路编号传递及错误定位通过');

assert.equal(context.homeDamageStage(3, 3), 0, 'a full three-life home is undamaged');
assert.equal(context.homeDamageStage(6, 10), 1);
assert.equal(context.homeDamageStage(3, 10), 2);
assert.equal(context.homeDamageStage(12, 20), 1);
const badLives = JSON.parse(JSON.stringify(split));
badLives.levels[0].initialLives = 1.5;
assert.throws(() => context.validateGameConfig(badLives), /initialLives 必须是正整数/);
console.log('家园残损按生命比例计算，非法生命值被拒绝');
const editable = structuredClone(map);
const editableRoad = editable.layers.find(layer => layer.name === 'road').data;
const roadIndex = editableRoad.findIndex(gid => gid > 1);
editableRoad[roadIndex] = 1;
assert.doesNotThrow(() => mapContext.importSliceMap(editable, 'painted.json'), 'new atlases accept a painted road tile on the path');
const legacy = structuredClone(editable);
legacy.tilesets[0].tilecount = 16;
legacy.layers.find(layer => layer.name === 'ground').data.fill(1);
assert.throws(() => mapContext.importSliceMap(legacy, 'legacy.json'), /road: 接口不匹配/, 'legacy atlas still checks connections');
editableRoad[roadIndex] = 0;
assert.throws(() => mapContext.importSliceMap(editable, 'painted.json'), /road: 道路与路径不一致/);
console.log('新瓦片集支持直接绘制道路并保持路径校验，旧瓦片集保持接口校验');

const horizontal = 0x80000000, vertical = 0x40000000;
const flipped = structuredClone(map);
const fg = flipped.layers.find(layer => layer.name === 'ground').data;
fg[0] = (fg[0] + horizontal + vertical) >>> 0;
const fr = flipped.layers.find(layer => layer.name === 'road').data;
const fi = fr.findIndex(gid => gid > 0);
fr[fi] = (fr[fi] + horizontal) >>> 0;
const importedFlip = mapContext.importSliceMap(flipped, 'flip.json');
assert.equal(importedFlip.groundTiles[0], fg[0]);
assert.equal(importedFlip.roadTiles[fi], fr[fi]);
const decoded = mapContext.decodeTiledTile(fg[0], 'flip');
assert.equal(decoded.horizontal, true);
assert.equal(decoded.vertical, true);
assert.equal(decoded.gid, map.layers.find(layer => layer.name === 'ground').data[0]);
fg[0] = (17 + 0x20000000) >>> 0;
assert.equal(mapContext.importSliceMap(flipped, 'diagonal.json').groundTiles[0], fg[0]);
assert.equal(mapContext.decodeTiledTile((17 + 0x10000000) >>> 0, 'orthogonal').gid, 17);
assert.throws(() => mapContext.decodeTiledTile(0x80000000, 'empty'), /空瓦片/);
const legacyFlip = structuredClone(map);
legacyFlip.tilesets[0].tilecount = 16;
legacyFlip.layers.find(layer => layer.name === 'ground').data.fill(1);
const legacyRoad = legacyFlip.layers.find(layer => layer.name === 'road').data;
const edgeIndex = legacyRoad.findIndex(gid => gid > 0 && Boolean((gid - 1) & 2) !== Boolean((gid - 1) & 8));
const mask = legacyRoad[edgeIndex] - 1;
const swapped = (mask & 5) | ((mask & 2) << 2) | ((mask & 8) >> 2);
legacyRoad[edgeIndex] = (horizontal + swapped + 1) >>> 0;
assert.doesNotThrow(() => mapContext.importSliceMap(legacyFlip, 'legacy-flip.json'));
console.log('水平、垂直、对角翻转 GID 和旧道路接口检查通过');
const calls = [];
const canvas = Object.fromEntries(['save', 'translate', 'scale', 'transform', 'drawImage', 'restore'].map(name => [name, (...args) => calls.push([name, ...args])]));
const atlas = {};
mapContext.drawTiledTile(canvas, atlas, {columns:16,width:60,height:60}, (0xC0000000 + 17) >>> 0, 30, 60, 60);
assert.deepEqual(calls.map(call => call[0]), ['save', 'translate', 'scale', 'drawImage', 'restore']);
assert.deepEqual(calls[1], ['translate', 60, 90]);
assert.deepEqual(calls[2], ['scale', -1, -1]);
assert.deepEqual(calls[3].slice(2, 6), [0, 60, 60, 60]);
console.log('翻转渲染使用正确的瓦片区域与坐标变换');

// All eight orthogonal combinations: diagonal x/y swap first, then H and V.
for (let combo = 0; combo < 8; combo++) {
  const h = Boolean(combo & 1), v = Boolean(combo & 2), d = Boolean(combo & 4);
  const flags = (h ? 0x80000000 : 0) + (v ? 0x40000000 : 0) + (d ? 0x20000000 : 0);
  const tile = mapContext.decodeTiledTile((17 + flags) >>> 0, 'combo');
  assert.equal(tile.horizontal, h); assert.equal(tile.vertical, v); assert.equal(tile.diagonal, d);
  calls.length = 0;
  mapContext.drawTiledTile(canvas, atlas, {columns:16,width:60,height:60}, (17 + flags) >>> 0, 0, 0, 60);
  if (h || v || d) {
    assert.deepEqual(calls[2], ['scale', h ? -1 : 1, v ? -1 : 1]);
    if (d) assert.deepEqual(calls[3], ['transform', 0, 1, 1, 0, 0, 0]);
    else assert.equal(calls.some(call => call[0] === 'transform'), false);
  }
}
console.log('八种正交翻转组合的标记与渲染顺序通过');
const remapExits = (mask, h, v, d) => {
  let result = 0;
  for (const [bit, originalX, originalY] of [[1,0,-1],[2,1,0],[4,0,1],[8,-1,0]]) {
    if (!(mask & bit)) continue;
    let x = originalX, y = originalY;
    if (d) [x, y] = [y, x];
    if (h) x = -x;
    if (v) y = -y;
    result |= x === 1 ? 2 : x === -1 ? 8 : y === 1 ? 4 : 1;
  }
  return result;
};
for (let combo = 0; combo < 8; combo++) {
  const h = Boolean(combo & 1), v = Boolean(combo & 2), d = Boolean(combo & 4);
  const flags = (h ? 0x80000000 : 0) + (v ? 0x40000000 : 0) + (d ? 0x20000000 : 0);
  const old = structuredClone(map);
  old.tilesets[0].tilecount = 16;
  old.layers.find(layer => layer.name === 'ground').data.fill(1);
  const data = old.layers.find(layer => layer.name === 'road').data;
  for (let i = 0; i < data.length; i++) {
    if (!data[i]) continue;
    const expected = data[i] - 1;
    const source = Array.from({length:16}, (_, value) => value).find(value => remapExits(value, h, v, d) === expected);
    assert.notEqual(source, undefined);
    data[i] = (source + 1 + flags) >>> 0;
  }
  assert.doesNotThrow(() => mapContext.importSliceMap(old, `legacy-combo-${combo}.json`));
}
console.log('旧道路的八种翻转组合均保持正确的接口');
const multiple = structuredClone(map);
multiple.tilesets.push({firstgid:177,name:'ice-detail',tilewidth:60,tileheight:60,columns:16,tilecount:176,image:'../assets/snow-playable-tileset.png'});
multiple.layers.find(layer => layer.name === 'ground').data[0] = 193;
const importedMulti = mapContext.importSliceMap(multiple, 'multi.json');
assert.equal(importedMulti.tilesets.length, 2);
assert.equal(mapContext.tilesetForGid(importedMulti.tilesets, 193).name, 'ice-detail');
const themeMulti = JSON.parse(await read('config/themes.json')).forest;
const bound = mapContext.bindThemeTilesets(importedMulti, themeMulti, 'multi.json');
assert.equal(bound[0].atlasName, themeMulti.tileAtlas);
assert.equal(bound[1].atlasName, 'snow-playable-tileset');
const themed = mapContext.bindThemeTilesets(importedMulti, {...themeMulti, tilesets:{'ice-detail':'forest-playable-tileset'}}, 'multi.json');
assert.equal(themed[1].atlasName, 'forest-playable-tileset');
calls.length = 0;
mapContext.drawTiledTile(canvas, atlas, bound[1], 193, 0, 0, 60);
assert.deepEqual(calls[0].slice(2, 6), [0, 60, 60, 60], 'second atlas uses local GID');
const overlapping = structuredClone(multiple); overlapping.tilesets[1].firstgid = 100;
assert.throws(() => mapContext.importSliceMap(overlapping, 'overlap.json'), /编号重叠/);
const gap = structuredClone(multiple); gap.tilesets[1].firstgid = 200;
assert.throws(() => mapContext.importSliceMap(gap, 'gap.json'), /瓦片编号无效/);
const external = structuredClone(multiple); external.tilesets[1].source = 'external.tsx';
assert.throws(() => mapContext.importSliceMap(external, 'external.json'), /外部文件/);
const spaced = {firstgid:1, columns:2, count:3, width:16, height:16, margin:2, spacing:1};
const minimum = mapContext.tilesetImageMinimum(spaced);
assert.equal(minimum.width, 37); assert.equal(minimum.height, 37);
calls.length=0;mapContext.drawTiledTile(canvas, atlas, spaced, 2, 0, 0, 60);
assert.deepEqual(calls[0].slice(2, 6), [19, 2, 16, 16]);
console.log('多个内嵌瓦片集、GID 范围、素材映射和间距通过检查');

const externalMap = structuredClone(multiple);
externalMap.tilesets[1] = {firstgid:177, source:'../tilesets/snow.tsj'};
let requested = '';
const externalDefinition = {...multiple.tilesets[1]}; delete externalDefinition.firstgid;
const resolved = await mapContext.resolveExternalTilesets(externalMap, 'https://game.test/maps/level.json', async url => {requested=url; return externalDefinition});
assert.equal(requested, 'https://game.test/tilesets/snow.tsj');
assert.equal(resolved.tilesets[1].firstgid, 177);
assert.equal(resolved.tilesets[1].image, '../assets/snow-playable-tileset.png');
assert.doesNotThrow(() => mapContext.importSliceMap(resolved, 'external.json'));
assert.equal(externalMap.tilesets[1].source, '../tilesets/snow.tsj', 'source map is unchanged');
const unsafe = structuredClone(externalMap); unsafe.tilesets[1].source='../../secret.tsj';
await assert.rejects(() => mapContext.resolveExternalTilesets(unsafe, 'https://game.test/maps/level.json', async () => externalDefinition), /路径无效/);
const badImage = {...externalDefinition, image:'../private.png'};
await assert.rejects(() => mapContext.resolveExternalTilesets(externalMap, 'https://game.test/maps/level.json', async () => badImage), /图片必须位于 assets/);
await assert.rejects(() => mapContext.resolveExternalTilesets(externalMap, 'https://game.test/maps/level.json', async () => {throw Error('missing')}), /无法读取外部瓦片集/);
console.log('外部 TSJ 路径、图片约束及错误报告通过');

assert.equal(context.livesAfterEnemyContact(10, {homeDamage:3}), 7);
assert.equal(context.livesAfterEnemyContact(2, {homeDamage:3}), 0);
assert.equal(context.livesAfterEnemyContact(10, {}), 9, 'legacy enemies default to one damage');
const badEnemyDamage = JSON.parse(JSON.stringify(split));
for (const bad of [0, -1, 1.5, '2']) {
  badEnemyDamage.enemies.rabbit.homeDamage = bad;
  assert.throws(() => context.validateGameConfig(badEnemyDamage), /rabbit.homeDamage 必须是正整数/);
}
delete badEnemyDamage.enemies.rabbit.homeDamage;
assert.doesNotThrow(() => context.validateGameConfig(badEnemyDamage));
console.log('怪物终点伤害、生命下限及旧配置默认值通过');
