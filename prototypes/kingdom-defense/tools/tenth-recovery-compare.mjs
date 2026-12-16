// Compare ordinary tower spending and a missed barricade repair.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root=new URL('../../../',import.meta.url);
const files=['prototypes/kingdom-defense/config/game.json',...['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'].map(x=>'prototypes/homestead/'+x),'prototypes/kingdom-defense/tools/tenth-recovery-compare.mjs'];
const bytes=await Promise.all(files.map(file=>readFile(new URL(file,root))));
const sourceSha256=Object.fromEntries(files.map((file,i)=>[file,createHash('sha256').update(bytes[i]).digest('hex')]));
const content=JSON.parse(bytes[0]),engine=vm.createContext({}),level=content.levels[9];
for(const source of bytes.slice(1,-1))vm.runInContext(source.toString('utf8'),engine);
const plans=[{name:'火炮与兵营',builds:[[2,'barracks'],[3,'cannon'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']]},
 {name:'标记与火炮',builds:[[3,'cannon'],[2,'marker'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']]},
 {name:'一级箭塔',builds:level.slots.map((_,slot)=>[slot,'archer'])}];
function play(plan,skipFirstRepair){
 const state=engine.createDefenseState(9,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 const rules={tileSize:60,towers:content.towers,enemies:content.enemies},waves=[],builds=[];let next=0;
 for(let wave=0;wave<level.waves.length&&!state.done;wave++){
  let repair={status:'full',cost:0};
  if(state.barricade.hp<state.barricade.max){
   if(skipFirstRepair&&wave===0)repair={status:'skipped',cost:0};
   else{const result=engine.repairDefenseBarricade(state);repair={status:result.ok?'repaired':result.reason,cost:result.cost??0};}
  }
  while(next<plan.builds.length){
   const [slot,type]=plan.builds[next];
   const result=type==='barracks'?engine.buildBarracks(state,slot,content.barracks):engine.buildTower(state,slot,type,content.towers);
   if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}
   builds.push({wave:wave+1,slot,type});next++;
  }
  assert.ok(engine.beginDefenseWave(state));let seconds=0,kills=0,leaks=0,engineerHits=0,engineerDamage=0,bossHits=0,bossPhases=0;
  const emit=event=>{if(event.kind==='step-start')seconds+=event.dt;if(event.kind==='boss-phase'&&event.enemy.a.combatId==='siege_boss')bossPhases++;if((event.kind==='barricade-hit'||event.kind==='barricade-broken')&&event.enemy.a.combatId==='siege_boss')bossHits++;if((event.kind==='hit'||event.kind==='soldier-hit')&&event.hit?.kind==='enemy-defeated')kills++;if(event.kind==='goal-contact')leaks++;if((event.kind==='barricade-hit'||event.kind==='barricade-broken')&&event.enemy.a.combatId==='engineer'){engineerHits++;engineerDamage+=event.previous-event.hp;}};
  for(let tick=0;tick<20000&&state.phase==='wave'&&!state.done;tick++)engine.advanceDefenseGame(state,.05,rules,emit);
  assert.notEqual(state.phase,'wave');
  waves.push({wave:wave+1,repair,seconds:Number(seconds.toFixed(2)),kills,leaks,engineerHits,engineerDamage,bossHits,bossPhases,barricadeHp:state.barricade.hp,lives:state.lives,coins:state.coins});
 }
 return {plan:plan.name,skipFirstRepair,builds,waves,won:state.done&&state.lives>0};
}
const rows=plans.flatMap(plan=>[false,true].map(skipFirstRepair=>play(plan,skipFirstRepair)));
console.log(JSON.stringify({sourceSha256,rows,limitations:'按固定顺序、先修路障后建塔；漏修组仅在首波前路障未满时跳过修复，满耐久则无需修复，之后尝试恢复；不使用宝物、掉落、支援或升级；引擎模拟不代表界面、真人或微信真机。'},null,2));
