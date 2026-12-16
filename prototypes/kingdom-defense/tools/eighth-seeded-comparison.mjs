// Deterministic engine and game-logic replay; not a browser or human playtest.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root=new URL('../../../',import.meta.url);
const path='prototypes/kingdom-defense/config/game.json';
const raw=await readFile(new URL(path,root));
const candidate=JSON.parse(raw), base=JSON.parse(raw);
const historic=JSON.parse(execFileSync('git',['show',`545c1357ab172bb42b36132463a49563045feedc:${path}`],{cwd:root,encoding:'utf8'}));
const oldSpawns=historic.levels[7].waves[1].spawns;
const newSpawns=candidate.levels[7].waves[1].spawns;
assert.equal(oldSpawns.length,newSpawns.length);
const differences=[];
for(let i=0;i<oldSpawns.length;i++)if(JSON.stringify(oldSpawns[i])!==JSON.stringify(newSpawns[i]))differences.push({index:i,old:oldSpawns[i],candidate:newSpawns[i]});
assert.equal(differences.length,4);assert.ok(differences.every(d=>d.old.enemy==='raider'&&d.candidate.enemy==='goblin'&&d.old.at===d.candidate.at));
base.levels[7].waves[1].spawns=structuredClone(oldSpawns);
const scripts=['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js','canvas-hud.js'];
const ui=['touch-controls.js','scene-details.js','kingdom-ui-skin.js','kingdom-hud.js','kingdom-loot-motion.js','kingdom-assets.js','ford-decision-rules.js','audio-cues.js','game.js'];
const sourceFiles=[...scripts.map(f=>'prototypes/homestead/'+f),...ui.map(f=>'prototypes/kingdom-defense/'+f)];
const hashes=Object.fromEntries(await Promise.all(sourceFiles.map(async f=>[f,createHash('sha256').update(await readFile(new URL(f,root))).digest('hex')])));
async function run(mode,seed){
 const ctx=new Proxy({createPattern:()=>({})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:568,height:320}),addEventListener:()=>{},setPointerCapture:()=>{}};
 const storage=new Map([['kingdom-defense-tutorial-v1','done'],['kingdom-defense-support-guide-v1','done']]);
 const w=vm.createContext({console,document:{getElementById:()=>canvas,addEventListener:()=>{},hidden:false},window:{devicePixelRatio:1,matchMedia:()=>({matches:false}),addEventListener:()=>{}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},Image:class{set src(v){queueMicrotask(()=>this.onload?.());}},fetch:()=>new Promise(()=>{}),requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}});
 for(const f of sourceFiles)vm.runInContext(await readFile(new URL(f,root),'utf8'),w);
 w.fixture=structuredClone(mode==='base'?base:candidate);w.seedValue=seed;
 vm.runInContext(`content=fixture;let rng=seedValue;Math.random=()=>{rng=(1664525*rng+1013904223)>>>0;return rng/4294967296};reset(7);overlay=null;`,w);
 let elapsed=0;const drops=[];w.captureDrop=(type,amount)=>drops.push({wave:vm.runInContext('game.wave',w),simulationSeconds:elapsed,type,amount});
 vm.runInContext(`const originalDrop=showKingdomLootDrop;showKingdomLootDrop=(type,x,y)=>{const coins=game.coins;originalDrop(type,x,y);captureDrop(type,game.coins-coins)}`,w);
 const waves=[];let next=0;
 for(let wave=1;wave<=4;wave++){
  elapsed=0;const actions=[];
  while(next<6&&vm.runInContext('game.coins>=content.towers.archer.cost',w)){
   w.slot=next;const before=vm.runInContext('game.coins',w);
   vm.runInContext("selected=slot;performHud('build:archer')",w);
   assert.ok(vm.runInContext('game.towers.some(t=>t.slot===slot)',w));
   actions.push({kind:'build',slot:next,type:'archer',cost:before-vm.runInContext('game.coins',w)});next++;
  }
  const before=JSON.parse(vm.runInContext('JSON.stringify({coins:game.coins,lives:game.lives,barricade:game.barricade.hp,held:game.loot.held})',w));
  vm.runInContext("performHud('start');if(overlay?.supportGuide)performHud('lesson-close')",w);
  assert.equal(vm.runInContext('game.phase',w),'wave');
  let kills=0;const leaks=[];const report=w.reportEvent;
  w.reportEvent=e=>{if(e.kind==='step-start')elapsed+=e.dt;if((e.kind==='hit'||e.kind==='soldier-hit')&&e.hit?.kind==='enemy-defeated')kills++;if(e.kind==='goal-contact')leaks.push({simulationSeconds:elapsed,route:e.contact?.route??'main'});report(e);};
  try{vm.runInContext("for(let i=0;i<20000&&game.phase==='wave'&&!game.done;i++)advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)",w);}finally{w.reportEvent=report;}
  assert.notEqual(vm.runInContext('game.phase',w),'wave','波次必须结束');
  let treasure=null;
  if(vm.runInContext("overlay?.type==='treasure'",w)){
   const options=JSON.parse(vm.runInContext('JSON.stringify(overlay.options.map(({id,label})=>({id,label})))',w));
   const index=options.findIndex(x=>x.id==='coins');assert.ok(index>=0);
   const coins=vm.runInContext('game.coins',w);w.choice=index;vm.runInContext("performHud('treasure:'+choice)",w);
   assert.equal(vm.runInContext('game.coins',w),coins+40);treasure={options,selected:'coins',coinsBefore:coins,coinsAfter:coins+40};actions.push({kind:'treasure',selected:'coins'});
  }
  const after=JSON.parse(vm.runInContext('JSON.stringify({coins:game.coins,lives:game.lives,barricade:game.barricade.hp,held:game.loot.held,phase:game.phase,done:game.done})',w));
  const waveDrops=drops.filter(d=>d.wave===wave);
  for(const events of [leaks,waveDrops])assert.ok(events.every((e,i)=>e.simulationSeconds>=0&&(i===0||e.simulationSeconds>=events[i-1].simulationSeconds)),'事件模拟时间非负且递增');
  waves.push({wave,actions,before,after,kills,leaks,drops:waveDrops,simulationSeconds:elapsed,treasure});
  if(after.done)break;
 }
 return {mode,seed,waves,won:vm.runInContext('game.done&&game.lives>0',w),failureWave:vm.runInContext('game.done&&game.lives<=0?game.wave:null',w)};
}
const rows=[];for(const seed of [20261130,20261131,20261132])for(const mode of ['base','candidate'])rows.push(await run(mode,seed));
console.log(JSON.stringify({head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),configSha256:createHash('sha256').update(raw).digest('hex'),sourceSha256:hashes,scriptSha256:createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex'),historicRevision:'545c1357ab172bb42b36132463a49563045feedc',differences,limitations:'当前游戏与引擎，原版只还原第二波四个敌人；固定步长 VM 程序模拟，非浏览器、真人或微信真机。仅记录可取得的漏怪路线。',rows},null,2));
