import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const engine=vm.createContext({}),root=new URL('../../homestead/',import.meta.url);
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
function play(index,plan,{omitFirst=false,treasure='none'}={}){
 const level=content.levels[index],state=engine.createDefenseState(index,{...level,cells:[],obstacles:[],waves:level.waves.length},level),rules={tileSize:60,towers:content.towers,enemies:content.enemies};
 let next=0;const waves=[];let kitSaves=0;
 for(let wave=0;wave<level.waves.length&&!state.done;wave++){
  if(wave===level.treasureWave){
   if(treasure==='coins')state.coins+=40;
   if(treasure==='kit'){assert.ok(state.barricade);state.barricade.repairCost=Math.max(0,state.barricade.repairCost-10);state.barricade.treasureGuard=true;}
   if(treasure==='spear'){const tower=state.towers.find(tower=>tower.type!=='marker');assert.ok(tower);state.spearTower=tower;tower.spearShots=0;}
   if(treasure==='banner'){assert.ok(index>=6);state.markPiercingBonus=.25;}
  }
  if(state.barricade&&wave>0&&state.barricade.hp<state.barricade.max){const result=engine.repairDefenseBarricade(state);if(!result.ok)assert.equal(result.reason,'insufficient-coins');}
  while(next<plan.length&&(!omitFirst||wave!==0||next<1)){
   const [slot,type]=plan[next],result=type==='barracks'?engine.buildBarracks(state,slot,content.barracks):engine.buildTower(state,slot,type,content.towers);
   if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}next++;
  }
  assert.ok(engine.beginDefenseWave(state));let ticks=0;
  while(state.phase==='wave'&&!state.done&&ticks++<20000)engine.advanceDefenseGame(state,.05,rules,event=>{if(event.treasureGuardTriggered)kitSaves++;});
  assert.notEqual(state.phase,'wave');waves.push({lives:state.lives,coins:state.coins});
 }
 return {won:state.done&&state.lives>0,waves,bannerHits:state.bannerHits??0,spearDamage:state.spearStats?.damage??0,kitSaves};
}
const plans={5:[[1,'mage'],[2,'cannon'],[0,'barracks'],[4,'archer'],[3,'archer'],[5,'archer']],6:[[0,'archer'],[1,'marker'],[2,'cannon'],[3,'archer'],[4,'archer'],[5,'archer']],7:[[3,'cannon'],[4,'ballista'],[0,'archer'],[1,'archer'],[2,'archer'],[5,'archer']],8:[[3,'cannon'],[2,'marker'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']],9:[[3,'cannon'],[2,'marker'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']]};
for(const [indexText,plan] of Object.entries(plans)){
 const index=Number(indexText),treasures=['none','coins','spear',...(index>=7?['kit']:[]),...(index>=6?['banner']:[])];
 for(const treasure of treasures){const result=play(index,plan,{treasure});assert.ok(result.won,`${index+1} 关 ${treasure} 可通关`);if(treasure==='spear')assert.ok(result.spearDamage>0,'黄金枪确有实际伤害');if(treasure==='banner'&&index!==7)assert.ok(result.bannerHits>0,'标记与穿刺触发旗帜');console.log(`${index+1} ${treasure}: ${result.waves.map(w=>w.lives).join('/')} 旗帜${result.bannerHits} 枪伤${result.spearDamage} 保障${result.kitSaves}`);}
 if(index===5||index===7){const result=play(index,plan,{omitFirst:true});console.log(`${index+1} 少建后补塔: ${result.waves.map(w=>w.lives).join('/')} ${result.won?'胜':'负'}`);assert.ok(result.won,`${index+1} 首波少建后仍可补救`);}
}
