import { strict as assert } from 'node:assert';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = fileURLToPath(new URL('../', import.meta.url));
const ctx = vm.createContext({});
for (const file of ['enemy-animation.js','config-validator.js']) vm.runInContext(readFileSync(join(root,file),'utf8'),ctx);
const config=JSON.parse(readFileSync(join(root,'config/game.json'),'utf8'));
assert.equal(ctx.enemyWalkFrame(config.enemies.rabbit, 10),'rabbit');
config.enemies.rabbit.walk={frames:['rabbit','fox','boar'],fps:2};
assert.equal(ctx.enemyWalkFrame(config.enemies.rabbit,0),'rabbit');
assert.equal(ctx.enemyWalkFrame(config.enemies.rabbit,0.5),'fox');
assert.equal(ctx.enemyWalkFrame(config.enemies.rabbit,1),'boar');
assert.equal(ctx.enemyWalkFrame(config.enemies.rabbit,1.5),'rabbit');
assert.doesNotThrow(()=>ctx.validateGameConfig(config));
for(const value of [0,-1,61,'6']) {config.enemies.rabbit.walk.fps=value;assert.throws(()=>ctx.validateGameConfig(config),/walk\.fps/)}
config.enemies.rabbit.walk.fps=6;
for(const frames of [[],['../bad'],null]) {config.enemies.rabbit.walk.frames=frames;assert.throws(()=>ctx.validateGameConfig(config),/walk\.frames/)}
const temporary=mkdtempSync(join(tmpdir(),'enemy-walk-'));
try {
  const dest=join(temporary,'demo');
  const generated=spawnSync('python3',[join(root,'tools/create-config-demo.py'),dest],{encoding:'utf8'});
  assert.equal(generated.status,0,generated.stderr);
  const path=join(dest,'config/enemies.json');const enemies=JSON.parse(readFileSync(path));
  enemies.rabbit.walk={frames:['rabbit','missing-frame'],fps:6};writeFileSync(path,JSON.stringify(enemies));
  const result=spawnSync('node',[join(root,'tools/check-config.mjs'),'--root',dest],{encoding:'utf8'});
  assert.notEqual(result.status,0);assert.match(result.stderr,/rabbit\.walk\.frames\[1\].*missing-frame/);
} finally {rmSync(temporary,{recursive:true,force:true});}
console.log('怪物动画帧循环、兼容、配置校验及缺失素材诊断通过');
const move = (x1,y1,x2,y2) => ({from:{x:x1,y:y1},to:{x:x2,y:y2}});
assert.equal(ctx.enemyInitialFacing([[100,0],[0,0]]),-1);
assert.equal(ctx.enemyInitialFacing([[0,0],[0,100]]),1);
assert.equal(ctx.enemyFacingAfterTravel([move(0,0,20,0)],-1),1);
assert.equal(ctx.enemyFacingAfterTravel([move(20,0,0,0)],1),-1);
assert.equal(ctx.enemyFacingAfterTravel([move(0,0,0,20)],-1),-1);
assert.equal(ctx.enemyFacingAfterTravel([move(20,0,0,0),move(0,0,0,20)],1),-1);
assert.equal(ctx.enemyFacingAfterTravel([move(0,0,0,20),move(0,20,10,20)],-1),1);
assert.equal(ctx.enemyFacingAfterTravel([move(0,0,0,0)],-1),-1);
console.log('怪物水平朝向、竖直保持和跨拐角方向通过');
