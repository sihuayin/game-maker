#!/usr/bin/env node
// Check the same Tiled subset and theme image bounds as the playable slice.
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { gunzip, inflate } from 'node:zlib';

const [input, ...args] = process.argv.slice(2);
const options = {};
for (let i = 0; i < args.length; i += 2) {
  const key = args[i];
  if (!['--root', '--content-root'].includes(key) || !args[i + 1] || options[key]) {
    console.error('用法: node prototypes/homestead/tools/check-map.mjs <地图 JSON> [--root 素材目录] [--content-root 内容目录]');
    process.exit(1);
  }
  options[key] = path.resolve(args[i + 1]);
}
if (!input) {
  console.error('用法: node prototypes/homestead/tools/check-map.mjs <地图 JSON> [--root 素材目录] [--content-root 内容目录]');
  process.exit(1);
}
const codeRoot = fileURLToPath(new URL('../', import.meta.url));
const root = options['--root'] || codeRoot;
const contentRoot = options['--content-root'] || root;
try {
  const ctx = vm.createContext({ URL, atob, Uint8Array, DataView, makeLevel: (name, route, builds, obstacles, waves, width, height, tile) => ({ name, route, builds, obstacles, waves, width, height, tile }) });
  vm.runInContext(await readFile(path.join(codeRoot, 'tiled-slice.js'), 'utf8'), ctx);
  vm.runInContext(await readFile(path.join(codeRoot, 'config-validator.js'), 'utf8'), ctx);
  const readJson = async filename => JSON.parse(await readFile(filename, 'utf8'));
  const manifest = await readJson(path.join(contentRoot, 'config/manifest.json'));
  if (manifest.version !== 1 || typeof manifest.themes !== 'string' || !/^[\w-]+\.json$/.test(manifest.themes)) throw Error('config/manifest.json: 主题清单无效');
  const themes = ctx.validateMapThemes(await readJson(path.join(contentRoot, 'config', manifest.themes)), manifest.themes);
  const mapUrl = pathToFileURL(path.resolve(input)).href;
  const map = await ctx.resolveExternalTilesets(await readJson(input), mapUrl, async (url, format) => {
    const file = fileURLToPath(url);
    if (format === 'tsj') return readJson(file);
    try {
      const { stdout } = await promisify(execFile)('python3', [path.join(codeRoot, 'tools/parse-tsx.py'), file], { timeout: 10000, maxBuffer: 1024 * 1024 });
      return JSON.parse(stdout);
    } catch (error) {
      throw Error(error.stderr?.trim() || error.message);
    }
  });
  const normalized = await ctx.decodeTiledLayers(map, input, (bytes, format, limit) => promisify(format === 'gzip' ? gunzip : inflate)(bytes, { maxOutputLength: limit }));
  const level = ctx.importSliceMap(normalized, input);
  if (!Object.hasOwn(themes, level.theme)) throw Error(`${input}: 未知主题 ${level.theme}`);
  const theme = themes[level.theme];
  ctx.bindObstacleSprites(level, theme, input);
  const decorations = ctx.bindDecorations(level, theme, input);
  const tilesets = ctx.bindThemeTilesets(level, theme, input);
  const names = new Set([theme.ground, theme.paving, ...(theme.goal ? [theme.goal] : []), ...theme.objects.tree, ...theme.objects.rock, ...decorations.map(item => item.sprite), ...tilesets.map(tile => tile.atlasName)]);
  for (const name of names) {
    const file = path.join(root, 'assets', name + '.png');
    let bytes;
    try { bytes = await readFile(file); } catch { throw Error(`${input}: 素材不存在 ${file}`); }
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (bytes.length < 24 || !bytes.subarray(0, 8).equals(signature)) throw Error(`${input}: PNG 格式无效 ${file}`);
    for (const tile of tilesets.filter(tile => tile.atlasName === name)) {
      const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20), minimum = ctx.tilesetImageMinimum(tile);
      if (width < minimum.width || height < minimum.height) throw Error(`${input}: 瓦片集 ${tile.name} 素材尺寸不足 ${file}`);
    }
  }
  console.log(`地图校验通过：${input}`);
  console.log(`${level.width}×${level.height} 格，瓦片 ${level.tile} 像素，主题 ${level.theme}，路径点 ${level.route.length}，初始建造位 ${level.builds.length}，障碍对象 ${level.obstacles.length}`);
} catch (error) {
  console.error(`地图校验失败：${error.message}`);
  process.exitCode = 1;
}
