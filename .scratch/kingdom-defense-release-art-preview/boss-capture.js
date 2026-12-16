'use strict';
// Diagnostic-only capture of the actual game canvas. Never changes game rendering
// or hides soldiers: obscured contacts remain obscured in this evidence.
const captureButton=document.createElement('button');
captureButton.textContent='录制测试击败';
Object.assign(captureButton.style,{position:'fixed',top:'448px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});
document.body.appendChild(captureButton);
const capturePanel=document.createElement('div');
Object.assign(capturePanel.style,{display:'none',position:'fixed',left:'10px',top:'10px',zIndex:'50',background:'#172819',color:'#fff',padding:'10px',font:'14px sans-serif',maxWidth:'min(90vw,560px)'});
capturePanel.innerHTML='<div>实际游戏画布局部采样 · 测试击杀 · 可逐张查看</div><canvas width="256" height="256" style="width:min(70vw,512px);height:auto;image-rendering:pixelated;display:block"></canvas><div data-info></div><button data-prev>上一张</button><input data-slider type="range" min="0" value="0"><button data-next>下一张</button><button data-guide>显示位置参考线</button><button data-full>切换全画布</button><button data-close>关闭</button>';
document.body.appendChild(capturePanel);
const captureCanvas=capturePanel.querySelector('canvas'),captureInfo=capturePanel.querySelector('[data-info]'),captureSlider=capturePanel.querySelector('[data-slider]');
const naturalVideoDownload=document.createElement('a');naturalVideoDownload.textContent='下载自然战斗画布录像';naturalVideoDownload.style.display='none';naturalVideoDownload.style.color='#ffe091';naturalVideoDownload.style.margin='8px';capturePanel.appendChild(naturalVideoDownload);
let naturalVideoUrl=null;
let capturedBossFrames=[],captureBusy=false,captureGuide=false,captureFull=false;
// This is the pose selected from the sampled game state, not a claim that the
// canvas was painted with that state: requestAnimationFrame order can differ.
function captureBossState(live,death){
 if(!live){const frame=actionFrame(death.kind,'death',death.time),visual=death.visualSprite?frame.replace(`animation/${death.kind}-`,`animation/${death.visualSprite}-`):frame;return `死亡动画 t=${death.time.toFixed(2)}s 帧=${visual}`;}
 const name=live.a.sprite;
 const frame=kingdomCombatPose(name,live.attackTime,live.hurt)??(live.blockedBy?`animation/${name}-idle`:enemyWalkFrame(live.a,live.walkTime||0));
 const visual=live.a.visualSprite?frame.replace(`animation/${name}-`,`animation/${live.a.visualSprite}-`):frame;
 return `战斗 hp=${Math.round(live.hp)} 朝向=${live.facing} 帧=${visual} 攻击剩余=${(live.attackTime||0).toFixed(3)}s 受击剩余=${(live.hurt||0).toFixed(3)}s`;
}
function showBossCapture(index){
 if(!capturedBossFrames.length)return;
 index=Math.max(0,Math.min(capturedBossFrames.length-1,index));captureSlider.value=String(index);
 const item=capturedBossFrames[index],context=captureCanvas.getContext('2d');captureCanvas.width=captureFull&&item.full?item.full.width:256;captureCanvas.height=captureFull&&item.full?item.full.height:256;context.drawImage(captureFull&&item.full?item.full:item.image,0,0);
 if(!captureFull&&captureGuide&&item.guide){context.save();context.strokeStyle='#00ffff';context.lineWidth=1;context.setLineDash([4,3]);context.beginPath();context.moveTo(0,item.guide.y);context.lineTo(256,item.guide.y);context.moveTo(item.guide.x,0);context.lineTo(item.guide.x,256);context.stroke();context.restore();}
 captureInfo.textContent=`${index+1}/${capturedBossFrames.length} · ${item.ms}ms · ${item.state}（状态和画布可能相差一帧；参考线为游戏位置，非已确认接触点）`;
}
captureSlider.oninput=()=>showBossCapture(Number(captureSlider.value));
capturePanel.querySelector('[data-prev]').onclick=()=>showBossCapture(Number(captureSlider.value)-1);
capturePanel.querySelector('[data-next]').onclick=()=>showBossCapture(Number(captureSlider.value)+1);
capturePanel.querySelector('[data-guide]').onclick=()=>{captureGuide=!captureGuide;capturePanel.querySelector('[data-guide]').textContent=captureGuide?'隐藏位置参考线':'显示位置参考线';showBossCapture(Number(captureSlider.value));};
capturePanel.querySelector('[data-full]').onclick=()=>{captureFull=!captureFull;capturePanel.querySelector('[data-full]').textContent=captureFull?'切换局部':'切换全画布';showBossCapture(Number(captureSlider.value));};
capturePanel.querySelector('[data-close]').onclick=()=>{capturePanel.style.display='none';};
// Passive observer: no spawning, health changes, pausing, or camera movement.
const naturalCapture=document.createElement('button');naturalCapture.textContent='等待自然首领并采样';
Object.assign(naturalCapture.style,{position:'fixed',top:'490px',right:'12px',zIndex:'20',padding:'8px',background:'#f1d38c',color:'#241b11',border:'0',borderRadius:'6px'});document.body.appendChild(naturalCapture);
naturalCapture.onclick=()=>{
 if(captureBusy){naturalCapture.dataset.cancel='true';naturalCapture.textContent='正在结束采样…';return;}
 if(screen.rotated){naturalCapture.textContent='请横屏后开始自然采样';return;}
 if(!game||game.done){naturalCapture.textContent='请先进入未结束的关卡';return;}
 captureBusy=true;capturedBossFrames=[];capturePanel.style.display='none';naturalCapture.textContent='等待首领出现（点击取消）';
 naturalCapture.dataset.cancel='false';const armedGame=game;
 if(naturalVideoUrl)URL.revokeObjectURL(naturalVideoUrl);naturalVideoUrl=null;naturalVideoDownload.style.display='none';naturalVideoDownload.removeAttribute('href');
 let boss=null,last=-Infinity,started=0,deathSeen=false,dropped=0,recorder=null,recordingStatus='未启动';const chunks=[],coverage={live:0,death:0,left:0,right:0};
 function beginRecording(){
  if(typeof MediaRecorder==='undefined'||typeof canvas.captureStream!=='function'){recordingStatus='浏览器不支持录像';return;}
  let stream;
  try{
   stream=canvas.captureStream(30);recorder=new MediaRecorder(stream);recordingStatus='录像中';
   recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
   recorder.onerror=()=>{recordingStatus='录像失败';};
   recorder.onstop=()=>{
    stream.getTracks().forEach(track=>track.stop());
    if(recordingStatus==='录像失败'||!chunks.length){recordingStatus='录像不可用';naturalVideoDownload.textContent='录像不可用';naturalVideoDownload.style.display='inline';capturePanel.querySelector('div').textContent=capturePanel.querySelector('div').textContent.replace('录像中','录像不可用');return;}
    const blob=new Blob(chunks,{type:recorder.mimeType||'video/webm'});naturalVideoUrl=URL.createObjectURL(blob);
    naturalVideoDownload.href=naturalVideoUrl;naturalVideoDownload.download='kingdom-boss-capture.webm';naturalVideoDownload.textContent='下载首领战斗画布录像';naturalVideoDownload.style.display='inline';
    recordingStatus='录像已完成';capturePanel.querySelector('div').textContent=capturePanel.querySelector('div').textContent.replace('录像中','录像已完成');
   };
   recorder.start(1000);
  }catch(error){recordingStatus='录像启动失败';stream?.getTracks().forEach(track=>track.stop());recorder=null;}
 }
 function tick(now){
  const replaced=game!==armedGame,cancelled=naturalCapture.dataset.cancel==='true';
  if(replaced||cancelled||(!boss&&armedGame.done)){
   captureBusy=false;if(recorder?.state==='recording')recorder.stop();
   naturalCapture.textContent=replaced?'关卡已切换，采样结束':cancelled?'已取消自然采样':'战斗结束，未观察到首领';return;
  }
  if(!boss){boss=game?.enemies.find(enemy=>enemy.a.boss);if(boss){started=now;beginRecording();naturalCapture.textContent='首领采样中（点击取消）';}}
  if(boss&&now-last>=60){
   last=now;const live=game.enemies.find(enemy=>enemy===boss),death=game.deaths.find(item=>item.visualSprite===boss.a.visualSprite),path=boss.route===undefined?game.l.path:game.l.paths[boss.route];
   if(death)deathSeen=true;
   const point=live?positionAlongPath(path,live.d):death;
   if(point){const offset=cameraOffset(),cx=(offset.x+point.x*camera.scale)*screen.dpr,cy=(offset.y+point.y*camera.scale)*screen.dpr,crop=Math.min(canvas.width,canvas.height,256*screen.dpr),image=document.createElement('canvas');image.width=image.height=256;image.getContext('2d').drawImage(canvas,cx-crop/2,cy-crop*.7,crop,crop,0,0,256,256);const guide={x:(cx-(cx-crop/2))*256/crop,y:(cy-(cy-crop*.7))*256/crop};capturedBossFrames.push({image,ms:Math.round(now-started),state:captureBossState(live,death),guide});if(live){coverage.live++;if(live.facing<0)coverage.left++;else if(live.facing>0)coverage.right++;}else coverage.death++;}
   if(capturedBossFrames.length>300){capturedBossFrames.shift();dropped++;}
  }
  if((boss&&game.done&&!kingdomBossDeathBeforeResult())||(boss&&deathSeen&&!game.deaths.some(item=>item.visualSprite===boss.a.visualSprite))){
   captureBusy=false;naturalCapture.textContent='采样结束';if(recorder?.state==='recording')recorder.stop();if(capturedBossFrames.length){captureSlider.max=String(capturedBossFrames.length-1);const deathSummary=deathSeen?'已观察到死亡':'未观察到死亡（可能漏怪或采样不足）';capturePanel.querySelector('div').textContent=`首领画布局部采样 · 对局条件以操作记录为准 · 共采存活${coverage.live}、死亡${coverage.death}、左${coverage.left}、右${coverage.right}；${deathSummary}；缓存丢弃${dropped}张；${recordingStatus}（累计包含丢弃帧，不能证明动作完整）`;capturePanel.style.display='block';showBossCapture(0);}return;
  }
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
};
captureButton.onclick=()=>{
 const boss=game?.enemies.find(enemy=>enemy.a.boss);
 if(captureBusy||!boss||(!game.barracks.length&&!game.towers.length)){captureButton.textContent='请先运行交战或远程样板';return;}
 if(screen.rotated){captureButton.textContent='请使用横屏采样';return;}
 const path=boss.route===undefined?game.l.path:game.l.paths[boss.route],point=positionAlongPath(path,boss.d),offset=cameraOffset();
 const cx=(offset.x+point.x*camera.scale)*screen.dpr,cy=(offset.y+point.y*camera.scale)*screen.dpr;
 const crop=Math.min(canvas.width,canvas.height,256*screen.dpr);
 capturedBossFrames=[];captureBusy=true;capturePanel.style.display='none';captureButton.textContent='正在采样…';
 const start=performance.now();let lastSample=-Infinity,killed=false;
 function sample(now){
  const ms=now-start;
  if(ms>=350&&!killed){killed=true;deathButton.onclick();}
  if(ms-lastSample>=33){
   lastSample=ms;const image=document.createElement('canvas');image.width=image.height=256;
   image.getContext('2d').drawImage(canvas,cx-crop/2,cy-crop*.7,crop,crop,0,0,256,256);
   const live=game.enemies.find(enemy=>enemy===boss),death=game.deaths.find(item=>item.visualSprite===boss.a.visualSprite);
   const state=live?`存活 hp=${Math.round(live.hp)} 朝向=${live.facing}`:death?`死亡动画 t=${death.time.toFixed(2)}s 帧=${actionFrame(death.kind,'death',death.time)}`:'首领已消失';
   const current=live?positionAlongPath(path,live.d):death;
   const guide=current?{x:((offset.x+current.x*camera.scale)*screen.dpr-(cx-crop/2))*256/crop,y:((offset.y+current.y*camera.scale)*screen.dpr-(cy-crop*.7))*256/crop}:null;
   const full=document.createElement('canvas');full.width=512;full.height=Math.round(512*canvas.height/canvas.width);full.getContext('2d').drawImage(canvas,0,0,full.width,full.height);
   capturedBossFrames.push({image,full,ms:Math.round(ms),state,guide});
  }
  if(ms<1800){requestAnimationFrame(sample);return;}
  captureBusy=false;captureButton.textContent='录制测试击败';captureSlider.max=String(capturedBossFrames.length-1);
  capturePanel.style.display='block';showBossCapture(0);
 }
 requestAnimationFrame(sample);
};
