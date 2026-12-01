import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const engine = vm.createContext({});
const root = new URL('../../homestead/', import.meta.url);
for (const path of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/game-runtime.js']) vm.runInContext(await readFile(new URL(path, root), 'utf8'), engine);
const content = JSON.parse(await readFile(new URL('../config/game.json', import.meta.url),'utf8'));
content.levels=content.levels.slice(0,5);
assert.deepEqual(content.levels.map(level=>level.waves.length),[4,4,5,5,6],'五关战役共有 24 波');
const waveSizes=content.levels.flatMap(level=>level.waves.map(wave=>(wave.spawns??wave).length));
assert.ok(waveSizes.every(size=>size>=9),'增兵后战役每波至少 9 敌');
assert.equal(waveSizes.reduce((total,size)=>total+size,0),375,'战役 24 波的出怪总数');
assert.equal(waveSizes.at(-1),36,'王城最后一波为 36 敌');
for (const level of content.levels) {
  const finale=level===content.levels.at(-1);
  const fordOrder=[1,0,2,6,4,3,5,7];
  const base = {path:level.path,paths:level.paths,slots:level.slots,cells:[],obstacles:[],waves:level.waves.length};
  const game = engine.createDefenseState(0,base,level);
  const rules = {tileSize:60,towers:content.towers,enemies:content.enemies};
  for (let wave=0;wave<level.waves.length&&!game.done;wave++) {
    while(game.coins>=content.towers.archer.cost){
      const slot=level.routeGate?fordOrder[game.towers.length]:game.l.slots.findIndex((_,i)=>!game.towers.some(t=>t.slot===i));
      if(slot===undefined||slot<0)break;
      assert.equal(engine.buildTower(game,slot,'archer',rules.towers).ok,true);
    }
    assert.equal(engine.beginDefenseWave(game),true);
    if(level.routeGate&&game.routeGate.route!==(wave===2?'south':'north'))assert.ok(engine.switchDefenseRouteGate(game));
    for(let tick=0;tick<20000&&game.phase==='wave';tick++)engine.advanceDefenseGame(game,.05,rules);
    if(!finale)assert.notEqual(game.lives,0, `${level.name} 第 ${wave+1} 波失败`);
    assert.notEqual(game.phase,'wave', `${level.name} 波次未结束`);
  }
  assert.equal(game.done,true);
  if(finale)assert.equal(game.lives,0,'只铺一级箭塔无法守住王城');
  else assert.ok(game.lives>0);
  console.log(`${level.name}: 纯箭塔策略剩余生命 ${game.lives}`);
}
const sample = content.levels[0];
const loss = engine.createDefenseState(0,{path:sample.path,slots:sample.slots,cells:[],obstacles:[],waves:1},{...sample,initialLives:1,waves:[['goblin']],hpMultiplier:1});
assert.equal(engine.beginDefenseWave(loss),true);
loss.paused=true;engine.advanceDefenseGame(loss,1,{tileSize:60,towers:content.towers,enemies:content.enemies});assert.equal(loss.enemies.length,0,'pause freezes spawning');
loss.paused=false;for(let i=0;i<20000&&!loss.done;i++)engine.advanceDefenseGame(loss,.05,{tileSize:60,towers:content.towers,enemies:content.enemies});
assert.equal(loss.done,true);assert.equal(loss.lives,0);console.log('暂停与失败流程通过');

const fords=content.levels.find(level=>level.routeGate);
const gateScenario={...fords,waves:[{gateRoute:'north',reward:0,spawns:[
 {enemy:'goblin',at:0},{enemy:'raider',route:'north',at:0},
 {enemy:'goblin',at:2},{enemy:'brute',route:'north',at:3}
]}]};
const gateGame=engine.createDefenseState(3,{path:fords.path,paths:fords.paths,slots:fords.slots,cells:[],obstacles:[],waves:1},gateScenario);
const gateRules={tileSize:60,towers:content.towers,enemies:content.enemies};
assert.equal(engine.beginDefenseWave(gateGame),true);
engine.advanceDefenseGame(gateGame,.05,gateRules);
assert.equal(engine.switchDefenseRouteGate(gateGame),true);
assert.equal(gateGame.enemies.find(unit=>unit.a.sprite==='goblin').route,'south','岔口前主力响应闸门');
assert.equal(gateGame.enemies.find(unit=>unit.a.sprite==='raider').route,'north','已出发的侧袭单位守住指定桥');
for(let i=0;i<70;i++)engine.advanceDefenseGame(gateGame,.05,gateRules);
assert.ok(gateGame.enemies.filter(unit=>unit.a.sprite==='goblin').every(unit=>unit.route==='south'),'后续主力也走新路线');
assert.equal(gateGame.enemies.find(unit=>unit.a.sprite==='brute').route,'north','尚未出发的侧袭单位按预告路线进入');
assert.equal(engine.switchDefenseRouteGate(gateGame),false,'当波只允许一次改道');
const interruptGame=engine.createDefenseState(3,{path:fords.path,paths:fords.paths,slots:fords.slots,cells:[],obstacles:[],waves:1},gateScenario);
assert.equal(engine.beginDefenseWave(interruptGame),true);
let steps=0,stop=false;
engine.advanceDefenseGame(interruptGame,.05,{...gateRules,speed:2,shouldStop:()=>stop},event=>{
 if(event.kind==='step-end'){steps++;stop=true;}
});
assert.equal(steps,1,'教学选择触发后立即停止同帧剩余子步');

const rewards={...sample,cleanWaveBonus:6};
const supplyGame=engine.createDefenseState(0,{path:sample.path,slots:sample.slots,cells:[],obstacles:[],waves:3},rewards);
for(const [lostLives,award] of [[0,6],[1,0],[0,6]]){
 assert.equal(engine.beginDefenseWave(supplyGame),true);
 const coins=supplyGame.coins;
 supplyGame.lives-=lostLives;supplyGame.queue=[];
 const result=engine.settleDefenseWave(supplyGame);
 assert.equal(result.baseReward,sample.waveReward,'漏怪后仍拿到基础补给');
 assert.equal(result.bonus,award,'零漏以当波起始生命判断');
 assert.equal(supplyGame.coins-coins,sample.waveReward+award);
 assert.equal(engine.settleDefenseWave(supplyGame),null,'波次金币只结算一次');
}
const armoredLevel=content.levels[4];
const armored=engine.createDefenseState(4,{path:armoredLevel.path,paths:armoredLevel.paths,slots:[],cells:[],obstacles:[],waves:1},armoredLevel);
const unit=engine.spawnDefenseEnemy(armored,content.enemies.brute,'north');
const full=unit.hp;
engine.applyCombatDamage(unit,{...content.towers.archer.levels[0],type:'archer',damage:10},true);
engine.applyCombatDamage(unit,{...content.towers.cannon.levels[0],type:'cannon',damage:10},true);
assert.ok(Math.abs(unit.hp-(full-17))<1e-8,'终章重甲接受七成箭伤和全额炮伤');
