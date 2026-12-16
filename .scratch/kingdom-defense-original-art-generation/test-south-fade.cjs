const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const text=fs.readFileSync('.scratch/kingdom-defense-release-art-preview/game-archer-fade-study.js','utf8');
const fn=text.slice(text.indexOf('function drawKingdomShot('),text.indexOf('\nfunction drawKingdomCombatEffect('));
const drawn=[];
const ctx={globalAlpha:1,stack:[],save(){this.stack.push(this.globalAlpha)},restore(){this.globalAlpha=this.stack.pop()},translate(){},rotate(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},arc(){},stroke(){drawn.push(this.globalAlpha)},fill(){drawn.push(this.globalAlpha)}};
const env={Math,ctx,game:{l:{slots:[[0,0],[100,0]],path:[]},towers:[{slot:0,type:'archer'}],levelConfig:{battleArt:true}},kingdomShotVisualPoint:s=>s.p,kingdomTowerScale:()=>1,HIGHLAND_TOWER_SIZE:{archer:[78,88]},kingdomEnemyTargetLift:()=>0,positionAlongPath:()=>null,enhancedAttackFeedback:()=>false,camera:{scale:1}};
vm.createContext(env);vm.runInContext(fn,env);
function inspect(origin,point,type='archer') {drawn.length=0;env.drawKingdomShot({type,sourceSlot:0,visualOrigin:origin,p:point,color:'gold'});return Math.max(...drawn)}
const inside=inspect({x:0,y:20},{x:0,y:-20}),outside=inspect({x:0,y:20},{x:0,y:30}),east=inspect({x:27,y:-7},{x:0,y:-20});
assert.ok(Math.abs(inside-.28)<1e-8);assert.equal(ctx.globalAlpha,1,'canvas alpha must be restored');assert.equal(outside,1);assert.equal(east,1);
console.log('south crossing opacity',inside,'outside',outside,'east',east);
// Selling the firing tower must not dim an arrow over an empty foundation.
env.game.towers=[];
assert.equal(inspect({x:0,y:20},{x:0,y:-20}),1,'empty source slot must not hide the shot');
console.log('empty source slot retains full opacity');
env.game.towers=[{slot:0,type:'cannon'}];
assert.equal(inspect({x:0,y:20},{x:0,y:-20}),1,'different tower must not use archer fade');
env.game.towers=[{slot:1,type:'archer'}];
assert.equal(inspect({x:0,y:20},{x:0,y:-20}),1,'another tower must not dim the shot');
env.game.towers=[{slot:0,type:'archer'},{slot:1,type:'archer'}];
assert.ok(Math.abs(inspect({x:0,y:20},{x:0,y:-20})-.28)<1e-8,'source tower still dims with another tower present');
console.log('other tower and multiple tower cases OK');
