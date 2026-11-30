import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const engine=vm.createContext({});
const root=new URL('../../homestead/',import.meta.url);
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const level={...content.levels[7],waves:[{reward:0,spawns:[{enemy:'goblin',at:0},{enemy:'goblin',at:30}]}]};
const game=engine.createDefenseState(7,{path:level.path,slots:level.slots,cells:[],obstacles:[],waves:1},level);
const rules={tileSize:60,towers:content.towers,enemies:content.enemies};
assert.equal(engine.beginDefenseWave(game),true);
assert.equal(engine.deployDefenseSupport(game,{x:0,y:0},content.barracks).ok,false,'无效位置不部署');
assert.equal(game.supportCharges,2,'无效位置不扣次数');
const p=engine.positionAlongPath(level.path,60);
assert.equal(engine.deployDefenseSupport(game,p,content.barracks).ok,true);
assert.equal(game.supportCharges,1);
const events=[];for(let i=0;i<80;i++)engine.advanceDefenseGame(game,.05,rules,event=>events.push(event));
assert.ok(game.enemies[0]?.blockedBy,'援军在道路上拦截敌人');
assert.ok(events.some(event=>event.kind==='support-block'),'只在真实拦截时发出事件');
const remaining=game.support.remaining;
game.paused=true;engine.advanceDefenseGame(game,.05,rules);assert.equal(game.support.remaining,remaining,'暂停不消耗援军时间');
game.paused=false;
for(let i=0;i<200&&game.support;i++)engine.advanceDefenseGame(game,.05,rules);
assert.equal(game.support,null,'持续时间结束后撤离');
assert.ok(game.enemies.every(enemy=>!enemy.blockedBy),'撤离释放被拦截的敌人');
console.log('援军部署、拦截和暂停通过');
for(const win of [true,false]){
 const battle=engine.createDefenseState(7,{path:level.path,slots:level.slots,cells:[],obstacles:[],waves:1},level);
 assert.ok(engine.beginDefenseWave(battle));
 assert.ok(engine.deployDefenseSupport(battle,p,content.barracks).ok);
 for(let i=0;i<80;i++)engine.advanceDefenseGame(battle,.05,rules);
 const enemy=battle.enemies[0];assert.ok(enemy.blockedBy,'结束前敌人被援军拦截');
 engine.finishDefenseGame(battle,win);
 assert.equal(battle.support,null,'胜败后移除临时援军');
 assert.equal(enemy.blockedBy,null,'胜败后释放援军拦截的敌人');
}
