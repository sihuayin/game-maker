import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level=content.levels[11],rules={tileSize:60,towers:content.towers,enemies:content.enemies};
assert.equal(level.hpMultiplier,1.5);assert.equal(level.waves[0].spawns.length,3,'首波保留原有双路教学敌情');
assert.deepEqual(level.waves.map(w=>w.spawns.filter(spawn=>spawn.enemy==='banner').length),[0,0,1,1]);
for(const [name,types,expected,expectedLeaks] of [['箭塔',['archer'],[10,9,9,8],[1,1]],['火炮与法师塔',['cannon','mage'],[10,7,7,7],[0,3]]]){
 const game=engine.createDefenseState(11,{...level,cells:[],obstacles:[],waves:level.waves.length},level);let next=0;const waves=[];
 for(let wave=0;wave<level.waves.length&&!game.done;wave++){
  while(next<level.slots.length){const result=engine.buildTower(game,next,types[next%types.length],content.towers);if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}next++;}
  assert.ok(engine.beginDefenseWave(game));const leaks={north:0,south:0};let ticks=0;
  while(game.phase==='wave'&&!game.done&&ticks++<12000)engine.advanceDefenseGame(game,.05,rules,event=>{if(event.kind==='goal-contact'&&event.contact.route in leaks)leaks[event.contact.route]++;});
  assert.notEqual(game.phase,'wave','波次应结束');waves.push({lives:game.lives,coins:game.coins,leaks});
 }
 assert.ok(game.done&&game.lives>0,`${name} 正常资源可通关`);assert.deepEqual(waves.map(w=>w.lives),expected,'与候选记录一致');
 assert.deepEqual(['north','south'].map(route=>waves.reduce((sum,wave)=>sum+wave.leaks[route],0)),expectedLeaks,'双路漏怪与记录一致');
 console.log(`${name}：${JSON.stringify(waves)}`);
}
