import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root=new URL('../../../',import.meta.url);
const report=JSON.parse(execFileSync(process.execPath,['prototypes/kingdom-defense/tools/ninth-recovery-compare.mjs'],{cwd:root,encoding:'utf8'}));
const config=readFileSync(new URL('../config/game.json',import.meta.url));
const level=JSON.parse(config).levels[8];
assert.equal(level.enemyModifiers.brute.damageReductionByAttribute.piercing,.6);
assert.deepEqual(level.waves.map(wave=>wave.spawns.filter(spawn=>spawn.enemy==='brute').length),[0,0,3,3]);
const source=readFileSync(new URL('../game.js',import.meta.url),'utf8');
const scoutContext=vm.createContext({content:JSON.parse(config),game:{levelConfig:level,wave:2,l:{path:level.path}},waveLeaks:{},waveIntelligence:new WeakMap(),kingdomWaveLeaks:()=>'',KINGDOM_ROUTES:{}});
vm.runInContext(readFileSync(new URL('../../homestead/wave-schedule.js',import.meta.url),'utf8'),scoutContext);
vm.runInContext(source.slice(source.indexOf('function kingdomArcherResistance()'),source.indexOf('function drawKingdomFordRoutes')),scoutContext);
vm.runInContext(source.slice(source.indexOf('function kingdomWaveIntel('),source.indexOf('function focusKingdomRoute(')),scoutContext);
const scout=vm.runInContext('nextKingdomWaveScout()',scoutContext);
assert.equal(scout.armor,60,'第 3 波敌情展示重甲抗箭比例');
assert.equal(scout.routes[0].units.find(unit=>unit.name==='重甲兽人').count,3,'敌情显示实际重甲数量');
assert.equal(report.sourceSha256['prototypes/kingdom-defense/config/game.json'],createHash('sha256').update(config).digest('hex'));
assert.equal(report.rows.length,6);
for(const row of report.rows){
 assert.ok(row.waves.length>0&&typeof row.won==='boolean');
 if(row.plan==='标记与火炮')assert.ok(row.builds.some(build=>build.type==='marker'));
 else assert.ok(row.builds.every(build=>build.type!=='marker'));
 for(const wave of row.waves)assert.ok(wave.seconds>0&&wave.kills>=0&&wave.leaks>=0&&wave.engineerDamage>=0);
}
for(const [name,lives] of [['一级箭塔',[10,10,9,8]],['火炮与兵营',[10,10,10,10]],['标记与火炮',[10,10,10,10]]]){
 const row=report.rows.find(item=>item.plan===name&&!item.skipSecondRepair);
 assert.ok(row.won);assert.deepEqual(row.waves.map(wave=>wave.lives),lives,`${name} 的逐波对照`);
}
const missed=report.rows.find(row=>row.plan==='标记与火炮'&&row.skipSecondRepair);
assert.equal(missed.waves[1].repair.status,'skipped','受损时确实测试漏修');
assert.equal(missed.waves[2].repair.status,'repaired','下一波尝试补救');
assert.ok(report.limitations.includes('不使用宝物'));
console.log('第九关工兵、修障与补塔对照通过');
