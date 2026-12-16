import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const engine=vm.createContext({}),root=new URL('../../homestead/',import.meta.url);
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8')),level=content.levels[7];
assert.deepEqual(level.waves.map(w=>w.spawns.length),[16,16,20],'直接沿用已调整的三波实战敌群，不再插入三只怪的教学波');
assert.ok(level.waves.every(w=>w.spawns.every(spawn=>spawn.enemy!=='engineer')),'第八关不提前引入工兵');
assert.deepEqual(level.waves[0].spawns.filter(spawn=>spawn.at>=5&&spawn.enemy==='raider'),[],'原实战波后半仍用哥布林');
assert.equal(level.initialCoins,240+2*content.enemies.goblin.reward+content.enemies.raider.reward+50,'移除教学波后将原击杀收益与补给并入开局预算');
function replay(plan,repair){
 const game=engine.createDefenseState(7,{...level,cells:[],obstacles:[],waves:level.waves.length},level),rules={tileSize:60,towers:content.towers,enemies:content.enemies};let next=0,hits=0;
 for(let wave=0;wave<level.waves.length&&!game.done;wave++){
  if(repair&&game.barricade.hp<game.barricade.max)assert.ok(engine.repairDefenseBarricade(game).ok);
  while(next<plan.length){const [slot,type]=plan[next],result=type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);if(!result.ok){assert.equal(result.reason,'insufficient-coins');break}next++;}
  assert.ok(engine.beginDefenseWave(game));
  for(let tick=0;tick<20000&&game.phase==='wave'&&!game.done;tick++)engine.advanceDefenseGame(game,.05,rules,event=>{if(event.kind==='barricade-hit'||event.kind==='barricade-broken')hits++;});
 }
 return {won:game.done&&game.lives>0,lives:game.lives,hits};
}
const archers=Array.from({length:6},(_,slot)=>[slot,'archer']);
const artillery=[[3,'cannon'],[4,'ballista'],[0,'archer'],[1,'archer'],[2,'archer'],[5,'archer']];
const slowPierce=[[4,'archer'],[0,'mage'],[1,'ballista'],[2,'archer'],[3,'archer'],[5,'archer']];
const mixed=[[2,'barracks'],[3,'cannon'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']];
const baseline=replay(archers,false),withBarrier=replay(artillery,true),withoutBarrier=replay(mixed,false),sameWithout=replay(artillery,false);
const alternative=replay(slowPierce,false);
assert.ok(baseline.won&&baseline.lives<level.initialLives,'原纯箭塔布防不再满命');
assert.ok(withBarrier.won&&withoutBarrier.won,'修障与不修障方案均可胜利');
assert.ok(alternative.won,'不使用标记塔的减速与贯穿方案可以通关');
assert.ok(withBarrier.hits>0&&withBarrier.lives>sameWithout.lives,'同布防中修障带来可观察的收益');
console.log(JSON.stringify({baseline,withBarrier,withoutBarrier,sameWithout,alternative}));
