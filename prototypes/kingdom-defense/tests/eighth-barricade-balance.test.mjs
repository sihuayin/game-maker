import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level=content.levels[7],rules={tileSize:60,towers:content.towers,enemies:content.enemies};
assert.deepEqual(level.waves[0].spawns.map(spawn=>spawn.enemy),['goblin','goblin','raider'],'首波保留简单路障教学');
assert.ok(level.waves.every(wave=>wave.spawns.every(spawn=>spawn.enemy!=='engineer')),'工兵不在路障教学关提前出现');
function play(plan,repair){
 const game=engine.createDefenseState(7,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 let next=0;
 const waves=[];
 for(let index=0;index<level.waves.length&&!game.done;index++){
  let repairCost=0,hits=0;
  if(repair&&game.barricade.hp<game.barricade.max){const result=engine.repairDefenseBarricade(game);assert.ok(result.ok);repairCost=result.cost;}
  while(next<plan.length){const [slot,type]=plan[next],result=engine.buildTower(game,slot,type,content.towers);if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}next++;}
  assert.ok(engine.beginDefenseWave(game));
  for(let tick=0;tick<12000&&game.phase==='wave'&&!game.done;tick++)engine.advanceDefenseGame(game,.05,rules,event=>{if(event.kind==='barricade-hit'||event.kind==='barricade-broken')hits++;});
  assert.notEqual(game.phase,'wave','波次应结束');waves.push({lives:game.lives,coins:game.coins,repairCost,hits});
 }
 return {lives:game.lives,won:game.done&&game.lives>0,waves};
}
for(const [name,plan] of [['路障附近炮塔与箭塔',[[3,'cannon'],[4,'archer'],[2,'cannon'],[0,'archer'],[1,'archer'],[5,'archer']]],['前置炮塔与箭塔',[[2,'cannon'],[3,'archer'],[4,'cannon'],[0,'archer'],[1,'archer'],[5,'archer']]]]){
 const repaired=play(plan,true),unrepaired=play(plan,false);
 assert.ok(repaired.won&&unrepaired.won,`${name} 修和不修都能通关`);
 if(name==='前置炮塔与箭塔')assert.ok(repaired.lives>unrepaired.lives,'该布防中修复减少漏怪');
 if(name==='路障附近炮塔与箭塔')assert.ok(repaired.waves[0].hits>0,'首波教学布防可观察路障受击');
 assert.ok(repaired.waves.some(wave=>wave.hits>0),'修复后路障应实际受击');
 console.log(`${name}：修障 ${JSON.stringify(repaired.waves)}；不修 ${JSON.stringify(unrepaired.waves)}`);
}
