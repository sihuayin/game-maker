import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runEighthEngineerExperiment} from '../tools/eighth-engineer-experiment.mjs';

const configUrl=new URL('../config/game.json',import.meta.url);
const before=await readFile(configUrl,'utf8');
const result=await runEighthEngineerExperiment();
assert.match(result.experiment,/自动模拟，非正式关卡/);
assert.match(result.configSha256,/^[a-f0-9]{64}$/);
assert.deepEqual(result.normal.remainingHp,[110,100,90,80,70,60,50,40,30,20,10,0]);
assert.deepEqual(result.engineer.remainingHp,[95,70,45,20,0]);
assert.equal(result.normal.breakAtSeconds,11.05);
assert.equal(result.engineer.breakAtSeconds,4.05);
assert.equal(await readFile(configUrl,'utf8'),before,'实验不修改正式战役配置');
const content=JSON.parse(before);
assert.ok(content.levels[7].waves.every(wave=>wave.spawns.every(spawn=>spawn.enemy!=='engineer')),'正式第八关不提前出现工兵');
console.log('第八关工兵独立实验与正式配置隔离通过');
