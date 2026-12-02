import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level=content.levels[14],rules={tileSize:60,towers:content.towers,enemies:content.enemies};
assert.equal(level.enemyModifiers.brute.damageReductionByAttribute.piercing,.6);
for(const [wave,route] of [[1,'south'],[3,'north'],[4,'south']]){
 const heavy=level.waves[wave].spawns.filter(spawn=>spawn.enemy==='brute'&&spawn.route===route);
 assert.equal(heavy.length,2,`第 ${wave+1} 波有两名同路重甲`);
 assert.ok(heavy[1].at>heavy[0].at);
}
function play(types,armor){
 const candidate={...level,enemyModifiers:{brute:{damageReductionByAttribute:{piercing:armor}}}};
 const game=engine.createDefenseState(14,{...candidate,cells:[],obstacles:[],waves:candidate.waves.length},candidate);
 let next=0;const lives=[];
 for(let wave=0;wave<candidate.waves.length&&!game.done;wave++){
  while(next<candidate.slots.length){
   const result=engine.buildTower(game,next,types[next%types.length],content.towers);
   if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}next++;
  }
  assert.ok(engine.beginDefenseWave(game));
  let ticks=0;while(game.phase==='wave'&&!game.done&&ticks++<20000)engine.advanceDefenseGame(game,.05,rules);
  assert.notEqual(game.phase,'wave');lives.push(game.lives);
 }
 assert.ok(game.done&&game.lives>0,'正常资源下胜利');
 return lives;
}
const noArmor=play(['archer'],0),archers=play(['archer'],.6),mixed=play(['cannon','archer','mage'],.6),ballista=play(['ballista','archer','mage'],.6);
assert.deepEqual(noArmor,[10,10,10,10,10]);
assert.deepEqual(archers,[10,9,9,8,6]);
assert.deepEqual(mixed,[10,10,10,10,10]);
assert.deepEqual(ballista,[10,10,10,10,10]);
console.log(`终关逐波余命：无抗性箭塔 ${noArmor}；重甲箭塔 ${archers}；混合 ${mixed}；弩炮 ${ballista}`);
