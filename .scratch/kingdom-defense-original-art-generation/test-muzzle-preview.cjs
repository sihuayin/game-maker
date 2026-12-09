const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('.scratch/kingdom-defense-release-art-preview/game-archer-muzzle-study.js','utf8');
const body=code.slice(code.indexOf('function kingdomShotVisualPoint('),code.indexOf('\nfunction drawKingdomShot('));
const env={Math,game:{l:{slots:[[100,200]]},levelConfig:{battleArt:true}},kingdomEnemyTargetLift:()=>0,TOWER_MUZZLE_HEIGHT:{archer:62},kingdomTowerScale:()=>1,HIGHLAND_TOWER_SIZE:{archer:[78,88]}};
vm.createContext(env);vm.runInContext(body,env);
for(const [direction,dx,dy,bow,ground] of [['east',27,0,[119.96,30.7],179],['west',-27,0,[76.04,30.7],179],['north',0,-27,[98,19.72],179],['south',0,27,[98,31.8],174]]){
 const origin={x:100+dx,y:193+dy};const shot={type:'archer',sourceSlot:0,visualOrigin:origin,visualBaseY:205,visualDistance:200,target:{},...origin};
 const pt=env.kingdomShotVisualPoint(shot);assert.ok(Math.abs(pt.x-(100+(bow[0]-96)*78/192))<1e-8,direction+' x');assert.ok(Math.abs(pt.y-(205+(bow[1]-ground)*88/192))<1e-8,direction+' y');
 const move=24/27;shot.x+=dx*move;shot.y+=dy*move;const after=env.kingdomShotVisualPoint(shot);const progress=24/200;const lift=(origin.y-205+67)*(1-progress);assert.ok(Math.abs(after.x-shot.x)<1e-8);assert.ok(Math.abs(after.y-(shot.y-lift))<1e-8);console.log(direction,'launch and blend end OK');
}
const fallback=env.kingdomShotVisualPoint({x:2,y:3,target:{}});assert.equal(fallback.x,2);assert.equal(fallback.y,3);console.log('fallback OK');
// Close targets must reach the existing trajectory before the projectile lands.
for(const distance of [3,10,23.9,24,50]){
 const origin={x:127,y:193};const shot={type:'archer',sourceSlot:0,visualOrigin:origin,visualBaseY:205,visualDistance:distance,target:{},x:origin.x+distance,y:origin.y};
 const end=env.kingdomShotVisualPoint(shot);
 assert.ok(Math.abs(end.x-shot.x)<1e-8,`close target ${distance}: x did not rejoin`);
 assert.ok(Math.abs(end.y-shot.y)<1e-8,`close target ${distance}: y did not rejoin`);
}
console.log('close target landing OK');
let scale=1;env.kingdomTowerScale=()=>scale;env.kingdomEnemyTargetLift=()=>18;
let scenarios=0;
for(const art of [true,false])for(scale of [1,1.12])for(let n=0;n<32;n++)for(const length of [3,12,23,60,180]){
 env.game.levelConfig.battleArt=art;
 const a=n*Math.PI/16,ux=Math.cos(a),uy=Math.sin(a);
 const origin={x:100+27*ux,y:193+27*uy};
 const shot={type:'archer',sourceSlot:0,visualOrigin:origin,visualBaseY:205,visualDistance:length,target:{},x:origin.x,y:origin.y};
 const pointAt=t=>env.kingdomShotVisualPoint({...shot,x:origin.x+ux*t,y:origin.y+uy*t});
 const start=pointAt(0),end=pointAt(length);
 assert.ok(Number.isFinite(start.x)&&Number.isFinite(start.y));
 assert.ok(Math.abs(end.x-(origin.x+ux*length))<1e-8);
 assert.ok(Math.abs(end.y-(origin.y+uy*length-18))<1e-8);
 const join=Math.min(24,length),before=pointAt(join-1e-5),at=pointAt(join);
 assert.ok(Math.hypot(before.x-at.x,before.y-at.y)<0.001,'continuous join');
 scenarios++;
}
console.log(scenarios,'angle, range, scale and scene cases reached the expected endpoint continuously');
// Swept collision can end the shot at radius 18/22, before its center reaches
// the target. The visual offset must be zero at that contact boundary.
env.kingdomTowerScale=()=>1;env.kingdomEnemyTargetLift=()=>0;env.game.levelConfig.battleArt=true;
env.game.l.path=[{x:0,y:0}];env.aim={x:132,y:193};env.positionAlongPath=()=>env.aim;
for(const active of [false,true]){
 const origin={x:127,y:193};const shot={type:'archer',sourceSlot:0,visualOrigin:origin,visualBaseY:205,visualDistance:70,target:{a:active,d:0},x:132,y:193};
 const radius=active?18:22;env.aim={x:shot.x+radius,y:shot.y};
 const actual=env.kingdomShotVisualPoint(shot),progress=5/70;
 const expectedY=shot.y-(origin.y-205+67)*(1-progress);
 assert.ok(Math.abs(actual.x-shot.x)<1e-8,'contact x mismatch');
 assert.ok(Math.abs(actual.y-expectedY)<1e-8,'contact y mismatch');
}
console.log('moving target contact boundaries OK');
