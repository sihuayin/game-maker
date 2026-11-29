import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const engine=vm.createContext({});
const root=new URL('../../homestead/',import.meta.url);
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
content.levels=content.levels.slice(0,5);
for(const [index,level] of content.levels.entries()){
 const base={path:level.path,paths:level.paths,slots:level.slots,cells:[],obstacles:[],waves:level.waves.length};
 const game=engine.createDefenseState(index,base,level),rules={tileSize:60,towers:content.towers,enemies:content.enemies,barracks:content.barracks};
 const fords=Boolean(level.routeGate),finale=index===content.levels.length-1;
 assert.equal(engine.buildBarracks(game,fords?3:finale?5:2,content.barracks).ok,true);
 const kinds=new Set();
 const fordsOrder=[4,1,6,2,0,5,7];
 const terminalOrder=[6,4,0,9,2,8,7,3,1],terminalTypes=['cannon','barracks'];
 let purchase=0;
 for(let wave=0;wave<level.waves.length;wave++){
  while(game.coins>=content.towers.archer.cost){
   const slot=finale?terminalOrder[purchase]:fords?fordsOrder[purchase]:game.l.slots.findIndex((_,i)=>!game.towers.some(t=>t.slot===i)&&!game.barracks.some(b=>b.slot===i));
   if(slot===undefined||slot<0)break;
   const type=finale?terminalTypes[purchase%terminalTypes.length]:'archer';
   const spec=type==='barracks'?content.barracks:content.towers[type];
   if(game.coins<spec.cost)break;
   assert.equal((type==='barracks'?engine.buildBarracks(game,slot,spec):engine.buildTower(game,slot,type,rules.towers)).ok,true);
   purchase++;
  }
  assert.equal(engine.beginDefenseWave(game),true);
  if(fords&&game.routeGate.route!=='south')assert.ok(engine.switchDefenseRouteGate(game));
  for(let tick=0;tick<20000&&game.phase==='wave';tick++)engine.advanceDefenseGame(game,.05,rules,event=>kinds.add(event.kind));
  assert.notEqual(game.phase,'wave',`${level.name} 波次未结束`);
  assert.ok(game.lives>0,`${level.name} 模拟失败`);
 }
 assert.equal(game.done,true);
 assert.ok(kinds.has('soldier-hit'),`${level.name} 士兵参与近战`);
 console.log(`${level.name}: 带兵营的规则模拟通关，生命 ${game.lives}`);
}
