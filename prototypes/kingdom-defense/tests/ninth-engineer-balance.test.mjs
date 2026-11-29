import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level=content.levels[8];
assert.equal(level.initialCoins,240);assert.equal(level.barricade.maxHp,120);assert.equal(level.barricade.repairCost,40);
assert.equal(content.enemies.engineer.barricadeDamage,25,'候选工兵每击破障 25');
assert.equal(level.barricade.normalDamage,10,'普通敌人每击破障 10');
assert.ok(level.waves[0].spawns.some(spawn=>spawn.enemy==='engineer'),'工兵在第九关首波出现');
function play(plan,damage){
 const game=engine.createDefenseState(8,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 const enemies=structuredClone(content.enemies);if(damage!==undefined)enemies.engineer.barricadeDamage=damage;
 const rules={tileSize:60,towers:content.towers,enemies};
 for(const [slot,type] of plan){const result=type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);assert.ok(result.ok,'初始金币可负担布防');}
 const spent=level.initialCoins-game.coins,waves=[];let engineerHits=0,engineerDamage=0,blockedSteps=0;
 for(let index=0;index<level.waves.length&&!game.done;index++){
  let repairCost=0;if(game.barricade.hp<game.barricade.max){const repair=engine.repairDefenseBarricade(game);assert.ok(repair.ok);repairCost=repair.cost;}
  assert.ok(engine.beginDefenseWave(game));
  for(let tick=0;tick<12000&&game.phase==='wave'&&!game.done;tick++){
   engine.advanceDefenseGame(game,.05,rules,event=>{if((event.kind==='barricade-hit'||event.kind==='barricade-broken')&&event.enemy.a.combatId==='engineer'){engineerHits++;engineerDamage+=event.previous-event.hp;}});
   if(game.enemies.some(enemy=>enemy.a.combatId==='engineer'&&enemy.blockedBy))blockedSteps++;
  }
  assert.notEqual(game.phase,'wave','波次应结束');waves.push({lives:game.lives,coins:game.coins,barricade:game.barricade.hp,repairCost});
 }
 return {spent,won:game.done&&game.lives>0,lives:game.lives,engineerHits,engineerDamage,blockedSteps,waves};
}
const cannon=[[3,'cannon']],intercept=[[3,'cannon'],[2,'barracks']];
const normal=play(cannon,10),engineer=play(cannon),barracks=play(intercept);
assert.equal(normal.spent,engineer.spent,'破障对照投入相同');
assert.ok(normal.won&&!engineer.won,'同样火炮下工兵破障加快会改变战果');
assert.ok(engineer.engineerHits>0&&engineer.engineerDamage>normal.engineerDamage,'工兵实际破障总伤害增加');
assert.ok(barracks.won&&barracks.blockedSteps>0,'加兵营的方案拦截工兵并通关');
assert.equal(barracks.engineerHits,0,'该布防中工兵未击中路障');
assert.deepEqual([normal.spent,normal.engineerHits,normal.engineerDamage],[90,13,130],'普通破障记录与当前配置一致');
assert.deepEqual([engineer.spent,engineer.engineerHits,engineer.engineerDamage],[90,11,275],'工兵破障记录与当前配置一致');
assert.deepEqual([barracks.spent,barracks.engineerHits,barracks.engineerDamage,barracks.blockedSteps],[165,0,0,440],'兵营拦截记录与当前配置一致');
assert.deepEqual(normal.waves.map(wave=>wave.lives),[10,10,9,5]);
assert.deepEqual(engineer.waves.map(wave=>wave.lives),[10,7,3,0]);
assert.deepEqual(barracks.waves.map(wave=>wave.lives),[10,10,10,10]);
console.log(`普通破障 ${JSON.stringify(normal)}；工兵破障 ${JSON.stringify(engineer)}；火炮与兵营 ${JSON.stringify(barracks)}`);
