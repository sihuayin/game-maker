#!/usr/bin/env node
// Validate all configured content without starting the browser.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const codeRoot = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const options = {};
for (let i = 0; i < args.length; i += 2) {
  const key = args[i];
  if (!['--root', '--content-root'].includes(key) || !args[i + 1] || options[key]) {
    console.error('用法: node prototypes/homestead/tools/check-config.mjs [--root 素材目录] [--content-root 内容目录]');
    process.exit(1);
  }
  options[key] = path.resolve(args[i + 1]);
}
const root = options['--root'] || codeRoot;
const contentRoot = options['--content-root'] || root;
const readJson = async file => {
  let text;
  try { text = await readFile(file, 'utf8'); }
  catch (error) { throw Error(`${file}: 读取失败（${error.code || error.message}）`); }
  try { return JSON.parse(text); }
  catch { throw Error(`${file}: JSON 格式无效`); }
};
try {
  const manifestPath = path.join(contentRoot, 'config/manifest.json');
  const manifest = await readJson(manifestPath);
  if (!manifest || manifest.version !== 1) throw Error(`${manifestPath}: 不支持的版本`);
  const config = { version: 1 };
  for (const key of ['towers', 'enemies', 'levels', 'themes']) {
    const file = manifest[key];
    if (typeof file !== 'string' || !/^[\w-]+\.json$/.test(file)) throw Error(`${manifestPath}: ${key} 文件名无效`);
    config[key] = await readJson(path.join(contentRoot, 'config', file));
  }
  const ctx = vm.createContext({});
  vm.runInContext(await readFile(path.join(codeRoot, 'config-validator.js'), 'utf8'), ctx);
  ctx.validateGameConfig(config, manifest);
  ctx.validateMapThemes(config.themes, manifest.themes);
  const assets = new Map();
  const add = (file, where) => { if (!assets.has(file)) assets.set(file, where); };
  add('assets/home.png', '家园');
  for (const [id, tower] of Object.entries(config.towers)) {
    add(tower.icon, `塔 ${id}.icon`);
    tower.levels.forEach((level, index) => {
      for (const key of ['base', 'barrel']) add(`assets/${level[key]}.png`, `塔 ${id}.levels[${index}].${key}`);
    });
  }
  for (const [id, enemy] of Object.entries(config.enemies)) {
    add(`assets/${enemy.sprite}.png`, `怪物 ${id}.sprite`);
    for (const [index, frame] of (enemy.walk?.frames || []).entries()) add(`assets/${frame}.png`, `怪物 ${id}.walk.frames[${index}]`);
  }
  for (const [id, theme] of Object.entries(config.themes)) {
    for (const key of ['ground', 'paving', 'tileAtlas', 'legacyTileAtlas', 'goal']) if (theme[key]) add(`assets/${theme[key]}.png`, `主题 ${id}.${key}`);
    for (const kind of ['tree','rock']) theme.objects[kind].forEach((name,index) => add(`assets/${name}.png`, `主题 ${id}.objects.${kind}[${index}]`));
  }
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  for (const [relative, where] of assets) {
    const file = path.join(root, relative);
    let bytes;
    try { bytes = await readFile(file); } catch { throw Error(`${where}: 素材不存在 ${relative}`); }
    if (bytes.length < 24 || !bytes.subarray(0, 8).equals(signature)) throw Error(`${where}: PNG 格式无效 ${relative}`);
  }
  for (const level of config.levels) {
    try {
      await promisify(execFile)('node', [path.join(codeRoot, 'tools/check-map.mjs'), path.join(contentRoot, level.map), '--root', root, '--content-root', contentRoot], { timeout: 15000, maxBuffer: 1024 * 1024 });
    } catch (error) { throw Error(`关卡 ${level.id}: ${error.stderr?.trim() || error.message}`); }
  }
  console.log(`配置检查通过：${contentRoot}`);
  console.log(`${Object.keys(config.towers).length} 种塔，${Object.keys(config.enemies).length} 种怪物，${config.levels.length} 个关卡；地图和引用素材已检查。`);
} catch (error) {
  console.error(`配置检查失败：${error.message}`);
  process.exitCode = 1;
}
