#!/usr/bin/env node
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const [source, destination] = process.argv.slice(2);
if (!source || !destination || process.argv.length !== 4) {
  console.error('用法: node tools/migrate-config.mjs <旧 game.json> <新的空目录>');
  process.exit(1);
}
try {
  const config = JSON.parse(await readFile(source, 'utf8'));
  const validatorPath = fileURLToPath(new URL('../config-validator.js', import.meta.url));
  const context = vm.createContext({});
  vm.runInContext(await readFile(validatorPath, 'utf8'), context);
  context.validateGameConfig(config);
  // mkdir without recursive deliberately refuses existing directories and never overwrites files.
  await mkdir(destination);
  const manifest = { version: 1, towers: 'towers.json', enemies: 'enemies.json', levels: 'levels.json', themes: 'themes.json' };
  const themes = JSON.parse(await readFile(new URL('../config/themes.json', import.meta.url), 'utf8'));
  context.validateMapThemes(themes);
  for (const key of ['towers', 'enemies', 'levels']) {
    await writeFile(path.join(destination, manifest[key]), JSON.stringify(config[key], null, 2) + '\n', { flag: 'wx' });
  }
  await writeFile(path.join(destination, manifest.themes), JSON.stringify(themes, null, 2) + '\n', { flag: 'wx' });
  await writeFile(path.join(destination, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  console.log(`已迁移至 ${destination}；原文件未修改。`);
} catch (error) {
  console.error(`迁移失败：${error.message}`);
  process.exitCode = 1;
}
