import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const engine=vm.createContext({}),root=new URL('../../homestead/',import.meta.url);
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
content.levels=content.levels.slice(0,5);
const plans=[['箭塔与兵营',['barracks','archer']],['炮塔与兵营',['barracks','cannon']],['法师塔与箭塔',['mage','archer']],['三类塔',['archer','mage','cannon']]];
const originalPlacements=plans.map(()=>[4,6,5,7,3,2,8,1,0,9]);
// The last three maps reward different approaches to covering the bends and merges.
const placements=[
 originalPlacements,
 originalPlacements,
 [[0,1,8,5,7,4,9,3,6,2],[3,8,4,5,1,7,9,2,0,6],[9,0,6,3,8,2,4,5,7,1],[0,8,4,7,9,3,5,1,2,6]],
 [[3,4,6,2,1,0,5,7],[3,4,1,6,2,0,5,7],[1,2,6,7,3,4,5,0],[1,0,2,6,4,3,5,7]],
 [[2,3,8,4,7,1,5,6,9,0],[5,6,4,0,9,2,8,7,3,1],null,[4,0,7,6,1,5,3,8,2,9]]
];
for(const [index,level] of content.levels.entries())for(const [planIndex,preferred] of placements[index].entries()){
 if(!preferred)continue;
 const [name,types]=index===4&&planIndex===3?['兵营开局再补三类塔',['barracks','cannon','archer','mage']]:plans[planIndex];
 const game=engine.createDefenseState(index,{path:level.path,paths:level.paths,slots:level.slots,cells:[],obstacles:[],waves:level.waves.length},level);
 const rules={tileSize:60,towers:content.towers,enemies:content.enemies};let next=0;
 const lateLeaks=[];
 for(let wave=0;wave<level.waves.length&&!game.done;wave++){
  for(;;){
   const slot=preferred.find(i=>!game.towers.some(t=>t.slot===i)&&!game.barracks.some(b=>b.slot===i));if(slot===undefined)break;
   const type=types[next%types.length],spec=type==='barracks'?content.barracks:content.towers[type];if(game.coins<spec.cost)break;
   const result=type==='barracks'?engine.buildBarracks(game,slot,spec):engine.buildTower(game,slot,type,content.towers);assert.equal(result.ok,true);next++;
  }
  assert.equal(engine.beginDefenseWave(game),true);
  const fordsRoute=planIndex<2?'south':wave===2?'south':wave===3&&planIndex===2?'south':'north';
  if(level.routeGate&&game.routeGate.route!==fordsRoute)assert.ok(engine.switchDefenseRouteGate(game));
  const leaks={north:0,south:0};
  for(let tick=0;tick<20000&&game.phase==='wave';tick++)engine.advanceDefenseGame(game,.05,rules,event=>{
   if(event.kind==='goal-contact'&&event.contact.route)leaks[event.contact.route]++;
  });
  if(wave>=3)lateLeaks.push([leaks.north,leaks.south]);
  assert.notEqual(game.phase,'wave',`${level.name} ${name} 波次结束`);
 }
 assert.ok(game.done&&game.lives>0,`${level.name} ${name} 能以正常资源通关`);
 if(index===4&&planIndex<2)assert.deepEqual(lateLeaks,[[0,0],[0,0],planIndex===0?[1,4]:[4,0]],`${level.name} 一级 ${name} 的后半段分路结果`);
 console.log(`${level.name} / ${name}: 生命 ${game.lives}`);
}

const fords=content.levels[3];
const runFirstFordWave=switchRoute=>{
 const game=engine.createDefenseState(3,{path:fords.path,paths:fords.paths,slots:fords.slots,cells:[],obstacles:[],waves:fords.waves.length},fords);
 const rules={tileSize:60,towers:content.towers,enemies:content.enemies};
 assert.ok(engine.buildBarracks(game,3,content.barracks).ok);
 assert.ok(engine.buildTower(game,4,'cannon',content.towers).ok);
 assert.ok(engine.beginDefenseWave(game));
 for(let tick=0;tick<20000&&game.phase==='wave';tick++){
  if(tick===60&&switchRoute)assert.ok(engine.switchDefenseRouteGate(game));
  engine.advanceDefenseGame(game,.05,rules);
 }
 return game.lives;
};
const beforeSwitch=runFirstFordWave(false),afterSwitch=runFirstFordWave(true);
assert.ok(beforeSwitch>0&&afterSwitch>=beforeSwitch+3,'同样的南桥防线可以通过及时改道显著减少损失');
console.log(`双渡口 / 同样的南桥开局：未改道首波余命 ${beforeSwitch}，改道后余命 ${afterSwitch}`);

