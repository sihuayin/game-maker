// Compare second-wave spawn pacing without changing the playable campaign.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root=new URL('../../../',import.meta.url);
const files=['prototypes/kingdom-defense/config/game.json',...['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'].map(x=>'prototypes/homestead/'+x),'prototypes/kingdom-defense/tools/sixth-pressure-compare.mjs'];
const bytes=await Promise.all(files.map(file=>readFile(new URL(file,root))));
const hashes=Object.fromEntries(files.map((file,i)=>[file,createHash('sha256').update(bytes[i]).digest('hex')]));
const content=JSON.parse(bytes[0]),engine=vm.createContext({});
for(const source of bytes.slice(1,-1))vm.runInContext(source.toString('utf8'),engine);
const plans=[{name:'一级箭塔',builds:content.levels[5].slots.map((_,slot)=>[slot,'archer'])},
 {name:'火炮、箭塔与法师',builds:[[2,'cannon'],[4,'archer'],[0,'mage'],[1,'archer'],[3,'archer'],[5,'archer']]},
 {name:'法师、火炮与兵营',builds:[[1,'mage'],[2,'cannon'],[0,'barracks'],[4,'archer'],[3,'archer'],[5,'archer']]}];
function play(plan,factor){
 const level=structuredClone(content.levels[5]);
 level.waves[1].spawns.forEach(spawn=>{spawn.at*=factor;});
 assert.deepEqual(level.waves[1].spawns.map(({at,...spawn})=>spawn),content.levels[5].waves[1].spawns.map(({at,...spawn})=>spawn),'候选保留敌人顺序及非时间字段');
 const game=engine.createDefenseState(5,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
 const rules={tileSize:60,towers:content.towers,enemies:content.enemies},waves=[],builds=[];
 let next=0;
 for(let wave=0;wave<level.waves.length&&!game.done;wave++){
  while(next<plan.builds.length){
   const [slot,type]=plan.builds[next];
   const result=type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);
   if(!result.ok){assert.equal(result.reason,'insufficient-coins');break;}
   builds.push({wave:wave+1,slot,type});next++;
  }
  assert.ok(engine.beginDefenseWave(game));
  let seconds=0,kills=0,leaks=0,peak=0;
  const emit=event=>{if(event.kind==='step-start')seconds+=event.dt;if((event.kind==='hit'||event.kind==='soldier-hit')&&event.hit?.kind==='enemy-defeated')kills++;if(event.kind==='goal-contact')leaks++;};
  for(let tick=0;tick<20000&&game.phase==='wave'&&!game.done;tick++){
   engine.advanceDefenseGame(game,.05,rules,emit);peak=Math.max(peak,game.enemies.length);
  }
  assert.notEqual(game.phase,'wave');
  waves.push({wave:wave+1,seconds:Number(seconds.toFixed(2)),kills,leaks,sampledPeak:peak,lives:game.lives,coins:game.coins});
 }
 return {plan:plan.name,factor,builds,waves,won:game.done&&game.lives>0};
}
const rows=plans.flatMap(plan=>[1,1.5,2].map(factor=>play(plan,factor)));
console.log(JSON.stringify({sourceSha256:hashes,secondWaveSpawns:content.levels[5].waves[1].spawns,rows,limitations:'仅改变第二波出场时间；在场人数峰值每 0.05 秒采样，可能低于瞬时峰值；无随机掉落、宝物或支援；引擎模拟不代表界面体验、真人或微信真机。'},null,2));
