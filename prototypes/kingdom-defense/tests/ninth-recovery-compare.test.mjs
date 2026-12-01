import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../../',import.meta.url);
const report=JSON.parse(execFileSync(process.execPath,['prototypes/kingdom-defense/tools/ninth-recovery-compare.mjs'],{cwd:root,encoding:'utf8'}));
const config=readFileSync(new URL('../config/game.json',import.meta.url));
assert.equal(report.sourceSha256['prototypes/kingdom-defense/config/game.json'],createHash('sha256').update(config).digest('hex'));
assert.equal(report.rows.length,6);
for(const row of report.rows){
 assert.ok(row.waves.length>0&&typeof row.won==='boolean');
 if(row.plan==='标记与火炮')assert.ok(row.builds.some(build=>build.type==='marker'));
 else assert.ok(row.builds.every(build=>build.type!=='marker'));
 for(const wave of row.waves)assert.ok(wave.seconds>0&&wave.kills>=0&&wave.leaks>=0&&wave.engineerDamage>=0);
}
const missed=report.rows.find(row=>row.plan==='标记与火炮'&&row.skipSecondRepair);
assert.equal(missed.waves[1].repair.status,'skipped','受损时确实测试漏修');
assert.equal(missed.waves[2].repair.status,'repaired','下一波尝试补救');
assert.ok(report.limitations.includes('不使用宝物'));
console.log('第九关工兵、修障与补塔对照通过');
