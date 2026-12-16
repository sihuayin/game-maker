// Canvas-space reward feedback. The battlefield position is only the launch point.
const KINGDOM_LOOT_REVEAL=.58;
const KINGDOM_LOOT_FLIGHT=.42;
const KINGDOM_LOOT_DURATION=1.55;
const KINGDOM_LOOT_POSES=[
 {size:24,bagWidth:8,bagTop:-3,opening:2,unfold:4,draw:2},
 {size:38,bagWidth:12,bagTop:-5,opening:3,unfold:6,draw:4},
 {size:52,bagWidth:10,bagTop:-8,opening:4,unfold:9,draw:7},
 {size:48,bagWidth:11,bagTop:-6,opening:11,unfold:15,draw:10},
 {size:48,bagWidth:10,bagTop:-5,opening:14,unfold:17,draw:4},
 {size:46,bagWidth:10,bagTop:-6,opening:10,unfold:15,draw:5}
];

function drawKingdomLootPose(ctx,type,x,y,size,color,pose){
 ctx.save();ctx.translate(x,y);ctx.scale(size/42,size/42);
 ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#3b261e';ctx.lineWidth=2.3;
 if(type==='gold'){
  const {bagWidth:w,bagTop:top,opening}=pose;
  ctx.beginPath();ctx.moveTo(-5,top);ctx.quadraticCurveTo(-w,1,-w,8);
  ctx.quadraticCurveTo(-w,14,0,14);ctx.quadraticCurveTo(w,14,w,8);
  ctx.quadraticCurveTo(w,1,5,top);ctx.closePath();
  ctx.fillStyle='#ad7038';ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.ellipse(0,top,opening*.55,opening>5?2.7:1.8,0,0,Math.PI*2);
  ctx.fillStyle=opening>5?'#5c371e':'#f3c86d';ctx.fill();ctx.stroke();
  ctx.strokeStyle='#eabb69';ctx.lineWidth=1.7;ctx.beginPath();
  ctx.moveTo(-w*.52,4);ctx.quadraticCurveTo(-w*.8,7,-w*.57,10);ctx.stroke();
  if(opening>5){
   drawKingdomGlyph(ctx,'coin',4,-opening*.93,12,color);
   drawKingdomGlyph(ctx,'coin',-7,2-opening*.72,8,'#ffbf5f');
  }
 }else if(type==='order'){
  const w=pose.unfold,top=-10+Math.round(w*.18);
  ctx.beginPath();ctx.moveTo(-8,-14);ctx.lineTo(-8,12);ctx.stroke();
  ctx.beginPath();ctx.moveTo(-8,-12);ctx.quadraticCurveTo(-4+w*.48,top,-8+w,-13);
  ctx.lineTo(-11+w,-5);ctx.lineTo(-8+w,3);ctx.quadraticCurveTo(-5+w*.45,-1,-8,3);ctx.closePath();
  ctx.fillStyle='#62885a';ctx.fill();ctx.stroke();
  if(w>=9)drawKingdomGlyph(ctx,'rank',-8+w*.44,-5,Math.min(11,w),color);
 }else{
  const tension=pose.draw;
  ctx.beginPath();ctx.moveTo(-10,13);ctx.lineTo(8,-11);ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle='#c6935c';ctx.lineWidth=2.7;ctx.stroke();
  ctx.strokeStyle='#3b261e';ctx.lineWidth=5;ctx.beginPath();
  ctx.moveTo(-15,-7);ctx.quadraticCurveTo(-2,-8,2,-3);
  ctx.quadraticCurveTo(8,2,12,11);ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-15,-7);ctx.lineTo(-tension,tension);ctx.lineTo(12,11);
  ctx.strokeStyle='#fff0cf';ctx.lineWidth=1.4;ctx.stroke();
  drawKingdomGlyph(ctx,'single',pose.draw<5?8:4,pose.draw<5?-9:-4,17,color,-.94);
 }
 ctx.restore();
}

function kingdomLootOrigin(width,height,layout,x,y,protectedAreas=[]){
 const obstacles=[...layout.chrome,...[layout.dialog,layout.gateMarker].filter(Boolean),...protectedAreas];
 let best,leastOverlap=Infinity;
 for(const [dx,dy] of [[0,-36],[0,40],[-58,-36],[58,-36],[0,-110],[0,110],[-140,0],[140,0],[-140,-110],[140,-110]]){
  const cx=Math.max(62,Math.min(width-62,x+dx)),cy=Math.max(32,Math.min(height-55,y+dy));
  const bounds={x:cx-56,y:cy-55,w:112,h:105};
  const overlap=obstacles.reduce((area,item)=>area+kingdomRectOverlap(item,bounds),0);
  if(overlap===0)return {x:cx,y:cy};
  if(overlap<leastOverlap){leastOverlap=overlap;best={x:cx,y:cy};}
 }
 return best;
}

