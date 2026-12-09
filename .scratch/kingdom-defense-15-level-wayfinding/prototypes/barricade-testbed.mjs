// Disposable headless experiment. It loads real tower, wave, barracks and combat code.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const gameRoot=new URL('../../../prototypes/kingdom-defense/',import.meta.url);
const shared=new URL('../../../prototypes/homestead/',import.meta.url);
const sourceFiles=['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'];
const source=await Promise.all(sourceFiles.map(file=>readFile(new URL(file,shared),'utf8')));
const own=await readFile(new URL(import.meta.url));
const configBytes=await readFile(new URL('config/game.json',gameRoot));
const content=JSON.parse(configBytes);
const fingerprints=Object.fromEntries([...sourceFiles.map((name,i)=>[name,source[i]]),['game.json',configBytes],['testbed.mjs',own]].map(([name,data])=>[name,createHash('sha256').update(data).digest('hex')]));
const engine=vm.createContext({});
for(let i=0;i<sourceFiles.length;i++){
 let text=source[i];
 if(sourceFiles[i]==='core/enemy-rules.js'){
  const original='if (!enemy.blockedBy) enemy.d += enemy.a.speed * dt * factor;';
  if(!text.includes(original))throw Error('共享移动规则已变化，试验补丁需要更新');
  text=text.replace(original,'testbedMove(state, enemy, dt, factor);');
 }
 vm.runInContext(text,engine,{filename:sourceFiles[i]});
}
vm.runInContext(`function testbedMove(state,enemy,dt,factor){
 const b=state.testBarrier;
 if(enemy.blockedBy)return;
 if(b.hp>0&&enemy.d<=b.distance&&enemy.d+enemy.a.speed*dt*factor>=b.distance){
  enemy.d=b.distance;
  enemy.testBarrierCooldown=(enemy.testBarrierCooldown??0)-dt;
  if(enemy.testBarrierCooldown<=0){enemy.testBarrierCooldown=enemy.a.attackInterval??1;const before=b.hp;b.hp=Math.max(0,b.hp-(enemy.a.sprite==='engineer'?b.engineerDamage:b.normalDamage));b.events.push({time:state.clock,kind:b.hp===0?'broken':'hit',enemy:enemy.a.sprite,before,after:b.hp});}
 }else enemy.d+=enemy.a.speed*dt*factor;
}` ,engine);
const options=JSON.parse(process.argv[2]||'{}');
const baseLevel=content.levels[0];
const waves=[{reward:50,spawns:[{enemy:'goblin',at:0},{enemy:'goblin',at:1},{enemy:'engineer',at:2},{enemy:'raider',at:3}]},{reward:50,spawns:[{enemy:'engineer',at:0},{enemy:'goblin',at:1},{enemy:'raider',at:2}]}];
const level={...baseLevel,initialCoins:options.initialCoins??200,initialLives:10,waves,countdown:{enabled:false},cleanWaveBonus:0};
const base={path:level.path,slots:level.slots,cells:[],obstacles:[],waves:waves.length};
const state=engine.createDefenseState(0,base,level);
state.testBarrier={distance:options.distance??250,hp:0,max:options.hp??120,normalDamage:options.normalDamage??10,engineerDamage:options.engineerDamage??25,events:[]};
const enemies={...content.enemies,engineer:{...content.enemies.raider,sprite:'engineer'}};
const rules={tileSize:60,towers:content.towers,enemies};
const scenarios=options.scenarios??['archer-repair','archer-only','barracks-repair','engineer-break'];
function check(result,label){if(!result.ok)throw Error(`${label}: ${result.reason}`)}
function repair(s){if(s.phase!=='build'||s.done||s.paused)return {ok:false,reason:'inactive'};if(s.testBarrier.hp===s.testBarrier.max)return {ok:false,reason:'full'};const price=options.repairCost??40;if(s.coins<price)return {ok:false,reason:'insufficient-coins'};s.coins-=price;s.testBarrier.hp=s.testBarrier.max;return {ok:true};}
const results=[];
for(const scenario of scenarios){
 const s=engine.createDefenseState(0,base,level);s.testBarrier={...state.testBarrier,events:[]};const log=[];
 if(scenario==='archer-repair'||scenario==='archer-only'){check(engine.buildTower(s,0,'archer',content.towers),'箭塔');if(scenario==='archer-repair')check(repair(s),'修路障');}
 else if(scenario==='barracks-repair'){check(engine.buildBarracks(s,0,content.barracks),'兵营');check(repair(s),'修路障');}
 else if(scenario==='engineer-break')check(repair(s),'修路障');
 else throw Error(`未知场景 ${scenario}`);
 for(let wave=0;wave<waves.length&&!s.done;wave++){
  if(wave&&s.testBarrier.hp<s.testBarrier.max&&scenario!=='archer-only'){const result=repair(s);log.push({kind:'repair',wave:wave+1,...result,coins:s.coins,hp:s.testBarrier.hp});}
  if(!engine.beginDefenseWave(s))throw Error('无法开波');const startingLives=s.lives;
  s.paused=true;const before=s.clock;engine.advanceDefenseGame(s,.05,rules);if(s.clock!==before)throw Error('暂停未冻结时间');s.paused=false;
  for(let i=0;i<20000&&s.phase==='wave';i++)engine.advanceDefenseGame(s,.05,rules);
  if(s.phase==='wave')throw Error('波次超时');
  log.push({kind:'wave-end',wave:wave+1,lives:s.lives,leaks:startingLives-s.lives,coins:s.coins,barrier:s.testBarrier.hp,done:s.done});
 }
 results.push({scenario,log,barrierEvents:s.testBarrier.events});
}
console.log(JSON.stringify({note:'隔离试验：共享战斗代码 + 试验性路障移动补丁；地图采用现有绿谷路径，不是第八关正式地图，工兵为掠夺者参数变体。',parameters:{distance:options.distance??250,hp:options.hp??120,normalDamage:options.normalDamage??10,engineerDamage:options.engineerDamage??25,repairCost:options.repairCost??40},fingerprints,results},null,2));
