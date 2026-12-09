'use strict';
// Diagnostic-only: observe the actual sprite draw calls and copy the finished
// game canvas in the same synchronous draw() invocation. Never alter state.
const paintCaptureButton=document.createElement('button');
paintCaptureButton.textContent='开始绘制同步采样';
Object.assign(paintCaptureButton.style,{position:'fixed',top:'68px',left:'12px',zIndex:'30',padding:'8px',background:'#d7eee2',color:'#172819',border:'0',borderRadius:'6px'});
document.body.appendChild(paintCaptureButton);
const paintPanel=document.createElement('div');
Object.assign(paintPanel.style,{display:'none',position:'fixed',left:'10px',top:'10px',zIndex:'60',background:'#172819',color:'#fff',padding:'10px',font:'14px sans-serif',maxWidth:'min(90vw,560px)'});
paintPanel.innerHTML='<div>绘制同步采样 · 时间顺序记录姿态变化；连续回放仅覆盖攻击附近的绘制，可能丢弃早期帧</div><canvas width="256" height="256" style="width:min(70vw,512px);height:auto;image-rendering:pixelated;display:block"></canvas><div data-info></div><button data-prev>上一张</button><input data-slider type="range" min="0" value="0"><button data-next>下一张</button><button data-coverage>查看姿态覆盖</button><button data-motion>查看攻击连续画面</button><button data-layer>查看首领刚绘制时</button><button data-play>播放</button><button data-close>关闭</button>';
document.body.appendChild(paintPanel);
const paintView=paintPanel.querySelector('canvas'),paintInfo=paintPanel.querySelector('[data-info]'),paintSlider=paintPanel.querySelector('[data-slider]');
let paintEnabled=false,paintCalls=[],paintFrames=[],paintDropped=0,paintStarted=0,paintLastKey='',paintLastMs=-Infinity,paintCoverage=new Map(),paintCoverageMode=false;
let paintMotion=[],paintMotionDropped=0,paintMotionMode=false,paintMotionUntil=-Infinity,paintPlaying=false,paintPlayToken=0;
let paintPreRoll=[],paintImmediateMode=false;
function copyPaintCrop(x,y){
 const offset=cameraOffset(),crop=Math.min(canvas.width,canvas.height,256*screen.dpr);
 const cx=(offset.x+x*camera.scale)*screen.dpr,cy=(offset.y+y*camera.scale)*screen.dpr;
 const image=document.createElement('canvas');image.width=image.height=256;
 image.getContext('2d').drawImage(canvas,cx-crop/2,cy-crop*.7,crop,crop,0,0,256,256);
 return image;
}
function appendPaintMotion(item){if(paintMotion.length<300)paintMotion.push(item);else paintMotionDropped++;}
function stopPaintPlayback(){paintPlaying=false;paintPlayToken++;paintPanel.querySelector('[data-play]').textContent='播放';}
function paintCurrentSamples(){return paintMotionMode?paintMotion:paintCoverageMode?[...paintCoverage.values()]:paintFrames;}
function showPaintSample(index){
 const samples=paintCurrentSamples();if(!samples.length)return;
 index=Math.max(0,Math.min(samples.length-1,index));paintSlider.value=String(index);
 const item=samples[index];paintView.getContext('2d').drawImage(paintImmediateMode?item.immediate:item.image,0,0);
 paintInfo.textContent=`${paintMotionMode?'攻击附近连续绘制':paintCoverageMode?'姿态覆盖':'时间顺序'} ${index+1}/${samples.length} · ${item.ms}ms · 请求绘制帧 ${item.frame} 朝向=${item.facing} · ${paintMotionMode?`连续样本未保留后续 ${paintMotionDropped}`:`时间样本已丢弃 ${paintDropped}`} 张 · ${paintImmediateMode?'首领刚绘制时（并非最终画面，之前的遮挡仍在）':'最终画面'}（仅供画面诊断）`;
}
paintSlider.oninput=()=>showPaintSample(Number(paintSlider.value));
paintPanel.querySelector('[data-prev]').onclick=()=>showPaintSample(Number(paintSlider.value)-1);
paintPanel.querySelector('[data-next]').onclick=()=>showPaintSample(Number(paintSlider.value)+1);
paintPanel.querySelector('[data-layer]').onclick=()=>{paintImmediateMode=!paintImmediateMode;paintPanel.querySelector('[data-layer]').textContent=paintImmediateMode?'查看最终画面':'查看首领刚绘制时';showPaintSample(Number(paintSlider.value));};
paintPanel.querySelector('[data-coverage]').onclick=()=>{stopPaintPlayback();paintMotionMode=false;paintCoverageMode=!paintCoverageMode;paintPanel.querySelector('[data-coverage]').textContent=paintCoverageMode?'查看时间顺序':'查看姿态覆盖';paintSlider.max=String(paintCurrentSamples().length-1);showPaintSample(0);};
paintPanel.querySelector('[data-motion]').onclick=()=>{stopPaintPlayback();paintMotionMode=!paintMotionMode;paintCoverageMode=false;paintPanel.querySelector('[data-coverage]').textContent='查看姿态覆盖';paintPanel.querySelector('[data-motion]').textContent=paintMotionMode?'查看时间顺序':'查看攻击连续画面';paintSlider.max=String(Math.max(0,paintCurrentSamples().length-1));if(paintCurrentSamples().length)showPaintSample(0);else{paintView.getContext('2d').clearRect(0,0,paintView.width,paintView.height);paintInfo.textContent='没有采到攻击附近的连续画面';}};
paintPanel.querySelector('[data-play]').onclick=()=>{
 if(paintPlaying){stopPaintPlayback();return;}
 const samples=paintCurrentSamples();if(samples.length<2)return;
 let index=Number(paintSlider.value);if(index>=samples.length-1)index=0;
 paintPlaying=true;const token=++paintPlayToken;paintPanel.querySelector('[data-play]').textContent='停止';
 function next(){if(!paintPlaying||token!==paintPlayToken)return;showPaintSample(index);if(index>=samples.length-1){stopPaintPlayback();return;}const delay=Math.max(0,samples[index+1].ms-samples[index].ms);index++;setTimeout(next,delay);}
 next();
};
paintPanel.querySelector('[data-close]').onclick=()=>{stopPaintPlayback();paintPanel.style.display='none';};
paintCaptureButton.onclick=()=>{
 if(!paintEnabled){stopPaintPlayback();paintFrames=[];paintMotion=[];paintPreRoll=[];paintMotionDropped=0;paintMotionMode=false;paintMotionUntil=-Infinity;paintPanel.querySelector('[data-motion]').textContent='查看攻击连续画面';paintCoverage=new Map();paintCoverageMode=false;paintPanel.querySelector('[data-coverage]').textContent='查看姿态覆盖';paintDropped=0;paintLastKey='';paintLastMs=-Infinity;paintStarted=performance.now();paintPanel.style.display='none';paintEnabled=true;paintCaptureButton.textContent='结束绘制同步采样';return;}
 paintEnabled=false;paintCaptureButton.textContent='开始绘制同步采样';
 if(!paintFrames.length){paintCaptureButton.textContent='未采到首领绘制，点击重试';return;}
 paintSlider.max=String(paintFrames.length-1);paintPanel.style.display='block';showPaintSample(0);
};
const originalPaintUnit=drawKingdomUnit;
drawKingdomUnit=function(frame,x,y,facing,size){
 const result=originalPaintUnit.apply(this,arguments);
 if(paintEnabled&&/^animation\/(siegeunique|royalunique)-/.test(frame))paintCalls.push({frame,x,y,facing:facing??1,immediate:copyPaintCrop(x,y)});
 return result;
};
const originalPaintDraw=draw;
draw=function(){
 paintCalls=[];
 const result=originalPaintDraw.apply(this,arguments);
 if(paintEnabled){
  for(const call of paintCalls){
   const ms=Math.round(performance.now()-paintStarted),key=`${call.frame}:${call.facing}`;
   const attack=/-attack-/.test(call.frame),startMotion=attack&&ms>paintMotionUntil;
   if(attack)paintMotionUntil=ms+500;
   const motion=ms<=paintMotionUntil;
   // Preserve every observed pose transition and periodically sample holds;
   // this is not a recording of every browser paint.
   const sample=key!==paintLastKey||ms-paintLastMs>=500;
   const image=copyPaintCrop(call.x,call.y);
   const item={image,immediate:call.immediate,frame:call.frame,facing:call.facing,ms};
   if(startMotion){for(const previous of paintPreRoll)appendPaintMotion(previous);paintPreRoll=[];}
   if(motion)appendPaintMotion(item);
   else{paintPreRoll.push(item);while(paintPreRoll.length>60||paintPreRoll[0]?.ms<ms-500)paintPreRoll.shift();}
   if(sample){paintLastKey=key;paintLastMs=ms;paintFrames.push(item);if(!paintCoverage.has(key))paintCoverage.set(key,item);if(paintFrames.length>300){paintFrames.shift();paintDropped++;}}
  }
 }
 return result;
};
