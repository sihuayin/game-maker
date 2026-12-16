'use strict';
// Isolation-only map-scale theme paint, always below roads and units.
const originalThemeTerrain=drawKingdomThemeTerrain;
drawKingdomThemeTerrain=function(ctx,level){
 originalThemeTerrain(ctx,level);
 const theme=({'campaign-10':'fortress','campaign-12':'canyon','campaign-15':'wall'})[level.id];
 if(!theme)return;
 const regions=theme==='canyon'?[[145,80,175,72],[480,170,200,90],[780,385,185,85],[230,445,190,65]]:
 theme==='fortress'?[[145,105,160,60],[495,210,190,80],[810,380,160,70],[280,470,160,50]]:
 [[145,90,190,62],[500,150,180,60],[790,400,180,70],[240,455,180,55]];
 ctx.save();ctx.fillStyle=({canyon:'#78503b50',fortress:'#3a473750',wall:'#99948a40'})[theme];
 for(const [x,y,rx,ry] of regions){ctx.beginPath();ctx.ellipse(x,y,rx,ry,-.18,0,Math.PI*2);ctx.fill();}
 ctx.restore();
};
