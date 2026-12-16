'use strict';
// Diagnostic fixture in a disposable in-memory save. It creates controlled,
// stationary targets; gameplay itself advances through the normal game loop.
const lab=document.createElement('div');
Object.assign(lab.style,{position:'fixed',right:'8px',top:'65px',zIndex:'50',padding:'8px',background:'#182c20ee',color:'#fff2ce',font:'14px sans-serif',borderRadius:'6px',width:'180px'});
lab.innerHTML='<strong>箭塔测试场景</strong><p>测试场景；结果不代表难度平衡</p><div data-buttons></div><label><input type="checkbox" data-close>近距离</label><br><label><input type="checkbox" data-move>移动目标</label><br><label><input type="checkbox" data-multi>第二座箭塔</label><br><label><input type="checkbox" data-final>末敌结算测试</label><p data-status>选择方向开始</p><button data-capture disabled>采样 12 帧</button>';
document.body.appendChild(lab);
const area=lab.querySelector('[data-buttons]'),status=lab.querySelector('[data-status]'),capture=lab.querySelector('[data-capture]');
const result=document.createElement('div');
Object.assign(result.style,{display:'none',position:'fixed',left:'8px',top:'8px',zIndex:'60',background:'#182c20f5',color:'#fff',padding:'8px',font:'14px sans-serif'});
result.innerHTML='<div data-caption></div><canvas width="800" height="480" style="width:min(78vw,800px);height:auto;display:block"></canvas><button data-close>关闭</button>';
document.body.appendChild(result);result.querySelector('[data-close]').onclick=()=>result.style.display='none';
let active=null,capturing=false,labOriginalSlots=null;
function setup(direction){
 if(!game||!content||game.i!==9){status.textContent='请使用第 10 关';return;}
 if(!labOriginalSlots)labOriginalSlots=game.l.slots.map(slot=>[...slot]);
 const vectors={east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]},[vx,vy]=vectors[direction],close=lab.querySelector('[data-close]').checked,move=lab.querySelector('[data-move]').checked,multi=lab.querySelector('[data-multi]').checked,final=lab.querySelector('[data-final]').checked;
 overlay=null;game.paused=false;game.done=false;game.phase='wave';game.wave=final?game.l.waves:1;game.waveReward=game.levelConfig.waves[game.wave-1].reward;game.waveStartLives=game.lives;game.queue=[];game.clock=0;game.enemies=[];game.deaths=[];game.shots=[];game.barracks=[];game.towers=[];game.coins=9999;
 game.l.slots=labOriginalSlots.map(slot=>[...slot]);
 const slot=1,[x,y]=game.l.slots[slot],range=close?55:120,tx=x+vx*range+(multi&&direction==='south'?45:0),ty=y-7+vy*range;
 // Distance 10 places the target at tx,ty. The rest of the long route keeps it valid.
 game.l.path=[[tx-10,ty],[tx+300,ty]];
 const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=10;enemy.a={...enemy.a,speed:move?32:0};enemy.hp=enemy.max=final?1:5000;
 const built=buildTower(game,slot,'archer',content.towers);if(!built.ok){status.textContent='无法建塔：'+built.reason;return;}
 if(multi){game.l.slots[0]=[x+90,y];const second=buildTower(game,0,'archer',content.towers);if(!second.ok){status.textContent='无法建造第二座箭塔';return;}}
 active={direction,close,move,multi,final,x,y,enemy,tower:built.tower??game.towers.find(t=>t.slot===slot)};
 centerKingdomCamera(x,y);last=0;invalidateKingdomView();status.textContent=direction+(close?' · 近距离':' · 常规距离')+(move?' · 移动':' · 静止')+(multi?' · 双塔':'')+'；测试中';capture.disabled=false;result.style.display='none';
 if(final){
  const state=game,started=performance.now(),trace={flash:null,win:null,cleared:null};
  function observe(now){
   if(game!==state)return;
   const elapsed=Math.max(0,Math.round(now-started)),hasFlash=effects.some(e=>e.kind==='archer-study-flash');
   if(hasFlash&&trace.flash===null)trace.flash=elapsed;
   if(state.done&&overlay?.type==='win'&&trace.win===null)trace.win=elapsed;
   if(trace.flash!==null&&!hasFlash&&trace.cleared===null)trace.cleared=elapsed;
   if(elapsed<1800){requestAnimationFrame(observe);return;}
   status.textContent=`末敌测试：闪光 ${trace.flash??'未采到'}ms · 胜利 ${trace.win??'未采到'}ms · 闪光结束 ${trace.cleared??'未采到'}ms`;
  }
  requestAnimationFrame(observe);
 }

}
for(const [direction,label] of [['east','东'],['west','西'],['north','北'],['south','南']]){
 const button=document.createElement('button');button.textContent=label;button.style.margin='3px';button.onclick=()=>setup(direction);area.appendChild(button);
}
capture.onclick=()=>{
 if(!active||capturing)return;capturing=true;capture.disabled=true;status.textContent='正在采样实际游戏画布…';
 const samples=[],start=performance.now();let previous=-Infinity;
 function tick(now){
  if(now-previous>=70){previous=now;const offset=cameraOffset(),cx=(offset.x+(active.x+(active.multi?45:0))*camera.scale)*screen.dpr,cy=(offset.y+active.y*camera.scale)*screen.dpr;
   const crop=Math.min(canvas.width,canvas.height,(active.multi?320:200)*screen.dpr),copy=document.createElement('canvas');copy.width=200;copy.height=150;
   copy.getContext('2d').drawImage(canvas,cx-crop/2,cy-crop*.85,crop,crop*1.1,0,0,200,150);
   samples.push({copy,time:Math.max(0,Math.round(now-start)),shots:game.shots.length,flashes:effects.filter(e=>e.kind==='archer-study-flash').length});
  }
  if(samples.length<12){requestAnimationFrame(tick);return;}
  const context=result.querySelector('canvas').getContext('2d');context.fillStyle='#263429';context.fillRect(0,0,800,480);
  samples.forEach((sample,i)=>{const x=i%4*200,y=Math.floor(i/4)*160;context.drawImage(sample.copy,x,y);context.fillStyle='#071710dd';context.fillRect(x,y+133,132,17);context.fillStyle='white';context.font='12px sans-serif';context.fillText(`${sample.time}ms 箭${sample.shots} 光${sample.flashes}`,x+3,y+146);});
  result.querySelector('[data-caption]').textContent=`${active.direction} · ${active.close?'近距离':'常规距离'} · ${active.move?'移动':'静止'} · ${active.multi?'双塔':'单塔'} · 实际画布采样（状态与画面可能相差一帧）`;
  result.style.display='block';capturing=false;capture.disabled=false;status.textContent='采样完成；测试场景';
 }
 requestAnimationFrame(tick);
};
// This optional scenario starts the real final wave with a deliberately funded
// six-tower setup. It does not spawn enemies or alter their health or damage.
const naturalButton=document.createElement('button');naturalButton.textContent='原末波·测试布阵';naturalButton.style.marginTop='8px';lab.appendChild(naturalButton);
naturalButton.onclick=()=>{
 if(!game||!content||game.i!==9){status.textContent='请使用第 10 关';return;}
 overlay=null;game.paused=false;game.done=false;game.phase='build';game.wave=game.l.waves-1;game.countdown=null;
 game.l.path=game.levelConfig.path.map(point=>[...point]);game.l.slots=game.levelConfig.slots.map(slot=>[...slot]);
 game.queue=[];game.enemies=[];game.deaths=[];game.shots=[];game.barracks=[];game.towers=[];game.coins=9999;game.lives=game.levelConfig.initialLives;game.speed=2;
 game.barricade=createDefenseBarricade(game.levelConfig.barricade);effects=[];game.homeHurt=0;
 if(game.loot)game.loot.placing=false;
 for(let slot=0;slot<game.l.slots.length;slot++){
  const made=buildTower(game,slot,'archer',content.towers);if(!made.ok){status.textContent=`布塔失败：${slot}`;return;}
  while(upgradeTower(game,made.tower,content.towers).ok){}
 }
 if(!beginDefenseWave(game)){status.textContent='末波未能启动';return;}
 reportEvent({kind:'wave-started'});centerKingdomCamera(420,270);last=0;invalidateKingdomView();
 status.textContent='原末波运行中；六座满级箭塔，2×';naturalButton.disabled=true;result.style.display='none';
 const state=game,started=performance.now(),seen={boss:false,bossDeath:false,flash:false,win:false,lose:false};let resultAt=null;
 function observe(now){
  if(game!==state)return;
  if(state.enemies.some(e=>e.a?.boss))seen.boss=true;
  if(state.deaths.some(e=>e.visualSprite==='siegeunique'))seen.bossDeath=true;
  if(effects.some(e=>e.kind==='archer-study-flash'))seen.flash=true;
  if(state.done&&overlay?.type==='win')seen.win=true;
  if(state.done&&overlay?.type==='lose')seen.lose=true;
  if((seen.win||seen.lose)&&!kingdomBossDeathBeforeResult()){
   resultAt??=now;
   if(now-resultAt>=500){
    const remains=effects.some(e=>e.kind==='archer-study-flash');
    status.textContent=`原末波结束：${seen.win?'胜利':'失败'} · 首领${seen.boss?'出现':'未采到'} · 首领死亡${seen.bossDeath?'采到':'未采到'} · 闪光${seen.flash?'采到':'未采到'} · 终局闪光${remains?'仍在':'已清'}`;naturalButton.disabled=false;return;
   }
  }
  if(now-started>90000){status.textContent='原末波采样超时';naturalButton.disabled=false;return;}
  requestAnimationFrame(observe);
 }
 requestAnimationFrame(observe);
};
// Diagnostic-only direction turntable. This changes the tower's angle directly;
// it is not a natural enemy-targeting or combat capture.
const turnButton=document.createElement('button');turnButton.textContent='转向对照采样';turnButton.style.marginTop='8px';lab.appendChild(turnButton);
turnButton.onclick=()=>{
 if(capturing||!game||game.i!==9){status.textContent='请等待采样完成并使用第 10 关';return;}
 setup('east');if(!active?.tower){status.textContent='测试箭塔未建立';return;}
 const tower=active.tower,state=game,angles=[['东',0],['南',Math.PI/2],['西',Math.PI],['北',-Math.PI/2],['东',0],['南',Math.PI/2],['西',Math.PI],['北',-Math.PI/2]];
 const samples=[];capturing=true;capture.disabled=true;turnButton.disabled=true;overlay=null;game.paused=false;game.phase='build';game.countdown=null;game.shots=[];game.enemies=[];
 function captureNext(index){
  if(game!==state){capturing=false;turnButton.disabled=false;return;}
  if(index===angles.length){
   const context=result.querySelector('canvas').getContext('2d');context.fillStyle='#263429';context.fillRect(0,0,800,480);
   samples.forEach((sample,i)=>{const x=i%4*200,y=Math.floor(i/4)*160;context.drawImage(sample.image,x,y);context.fillStyle='#071710dd';context.fillRect(x,y+133,110,17);context.fillStyle='white';context.font='12px sans-serif';context.fillText(`${sample.label} ${sample.frame}`,x+3,y+146);});
   result.querySelector('[data-caption]').textContent='手动设定方向 · 待机及攻击帧 · 实际游戏画布（非自然战斗）';result.style.display='block';capturing=false;turnButton.disabled=false;status.textContent='转向对照完成；静态测试状态';return;
  }
  const [label,angle]=angles[index];tower.angle=tower.attackAngle=angle;tower.attackTime=index<4?0:.19;draw();
  const offset=cameraOffset(),cx=(offset.x+active.x*camera.scale)*screen.dpr,cy=(offset.y+active.y*camera.scale)*screen.dpr,crop=Math.min(canvas.width,canvas.height,200*screen.dpr),image=document.createElement('canvas');image.width=200;image.height=150;
  image.getContext('2d').drawImage(canvas,cx-crop/2,cy-crop*.85,crop,crop*1.1,0,0,200,150);samples.push({image,label,frame:index<4?'待机':'攻击'});
  requestAnimationFrame(()=>captureNext(index+1));
 }
 captureNext(0);
};
// Controlled moving-target test. Target movement, selection, firing, direction
// choice and animation run via the normal game loop, in an in-memory save.
let suppressOrbitResult=false;
const orbitButton=document.createElement('button');orbitButton.textContent='移动目标转向采样';orbitButton.style.marginTop='8px';lab.appendChild(orbitButton);
orbitButton.onclick=()=>{
 if(capturing||!game||!content||game.i!==9){status.textContent='请等待采样完成并使用第 10 关';return;}
 suppressOrbitResult=false;
 if(!labOriginalSlots)labOriginalSlots=game.l.slots.map(slot=>[...slot]);
 overlay=null;game.paused=false;game.done=false;game.phase='wave';game.wave=1;game.waveReward=game.levelConfig.waves[0].reward;game.waveStartLives=game.lives;game.countdown=null;game.queue=[];game.enemies=[];game.deaths=[];game.shots=[];game.barracks=[];game.towers=[];game.coins=9999;game.speed=1;game.l.slots=labOriginalSlots.map(slot=>[...slot]);
 const slot=1,[x,y]=game.l.slots[slot];
 // Square surrounds the tower with 105-unit offsets. The path continues to
 // a distant endpoint so the controlled enemy cannot accidentally end the wave.
 game.l.path=[[x+105,y-7],[x+105,y+98],[x,y+98],[x-105,y+98],[x-105,y-7],[x-105,y-112],[x,y-112],[x+105,y-112],[x+105,y-7],[x+400,y-7]];
 const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=0;enemy.a={...enemy.a,speed:80};enemy.hp=enemy.max=50000;
 const made=buildTower(game,slot,'archer',content.towers);if(!made.ok){status.textContent='转向测试建塔失败';return;}
 const state=game,tower=made.tower,samples=[],directions=new Set(),started=performance.now();let previous=-Infinity;
 centerKingdomCamera(x,y);last=0;invalidateKingdomView();result.style.display='none';capturing=true;capture.disabled=true;orbitButton.disabled=true;status.textContent='移动目标转向采样中，约 12 秒';
 function tick(now){
  if(game!==state){capturing=false;orbitButton.disabled=false;return;}
  if(now-previous>=900){
   previous=now;const dx=Math.cos(tower.attackTime>0?(tower.attackAngle??tower.angle):tower.angle),dy=Math.sin(tower.attackTime>0?(tower.attackAngle??tower.angle):tower.angle);
   const direction=Math.abs(dx)>=Math.abs(dy)?(dx>=0?'东':'西'):(dy>=0?'南':'北');directions.add(direction);
   const offset=cameraOffset(),cx=(offset.x+x*camera.scale)*screen.dpr,cy=(offset.y+y*camera.scale)*screen.dpr,crop=Math.min(canvas.width,canvas.height,250*screen.dpr),image=document.createElement('canvas');image.width=200;image.height=150;
   image.getContext('2d').drawImage(canvas,cx-crop/2,cy-crop*.85,crop,crop*1.1,0,0,200,150);
   samples.push({image,direction,time:Math.max(0,Math.round(now-started))});
  }
  if(samples.length<12&&now-started<16000){requestAnimationFrame(tick);return;}
  if(suppressOrbitResult){capturing=false;orbitButton.disabled=false;return;}
  const context=result.querySelector('canvas').getContext('2d');context.fillStyle='#263429';context.fillRect(0,0,800,480);
  samples.forEach((sample,i)=>{const xx=i%4*200,yy=Math.floor(i/4)*160;context.drawImage(sample.image,xx,yy);context.fillStyle='#071710dd';context.fillRect(xx,yy+133,100,17);context.fillStyle='white';context.font='12px sans-serif';context.fillText(`${sample.time}ms ${sample.direction}`,xx+3,yy+146);});
  result.querySelector('[data-caption]').textContent='移动敌人 · 游戏正常索敌及射击 · 实际画布（状态可能相差一帧）';result.style.display='block';capturing=false;orbitButton.disabled=false;
  status.textContent=`移动目标采样完成：观察方向 ${[...directions].join('、')}；受控路径`;
 }
 requestAnimationFrame(tick);
};
// Record game-canvas frames around the first direction change in a controlled
// moving-target run. Tags are observations and can lag the canvas by one frame.
const turnCapture=document.createElement('button');turnCapture.textContent='捕捉转向瞬间';turnCapture.style.marginTop='8px';lab.appendChild(turnCapture);
turnCapture.onclick=()=>{
 if(capturing||!game||!content||game.i!==9){status.textContent='请等待采样结束并使用第 10 关';return;}
 orbitButton.click();if(!capturing)return;suppressOrbitResult=true;
 // The orbit sampler and this passive observer share the same test state.
 const state=game,tower=state.towers.find(t=>t.slot===1),slot=state.l.slots[1];
 if(!tower||!slot){status.textContent='转向采样未找到箭塔';return;}
 const samples=[];let previousDirection=null,changeAt=null,last=-Infinity,started=performance.now();turnCapture.disabled=true;
 function tick(now){
  if(game!==state){turnCapture.disabled=false;return;}
  const angle=tower.attackTime>0?(tower.attackAngle??tower.angle):tower.angle,dx=Math.cos(angle),dy=Math.sin(angle),direction=Math.abs(dx)>=Math.abs(dy)?(dx>=0?'东':'西'):(dy>=0?'南':'北');
  if(previousDirection!==null&&direction!==previousDirection&&changeAt===null)changeAt=now;
  previousDirection=direction;
  if(now-last>=32){
   last=now;const offset=cameraOffset(),cx=(offset.x+slot[0]*camera.scale)*screen.dpr,cy=(offset.y+slot[1]*camera.scale)*screen.dpr,crop=Math.min(canvas.width,canvas.height,200*screen.dpr),image=document.createElement('canvas');image.width=200;image.height=150;
   image.getContext('2d').drawImage(canvas,cx-crop/2,cy-crop*.85,crop,crop*1.1,0,0,200,150);
   samples.push({image,direction,ms:now});if(changeAt===null&&samples.length>6)samples.shift();
  }
  if(changeAt!==null&&samples.length>=12||now-started>12000){
   if(changeAt===null){status.textContent='未观察到转向';turnCapture.disabled=false;return;}
   const selected=samples.slice(0,12),context=result.querySelector('canvas').getContext('2d');context.fillStyle='#263429';context.fillRect(0,0,800,480);
   selected.forEach((sample,i)=>{const x=i%4*200,y=Math.floor(i/4)*160;context.drawImage(sample.image,x,y);context.fillStyle='#071710dd';context.fillRect(x,y+133,145,17);context.fillStyle='white';context.font='12px sans-serif';context.fillText(`${Math.round(sample.ms-changeAt)}ms ${sample.direction}`,x+3,y+146);});
   result.querySelector('[data-caption]').textContent='移动目标触发的首次转向 · 实际画布（状态标签可能相差一帧）';result.style.display='block';status.textContent='转向瞬间采样完成；受控路径';turnCapture.disabled=false;return;
  }
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
};
