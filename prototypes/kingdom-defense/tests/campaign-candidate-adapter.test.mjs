import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {compileCandidate} from '../campaign-design/compile-candidates.mjs';
import {placeFoundations} from '../campaign-design/place-foundations.mjs';
const data=JSON.parse(await readFile(new URL('../campaign-design/levels-6-15.json',import.meta.url),'utf8'));
assert.deepEqual(data.levels.map(x=>x.level),[6,7,8,9,10,11,12,13,14,15]);
const layouts=JSON.parse(await readFile(new URL('../campaign-design/foundation-layouts.json',import.meta.url),'utf8'));
const outputs=data.levels.map(level=>compileCandidate(level));
for(const design of data.levels){const slots=layouts.layouts.find(x=>x.level===design.level).slots;assert.deepEqual(placeFoundations(design),slots,'layout is reproducible');const adjusted=compileCandidate(design,{foundationSlots:slots});assert.ok(!adjusted.warnings.some(w=>w.kind==='road-clearance'),`第 ${design.level} 关地基避开道路`);for(const [x,y] of slots){assert.ok(x>=28&&x<=972&&y>=68&&y<=537,'建筑包围盒在战场内');assert.ok(Math.hypot(x-adjusted.level.goalContact.x,y-adjusted.level.goalContact.y)>=130,'地基远离城堡');}for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++)assert.ok(Math.abs(slots[i][0]-slots[j][0])>=100||Math.abs(slots[i][1]-slots[j][1])>=100,'横屏塔图候选范围不能重叠');}
for(const id of [12,14,15]){
 const design=data.levels.find(level=>level.level===id),slots=layouts.layouts.find(item=>item.level===id).slots;
 const {level}=compileCandidate(design,{foundationSlots:slots});const [a,b]=level.paths.south.slice(1,3);
 for(let n=0;n<=100;n++){
  const t=n/100,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
  assert.ok(slots.some(([sx,sy])=>Math.hypot(x-sx,y-sy)<=145),`第 ${id} 关南路弯道应在箭塔射程内`);
 }
}
assert.equal(outputs[0].level.path.length,6);
assert.equal(outputs[0].level.waves[1].spawns[1].enemy,'banner');
assert.equal(outputs[0].level.waves[0].spawns[0].route,undefined,'single route uses default path');
assert.equal(outputs[6].level.waves[0].spawns[1].route,'south');
assert.equal(outputs[9].level.barricade.route,'north');
assert.ok(outputs[9].level.barricade.distance>0);
assert.ok(outputs[9].warnings.some(w=>w.kind==='missing-new-scene'));
assert.ok(outputs[9].warnings.some(w=>w.kind==='missing-enemy'&&w.enemy==='final_boss'));
assert.ok(!compileCandidate(data.levels[0],{enemies:{goblin:{},raider:{},brute:{},banner:{}}}).warnings.some(w=>w.kind==='missing-enemy'));
assert.ok(outputs[6].warnings.some(w=>w.kind==='road-clearance'),'unsafe foundations remain visible as warnings');
const shortDual={...data.levels[0],paths:{N:[[0,0],[700,0]],S:[[0,200],[700,200]]},slots:[[100,60],[300,60]],barrier:null,waves:[{reward:0,spawns:[{enemy:'goblin',route:'N',at:0}]}]};assert.equal(placeFoundations(shortDual).length,2,'双路短路径与少量地基不会越界');
assert.throws(()=>compileCandidate({...data.levels[0],paths:{N:[[0,0],[0,0]]}}),/重复坐标/);
assert.throws(()=>compileCandidate(data.levels[0],{scale:0}),/无效坐标转换/);
const overlap=compileCandidate(data.levels[0],{foundationSlots:Array(6).fill([0,0])});assert.ok(overlap.warnings.some(w=>w.kind==='outside-map'));assert.ok(overlap.warnings.some(w=>w.kind==='foundation-overlap'));
assert.throws(()=>compileCandidate({...data.levels[0],initialCoins:-1}),/无效初始资源/);
assert.throws(()=>compileCandidate({...data.levels[0],waves:[{reward:0,spawns:[]}]}),/无效波次/);
assert.throws(()=>compileCandidate({...data.levels[0],waves:[{reward:1,spawns:[{enemy:'unknown',at:0,route:'N'}]}]}),/无效出兵/);
const engine=vm.createContext({});const root=new URL('../../homestead/',import.meta.url);
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const draft=outputs[6].level;const state=engine.createDefenseState(11,{...draft,cells:[],obstacles:[],waves:draft.waves.length},draft);
assert.ok(engine.beginDefenseWave(state));
const enemy={sprite:'goblin',hp:50,speed:10,reward:1};
engine.advanceDefenseGame(state,.05,{tileSize:60,towers:{},enemies:{goblin:enemy,raider:enemy}});
assert.equal(state.enemies[0].route,'north');
for(let i=0;i<30;i++)engine.advanceDefenseGame(state,.05,{tileSize:60,towers:{},enemies:{goblin:enemy,raider:enemy}});
assert.ok(state.enemies.some(unit=>unit.route==='south'),'south entrance spawns independently');
console.log('候选关卡转换与双入口引擎冒烟通过；警告未消除，未接入正式战役');
