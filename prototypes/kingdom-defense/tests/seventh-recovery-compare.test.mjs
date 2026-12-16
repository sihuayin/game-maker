import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../../',import.meta.url);
const report=JSON.parse(execFileSync(process.execPath,['prototypes/kingdom-defense/tools/seventh-recovery-compare.mjs'],{cwd:root,encoding:'utf8'}));
const config=readFileSync(new URL('../config/game.json',import.meta.url));
assert.equal(report.sourceSha256['prototypes/kingdom-defense/config/game.json'],createHash('sha256').update(config).digest('hex'));
const expectedMultipliers=new Set([1,JSON.parse(config).levels[6].hpMultiplier??1,1.3,1.5]);
assert.equal(report.rows.length,6*expectedMultipliers.size);
assert.deepEqual(new Set(report.rows.map(row=>row.hpMultiplier)),expectedMultipliers);
assert.equal(JSON.parse(config).levels[6].hpMultiplier,1.5,'正式第七关采用待试玩的生命候选');
for(const row of report.rows.filter(row=>row.hpMultiplier===1.5)){
 assert.ok(row.won,'正常资源补塔方案和首波少建的补救方案可通关');
 if(!row.omission)assert.equal(row.waves.at(-1).lives,10,'已验证的正常布防仍可满命');
}
for(const row of report.rows){
 assert.ok(row.waves.length>0&&typeof row.won==='boolean');
 if(row.omission)assert.equal(row.builds.filter(build=>build.wave===1).length,1,'失误组首波只建一座');
 if(row.plan==='标记与箭塔')assert.ok(row.builds.some(build=>build.type==='marker'));
 else assert.ok(row.builds.every(build=>build.type!=='marker'));
 for(const wave of row.waves)assert.ok(wave.seconds>0&&wave.kills>=0&&wave.leaks>=0);
}
assert.ok(report.limitations.includes('不使用宝物'));
console.log('第七关波间补塔与首波少建对照通过');
