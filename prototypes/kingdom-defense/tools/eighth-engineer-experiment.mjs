import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

// Isolated engine experiment: the campaign configuration and progress are never written.
export async function runEighthEngineerExperiment() {
 const root=new URL('../../homestead/',import.meta.url),engine=vm.createContext({});
 for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])
  vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
 const raw=await readFile(new URL('../config/game.json',import.meta.url));
 const content=JSON.parse(raw),level=content.levels[7];
 function run(engineer) {
  const state=engine.createDefenseState(7,{...level,cells:[],obstacles:[],waves:level.waves.length},level);
  // Use the same engineer attributes for both cases; only barricade damage changes.
  const attributes={...content.enemies.engineer};
  if(!engineer)delete attributes.barricadeDamage;
  state.phase='wave';state.barricade.hp=state.barricade.max;
  const enemy=engine.spawnDefenseEnemy(state,attributes);enemy.d=state.barricade.distance;
  const strikes=[];
  for(let tick=0;tick<2000&&state.barricade.hp>0;tick++)
   engine.advanceDefenseEnemies(state,.05,60,event=>{
    if(event.kind==='barricade-hit'||event.kind==='barricade-broken')strikes.push({time:Number(((tick+1)*.05).toFixed(2)),hp:event.hp});
   });
  if(state.barricade.hp>0)throw new Error('实验超时：路障未被摧毁');
  return {strikes: strikes.length,breakAtSeconds:strikes.at(-1).time,remainingHp:strikes.map(strike=>strike.hp)};
 }
 return {experiment:'第八关工兵破障实验（自动模拟，非正式关卡）',configSha256:createHash('sha256').update(raw).digest('hex'),
  initialBarricadeHp:level.barricade.maxHp,normalDamage:level.barricade.normalDamage,
  engineerDamage:content.enemies.engineer.barricadeDamage,normal:run(false),engineer:run(true)};
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(await runEighthEngineerExperiment(),null,2));
