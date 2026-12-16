import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), 'homestead-demo-test-'));
try {
  const destination = join(temporary, 'demo');
  const result = spawnSync('python3', [join(root, 'tools/create-config-demo.py'), destination], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const demoPage = readFileSync(join(destination, 'playable-slice-prototype.html'), 'utf8');
  for (const [, src] of demoPage.matchAll(/<script\s+src="([^"]+)"/g)) {
    assert.ok(readFileSync(join(destination, src.split('?')[0])).length > 0, `演示脚本缺失: ${src}`);
  }
  const read = path => JSON.parse(readFileSync(join(destination, path), 'utf8'));
  const levels = read('config/levels.json'), towers = read('config/towers.json'), enemies = read('config/enemies.json');
  const map = read(levels[0].map);
  assert.deepEqual([map.width, map.height, map.tilewidth, map.tileheight], [20, 12, 90, 90]);
  const ctx = vm.createContext({ makeLevel: (name, route, builds, obstacles, waves, width, height, tile) => ({ name, route, builds, obstacles, waves, width, height, tile }) });
  vm.runInContext(readFileSync(join(root, 'tiled-slice.js'), 'utf8'), ctx);
  vm.runInContext(readFileSync(join(root, 'config-validator.js'), 'utf8'), ctx);
  const level = ctx.importSliceMap(map, levels[0].map);
  assert.equal(level.width, 20);
  assert.equal(level.height, 12);
  ctx.validateGameConfig({ version: 1, towers, enemies, levels });
  ctx.validateMapThemes(read('config/themes.json'));
  const checker = spawnSync('node', [join(root, 'tools/check-map.mjs'), join(destination, levels[0].map)], { encoding: 'utf8' });
  assert.equal(checker.status, 0, checker.stderr);
  const external = {firstgid:177,name:'snow-detail',tilewidth:60,tileheight:60,columns:16,tilecount:176,image:'../assets/snow-playable-tileset.png'};
  const definition = {...external}; delete definition.firstgid;
  mkdirSync(join(destination, 'tilesets'));
  writeFileSync(join(destination, 'tilesets/snow.tsj'), JSON.stringify(definition));
  map.tilesets.push({firstgid:177,source:'../tilesets/snow.tsj'});
  map.layers.find(layer => layer.name === 'ground').data[0] = 193;
  const externalMap = join(destination, 'maps/external-demo.json');
  writeFileSync(externalMap, JSON.stringify(map));
  const externalCheck = spawnSync('node', [join(root, 'tools/check-map.mjs'), externalMap], { encoding: 'utf8' });
  assert.equal(externalCheck.status, 0, externalCheck.stderr);
  const tsxPath = join(destination, 'tilesets/snow.tsx');
  const tsx = '<?xml version="1.0" encoding="UTF-8"?><tileset version="1.10" name="snow-detail" tilewidth="60" tileheight="60" tilecount="176" columns="16"><image source="../assets/snow-playable-tileset.png" width="960" height="660"/></tileset>';
  writeFileSync(tsxPath, tsx);
  map.tilesets[1] = {firstgid:177, source:'../tilesets/snow.tsx'};
  writeFileSync(externalMap, JSON.stringify(map));
  const tsxCheck = spawnSync('node', [join(root, 'tools/check-map.mjs'), externalMap], { encoding: 'utf8' });
  assert.equal(tsxCheck.status, 0, tsxCheck.stderr);
  writeFileSync(tsxPath, tsx.replace('</tileset>', '<tile id="0"><animation/></tile></tileset>'));
  const animationCheck = spawnSync('node', [join(root, 'tools/check-map.mjs'), externalMap], { encoding: 'utf8' });
  assert.notEqual(animationCheck.status, 0);
  assert.match(animationCheck.stderr, /暂不支持瓦片动画/);
  writeFileSync(tsxPath, '<!DOCTYPE tileset [<!ENTITY x "foo">]><tileset name="&x;"/>');
  const unsafeXml = spawnSync('node', [join(root, 'tools/check-map.mjs'), externalMap], { encoding: 'utf8' });
  assert.notEqual(unsafeXml.status, 0);
  assert.match(unsafeXml.stderr, /不支持 XML 文档类型或实体声明/);
  assert.equal(towers.pine.levels.length, 3);
  assert.equal(towers.pine.levels[0].targetMode, 'strongest');
  assert.equal(towers.pine.levels[0].slowEffect.factor, 0.7);
  assert.equal(enemies.silver.damageReduction, 0.2);
  assert.equal(enemies.silver.slowResistance, 0.5);
  assert.equal(levels[0].waves[0].groups[1].enemy, 'silver');
  const existing = spawnSync('python3', [join(root, 'tools/create-config-demo.py'), destination], { encoding: 'utf8' });
  assert.notEqual(existing.status, 0, 'existing directories must not be overwritten');
  console.log('扩展演示生成、地图装配、配置引用及防覆盖检查通过');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
