'use strict';
// Isolated UI harness: exercise passive natural capture and recording lifecycle.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/boss-capture.js','utf8');
const nodes=[],queue=[];let recorder,stoppedTracks=0,simulationChanges=0;
const lines=[];const drawing={drawImage(){},save(){},restore(){},beginPath(){},moveTo(x,y){lines.push(['move',x,y]);},lineTo(x,y){lines.push(['line',x,y]);},stroke(){},setLineDash(){}};
function element(type){
 const children=new Map();return {type,style:{},dataset:{},textContent:'',width:256,height:256,value:'0',files:[],appendChild(){},removeAttribute(k){delete this[k];},getContext(){return drawing;},querySelector(selector){if(!children.has(selector))children.set(selector,element(selector));return children.get(selector);}};
}
const canvas={width:1000,height:600,captureStream(){return {getTracks(){return [{stop(){stoppedTracks++;}}];}};}};
class Recorder{constructor(stream){this.stream=stream;this.state='inactive';this.mimeType='video/webm';recorder=this;}start(){this.state='recording';}stop(){this.state='inactive';}finish(){this.ondataavailable({data:new Blob(['frame'])});this.onstop();}}
const boss={a:{boss:true,sprite:'brute',visualSprite:'chief'},d:1,hp:100,facing:1,attackTime:.4,hurt:.2};
const game={enemies:[],deaths:[],l:{path:[[0,0],[100,0]]},done:false};
const world={document:{createElement:element,body:{appendChild(node){nodes.push(node);}}},canvas,game,screen:{rotated:false,dpr:1},camera:{scale:1},cameraOffset:()=>({x:0,y:0}),positionAlongPath:()=>({x:10,y:10}),kingdomCombatPose:(name,attack,hurt)=>attack?`animation/${name}-attack-2`:hurt?`animation/${name}-hit-1`:null,enemyWalkFrame:()=> 'animation/brute-walk-1',actionFrame:(kind,action)=>`animation/${kind}-${action}-1`,performance:{now:()=>0},requestAnimationFrame:fn=>queue.push(fn),MediaRecorder:Recorder,Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},kingdomBossDeathBeforeResult:()=>false,deathButton:{onclick(){simulationChanges++;}}};
vm.runInNewContext(source,world);const start=nodes.find(n=>n.textContent==='等待自然首领并采样');assert.ok(start);start.onclick();assert.equal(queue.length,1);
queue.shift()(181000);assert.equal(queue.length,1,'等待超过三分钟仍可捕获，不受波间布阵时间限制');assert.match(start.textContent,/等待首领/);
game.enemies.push(boss);queue.shift()(181010);assert.equal(recorder.state,'recording');assert.equal(simulationChanges,0);
game.enemies=[];game.deaths=[{kind:'brute',visualSprite:'chief',x:10,y:10,time:0}];queue.shift()(181080);game.deaths=[];queue.shift()(181150);
assert.equal(recorder.state,'inactive');assert.equal(simulationChanges,0);
const panel=nodes.find(n=>n.type==='div');assert.equal(panel.style.display,'block');assert.match(panel.querySelector('div').textContent,/录像中/);
assert.match(panel.querySelector('div').textContent,/对局条件以操作记录为准/,'采样工具不得将受控场景误称自然对局');
assert.doesNotMatch(panel.querySelector('div').textContent,/未干预血量|自然波次/);
recorder.finish();assert.equal(stoppedTracks,1);
assert.match(panel.querySelector('div').textContent,/录像已完成/,'录像结束后不再显示录像中');
assert.match(panel.querySelector('div').textContent,/已观察到死亡/);
panel.querySelector('[data-guide]').onclick();
assert.ok(lines.some(([op,x,y])=>op==='move'&&x===0&&Math.abs(y-179.2)<1e-9),'自然采样的参考线应与裁剪中的游戏位置一致');
assert.ok(lines.some(([op,x,y])=>op==='move'&&Math.abs(x-128)<1e-9&&y===0));
assert.match(panel.querySelector('[data-info]').textContent,/非已确认接触点/);
assert.match(panel.querySelector('[data-info]').textContent,/帧=animation\/chief-attack-2 攻击剩余=0\.400s 受击剩余=0\.200s/,'回看显示采样时的姿态和计时');
panel.querySelector('[data-next]').onclick();assert.match(panel.querySelector('[data-info]').textContent,/死亡动画 t=0\.00s 帧=animation\/chief-death-1/);
assert.equal(simulationChanges,0,'参考线不得改变战斗');
start.onclick();game.enemies=[boss];queue.shift()(181170);game.enemies=[];game.done=true;queue.shift()(181180);
assert.match(panel.querySelector('div').textContent,/未观察到死亡（可能漏怪或采样不足）/,'未采到死亡时不暗示死亡已完成');recorder.finish();game.done=false;
start.onclick();game.done=true;queue.shift()(181200);assert.match(start.textContent,/战斗结束，未观察到首领/);game.done=false;
start.onclick();start.onclick();queue.shift()(181250);assert.match(start.textContent,/已取消/);
console.log('Passive natural recording starts on boss appearance and stops after death; tracks released.');
