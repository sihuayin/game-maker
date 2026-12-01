import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
// Preserve the historical fixed-two-tower comparison at its original health.
const level={...content.levels[6],hpMultiplier:1};
assert.equal(content.towers.marker.unlockAt,7,'第七关解锁标记塔');
assert.equal(content.towers.marker.levels[0].markMultiplier,1.3,'对照记录对应当前候选倍率');
function play(plan,markMultiplier){
 const game=engine.createDefenseState(6,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 const towers=structuredClone(content.towers);
 if(markMultiplier!==undefined)towers.marker.levels[0].markMultiplier=markMultiplier;
 const rules={tileSize:60,towers,enemies:content.enemies};
 for(const [slot,type] of plan)assert.ok(engine.buildTower(game,slot,type,towers).ok,'初始金币可负担布防');
 const spent=level.initialCoins-game.coins,waves=[];let marks=0;
 for(let index=0;index<level.waves.length&&!game.done;index++){
  assert.ok(engine.beginDefenseWave(game));
  for(let tick=0;tick<12000&&game.phase==='wave'&&!game.done;tick++)engine.advanceDefenseGame(game,.05,rules,event=>{if(event.kind==='marked')marks++;});
  assert.notEqual(game.phase,'wave','波次应结束');waves.push({lives:game.lives,coins:game.coins});
 }
 return {spent,won:game.done&&game.lives>0,lives:game.lives,marks,waves};
}
for(const [name,plan,activeLives,disabledLives] of [['前置双塔',[[0,'archer'],[1,'marker']],[10,10,7,5],[10,9,5,1]],['火炮配合标记',[[3,'cannon'],[4,'marker']],[10,9,7,5],[10,8,5,1]]]){
 const active=play(plan),disabled=play(plan,1);
 assert.ok(active.won&&disabled.won,`${name} 开启和关闭增伤均可通关`);
 assert.equal(active.spent,disabled.spent,'两组投入相同');assert.ok(active.lives>disabled.lives,`${name} 中标记增伤应减少漏怪`);
 assert.ok(active.marks>0,'标记塔实际施加标记');
 assert.deepEqual(active.waves.map(wave=>wave.lives),activeLives,'记录中的开启逐波结果');
 assert.deepEqual(disabled.waves.map(wave=>wave.lives),disabledLives,'记录中的关闭逐波结果');
 console.log(`${name}：开启 ${JSON.stringify(active)}；增伤关闭 ${JSON.stringify(disabled)}`);
}
for(const [arrowSlot,supportSlot,markerLives,ballistaLives] of [[3,4,9,10],[4,2,10,10]]){
 const marker=play([[arrowSlot,'archer'],[supportSlot,'marker']]);
 const ballista=play([[arrowSlot,'archer'],[supportSlot,'ballista']]);
 assert.equal(marker.spent,ballista.spent,'标记塔与弩炮同投入');
 assert.ok(marker.won&&ballista.won,'标记与旧塔方案都可通关');
 assert.equal(marker.lives,markerLives,'记录中的标记方案结果');assert.equal(ballista.lives,ballistaLives,'记录中的弩炮方案结果');
 console.log(`地基 ${arrowSlot}/${supportSlot}：标记 ${JSON.stringify(marker)}；弩炮 ${JSON.stringify(ballista)}`);
}
