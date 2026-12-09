import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const engine=vm.createContext({}),root=new URL('file://'+process.cwd()+'/prototypes/homestead/');
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
const content=JSON.parse(await readFile(new URL('file://'+process.cwd()+'/prototypes/kingdom-defense/config/game.json'),'utf8')),level=content.levels[7];
function replay(plan,repair){
 const game=engine.createDefenseState(7,{...level,cells:[],obstacles:[],waves:level.waves.length},level),rules={tileSize:60,towers:content.towers,enemies:content.enemies};let next=0,hits=0;
 for(let wave=0;wave<level.waves.length&&!game.done;wave++){
  if(repair&&game.barricade.hp<game.barricade.max)assert.ok(engine.repairDefenseBarricade(game).ok);
  while(next<plan.length){const [slot,type]=plan[next],result=type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);if(!result.ok){assert.equal(result.reason,'insufficient-coins');break}next++;}
  assert.ok(engine.beginDefenseWave(game));
  for(let tick=0;tick<20000&&game.phase==='wave'&&!game.done;tick++)engine.advanceDefenseGame(game,.05,rules,event=>{if(event.kind==='barricade-hit'||event.kind==='barricade-broken')hits++;});
 }
 return {won:game.done&&game.lives>0,lives:game.lives,hits};
}
for(let a=0;a<6;a++)for(let b=0;b<6;b++){if(a===b)continue;for(const order of [0,1]){const third=Array.from({length:6},(_,i)=>i).find(i=>i!==a&&i!==b);const plan=order===0?[[a,'archer'],[b,'mage'],[third,'ballista']]:[[a,'archer'],[b,'ballista'],[third,'mage']];plan.push(...Array.from({length:6},(_,i)=>i).filter(i=>![a,b,third].includes(i)).map(i=>[i,'archer']));const r=replay(plan,false);if(r.won)console.log(JSON.stringify({order,plan,...r}));}}
