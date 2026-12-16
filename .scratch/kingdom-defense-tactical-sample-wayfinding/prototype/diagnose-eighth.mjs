import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const engine=vm.createContext({}), root=new URL('file://'+process.cwd()+'/prototypes/homestead/');
for(const f of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL(f,root),'utf8'),engine);
const content=JSON.parse(await readFile('prototypes/kingdom-defense/config/game.json','utf8'));
const mode=process.argv[2]??'base',level=structuredClone(content.levels[7]);
if(mode==='soft-last') { for(const spawn of level.waves[1].spawns)if(spawn.enemy==='raider'&&spawn.at>=7)spawn.enemy='goblin'; }
if(mode==='soft2') { const wave=level.waves[1]; for(const spawn of wave.spawns)if(spawn.enemy==='raider'&&spawn.at>=5)spawn.enemy='goblin'; }
if(mode==='candidate') { for(const s of level.waves[2].spawns)if(s.enemy==='raider'&&s.at>=6)s.at-=2;level.waves[2].spawns.sort((a,b)=>a.at-b.at); }
const plans={slowPierce:[[4,'archer'],[0,'mage'],[1,'ballista'],[2,'archer'],[3,'archer'],[5,'archer']],barracksCannon:[[2,'barracks'],[3,'cannon'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']],archers:Array.from({length:6},(_,i)=>[i,'archer'])};
for(const [name,plan] of Object.entries(plans)){
 const game=engine.createDefenseState(7,{...level,cells:[],obstacles:[],waves:level.waves.length},level),rules={tileSize:60,towers:content.towers,enemies:content.enemies};let next=0;const waves=[];
 for(let wave=0;wave<level.waves.length&&!game.done;wave++){
  let built=[];while(next<plan.length){const [slot,type]=plan[next],r=type==='barracks'?engine.buildBarracks(game,slot,content.barracks):engine.buildTower(game,slot,type,content.towers);if(!r.ok)break;built.push({slot,type,cost:content.towers[type]?.cost??content.barracks.cost});next++;}
  const before={coins:game.coins,lives:game.lives},hits={},kills={},leaks={};engine.beginDefenseWave(game);let ticks=0;
  while(game.phase==='wave'&&!game.done&&ticks++<20000)engine.advanceDefenseGame(game,.05,rules,e=>{if(e.kind==='hit'&&e.target?.a){hits[e.towerType]=(hits[e.towerType]??0)+1;if(e.hit?.kind==='enemy-defeated')kills[e.towerType]=(kills[e.towerType]??0)+1;}if(e.kind==='goal-contact'){const t=e.contact?.enemy?.a?.name??'未分类';leaks[t]=(leaks[t]??0)+1;}});
  waves.push({wave:wave+1,built,before,after:{coins:game.coins,lives:game.lives},hits,kills,leaks,seconds:+(ticks*.05).toFixed(2),finished:game.phase!=='wave'});
 }
 console.log(JSON.stringify({mode,name,plan,waves,win:game.done&&game.lives>0}));
}
