import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const world=vm.createContext({});
for(const file of ['collision-geometry.js','enemy-animation.js','home-damage.js','core/outcome-rules.js','core/enemy-rules.js'])vm.runInContext(await readFile(new URL('../../homestead/'+file,import.meta.url),'utf8'),world);
const config=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
config.levels=config.levels.slice(0,5);
for(const level of config.levels){
 for(const [route,path] of Object.entries(level.paths??{main:level.path})){
  const distanceTo=x=>{let d=0;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];if(a[0]<=x&&x<=b[0]&&a[1]===b[1])return d+x-a[0];d+=Math.hypot(b[0]-a[0],b[1]-a[1]);}throw Error('route has no goal approach');};
  const enemy={a:{speed:100},d:distanceTo(908),slow:0,facing:1,route:level.paths?route:undefined};
  const state={l:{path,paths:level.paths},levelConfig:level,enemies:[enemy],lives:10,done:false};
  world.advanceDefenseEnemies(state,.04,60);
  assert.equal(state.lives,10,`${level.name} 未到城堡门口时不扣血`);
  const [contact]=world.advanceDefenseEnemies(state,.08,60);
  assert.equal(state.lives,9,`${level.name} 到达城堡门口时扣血`);
  assert.equal(contact.route,enemy.route,'合流后的扣血保留来袭入口');
  assert.ok(enemy.remove,'敌人接触后移除');
  world.advanceDefenseEnemies(state,.1,60);assert.equal(state.lives,9,'同一敌人只扣一次生命');
 }
}
console.log('所有路线在城堡入口附近结算接触');
