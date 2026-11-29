import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level=content.levels[9],rules={tileSize:60,towers:content.towers,enemies:content.enemies};
assert.equal(level.initialCoins,260);assert.equal(level.hpMultiplier,1.5);
assert.equal(level.barricade.maxHp,120);assert.equal(level.barricade.repairCost,40);
assert.ok(['engineer','siege_boss'].every(id=>level.waves.at(-1).spawns.some(spawn=>spawn.enemy===id)),'末波督军和工兵同行');
function play(plan,repair){
 const game=engine.createDefenseState(9,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 for(const [slot,type] of plan){const result=type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);assert.ok(result.ok,'初始金币可负担');}
 const spent=level.initialCoins-game.coins,waves=[];let phases=0,bossHits=0,engineerHits=0,blockedSteps=0;
 for(let index=0;index<level.waves.length&&!game.done;index++){
  let repairCost=0,waveBossHits=0,waveEngineerHits=0;if(repair&&game.barricade.hp<game.barricade.max){const result=engine.repairDefenseBarricade(game);assert.ok(result.ok);repairCost=result.cost;}
  assert.ok(engine.beginDefenseWave(game));
  for(let tick=0;tick<12000&&game.phase==='wave'&&!game.done;tick++){
   engine.advanceDefenseGame(game,.05,rules,event=>{
    if(event.kind==='boss-phase'&&event.enemy.a.combatId==='siege_boss')phases++;
    if(event.kind==='barricade-hit'||event.kind==='barricade-broken'){
     if(event.enemy.a.combatId==='siege_boss'){bossHits++;waveBossHits++;}
     if(event.enemy.a.combatId==='engineer'){engineerHits++;waveEngineerHits++;}
    }
   });
   if(game.enemies.some(enemy=>enemy.a.combatId==='siege_boss'&&enemy.blockedBy))blockedSteps++;
  }
  assert.notEqual(game.phase,'wave','波次应结束');waves.push({lives:game.lives,coins:game.coins,barricade:game.barricade.hp,repairCost,bossHits:waveBossHits,engineerHits:waveEngineerHits});
 }
 return {spent,won:game.done&&game.lives>0,lives:game.lives,phases,bossHits,engineerHits,blockedSteps,waves};
}
const cannon=[[1,'cannon'],[3,'archer']],barracks=[[2,'barracks'],[3,'cannon']];
const repaired=play(cannon,true),unrepaired=play(cannon,false),blocked=play(barracks,true);
assert.ok(repaired.won&&unrepaired.won&&blocked.won,'修与不修及兵营方案均能通关');
assert.ok(repaired.lives>unrepaired.lives,'同一布防修障减少漏怪');
assert.ok(repaired.bossHits>0&&repaired.engineerHits>0,'全关督军和工兵均实际攻击路障');
assert.deepEqual(repaired.waves.map(w=>[w.bossHits,w.engineerHits]),[[0,0],[0,0],[0,0],[0,4],[10,0]],'记录各波破障，避免误认为同波');
assert.ok(blocked.blockedSteps>0,'兵营实际拦截督军');
for(const result of [repaired,unrepaired,blocked])assert.equal(result.phases,1,'督军受伤状态只出现一次');
assert.deepEqual([repaired.spent,repaired.bossHits,repaired.engineerHits],[150,10,4]);
assert.deepEqual([unrepaired.spent,unrepaired.bossHits,unrepaired.engineerHits],[150,0,0]);
assert.deepEqual([blocked.spent,blocked.bossHits,blocked.engineerHits,blocked.blockedSteps],[165,0,5,976]);
assert.deepEqual(repaired.waves.map(w=>w.lives),[10,10,10,10,9]);
assert.deepEqual(unrepaired.waves.map(w=>w.lives),[10,10,10,9,8]);
assert.deepEqual(blocked.waves.map(w=>w.lives),[10,10,10,10,10]);
console.log(`修障 ${JSON.stringify(repaired)}；不修 ${JSON.stringify(unrepaired)}；兵营 ${JSON.stringify(blocked)}`);