const mountain=content.levels[1];
const southOpening=[[0,'cannon'],[1,'mage']];
const followupTypes=['archer','barracks','mage','cannon'];
const scenarios=[
 {name:'继续偏守南路',opening:southOpening,reinforce:[2,4,7,9,8,6,5,3],win:false},
 {name:'漏怪后补合流处',opening:southOpening,reinforce:[4,6,5,8,9,7,2,3],win:true},
 {name:'北路火炮、南路兵营',opening:[[3,'cannon'],[2,'barracks']],reinforce:[4,6,8,5,7,9,0,1],win:true}
];
for(const scenario of scenarios){
 const game=engine.createDefenseState(1,{path:mountain.path,paths:mountain.paths,slots:mountain.slots,cells:[],obstacles:[],waves:mountain.waves.length},mountain);
 const rules={tileSize:60,towers:content.towers,enemies:content.enemies};
 const build=(slot,type)=>type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);
 for(const [slot,type] of scenario.opening)assert.equal(build(slot,type).ok,true);
 let next=0;
 const waves=[];
 for(let wave=0;wave<mountain.waves.length&&!game.done;wave++){
  if(wave>0)while(next<scenario.reinforce.length){
   const result=build(scenario.reinforce[next],followupTypes[next%followupTypes.length]);
   if(result.reason==='insufficient-coins')break;
   assert.equal(result.ok,true);
   next++;
  }
  const leaks={north:0,south:0};
  assert.equal(engine.beginDefenseWave(game),true);
  for(let tick=0;tick<20000&&game.phase==='wave';tick++)engine.advanceDefenseGame(game,.05,rules,event=>{
   if(event.kind==='goal-contact')leaks[event.contact.route]++;
  });
  assert.notEqual(game.phase,'wave');
  waves.push({lives:game.lives,...leaks});
 }
 assert.equal(game.done&&game.lives>0,scenario.win,scenario.name);
 if(scenario.opening===southOpening){
  assert.ok(waves[0].north>waves[0].south,'偏布南路时，北路是首个补防重点');
  if(scenario.win)assert.ok(waves.slice(2).every(wave=>wave.north===0&&wave.south===0),'合流处补防后，后两波守住两路');
 }
 console.log(`${mountain.name} / ${scenario.name}: ${waves.map((wave,index)=>`第${index+1}波 北漏${wave.north} 南漏${wave.south} 余命${wave.lives}`).join('；')}`);
}

for(const upgrade of [true,false]){
 const game=engine.createDefenseState(1,{path:mountain.path,paths:mountain.paths,slots:mountain.slots,cells:[],obstacles:[],waves:mountain.waves.length},mountain);
 const rules={tileSize:60,towers:content.towers,enemies:content.enemies};
 const cannon=engine.buildTower(game,3,'cannon',content.towers);
 assert.equal(cannon.ok,true);
 assert.equal(engine.buildBarracks(game,2,content.barracks).ok,true);
 function playWave(){
  assert.equal(engine.beginDefenseWave(game),true);
  for(let tick=0;tick<20000&&game.phase==='wave';tick++)engine.advanceDefenseGame(game,.05,rules,()=>{});
  assert.equal(game.phase,'build');
 }
 playWave();
 const lives=game.lives,coins=game.coins;
 const result=upgrade?engine.upgradeTower(game,cannon.tower,content.towers):engine.buildTower(game,4,'archer',content.towers);
 assert.equal(result.ok,true);
 const spent=coins-game.coins;
 playWave();
 assert.ok(game.lives>=lives-1,'升级北路火炮或补合流箭塔都能守住增兵后的第二波');
 console.log(`${mountain.name} / ${upgrade?'升级北路火炮':'合流处新建箭塔'}: 花费 ${spent}，第2波后余命 ${game.lives}`);
}
