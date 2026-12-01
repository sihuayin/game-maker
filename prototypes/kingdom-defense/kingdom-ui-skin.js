// Shared visual vocabulary for in-game controls: framed wood, warm metal and ink.
const KINGDOM_UI={ink:'#30241a',cream:'#fff0bf',gold:'#f8d36f',muted:'#b6bd9a',wood:'#4d3925',bronze:'#c99343',green:'#405b31',paper:'#ebd5a2',danger:'#f5a58c',signal:'#e1f5b4'};
function drawKingdomNineSlice(ctx,image,x,y,w,h){
 const sw=image?.naturalWidth||image?.width,sh=image?.naturalHeight||image?.height;
 if(!image||!sw||!sh)return false;
 const sx=Math.floor(sw*.22),sy=Math.floor(sh*.22);
 const dx=Math.min(w*.25,Math.max(5,sx*h/sh)),dy=Math.min(h*.25,Math.max(5,sy*w/sw));
 const srcX=[0,sx,sw-sx,sw],srcY=[0,sy,sh-sy,sh],dstX=[x,x+dx,x+w-dx,x+w],dstY=[y,y+dy,y+h-dy,y+h];
 for(let row=0;row<3;row++)for(let col=0;col<3;col++){
  const sourceW=srcX[col+1]-srcX[col],sourceH=srcY[row+1]-srcY[row],destW=dstX[col+1]-dstX[col],destH=dstY[row+1]-dstY[row];
  if(sourceW>0&&sourceH>0&&destW>0&&destH>0)ctx.drawImage(image,srcX[col],srcY[row],sourceW,sourceH,dstX[col],dstY[row],destW,destH);
 }
 return true;
}
function drawKingdomPanel(ctx,images,kind,x,y,w,h,disabled=false){
 const key=kind==='button'?'ui-frame':kind==='result'?'ui-parchment':'ui-plaque';
 ctx.save();if(disabled)ctx.globalAlpha=.55;
 if(!drawKingdomNineSlice(ctx,images[key],x,y,w,h)){
  ctx.beginPath();ctx.roundRect(x,y,w,h,6);ctx.fillStyle='#332416';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#ad813c';ctx.stroke();
  ctx.beginPath();ctx.roundRect(x+3,y+3,w-6,h-6,4);ctx.fillStyle=kind==='result'?'#e4cb91':'#3b4b2b';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#dfbd6d';ctx.stroke();
 }
 ctx.restore();
}
function drawKingdomBattlePanel(ctx,x,y,w,h,disabled=false,important=false,pressed=false,danger=false,signal=false){
 ctx.save();
 ctx.beginPath();ctx.roundRect(x+1,y+2,w-1,h-1,7);
 ctx.fillStyle='#12251cc9';ctx.fill();
 ctx.beginPath();ctx.roundRect(x+1,y+1,w-2,h-3,7);
 ctx.fillStyle=disabled?'#353c2ded':signal?(pressed?'#3d512c':'#455e30'):danger?(pressed?'#6b3830':'#462d28'):pressed?'#493826':important?'#704e2a':'#263b2ef5';ctx.fill();
 ctx.strokeStyle=disabled?'#74794e':signal?KINGDOM_UI.signal:danger?'#bc806a':pressed||important?'#e2b870':'#95835a';ctx.lineWidth=pressed||signal?2:1.2;ctx.stroke();
 ctx.beginPath();ctx.moveTo(x+9,y+3);ctx.lineTo(x+w-9,y+3);
 ctx.strokeStyle=signal?'#e1f5b480':important?'#e7b97080':'#b9a36a45';ctx.lineWidth=1;ctx.stroke();
 ctx.restore();
}
function drawKingdomDialog(ctx,images,{x,y,w,h}){
 drawKingdomPanel(ctx,images,'result',x,y,w,h);
 ctx.save();
 ctx.beginPath();ctx.roundRect(x+16,y+16,w-32,h-32,8);
 const paper=ctx.createLinearGradient?.(0,y+16,0,y+h-16);
 paper?.addColorStop(0,'#f4dfa9');paper?.addColorStop(1,KINGDOM_UI.paper);
 ctx.fillStyle=paper??KINGDOM_UI.paper;ctx.fill();
 ctx.strokeStyle='#855b36';ctx.lineWidth=1;ctx.stroke();
 ctx.restore();
}
function drawKingdomHeading(ctx,value,x,y,maxWidth){
 ctx.save();ctx.font='700 24px "Songti SC",STSong,"PingFang SC",serif';
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=KINGDOM_UI.ink;
 ctx.fillText(value,x,y,maxWidth);ctx.restore();
}
function drawKingdomText(ctx,value,x,y,size=14,color=KINGDOM_UI.cream,align='center',maxWidth){
 ctx.save();ctx.font=`800 ${size}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle=color===KINGDOM_UI.ink?'#f4dfac':'#302318';
 const str=String(value);if(maxWidth!==undefined){ctx.strokeText(str,x,y,maxWidth);ctx.fillStyle=color;ctx.fillText(str,x,y,maxWidth);}else{ctx.strokeText(str,x,y);ctx.fillStyle=color;ctx.fillText(str,x,y);}ctx.restore();
}
// Icons are drawn as game pictograms, independent of emoji fonts on mobile devices.
function drawKingdomGlyph(ctx,id,x,y,size,color=KINGDOM_UI.cream,angle=0){
 ctx.save();ctx.translate(x,y);ctx.scale(size/24,size/24);ctx.lineWidth=2.5;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#302318';ctx.fillStyle=color;
 if(angle)ctx.rotate(angle);
 const path=()=>ctx.beginPath(),fill=()=>{ctx.stroke();ctx.fill();};
 if(id==='pause'){path();ctx.roundRect(-7,-9,5,18,1);fill();path();ctx.roundRect(2,-9,5,18,1);fill();}
 else if(id==='play'){path();ctx.moveTo(-6,-9);ctx.lineTo(9,0);ctx.lineTo(-6,9);ctx.closePath();fill();}
 else if(id==='sound'||id==='mute'){path();ctx.moveTo(-9,-4);ctx.lineTo(-5,-4);ctx.lineTo(1,-9);ctx.lineTo(1,9);ctx.lineTo(-5,4);ctx.lineTo(-9,4);ctx.closePath();fill();path();ctx.strokeStyle=color;if(id==='mute'){ctx.moveTo(5,-6);ctx.lineTo(11,6);ctx.moveTo(11,-6);ctx.lineTo(5,6);}else{ctx.arc(2,0,7,-.75,.75);}ctx.stroke();}
 else if(id==='zoom'){
  ctx.strokeStyle=color;path();ctx.arc(-2,-2,7,0,Math.PI*2);ctx.stroke();
  path();ctx.moveTo(3,3);ctx.lineTo(9,9);ctx.moveTo(-5,-2);ctx.lineTo(1,-2);ctx.moveTo(-2,-5);ctx.lineTo(-2,1);ctx.stroke();
 }
 else if(id==='overview'){
  ctx.strokeStyle=color;
  path();
  for(const x of [-1,1])for(const y of [-1,1]){
   ctx.moveTo(x*4,y*9);ctx.lineTo(x*9,y*9);ctx.lineTo(x*9,y*4);
  }
  ctx.stroke();
 }
 else if(id==='timer'){
  ctx.strokeStyle=color;path();ctx.arc(0,0,8,0,Math.PI*2);ctx.stroke();
  path();ctx.moveTo(0,-4);ctx.lineTo(0,0);ctx.lineTo(3,2);ctx.stroke();
 }
 else if(id==='fan'){
  path();ctx.moveTo(-7,9);ctx.lineTo(-2,-9);ctx.quadraticCurveTo(7,-8,10,1);ctx.closePath();fill();
 }
 else if(id==='heart'){path();ctx.moveTo(0,9);ctx.bezierCurveTo(-18,-1,-9,-13,0,-7);ctx.bezierCurveTo(9,-13,18,-1,0,9);ctx.closePath();fill();}
 else if(id==='coin'){path();ctx.arc(0,0,9,0,Math.PI*2);fill();ctx.strokeStyle='#8f5b20';path();ctx.arc(0,0,5,0,Math.PI*2);ctx.stroke();}
 else if(id==='wave'){
  for(const tilt of [-.66,.66]){
   ctx.save();ctx.rotate(tilt);
   path();ctx.moveTo(0,-11);ctx.lineTo(2.5,-7);ctx.lineTo(2.5,3);ctx.lineTo(5,3);ctx.lineTo(5,5);
   ctx.lineTo(1.5,5);ctx.lineTo(1.5,10);ctx.lineTo(-1.5,10);ctx.lineTo(-1.5,5);ctx.lineTo(-5,5);
   ctx.lineTo(-5,3);ctx.lineTo(-2.5,3);ctx.lineTo(-2.5,-7);ctx.closePath();fill();
   ctx.restore();
  }
 }
 else if(id==='rally'){path();ctx.moveTo(-6,10);ctx.lineTo(-6,-10);ctx.lineTo(8,-7);ctx.lineTo(3,-1);ctx.lineTo(-6,-2);ctx.closePath();fill();}
 else if(id==='siege-chief'){
  path();ctx.moveTo(-10,-8);ctx.lineTo(10,-8);ctx.lineTo(10,3);ctx.lineTo(0,10);ctx.lineTo(-10,3);ctx.closePath();fill();
  ctx.strokeStyle='#302318';path();ctx.moveTo(-6,-3);ctx.lineTo(6,-3);ctx.moveTo(-4,1);ctx.lineTo(4,1);ctx.stroke();
 }
 else if(id==='royal-chief'){
  path();ctx.moveTo(-10,-7);ctx.lineTo(-5,-3);ctx.lineTo(0,-10);ctx.lineTo(5,-3);ctx.lineTo(10,-7);ctx.lineTo(8,7);ctx.lineTo(-8,7);ctx.closePath();fill();
  ctx.strokeStyle='#302318';path();ctx.moveTo(-6,3);ctx.lineTo(6,3);ctx.stroke();
 }
 else if(id==='lock'){
  path();ctx.moveTo(-5,-2);ctx.lineTo(-5,-5);ctx.quadraticCurveTo(-5,-10,0,-10);
  ctx.quadraticCurveTo(5,-10,5,-5);ctx.lineTo(5,-2);ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke();ctx.strokeStyle='#302318';
  path();ctx.roundRect(-8,-2,16,12,2);fill();
  path();ctx.arc(0,4,1.6,0,Math.PI*2);ctx.fillStyle='#302318';ctx.fill();
 }
 else if(id==='chevron'||id==='turn'){
  path();ctx.moveTo(-7,-6);ctx.lineTo(0,-6);ctx.lineTo(8,0);ctx.lineTo(0,6);ctx.lineTo(-7,6);ctx.lineTo(1,0);ctx.closePath();fill();
 }
 else if(id==='route-fork'){
  path();ctx.moveTo(-5,0);ctx.lineTo(2,-6);ctx.lineTo(10,-6);
  ctx.moveTo(7,-9);ctx.lineTo(10,-6);ctx.lineTo(7,-3);
  ctx.strokeStyle=KINGDOM_UI.cream;ctx.lineWidth=2;ctx.stroke();
  path();ctx.moveTo(-10,0);ctx.lineTo(-5,0);ctx.lineTo(2,6);ctx.lineTo(10,6);
  ctx.moveTo(6,2);ctx.lineTo(10,6);ctx.lineTo(6,10);
  ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
 }
 else if(id==='check'){path();ctx.moveTo(-8,0);ctx.lineTo(-2,6);ctx.lineTo(8,-6);ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=3.5;ctx.stroke();}
 else if(id==='rank'){path();ctx.moveTo(0,-10);ctx.lineTo(8,0);ctx.lineTo(0,10);ctx.lineTo(-8,0);ctx.closePath();fill();}
 else if(id==='single'||id==='pierce'){
  path();ctx.moveTo(-9,-3);ctx.lineTo(1,-3);ctx.lineTo(1,-8);ctx.lineTo(10,0);ctx.lineTo(1,8);ctx.lineTo(1,3);ctx.lineTo(-9,3);ctx.closePath();fill();
  if(id==='pierce'){ctx.strokeStyle=color;path();ctx.moveTo(-6,-8);ctx.lineTo(-5,-5);ctx.moveTo(-6,8);ctx.lineTo(-5,5);ctx.stroke();}
 }
 else if(id==='blast'){
  path();for(let i=0;i<12;i++){const a=i*Math.PI/6,r=i%2?4:10;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.closePath();fill();
 }
 else if(id==='frost'){
  for(let i=0;i<3;i++){const a=i*Math.PI/3,x=Math.cos(a)*9,y=Math.sin(a)*9;path();ctx.moveTo(-x,-y);ctx.lineTo(x,y);ctx.lineWidth=5;ctx.stroke();ctx.save();ctx.lineWidth=2.4;ctx.strokeStyle=color;ctx.stroke();ctx.restore();}
 }
 else if(id==='fire'){
  path();ctx.moveTo(0,11);ctx.quadraticCurveTo(-13,7,-7,-3);ctx.lineTo(-3,0);ctx.quadraticCurveTo(3,-4,0,-11);ctx.quadraticCurveTo(14,-5,9,6);ctx.quadraticCurveTo(5,11,0,11);ctx.closePath();fill();
 }
 else if(id==='upgrade'){path();ctx.moveTo(0,-10);ctx.lineTo(9,-1);ctx.lineTo(4,-1);ctx.lineTo(4,9);ctx.lineTo(-4,9);ctx.lineTo(-4,-1);ctx.lineTo(-9,-1);ctx.closePath();fill();}
 else if(id==='tower-details'){
  path();ctx.roundRect(-8,-10,16,20,3);fill();
  ctx.strokeStyle=KINGDOM_UI.ink;path();ctx.moveTo(-4,-3);ctx.lineTo(4,-3);ctx.moveTo(-4,2);ctx.lineTo(4,2);ctx.moveTo(-4,6);ctx.lineTo(1,6);ctx.stroke();
 }
 else if(id==='remove'){
  ctx.rotate(.55);
  path();ctx.roundRect(-2.5,-3,5,13,1.5);fill();
  path();ctx.roundRect(-9,-9,18,7,1.5);fill();
 }
 else if(id==='close-selection'){
  path();ctx.moveTo(-7,-7);ctx.lineTo(7,7);ctx.moveTo(7,-7);ctx.lineTo(-7,7);
  ctx.lineWidth=6;ctx.stroke();ctx.lineWidth=3.5;ctx.strokeStyle=color;ctx.stroke();
 }
 else if(id==='scout'){
  path();ctx.moveTo(-11,3);ctx.lineTo(-7,-7);ctx.lineTo(-3,-7);ctx.lineTo(-1,0);
  ctx.lineTo(1,0);ctx.lineTo(3,-7);ctx.lineTo(7,-7);ctx.lineTo(11,3);ctx.lineTo(7,7);ctx.lineTo(-7,7);ctx.closePath();fill();
  for(const dx of [-6,6]){path();ctx.arc(dx,3,4,0,Math.PI*2);ctx.fillStyle='#324c47';ctx.fill();ctx.stroke();}
 }
 ctx.restore();
}
