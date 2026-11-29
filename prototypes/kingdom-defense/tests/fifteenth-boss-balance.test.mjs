import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level=content.levels[14],rules={tileSize:60,towers:content.towers,enemies:content.enemies};
assert.equal(level.initialCoins,300);assert.equal(level.hpMultiplier,1.3);
assert.equal(level.barricade.route,'north');assert.equal(level.barricade.repairCost,40);
assert.equal(level.waves.at(-1).spawns.find(spawn=>spawn.enemy==='final_boss').route,'north');
assert.ok(level.waves.at(-1).spawns.some(spawn=>spawn.route==='south'),'终波另一入口也有敌人');
function play(plan,repair){
 const game=engine.createDefenseState(14,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 for(const [slot,type] of plan)assert.ok(engine.buildTower(game,slot,type,content.towers).ok,'初始金币可负担');
 const spent=level.initialCoins-game.coins,waves=[];let phases=0,bossHits=0;const leaks={north:0,south:0};
 for(let index=0;index<level.waves.length&&!game.done;index++){
  let repairCost=0;if(repair&&game.barricade.hp<game.barricade.max){const result=engine.repairDefenseBarricade(game);assert.ok(result.ok);repairCost=result.cost;}
  assert.ok(engine.beginDefenseWave(game));
  for(let tick=0;tick<12000&&game.phase==='wave'&&!game.done;tick++)engine.advanceDefenseGame(game,.05,rules,event=>{
   if(event.kind==='boss-phase'&&event.enemy.a.combatId==='final_boss')phases++;
   if((event.kind==='barricade-hit'||event.kind==='barricade-broken')&&event.enemy.a.combatId==='final_boss')bossHits++;
   if(event.kind==='goal-contact'&&event.contact.route in leaks)leaks[event.contact.route]++;
  });
  assert.notEqual(game.phase,'wave','波次应结束');waves.push({lives:game.lives,coins:game.coins,barricade:game.barricade.hp,repairCost});
 }
 return {spent,won:game.done&&game.lives>0,lives:game.lives,phases,bossHits,leaks,waves};
}
const repair=play([[1,'cannon'],[2,'archer'],[3,'mage']],true),noRepair=play([[3,'cannon'],[4,'archer']],false);
assert.ok(repair.won&&noRepair.won,'修障及不修障布防均能通关');
assert.equal(repair.phases,1,'统帅半血加速仅触发一次');assert.equal(repair.bossHits,12,'统帅实际攻击北路路障');
assert.deepEqual([repair.spent,repair.leaks.north,repair.leaks.south],[225,1,3]);
assert.deepEqual([noRepair.spent,noRepair.leaks.north,noRepair.leaks.south,noRepair.phases],[150,1,1,0]);
assert.deepEqual(repair.waves.map(w=>w.lives),[10,10,9,8,6]);
assert.deepEqual(noRepair.waves.map(w=>w.lives),[10,10,9,9,8]);
console.log(`修障 ${JSON.stringify(repair)}；不修 ${JSON.stringify(noRepair)}`);
