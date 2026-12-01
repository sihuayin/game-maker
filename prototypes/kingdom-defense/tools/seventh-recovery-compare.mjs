// Compare normal builds and a first-wave omission with ordinary campaign resources.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root=new URL('../../../',import.meta.url);
const files=['prototypes/kingdom-defense/config/game.json',...['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'].map(x=>'prototypes/homestead/'+x),'prototypes/kingdom-defense/tools/seventh-recovery-compare.mjs'];
const bytes=await Promise.all(files.map(file=>readFile(new URL(file,root))));
const sourceSha256=Object.fromEntries(files.map((file,i)=>[file,createHash('sha256').update(bytes[i]).digest('hex')]));
const content=JSON.parse(bytes[0]),engine=vm.createContext({}),level=content.levels[6];
for(const source of bytes.slice(1,-1))vm.runInContext(source.toString('utf8'),engine);
const plans=[{name:'标记与箭塔',builds:[[0,'archer'],[1,'marker'],[2,'cannon'],[3,'archer'],[4,'archer'],[5,'archer']]},
 {name:'弩炮与箭塔',builds:[[0,'archer'],[1,'ballista'],[2,'cannon'],[3,'archer'],[4,'archer'],[5,'archer']]},
 {name:'一级箭塔',builds:level.slots.map((_,slot)=>[slot,'archer'])}];
function play(plan,omission,hpMultiplier){
 const candidate={...level,hpMultiplier};
 const state=engine.createDefenseState(6,{...candidate,cells:[],obstacles:[],waves:level.waves.length},candidate);
 const rules={tileSize:60,towers:content.towers,enemies:content.enemies},waves=[],builds=[];let next=0;
 for(let wave=0;wave<level.waves.length&&!state.done;wave++){
  while(next<plan.builds.length&&(!omission||wave!==0||next<1)){
   const [slot,type]=plan.builds[next],result=engine.buildTower(state,slot,type,content.towers);
   if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}
   builds.push({wave:wave+1,slot,type});next++;
  }
  assert.ok(engine.beginDefenseWave(state));let seconds=0,kills=0,leaks=0,marks=0;
  const emit=event=>{if(event.kind==='step-start')seconds+=event.dt;if(event.kind==='marked')marks++;if((event.kind==='hit'||event.kind==='soldier-hit')&&event.hit?.kind==='enemy-defeated')kills++;if(event.kind==='goal-contact')leaks++;};
  for(let tick=0;tick<20000&&state.phase==='wave'&&!state.done;tick++)engine.advanceDefenseGame(state,.05,rules,emit);
  assert.notEqual(state.phase,'wave');
  waves.push({wave:wave+1,seconds:Number(seconds.toFixed(2)),kills,leaks,marks,lives:state.lives,coins:state.coins});
 }
 return {plan:plan.name,omission,hpMultiplier,builds,waves,won:state.done&&state.lives>0};
}
const multipliers=[...new Set([1,level.hpMultiplier??1,1.3,1.5])];
const rows=multipliers.flatMap(multiplier=>plans.flatMap(plan=>[false,true].map(omission=>play(plan,omission,multiplier))));
console.log(JSON.stringify({sourceSha256,baselineHpMultiplier:level.hpMultiplier??1,rows,limitations:'生命倍率仅为模拟候选，正式配置不变；固定建造顺序；失误模拟为首波仅建第一座塔、之后按正常收入补塔；不使用宝物、掉落、支援或升级；引擎模拟不是界面、真人或微信真机验收。'},null,2));
