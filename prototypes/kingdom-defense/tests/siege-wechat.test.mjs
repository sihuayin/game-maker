import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

const output = await mkdtemp(path.join(tmpdir(), 'kingdom-siege-wechat-'));
const key = 'kingdom-defense-siege-progress-v1';
const storage = new Map([['kingdom-defense-progress-v1', 'old-campaign-record']]);
try {
  execFileSync(process.execPath, [new URL('../wechat/build.mjs', import.meta.url).pathname], {env: {...process.env, KINGDOM_WECHAT_OUTPUT: output, KINGDOM_GAME_MODE: 'siege'}, stdio: 'pipe'});
  const bundle = await readFile(path.join(output, 'game.js'), 'utf8');
  const manifest = JSON.parse(await readFile(path.join(output, 'game.json'), 'utf8'));
  assert.equal(manifest.deviceOrientation, 'landscape');
  assert.equal(manifest.subpackages.length, 1);
  assert.ok(!bundle.includes('data:image/'), 'native package uses local image assets');
  assert.ok(!bundle.includes('getElementById(\'overlay\')'), 'native UI has no DOM overlays');
  let rejectWrites = false;

  async function launch({width = 667, height = 375, failSubpackage = false} = {}) {
    let time = 0, draws = [], frames = [], loads = 0, createCount = 0, activeAudio = [], badRect = [];
    const handlers = {}, images = [];
    let canvas;
    const ctx = new Proxy({
      get canvas() { return canvas; },
      clearRect() { draws = []; },
      measureText: text => ({width: String(text).length * 7}),
      fillText: (value, x, y) => draws.push({value: String(value), x, y}),
      roundRect(x, y, w, h) { if (![x,y,w,h].every(Number.isFinite) || w < 0 || h < 0) badRect.push([x,y,w,h]); },
      createPattern: () => ({}),
    }, {get(target, name) { return name in target ? target[name] : () => {}; }});
    canvas = {width, height, getContext: () => ctx};
    const wx = {
      createCanvas() { createCount++; return canvas; },
      getWindowInfo: () => ({windowWidth: width, windowHeight: height, pixelRatio: 2,
        safeArea: {left: width > 600 ? 20 : 0, right: width - (width > 600 ? 20 : 0), top: 0, bottom: height - 4}}),
      getMenuButtonBoundingClientRect: () => ({left: width - 95, right: width - 10, top: 5, bottom: 33}),
      loadSubpackage({success, fail}) { loads++; queueMicrotask(() => failSubpackage ? fail() : success()); },
      createImage() {
        const image = {width: 128, height: 128, naturalWidth: 128, complete: true};
        Object.defineProperty(image, 'src', {set(value) { images.push(value); queueMicrotask(() => image.onload?.()); }});
        return image;
      },
      getStorageSync: name => storage.get(name) ?? '',
      setStorageSync(name, value) { if (rejectWrites) throw new Error('quota'); storage.set(name, value); },
      getLaunchOptionsSync: () => ({query: {}}),
      showShareMenu() {}, onShareAppMessage() {},
      setInnerAudioOption() {},
      createInnerAudioContext() {
        const player = {onError() {}, play() {this.plays = (this.plays || 0) + 1;}, pause() {}, stop() {}, destroy() {this.destroyed = true;}};
        activeAudio.push(player); return player;
      },
    };
    for (const event of ['TouchStart','TouchMove','TouchEnd','TouchCancel','WindowResize','MemoryWarning','Hide','Show']) wx['on' + event] = fn => { handlers[event] = fn; };
    const context = vm.createContext({wx, console, queueMicrotask, setTimeout, clearTimeout,
      requestAnimationFrame: fn => {frames.push(fn);}});
    vm.runInContext(bundle, context, {timeout: 10000});
    await new Promise(resolve => setImmediate(resolve));
    function step(ms = 20) { time += ms; const frame = frames.shift(); if (frame) { draws = []; frame(time); } }
    function tapAt(x, y, {cancel = false} = {}) {
      const event = {changedTouches: [{identifier: 3, clientX: x, clientY: y}]};
      handlers.TouchStart(event); if (cancel) handlers.TouchCancel(event); else handlers.TouchEnd(event);
    }
    function tap(value) {
      const label = draws.findLast(item => item.value === value);
      assert.ok(label, `native canvas displays ${value}`);
      assert.ok(label.x >= 0 && label.x <= width && label.y >= 0 && label.y <= height, `${value} inside viewport`);
      tapAt(label.x, label.y);
    }
    function until(value, max = 12000) {
      let n = 0;
      while (!draws.some(item => item.value === value) && n++ < max) step();
      assert.ok(draws.some(item => item.value === value), `reached ${value}`);
    }
    function driveLevel() {
      let n = 0;
      while (n++ < 14000) {
        if (draws.some(item => item.value === '前往第' + (JSON.parse(storage.get(key)).active.levelIndex + 2) + '关') || draws.some(item => item.value === '第一章完成 · 选关')) break;
        if (draws.some(item => item.value === '城堡失守了')) throw new Error('reference build lost');
        if (draws.some(item => item.value === '长臂弩架')) tap('长臂弩架');
        else if (draws.some(item => item.value === '回旋符文')) tap('回旋符文');
        step();
      }
      assert.ok(n < 14000, 'native battle reached result');
      return JSON.parse(storage.get(key));
    }
    return {tap, tapAt, until, step, driveLevel, handlers, labels: () => draws.map(item => item.value),
      metrics: () => ({loads, createCount, images, badRect, activeAudio}), setPackageFailure(value) { failSubpackage = value; }};
  }

  let game = await launch();
  game.until('守住绿谷');
  assert.equal(game.metrics().createCount, 1, 'one on-screen native canvas');
  for (const image of game.metrics().images) await stat(path.join(output, image));
  game.tap('守住绿谷'); game.step();
  for (let i = 0; i < 80; i++) game.step();
  game.tap('暂停');
  const before = JSON.parse(storage.get(key)).active;
  for (let i = 0; i < 20; i++) game.step(1000);
  assert.deepEqual(JSON.parse(storage.get(key)).active, before, 'paused frames do not change battle');
  game.tap('继续战斗');
  for (let i = 0; i < 80; i++) game.step();
  game.handlers.Hide();
  const hidden = JSON.parse(storage.get(key)).active;
  assert.ok(game.metrics().activeAudio.every(player => player.destroyed), 'background releases native audio');
  game.handlers.Show();
  assert.ok(game.labels().includes('继续战斗'), 'foreground requires explicit resume');
  for (let i = 0; i < 20; i++) game.step(2000);
  assert.deepEqual(JSON.parse(storage.get(key)).active, hidden, 'background time is never simulated');
  // Cold launch reads exactly the same saved phase and requires resume.
  game = await launch();
  assert.ok(game.labels().includes('继续战斗'));
  assert.deepEqual(JSON.parse(storage.get(key)).active, hidden);
  game.tap('继续战斗');
  const cleared = [];
  for (let level = 0; level < 5; level++) {
    if (level > 0) { game.tap('前往第' + (level + 1) + '关'); game.tap('开始守城'); }
    const result = game.driveLevel();
    assert.equal(result.active.phase, 'won');
    assert.equal(result.active.loot.length, 3);
    assert.equal(result.unlocked, Math.min(level + 1, 4));
    cleared.push({level: level + 1, lives: result.active.lives, seconds: +result.active.clock.toFixed(2)});
  }
  assert.deepEqual(JSON.parse(storage.get(key)).cleared, [0,1,2,3,4]);
  assert.equal(storage.get('kingdom-defense-progress-v1'), 'old-campaign-record');
  assert.equal(game.metrics().badRect.length, 0);
  game.tap('第一章完成 · 选关');
  assert.ok(game.labels().includes('1  绿谷第一战') && game.labels().includes('5  绿谷合围'));

  // Locked levels and modal hit regions are tested through native touch coordinates.
  const saved = storage.get(key); storage.delete(key);
  for (const [width, height] of [[568,320],[667,375],[390,844]]) {
    game = await launch({width,height}); game.until('守住绿谷');
    game.tap('守住绿谷'); game.tap('关卡');
    assert.ok(game.labels().includes('通关前一关解锁'));
    const old = storage.get(key); game.tap('5  绿谷合围');
    assert.equal(storage.get(key), old, 'locked level cannot be opened');
    assert.equal(game.metrics().badRect.length, 0);
    storage.delete(key);
  }
  game = await launch({failSubpackage:true});
  assert.ok(game.labels().includes('资源加载失败，点击重试'));
  game.setPackageFailure(false); game.tapAt(200,100);
  await new Promise(resolve => setImmediate(resolve)); game.until('守住绿谷');
  assert.equal(game.metrics().loads, 2);

  game.tap('守住绿谷');
  rejectWrites = true; game.tap('暂停');
  assert.ok(game.labels().includes('重试保存'));
  const failed = storage.get(key);
  for (let i = 0; i < 20; i++) game.step(1000);
  assert.equal(storage.get(key), failed);
  rejectWrites = false; game.tap('重试保存'); game.tap('继续战斗');
  assert.ok(!game.labels().includes('重试保存'));
  storage.set(key, saved);
  const report = {format:'kingdom-siege-wechat/1', date:'2026-12-09', method:'Generated native bundle in wx API harness; touch-driven five-level campaign, local asset existence, lifecycle, cold resume, package retry and save failure. Not a physical-device or WeChat Developer Tools result.', cleared};
  await writeFile(new URL('../evidence/siege-chapter-one-wechat-2026-12-09.json', import.meta.url), JSON.stringify(report,null,2)+'\n');
  console.log('Generated WeChat chapter: all five levels completed through native touch; lifecycle, reload, lock, package retry and failed-save recovery passed.');
} finally { await rm(output, {recursive:true,force:true}); }
