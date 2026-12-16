// Inventory the exact local campaign configuration and run the existing continuity simulation.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import vm from 'node:vm';

const root=new URL('../../../',import.meta.url);
const configPath='prototypes/kingdom-defense/config/game.json';
const simulationPath='prototypes/kingdom-defense/tests/campaign-continuity.test.mjs';
const schedulePath='prototypes/homestead/wave-schedule.js';
const sourceFiles=[configPath,simulationPath,schedulePath,'prototypes/kingdom-defense/game.js','prototypes/kingdom-defense/kingdom-assets.js','prototypes/kingdom-defense/tools/campaign-baseline.mjs',...['collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'].map(path=>'prototypes/homestead/'+path)];
const bytes=await Promise.all(sourceFiles.map(file=>readFile(new URL(file,root))));
const hashes=Object.fromEntries(sourceFiles.map((file,i)=>[file,createHash('sha256').update(bytes[i]).digest('hex')]));
const content=JSON.parse(bytes[0]);
const engine=vm.createContext({});
vm.runInContext(bytes[2].toString('utf8'),engine);
const simulation=spawnSync(process.execPath,[simulationPath],{cwd:root,encoding:'utf8'});
const levels=content.levels.map((level,index)=>({
 number:index+1,id:level.id??null,name:level.name,initialCoins:level.initialCoins,initialLives:level.initialLives,
 killRewardMultiplier:level.killRewardMultiplier??1,cleanWaveBonus:level.cleanWaveBonus??0,
 availableTowers:Object.entries(content.towers).filter(([,tower])=>(tower.unlockAt??1)<=index+1).map(([id,tower])=>({id,cost:tower.cost})),
 barracksCost:content.barracks.cost,support:level.support??null,treasureWave:level.treasureWave??null,
 treasureCandidates:level.treasureWave?['黄金枪',...(level.barricade?['工匠工具箱']:[]),...((content.towers.marker?.unlockAt??1)<=index+1&&content.towers.marker?['穿甲旗帜']:[]),'金币补给（候选不足时填充）']:[],
 routeGate:level.routeGate??null,barricade:level.barricade??null,
 waves:level.waves.map((wave,waveIndex)=>{
  const schedule=engine.createWaveSchedule(wave,level);
  const enemies={};for(const unit of schedule.queue)enemies[unit.id]=(enemies[unit.id]??0)+1;
  return {number:waveIndex+1,enemies,total:schedule.queue.length,reward:schedule.reward??null,initialDelay:schedule.initialDelay??0,spawnSchedule:schedule.queue,
   route:wave.gateRoute??null,treasureAfterWave:level.treasureWave===waveIndex+1,
   decisionOpportunities:{beforeWave:['建造、升级、拆除和调整集结点（取决于资源与已有建筑）',...(level.barricade?['检查路障并按状态修复']:[])],
    duringWave:[...(level.routeGate?['可用窗口内选择闸门路线']:[]),...(level.support?['可用时选择援军位置']:[]),'掉落出现时选择是否使用']}};
 })
}));
const modifiedSources=sourceFiles.filter((file,i)=>{
 const original=spawnSync('git',['show',`HEAD:${file}`],{cwd:root});
 return original.status!==0||!original.stdout.equals(bytes[i]);
});
const results=new Map([...simulation.stdout.matchAll(/^(\d+) .*?：剩余 (\d+) 命，存档解锁 \d+$/gm)].map(match=>[Number(match[1]),Number(match[2])]));
if(simulation.status===0&&(results.size!==content.levels.length||content.levels.some((_,i)=>!results.has(i+1))))throw new Error('连续性模拟结果不完整，无法计算风险');
const arrowRisk=[7,9,10,15].map(level=>({level,lives:results.get(level)??null,fullLives:results.has(level)?results.get(level)===content.levels[level-1].initialLives:null}));
const result={head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),sourceSha256:hashes,modifiedSources,
 scope:'配置清单与引擎自动模拟；哈希仅覆盖列出的模拟来源，并非完整游戏或微信构建；不代表画布操作、真人试玩或微信真机。宝物的具体选择、可用资源和操作时机需以实战状态为准。',
 levels,arrowRisk,sixthWaveCounts:levels[5].waves.map(wave=>wave.total),
 simulation:{command:`node ${simulationPath}`,exitCode:simulation.status,stdout:simulation.stdout,stderr:simulation.stderr}};
console.log(JSON.stringify(result,null,2));
if(simulation.status!==0)process.exitCode=1;