function drawKingdomLootBurst(ctx,x,y,progress,color,radius,count){
 const alpha=Math.max(0,1-progress);
 ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle=color;ctx.strokeStyle=color;
 ctx.beginPath();ctx.arc(x,y,9+radius*progress,0,2*Math.PI);
 ctx.lineWidth=2.4-1.5*progress;ctx.stroke();
 for(let i=0;i<count;i++){
  const angle=i*2*Math.PI/count-.37,d=(12+radius*progress)*(i%2?.77:1);
  const px=x+Math.cos(angle)*d,py=y+Math.sin(angle)*d;
  const size=(i%3?2.2:3.5)*(.6+.4*alpha);
  ctx.beginPath();ctx.moveTo(px-size,py);ctx.lineTo(px,py-size*1.6);
  ctx.lineTo(px+size,py);ctx.lineTo(px,py+size*1.6);ctx.closePath();ctx.fill();
 }
 ctx.restore();
}

function drawKingdomLootReveal(ctx,effect,origin){
 const {elapsed,type,label,color}=effect,{x,y}=origin;
 const progress=elapsed/KINGDOM_LOOT_REVEAL;
 const pose=KINGDOM_LOOT_POSES[Math.min(KINGDOM_LOOT_POSES.length-1,Math.floor(elapsed*16))];
 const rise=Math.sin(Math.min(1,progress*1.35)*Math.PI/2)*10;
 const centerY=y+8-rise;
 drawKingdomLootBurst(ctx,x,centerY,Math.min(1,progress*1.2),color,type==='gold'?35:46,type==='gold'?9:12);
 const radius=pose.size*.45;
 ctx.save();ctx.beginPath();ctx.arc(x,centerY,radius,0,2*Math.PI);
 ctx.fillStyle='#253327f5';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#392a20';ctx.stroke();
 ctx.lineWidth=1.5;ctx.strokeStyle=color;ctx.stroke();ctx.restore();
 drawKingdomLootPose(ctx,type,x,centerY,pose.size,color,pose);
 const labelWidth=type==='gold'?108:86,captionY=y+34;
 drawKingdomBattlePanel(ctx,x-labelWidth/2,captionY-12,labelWidth,24);
 drawKingdomText(ctx,label,x,captionY,15,color,'center',labelWidth-8);
}

function kingdomLootArc(from,to,t){
 return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t-94*t*(1-t)};
}

function kingdomLootTrail(progress,origin,target){
 const travel=progress*progress*(3-2*progress);
 const from={x:origin.x,y:origin.y-2};
 const to={x:target.x+target.w/2,y:target.y+target.h/2};
 return {travel,tail:kingdomLootArc(from,to,Math.max(0,travel-.2)),bend:kingdomLootArc(from,to,Math.max(0,travel-.1)),lead:kingdomLootArc(from,to,travel)};
}
function drawKingdomLootFlight(ctx,effect,origin,target){
 const progress=(effect.elapsed-KINGDOM_LOOT_REVEAL)/KINGDOM_LOOT_FLIGHT;
 const {travel,tail,bend,lead}=kingdomLootTrail(progress,origin,target),color=effect.color;
 ctx.save();ctx.beginPath();ctx.moveTo(tail.x,tail.y);ctx.quadraticCurveTo(bend.x,bend.y,lead.x,lead.y);
 ctx.strokeStyle=color;ctx.lineWidth=7;ctx.globalAlpha=.27;ctx.lineCap='round';ctx.stroke();
 ctx.lineWidth=2;ctx.globalAlpha=.85;ctx.stroke();ctx.restore();
 drawKingdomGlyph(ctx,effect.glyph,lead.x,lead.y,30-13*travel,color);
 if(effect.type==='gold'&&travel>.13){
  drawKingdomGlyph(ctx,'coin',bend.x-5,bend.y+8,13,color);
  drawKingdomGlyph(ctx,'coin',tail.x+4,tail.y-5,9,'#fbbb5f');
 }
}

