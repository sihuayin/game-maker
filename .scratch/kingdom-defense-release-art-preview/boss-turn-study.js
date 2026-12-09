'use strict';
// Isolated experiment: no combat state is changed; disabled by default.
const bossTurnButton=document.createElement('button');
bossTurnButton.textContent='首领转向：原版';
Object.assign(bossTurnButton.style,{position:'fixed',top:'192px',left:'150px',zIndex:'20',padding:'8px',background:'#e4d0ff',color:'#26142c',border:'0',borderRadius:'6px'});
document.body.appendChild(bossTurnButton);
const bossTurnImages={};
for(const role of ['royal','siege']){
 const image=new Image();image.src=`/.scratch/kingdom-defense-boss-review/turn-candidates-2026-12-06/${role}-v2-candidate.png`;bossTurnImages[`${role}unique`]=image;
}
let bossTurnEnabled=false,bossTurnState=new Map(),bossTurnGame=null;
bossTurnButton.onclick=()=>{bossTurnEnabled=!bossTurnEnabled;bossTurnState=new Map();bossTurnGame=game;bossTurnButton.textContent=bossTurnEnabled?'首领转向：候选':'首领转向：原版';};
const bossTurnOriginal=drawKingdomUnit;
drawKingdomUnit=function(frame,x,y,facing,size){
 const role=/^animation\/(royalunique|siegeunique)-(?!death)/.exec(frame)?.[1];
 if(!bossTurnEnabled||!role)return bossTurnOriginal.apply(this,arguments);
 if(bossTurnGame!==game){bossTurnState=new Map();bossTurnGame=game;}
 const now=performance.now(),direction=facing??1,previous=bossTurnState.get(role);
 let remaining=previous?.remaining??0;
 if(previous){
  if(!game?.paused)remaining=Math.max(0,remaining-Math.max(0,now-previous.now));
  if(direction!==previous.direction)remaining=110;
 }
 bossTurnState.set(role,{direction,remaining,now});
 const candidate=bossTurnImages[role];
 if(!(remaining>0&&candidate.complete&&candidate.naturalWidth>0))return bossTurnOriginal.apply(this,arguments);
 const old=images[frame];images[frame]=candidate;
 try{return bossTurnOriginal.apply(this,arguments);}finally{if(old===undefined)delete images[frame];else images[frame]=old;}
};
