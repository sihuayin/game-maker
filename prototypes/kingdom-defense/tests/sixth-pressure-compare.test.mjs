import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../../',import.meta.url);
const config=readFileSync(new URL('../config/game.json',import.meta.url));
const report=JSON.parse(execFileSync(process.execPath,['prototypes/kingdom-defense/tools/sixth-pressure-compare.mjs'],{cwd:root,encoding:'utf8'}));
assert.equal(report.sourceSha256['prototypes/kingdom-defense/config/game.json'],createHash('sha256').update(config).digest('hex'));
assert.deepEqual(report.secondWaveSpawns,JSON.parse(config).levels[5].waves[1].spawns,'候选不更改敌人配置');
assert.equal(report.rows.length,9);
for(const row of report.rows){
 assert.ok([1,1.5,2].includes(row.factor));
 assert.ok(row.waves.length>0&&typeof row.won==='boolean');
 for(const wave of row.waves)assert.ok(wave.seconds>0&&wave.kills>=0&&wave.leaks>=0);
}
assert.ok(report.limitations.includes('不代表界面体验'));
console.log('第六关密集波节奏对照通过');
