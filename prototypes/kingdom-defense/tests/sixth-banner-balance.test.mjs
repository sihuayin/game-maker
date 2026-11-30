import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level=content.levels[5];
assert.ok(level.waves[0].spawns.every(spawn=>spawn.enemy!=='banner'),'先展示普通敌人');
assert.equal(level.waves[1].spawns.filter(spawn=>spawn.enemy==='banner').length,1,'第二波引入旗手');
assert.ok(level.waves.every(wave=>wave.spawns.every(spawn=>spawn.enemy!=='engineer')),'工兵不提前出现');
assert.deepEqual(level.waves.map(wave=>wave.spawns.length),[3,13,13,16],'首波教学后逐步引入密集与混合敌群');
function play(plan,reduction){
 const game=engine.createDefenseState(5,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 const enemies=structuredClone(content.enemies);enemies.banner.bannerProtection.reduction=reduction;
 const rules={tileSize:60,towers:content.towers,enemies};
 const waves=[],builds=[];let next=0;
 for(let index=0;index<level.waves.length&&!game.done;index++){
  while(next<plan.length){
   const [slot,type]=plan[next],result=type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);
   if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}builds.push({wave:index+1,slot,type});next++;
  }
  assert.ok(engine.beginDefenseWave(game));let overlapSteps=0;
  for(let tick=0;tick<12000&&game.phase==='wave'&&!game.done;tick++){
   engine.advanceDefenseGame(game,.05,rules);
   const snapshot=engine.defenseProtectionSnapshot(game,game.enemies,enemy=>engine.positionAlongPath(game.l.path,enemy.d));
   if([...snapshot.values()].some(value=>value>0))overlapSteps++;
  }
  assert.notEqual(game.phase,'wave','波次应结束');waves.push({lives:game.lives,coins:game.coins,overlapSteps});
 }
 return {won:game.done&&game.lives>0,lives:game.lives,waves,builds};
}
const plans=[['火炮、箭塔与法师塔',[[2,'cannon'],[4,'archer'],[0,'mage'],[1,'archer'],[3,'archer'],[5,'archer']]],['法师塔、火炮与兵营',[[1,'mage'],[2,'cannon'],[0,'barracks'],[4,'archer'],[3,'archer'],[5,'archer']]]];
for(const [name,plan] of plans){
 const shield=play(plan,.3),baseline=play(plan,0);
 assert.ok(shield.won&&baseline.won,`${name} 有无保护均可通关`);
 assert.deepEqual(shield.builds,baseline.builds,'旗手保护对照的建造类型、位置和波次一致');
 if(name==='火炮、箭塔与法师塔')assert.ok(shield.lives<baseline.lives,'相同布防下旗手保护可增加漏怪');
 assert.ok(shield.waves.some(wave=>wave.overlapSteps>0),'旗手与同伴在保护范围内');
 console.log(`${name}：旗手保护 ${JSON.stringify(shield.waves)}；保护关闭 ${JSON.stringify(baseline.waves)}`);
}
const archers=play(level.slots.map((_,slot)=>[slot,'archer']),.3);
assert.ok(archers.won&&archers.lives<level.initialLives,'按序补一级箭塔仍能通关，但不再满命');
console.log(`一级箭塔：${JSON.stringify(archers.waves)}`);