function drawKingdomLootArrival(ctx,effect,target){
 const progress=(effect.elapsed-KINGDOM_LOOT_REVEAL-KINGDOM_LOOT_FLIGHT)/(KINGDOM_LOOT_DURATION-KINGDOM_LOOT_REVEAL-KINGDOM_LOOT_FLIGHT);
 const {x,y,w,h}=target,spread=1+4*progress;
 ctx.save();ctx.globalAlpha=Math.max(0,1-progress);ctx.strokeStyle=effect.color;ctx.lineWidth=2.5;
 ctx.beginPath();ctx.roundRect(x-spread,y-spread,w+spread*2,h+spread*2,8);ctx.stroke();ctx.restore();
 drawKingdomLootBurst(ctx,x+w/2,y+h/2,progress,effect.color,Math.min(36,w/2),6);
 if(effect.type==='gold'){
  const cx=x+w/2,cy=y+h+12+9*progress;
  ctx.save();ctx.globalAlpha=Math.min(1,(1-progress)*2);
  drawKingdomBattlePanel(ctx,cx-20,cy-9,40,18);
  drawKingdomText(ctx,`+${effect.amount}`,cx,cy,13,effect.color);
  ctx.restore();
 }
}

function kingdomLootMotionPlacements(width,height,layout,effects,offset,scale,protectedAreas=[]){
 const gateConfirm=layout.buttons.find(button=>button.id==='gate-confirm');
 const gate=layout.buttons.find(button=>button.id==='gate');
 return effects.map(effect=>{
  const receipt=layout.resultLoot;
  const target=effect.type==='gold'?kingdomStatusCell(layout.status,1)
   :receipt?.type===effect.type?{x:receipt.x+5,y:receipt.y+2,w:20,h:receipt.h-4}:layout.loot;
  // Keep the launch and the arc above the active buttons. In a trial, route
  // rewards to the left of the gate controls when both are in the bottom row.
  const flightWidth=gateConfirm&&gate&&target&&target.x+target.w<gate.x?gate.x:width;
  const flightHeight=layout.dialog&&layout.overlayButtons.length
   ?Math.min(height,layout.overlayButtons[0].y):gateConfirm&&flightWidth===width?gateConfirm.y:height;
  const origin=kingdomLootOrigin(flightWidth,flightHeight,layout,offset.x+effect.x*scale,offset.y+effect.y*scale,protectedAreas);
  return {effect,origin,target};
 });
}

function kingdomLootMotionBounds({effect,origin,target}){
 if(!target||effect.elapsed<KINGDOM_LOOT_REVEAL)return {x:origin.x-56,y:origin.y-55,w:112,h:105};
 if(effect.elapsed<KINGDOM_LOOT_REVEAL+KINGDOM_LOOT_FLIGHT){
  const progress=(effect.elapsed-KINGDOM_LOOT_REVEAL)/KINGDOM_LOOT_FLIGHT;
  const {tail,bend,lead}=kingdomLootTrail(progress,origin,target);
  const left=Math.min(tail.x,bend.x,lead.x),top=Math.min(tail.y,bend.y,lead.y);
  return {x:left-17,y:top-17,w:Math.max(tail.x,bend.x,lead.x)-left+34,h:Math.max(tail.y,bend.y,lead.y)-top+34};
 }
 return {x:target.x-20,y:target.y-20,w:target.w+40,h:target.h+58};
}

function drawKingdomLootMotion(ctx,width,height,layout,effects,offset,scale,placements=kingdomLootMotionPlacements(width,height,layout,effects,offset,scale),protectedAreas=[]){
 const gateConfirm=layout.buttons.find(button=>button.id==='gate-confirm');
 const gate=layout.buttons.find(button=>button.id==='gate');
 const controls=[...(layout.dialog?layout.overlayButtons:[layout.gateMarker,gate,gateConfirm].filter(Boolean)),...protectedAreas];
 // Protect control pixels even when the reveal or arrival burst extends past its anchor.
 ctx.save();
 for(const area of controls){
  const x=Math.max(0,area.x),y=Math.max(0,area.y),right=Math.min(width,area.x+area.w),bottom=Math.min(height,area.y+area.h),w=right-x,h=bottom-y;
  if(w<=0||h<=0)continue;
  ctx.beginPath();
  ctx.rect(0,0,width,y);
  ctx.rect(0,y,x,h);
  ctx.rect(x+w,y,width-x-w,h);
  ctx.rect(0,y+h,width,height-y-h);
  ctx.clip();
 }
 for(const {effect,origin,target} of placements){
  if(!target||effect.elapsed<KINGDOM_LOOT_REVEAL){
   ctx.save();
   if(!target)ctx.globalAlpha=Math.min(1,(1-effect.elapsed/KINGDOM_LOOT_DURATION)*2.4);
   drawKingdomLootReveal(ctx,{...effect,elapsed:Math.min(effect.elapsed,KINGDOM_LOOT_REVEAL)},origin);
   ctx.restore();
  }else if(effect.elapsed<KINGDOM_LOOT_REVEAL+KINGDOM_LOOT_FLIGHT)drawKingdomLootFlight(ctx,effect,origin,target);
  else drawKingdomLootArrival(ctx,effect,target);
 }
 ctx.restore();
}
