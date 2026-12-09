const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=process.argv[2]??'.scratch/kingdom-defense-release-art-preview/game-archer-muzzle-study.js';
const text=fs.readFileSync(source,'utf8');
const view=text.slice(text.indexOf('function kingdomShotVisualPoint('),text.indexOf('\nfunction drawKingdomShot('));
const lib=['prototypes/homestead/collision-geometry.js','prototypes/homestead/core/enemy-rules.js','prototypes/homestead/core/projectile-rules.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
const cases=[
 {name:'approach',path:[[180,-7],[-200,-7]],speed:65},
 {name:'close-approach',path:[[60,-7],[-200,-7]],speed:65},
 {name:'recede',path:[[100,-7],[500,-7]],speed:45},
 {name:'cross',path:[[90,-100],[90,250]],speed:75},
 {name:'turn',path:[[160,-50],[120,-50],[120,200]],speed:80},
];
function run(config,draw,drawEvery=1){
 const env={Math,game:{l:{slots:[[0,0]],path:config.path},levelConfig:{battleArt:true}},kingdomEnemyTargetLift:()=>18,TOWER_MUZZLE_HEIGHT:{archer:62},kingdomTowerScale:()=>1,HIGHLAND_TOWER_SIZE:{archer:[78,88]}};
 vm.createContext(env);vm.runInContext(lib+'\n'+view,env);
 const target={a:{},d:10,previousDistance:10}; const aim=env.positionAlongPath(config.path,target.d);
 const angle=Math.atan2(aim.y+7,aim.x),origin={x:27*Math.cos(angle),y:-7+27*Math.sin(angle)};
 const shot={...origin,type:'archer',sourceSlot:0,target,speed:340,life:3,justFired:true,visualOrigin:origin,visualBaseY:5,visualDistance:Math.hypot(aim.x-origin.x,aim.y-origin.y)};
 const snapshots=[];let result,lastOffset;
 for(let i=0;i<180;i++){
  target.previousDistance=target.d;target.d+=config.speed/60;const position=env.positionAlongPath(config.path,target.d);
  if(!position) break;
  if(draw&&i%drawEvery===0){const before=JSON.stringify(shot),p=env.kingdomShotVisualPoint(shot);assert.equal(JSON.stringify(shot),before,'visual calculation must be read-only');assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));
   const fallback=env.kingdomShotVisualPoint({...shot,sourceSlot:undefined});lastOffset=Math.hypot(p.x-fallback.x,p.y-fallback.y);
  }
  result=env.advanceProjectile(shot,1/60,position,config.path);snapshots.push({kind:result.kind,x:shot.x,y:shot.y,life:shot.life});
  if(result.kind!=='moving')break;
 }
 return {snapshots,result,lastOffset};
}
for(const config of cases)for(const every of [1,2,3,6]){
 const a=run(config,false),b=run(config,true,every);assert.deepEqual(b.snapshots,a.snapshots,config.name+' changed gameplay');assert.equal(b.result.kind,'hit',config.name+' did not hit');
 if(config.name==='close-approach')assert.ok(b.lastOffset<1e-8,'close approach remains offset in the last sampled frame');
 console.log(config.name,'draw every',every,'steps; hit after',b.snapshots.length,'steps; last sampled offset',b.lastOffset.toFixed(2));
}
// The production projectile rule must discard a target removed during flight.
const env={Math};vm.createContext(env);vm.runInContext(lib,env);
const dead={target:{remove:true},life:3};assert.equal(env.advanceProjectile(dead,1/60,null,[]).kind,'invalid-target');assert.equal(dead.done,true);
console.log('removed target discarded');
