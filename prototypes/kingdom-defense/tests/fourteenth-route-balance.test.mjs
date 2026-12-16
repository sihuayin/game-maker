import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level=content.levels[13],rules={tileSize:60,towers:content.towers,enemies:content.enemies};
assert.equal(level.hpMultiplier,1.5);assert.equal(level.waves[0].spawns.length,2);
assert.equal(level.barricade.route,'north');
assert.ok(level.waves.every(w=>['north','south'].every(route=>w.spawns.some(s=>s.route===route))),'每波两路出兵');
assert.deepEqual(level.waves.map(w=>w.spawns.filter(s=>s.enemy==='banner').length),[0,0,1,1]);
assert.deepEqual(level.waves.map(w=>w.spawns.filter(s=>s.enemy==='engineer').length),[0,1,1,1]);
for(const [name,types,expected] of [['箭塔',['archer'],[10,10,10,9]],['火炮与法师塔',['cannon','mage'],[9,7,7,7]],['兵营与箭塔',['barracks','archer'],[10,10,10,10]]]){
 const game=engine.createDefenseState(13,{...level,cells:[],obstacles:[],waves:level.waves.length},level);let next=0;const waves=[];
 for(let wave=0;wave<level.waves.length&&!game.done;wave++){
  while(next<level.slots.length){const type=types[next%types.length],result=type==='barracks'?engine.buildBarracks(game,next,content.barracks):engine.buildTower(game,next,type,content.towers);if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}next++;}
  assert.ok(engine.beginDefenseWave(game));let ticks=0;
  while(game.phase==='wave'&&!game.done&&ticks++<12000)engine.advanceDefenseGame(game,.05,rules);
  assert.notEqual(game.phase,'wave','波次应结束');waves.push({lives:game.lives,coins:game.coins});
 }
 assert.ok(game.done&&game.lives>0,`${name} 正常资源可通关`);assert.deepEqual(waves.map(w=>w.lives),expected,'与候选记录一致');
 console.log(`${name}：${JSON.stringify(waves)}`);
}
