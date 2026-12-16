'use strict';
// Disposable visual experiment: the fourth attack pose is the existing
// windup pose. All combat state, timing and damage remain unchanged.
const recoveryStudyButton=document.createElement('button');
recoveryStudyButton.textContent='统帅收势：原版';
Object.assign(recoveryStudyButton.style,{position:'fixed',top:'70px',left:'150px',zIndex:'20',padding:'8px',background:'#e4d0ff',color:'#26142c',border:'0',borderRadius:'6px'});
document.body.appendChild(recoveryStudyButton);
let recoveryStudyEnabled=false;
recoveryStudyButton.onclick=()=>{
 recoveryStudyEnabled=!recoveryStudyEnabled;
 recoveryStudyButton.textContent=recoveryStudyEnabled?'统帅收势：候选斜举':'统帅收势：原版';
};
const recoveryStudyDraw=drawKingdomUnit;
drawKingdomUnit=function(frame,x,y,facing,size){
 const displayed=recoveryStudyEnabled&&frame==='animation/royalunique-attack-4'?'animation/royalunique-attack-2':frame;
 return recoveryStudyDraw.call(this,displayed,x,y,facing,size);
};
