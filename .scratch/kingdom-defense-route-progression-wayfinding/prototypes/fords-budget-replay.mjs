import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createFordsBudget } from './fords-budget-model.mjs';

const baseline='cf2b4d259de22ba766c60322c54f95c4fa479fe5';
const pinned=path=>execFileSync('git',['show',`${baseline}:${path}`],{encoding:'utf8'});
const config=JSON.parse(pinned('prototypes/kingdom-defense/config/game.json'));
const slimObject=(spec,keys)=>Object.fromEntries(keys.filter(key=>key in spec).map(key=>[key,spec[key]]));
const content={
  barracks:config.barracks,
  towers:Object.fromEntries(Object.entries(config.towers).map(([name,spec])=>[name,slimObject(spec,['name','cost','levels'])])),
  enemies:Object.fromEntries(Object.entries(config.enemies).map(([name,spec])=>[name,slimObject(spec,['name','hp','speed','reward','sprite','damage','attackInterval'])]))
};
const base=config.levels.find(level=>level.id==='double-fords');
const local=name=>new URL(name,import.meta.url);
const approved=await readFile(local('fords-impact-schedule.js'),'utf8');
const opposed=vm.runInNewContext(approved+'\nIMPACT_FORDS_WAVES;');
const rules=[
  'wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js',
  ...['combat-rules','tower-actions','wave-rules','projectile-rules','outcome-rules',
    'enemy-rules','tower-fire','barracks-rules','game-runtime'].map(name=>`core/${name}.js`)
].map(file=>pinned(`prototypes/homestead/${file}`));
const stateKeys=['buildBarracks','buildTower','upgradeTower','createDefenseState','advanceDefenseGame','beginDefenseWave',
  'switchDefenseRouteGate','stepDefenseGame'];
const engine=vm.runInNewContext(rules.join('\n')+`\n({${stateKeys.join(',')}});`);

if(process.argv.includes('--html')){
  const template=await readFile(local('fords-budget-template.html'),'utf8');
  const ui=await readFile(local('fords-budget-ui.js'),'utf8');
  const bundle=`const MODEL=(()=>{
    ${rules.join('\n')}
    const content=${JSON.stringify(content)};
    return (${createFordsBudget.toString()})({${stateKeys.join(',')}},content,${JSON.stringify(base)},${JSON.stringify(opposed)});
  })();`;
  await writeFile(local('fords-budget.html'),template.replace('/* BUNDLE */',()=>[bundle,ui].join('\n')));
}else{
  const model=createFordsBudget(engine,content,base,opposed);
  const rates=process.argv.slice(2).map(Number);
  const brief=row=>row.blocked?`W${row.wave} 仅 ${row.start}，差 ${row.blocked.short}`:
    `W${row.wave} ${row.start}−${row.spent}${row.later?`−${row.later.cost}@${row.later.t.toFixed(2)}s`:''}+${row.bounty}+${row.supply}+${row.clean}→${row.coins} 漏${row.leaks.north}${row.leaks.south} 命${row.lives} ${row.duration.toFixed(2)}s`;
  for(const rate of rates.length?rates:[.68,.30,.25,.22,.20,.18,.16,.14,.12]){
    for(const [key,plan] of Object.entries(model.paths)){
      const result=model.replay({...plan,rate});
      console.log(rate,key,result.rows.map(brief).join(' | '));
    }
  }
}
