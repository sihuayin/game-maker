'use strict';
// Preview-only paired snapshot. Both variants are drawn in the same draw call,
// against the same already-painted background and without stepping the game.
const pairedButton=document.createElement('button');
pairedButton.textContent='预约同帧收势对照';
Object.assign(pairedButton.style,{position:'fixed',top:'110px',left:'150px',zIndex:'20',padding:'8px',background:'#e4d0ff',color:'#26142c',border:'0',borderRadius:'6px'});
document.body.appendChild(pairedButton);
const pairedPanel=document.createElement('div');
Object.assign(pairedPanel.style,{display:'none',position:'fixed',inset:'10px auto auto 10px',zIndex:'80',background:'#172819',color:'white',padding:'10px',font:'14px sans-serif'});
pairedPanel.innerHTML='<div>同一战斗绘制：左原版 / 右候选 · 首领绘制后立即截取，后续遮挡与特效尚未绘制</div><canvas width="512" height="256" style="display:block;width:min(90vw,1024px);height:auto"></canvas><div data-paired-info></div><button data-paired-close>关闭对照</button>';
document.body.appendChild(pairedPanel);
let pairedArmed=false;
pairedButton.onclick=()=>{pairedArmed=!pairedArmed;if(pairedArmed){recoveryStudyEnabled=false;recoveryStudyButton.textContent='统帅收势：原版';}pairedButton.textContent=pairedArmed?'等待统帅第四攻击帧':'预约同帧收势对照';};
pairedPanel.querySelector('[data-paired-close]').onclick=()=>{pairedPanel.style.display='none';};
const sequenceButton=document.createElement('button');
sequenceButton.textContent='预约同帧连续对照';
Object.assign(sequenceButton.style,{position:'fixed',top:'150px',left:'150px',zIndex:'20',padding:'8px',background:'#e4d0ff',color:'#26142c',border:'0',borderRadius:'6px'});
document.body.appendChild(sequenceButton);
const sequencePanel=document.createElement('div');
Object.assign(sequencePanel.style,{display:'none',position:'fixed',inset:'10px auto auto 10px',zIndex:'81',background:'#172819',color:'white',padding:'10px',font:'14px sans-serif'});
sequencePanel.innerHTML='<div>同帧连续对照 · 左原版 / 右候选 · 首领绘制后、后续遮挡前</div><canvas width="512" height="256" style="display:block;width:min(90vw,1024px);height:auto"></canvas><div data-sequence-info></div><button data-sequence-prev>上一帧</button><input data-sequence-slider type="range" min="0" value="0"><button data-sequence-next>下一帧</button><button data-sequence-play>播放</button><button data-sequence-close>关闭</button>';
document.body.appendChild(sequencePanel);
let sequenceArmed=false,sequenceStarted=false,sequenceFinishedAttack=false,sequenceSamples=[],sequenceLastAttack=0,sequenceDropped=0,sequenceToken=0;
const sequenceCliMode=typeof location!=='undefined'&&['cli-v2-tall','formal-pivot'].includes(new URLSearchParams(location.search).get('royalRecovery'));
const sequenceFormalImage=sequenceCliMode?new Image():null;
if(sequenceFormalImage)sequenceFormalImage.src=sequenceCliMode&&new URLSearchParams(location.search).get('royalRecovery')==='formal-pivot'?'/prototypes/kingdom-defense/evidence/royal-attack-4-before-pivot-2026-12-05.png':'/prototypes/kingdom-defense/assets/animation/royalunique-attack-4.png';
function sequenceShow(index){
 if(!sequenceSamples.length)return;
 index=Math.max(0,Math.min(sequenceSamples.length-1,index));
 sequencePanel.querySelector('[data-sequence-slider]').value=String(index);
 const item=sequenceSamples[index];sequencePanel.querySelector('canvas').getContext('2d').drawImage(item.image,0,0);
 sequencePanel.querySelector('[data-sequence-info]').textContent=`${index+1}/${sequenceSamples.length} · ${item.ms}ms · ${item.frame} · 朝向 ${item.facing} · 未保存后续 ${sequenceDropped} 帧；中间画面，${sequenceCliMode?'正式帧为反事实':'候选为反事实'}`;
}
sequencePanel.querySelector('[data-sequence-slider]').oninput=e=>sequenceShow(Number(e.target.value));
sequencePanel.querySelector('[data-sequence-prev]').onclick=()=>sequenceShow(Number(sequencePanel.querySelector('[data-sequence-slider]').value)-1);
sequencePanel.querySelector('[data-sequence-next]').onclick=()=>sequenceShow(Number(sequencePanel.querySelector('[data-sequence-slider]').value)+1);
sequencePanel.querySelector('[data-sequence-close]').onclick=()=>{sequenceToken++;sequencePanel.style.display='none';};
sequencePanel.querySelector('[data-sequence-play]').onclick=()=>{
 const token=++sequenceToken;let i=0;
 function next(){if(token!==sequenceToken||i>=sequenceSamples.length)return;sequenceShow(i);const delay=i+1<sequenceSamples.length?Math.max(0,sequenceSamples[i+1].ms-sequenceSamples[i].ms):0;i++;if(i<sequenceSamples.length)setTimeout(next,delay);}
 next();
};
sequenceButton.onclick=()=>{
 if(sequenceArmed){sequenceArmed=false;sequenceButton.textContent='预约同帧连续对照';return;}
 if(sequenceCliMode&&(!sequenceFormalImage.complete||!sequenceFormalImage.naturalWidth)){sequenceButton.textContent='正式帧尚未加载，点击重试';return;}
 recoveryStudyEnabled=false;recoveryStudyButton.textContent='统帅收势：原版';sequenceArmed=true;sequenceStarted=false;sequenceFinishedAttack=false;sequenceSamples=[];sequenceDropped=0;sequenceToken++;sequencePanel.style.display='none';sequenceButton.textContent='等待统帅首次攻击（点击取消）';
};
function pairedFullCopy(){const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;c.getContext('2d').drawImage(canvas,0,0);return c;}
function pairedRestore(image){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0);ctx.restore();}
const pairedPreviousDraw=drawKingdomUnit;
drawKingdomUnit=function(frame,x,y,facing,size){
 if(sequenceArmed&&!recoveryStudyEnabled&&/^animation\/royalunique-/.test(frame)){
  const attack=/^animation\/royalunique-attack-/.test(frame),now=performance.now();
  if(attack&&!sequenceStarted){sequenceStarted=true;sequenceLastAttack=now;}
  if(sequenceStarted){
   if(attack&&!sequenceFinishedAttack)sequenceLastAttack=now;
   if(!attack)sequenceFinishedAttack=true;
   const before=pairedFullCopy();let original;
   try{
    const result=pairedPreviousDraw.apply(this,arguments);original=pairedFullCopy();pairedRestore(before);
    const alternateFrame=frame==='animation/royalunique-attack-4'&&!sequenceCliMode?'animation/royalunique-attack-2':frame;
    const key='animation/royalunique-attack-4',current=sequenceCliMode?images[key]:null;
    try{
     if(sequenceCliMode&&frame===key)images[key]=sequenceFormalImage;
     originalPaintUnit.call(this,alternateFrame,x,y,facing,size);
    }finally{if(sequenceCliMode)images[key]=current;}
    const alternate=pairedFullCopy(),offset=cameraOffset(),crop=Math.min(canvas.width,canvas.height,256*screen.dpr);
    const cx=(offset.x+x*camera.scale)*screen.dpr,cy=(offset.y+y*camera.scale)*screen.dpr;
    const image=document.createElement('canvas');image.width=512;image.height=256;
    const ordered=sequenceCliMode?[alternate,original]:[original,alternate];
    for(const [i,source] of ordered.entries())image.getContext('2d').drawImage(source,cx-crop/2,cy-crop*.7,crop,crop,i*256,0,256,256);
    if(sequenceSamples.length<120)sequenceSamples.push({image,ms:Math.round(now),frame,facing});else sequenceDropped++;
    if(sequenceFinishedAttack&&now-sequenceLastAttack>=500){sequenceArmed=false;sequenceButton.textContent='预约同帧连续对照';sequencePanel.querySelector('[data-sequence-slider]').max=String(sequenceSamples.length-1);sequencePanel.style.display='block';sequenceShow(0);}
    return result;
   }finally{if(original)pairedRestore(original);}
  }
 }
 if(!pairedArmed||recoveryStudyEnabled||frame!=='animation/royalunique-attack-4')return pairedPreviousDraw.apply(this,arguments);
 pairedArmed=false;pairedButton.textContent='预约同帧收势对照';
 const before=pairedFullCopy(),enabled=recoveryStudyEnabled;
 // The game canvas is restored even if rendering the diagnostic candidate fails.
 let original;
 try{
  recoveryStudyEnabled=false;
  const result=pairedPreviousDraw.apply(this,arguments);
  original=pairedFullCopy();pairedRestore(before);
  // Bypass capture wrappers for the alternate draw so it is never reported as
  // another game draw. This calls the same production unit renderer.
  originalPaintUnit.call(this,'animation/royalunique-attack-2',x,y,facing,size);
  const alternate=pairedFullCopy();
  const offset=cameraOffset(),crop=Math.min(canvas.width,canvas.height,256*screen.dpr);
  const cx=(offset.x+x*camera.scale)*screen.dpr,cy=(offset.y+y*camera.scale)*screen.dpr;
  const view=pairedPanel.querySelector('canvas').getContext('2d');
  for(const [i,image] of [original,alternate].entries())view.drawImage(image,cx-crop/2,cy-crop*.7,crop,crop,i*256,0,256,256);
  pairedPanel.querySelector('[data-paired-info]').textContent=`同一姿态与坐标 · 朝向 ${facing} · 原版 attack-4 / 候选 attack-2；仅绘制中间画面`;
  pairedPanel.style.display='block';
  return result;
 }finally{
  recoveryStudyEnabled=enabled;
  if(original)pairedRestore(original);
 }
};
