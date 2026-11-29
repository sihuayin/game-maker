import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const gameSource=await readFile(new URL('../game.js',import.meta.url),'utf8');
const progressSource=gameSource.slice(gameSource.indexOf('class KingdomProgressError'),gameSource.indexOf('function kingdomAutoStart'));
const storage=new Map(),localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
const progress=vm.createContext({content,localStorage,invalidateKingdomView(){}});
vm.runInContext(`const PROGRESS_KEY='kingdom-defense-progress-v1';let campaignProgress,progressWriteError;${progressSource}`,progress);
const plans=[
 {types:['barracks','archer'],slots:[4,6,5,7,3,2,8,1,0,9]},
 {types:['barracks','archer'],slots:[4,6,5,7,3,2,8,1,0,9]},
 {types:['barracks','archer'],slots:[0,1,8,5,7,4,9,3,6,2]},
 {types:['barracks','archer'],slots:[3,4,6,2,1,0,5,7]},
 {types:['barracks','archer'],slots:[2,3,8,4,7,1,5,6,9,0]}
];
assert.equal(content.levels.length,15);
const expectedLives=[10,10,10,10,5,10,10,10,10,10,10,10,10,10,10],results=[];
for(const [index,level] of content.levels.entries()){
 const prior=vm.runInContext('readKingdomProgress()',progress);
 assert.equal(prior.unlocked,index,`第 ${index+1} 关按顺序解锁`);
 const plan=plans[index]??{types:['archer'],slots:level.slots.map((_,slot)=>slot)};
 const game=engine.createDefenseState(index,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 const rules={tileSize:60,towers:content.towers,enemies:content.enemies};let next=0;
 for(let wave=0;wave<level.waves.length&&!game.done;wave++){
  while(next<plan.slots.length){
   const type=plan.types[next%plan.types.length],slot=plan.slots[next];
   const result=type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);
   if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}next++;
  }
  assert.ok(engine.beginDefenseWave(game));
  if(level.routeGate&&game.routeGate.route!=='south')assert.ok(engine.switchDefenseRouteGate(game));
  let ticks=0;while(game.phase==='wave'&&!game.done&&ticks++<20000)engine.advanceDefenseGame(game,.05,rules);
  assert.notEqual(game.phase,'wave',`${level.name} 波次应结束`);
 }
 assert.ok(game.done&&game.lives>0,`${level.name} 正常资源通关`);
 assert.equal(game.lives,expectedLives[index],`${level.name} 与记录中的生命一致`);results.push(game.lives);
 progress.levelIndex=index;progress.lives=game.lives;
 vm.runInContext('recordKingdomVictory(levelIndex,lives);campaignProgress=undefined',progress);
 const saved=vm.runInContext('readKingdomProgress()',progress);
 assert.equal(saved.level,Math.min(index+1,14));assert.equal(saved.unlocked,Math.min(index+1,14));
 assert.ok(saved.cleared.includes(index));assert.equal(saved.bestLives[index],game.lives);
 console.log(`${index+1} ${level.name}：剩余 ${game.lives} 命，存档解锁 ${saved.unlocked+1}`);
}
const final=vm.runInContext('readKingdomProgress()',progress);
for(const [index,lives] of results.entries()){assert.ok(final.cleared.includes(index),`终关存档保留第 ${index+1} 关胜利`);assert.equal(final.bestLives[index],lives,`终关存档保留第 ${index+1} 关成绩`);}
