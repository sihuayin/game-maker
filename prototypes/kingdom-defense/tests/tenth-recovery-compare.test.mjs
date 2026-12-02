import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../../',import.meta.url);
const report=JSON.parse(execFileSync(process.execPath,['prototypes/kingdom-defense/tools/tenth-recovery-compare.mjs'],{cwd:root,encoding:'utf8'}));
const config=readFileSync(new URL('../config/game.json',import.meta.url));
const level=JSON.parse(config).levels[9];
assert.equal(level.enemyModifiers.brute.damageReductionByAttribute.piercing,.6);
assert.deepEqual(level.waves.map(w=>w.spawns.filter(s=>s.enemy==='brute').length),[0,2,3,3,0]);
assert.equal(report.sourceSha256['prototypes/kingdom-defense/config/game.json'],createHash('sha256').update(config).digest('hex'));
assert.equal(report.rows.length,6);
for(const row of report.rows){
 assert.ok(row.waves.length>0&&typeof row.won==='boolean');
 if(row.skipFirstRepair){assert.equal(row.waves[0].repair.status,'skipped');if(row.waves.length>1)assert.equal(row.waves[1].repair.status,'repaired');}
 if(row.plan==='标记与火炮')assert.ok(row.builds.some(build=>build.type==='marker'));
 else assert.ok(row.builds.every(build=>build.type!=='marker'));
 for(const wave of row.waves)assert.ok(wave.seconds>0&&wave.kills>=0&&wave.leaks>=0&&wave.bossHits>=0&&wave.bossPhases>=0);
}
for(const [name,lives] of [['一级箭塔',[10,10,9,8,8]],['火炮与兵营',[10,10,10,10,10]],['标记与火炮',[10,9,9,9,9]]]){
 const row=report.rows.find(item=>item.plan===name&&!item.skipFirstRepair);
 assert.ok(row.won);assert.deepEqual(row.waves.map(wave=>wave.lives),lives);
}
assert.ok(report.limitations.includes('不使用宝物'));
console.log('第十关首领、修障与补塔对照通过');
