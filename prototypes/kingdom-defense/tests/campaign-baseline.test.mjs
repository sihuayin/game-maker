import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../../',import.meta.url);
const output=JSON.parse(execFileSync(process.execPath,['prototypes/kingdom-defense/tools/campaign-baseline.mjs'],{cwd:root,encoding:'utf8'}));
const config=JSON.parse(readFileSync(new URL('../config/game.json',import.meta.url)));
assert.equal(output.simulation.exitCode,0,'自动模拟必须成功，不能将失败报告为基线');
assert.equal(output.levels.length,config.levels.length);
assert.equal(output.sourceSha256['prototypes/kingdom-defense/config/game.json'],createHash('sha256').update(readFileSync(new URL('../config/game.json',import.meta.url))).digest('hex'));
assert.ok(Array.isArray(output.modifiedSources),'记录源码是否不同于提交版本');
for(const number of [7,9,10,15]){
 const result=output.arrowRisk.find(risk=>risk.level===number);
 assert.ok(result&&typeof result.lives==='number',`第 ${number} 关风险来自模拟结果`);
 assert.equal(result.fullLives,result.lives===config.levels[number-1].initialLives);
}
assert.deepEqual(output.sixthWaveCounts,output.levels[5].waves.map(wave=>wave.total));
assert.deepEqual(output.levels[5].waves.map(wave=>wave.total),[3,13,13,16],'第六关第二波人数应据实记录');
assert.ok(!output.levels[5].availableTowers.some(tower=>tower.id==='marker'));
assert.ok(output.levels[6].availableTowers.some(tower=>tower.id==='marker'),'标记塔解锁关卡应正确');
assert.ok(output.levels[7].waves.every(wave=>wave.decisionOpportunities.beforeWave.some(choice=>choice.includes('路障'))));
assert.ok(output.levels[7].treasureCandidates.includes('工匠工具箱'));
assert.ok(output.levels[3].waves.some(wave=>wave.spawnSchedule.some(spawn=>spawn.route)),'固定路线须保留');
assert.ok(output.scope.includes('不代表画布操作'));
console.log('十五关配置清单、源码哈希和自动模拟基线通过');
