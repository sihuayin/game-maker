// Static decoration does not affect routes, build slots, targeting or collisions.
function kingdomSceneDetails(level){
 let seed=level.theme==='valley'?19437:9367;
 const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const paths=level.paths?Object.values(level.paths):[level.path];
 const roadDistance=(x,y)=>Math.min(...paths.map(path=>distanceToPath(x,y,path)));
 const clutter=[],ground=[];
 const castle=level.path.at(-1);
 const pass=!!level.battleArt;
 const theme=({'campaign-10':'fortress','campaign-12':'canyon','campaign-15':'wall'})[level.id];
 // Later battlefields reuse existing assets, but should not look like villages.
 const rugged=!!theme;
 const groups=[
  {asset:'water-pond',count:pass||rugged?0:1,size:140,road:112,slot:110,spacing:125},
  {asset:'cottage',count:rugged?0:pass?2:4,size:84,road:pass?135:95,slot:95,spacing:86},
  {asset:'haystacks',count:rugged?0:pass?1:4,size:47,road:66,slot:65,spacing:52},
  {asset:'tree',count:rugged?10:pass?16:25,size:68,road:pass?88:70,slot:72,spacing:53},
  {asset:'bush-cluster',count:rugged?10:pass?15:24,size:38,road:54,slot:52,spacing:35},
  {asset:'rock-cluster',count:rugged?20:pass?11:15,size:rugged?39:28,road:rugged?58:47,slot:rugged?58:48,spacing:rugged?38:28}
 ];
 for(const group of groups){
  let placed=0;
  for(let attempt=0;attempt<1600&&placed<group.count;attempt++){
   const x=20+random()*960,y=28+random()*494,size=group.size*(.85+random()*.3);
   if(pass&&x>275&&x<474&&y>125&&y<310)continue;
   if(roadDistance(x,y)<group.road||level.slots.some(([sx,sy])=>Math.hypot(x-sx,y-sy)<group.slot)||Math.hypot(x-930,y-castle[1])<140||clutter.some(p=>Math.hypot(x-p.x,y-p.y)<Math.max(group.spacing,p.spacing)*.8))continue;
   const height=size*(group.asset==='tree'?1.18:1),bottom=y+size*.3,top=bottom-height;
   // Include the outermost road stroke (88 world units wide).
   const roadOuterRadius=44;
   if(rugged&&roadDistance(x,y)<roadOuterRadius+Math.hypot(size/2,Math.max(y-top,bottom-y)))continue;
   if(level.slots.some(([sx,sy])=>x-size/2<sx+44&&x+size/2>sx-44&&top<sy+13&&bottom>sy-83))continue;
   if((level.scenery??[]).some(prop=>x-size/2<prop.x+prop.width/2&&x+size/2>prop.x-prop.width/2&&top<prop.y+prop.height/2&&bottom>prop.y-prop.height/2))continue;
   clutter.push({asset:group.asset,x,y,size,spacing:group.spacing});placed++;
  }
 }
 // Tiny ground marks soften the road edges without changing route geometry.
 for(let i=0;i<320;i++){
  const x=random()*1000,y=random()*550,d=roadDistance(x,y);
  if(d<28||d>96||level.slots.some(([sx,sy])=>Math.hypot(x-sx,y-sy)<35))continue;
  ground.push({x,y,size:1.3+random()*2.5,kind:d<45?'pebble':'grass'});
 }
 if(theme)for(let i=0;i<90;i++){
  const x=200+random()*550,y=130+random()*240,size=4+random()*3;
  if(roadDistance(x,y)<44+size*1.5||level.slots.some(([sx,sy])=>Math.hypot(x-sx,y-sy)<55+size*1.5))continue;
  ground.push({x,y,size,kind:theme});
 }
 const padClearance=level.slots.map(([x,y])=>Math.max(0,roadDistance(x,y+4)-63));
 return {clutter:clutter.sort((a,b)=>a.y-b.y),ground,padClearance};
}
function drawKingdomGroundDetails(ctx,details,bounds){
 for(const mark of details.ground){
  if(bounds&&(mark.x<bounds.left-8||mark.x>bounds.right+8||mark.y<bounds.top-8||mark.y>bounds.bottom+8))continue;
  if(['fortress','canyon','wall'].includes(mark.kind)){
   const s=mark.size;
   ctx.fillStyle=({fortress:'#797869c9',canyon:'#9b8060c9',wall:'#89877ac9'})[mark.kind];
   ctx.beginPath();ctx.moveTo(mark.x-1.5*s,mark.y);ctx.lineTo(mark.x-.8*s,mark.y-.65*s);
   ctx.lineTo(mark.x+s,mark.y-.55*s);ctx.lineTo(mark.x+1.5*s,mark.y+.2*s);
   ctx.lineTo(mark.x+.6*s,mark.y+.65*s);ctx.lineTo(mark.x-s,mark.y+.5*s);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#343d3080';ctx.lineWidth=1;
   ctx.beginPath();ctx.moveTo(mark.x-.3*s,mark.y-.55*s);ctx.lineTo(mark.x+.1*s,mark.y);
   ctx.lineTo(mark.x-.2*s,mark.y+.5*s);ctx.stroke();
   continue;
  }
  ctx.fillStyle=mark.kind==='pebble'?'#957746ac':'#42652ab0';
  ctx.beginPath();ctx.ellipse(mark.x,mark.y,mark.size*1.5,mark.size*.65,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=mark.kind==='pebble'?'#edcc8ea0':'#a8b14cbd';
  ctx.beginPath();ctx.ellipse(mark.x-.7,mark.y-.8,mark.size,mark.size*.35,0,0,Math.PI*2);ctx.fill();
 }
}

// Keep the top of the foundation at the building's ground anchor (y + 5).
function drawKingdomFoundation(ctx,x,y,selected,occupied,viewScale=0,clearance=0){
 ctx.save();
 ctx.translate(x,y);
 if(viewScale&&!occupied){
  // Keep the painted stage at the same anchor as its touch target.
  const stretch=(pixels,world)=>Math.max(1,Math.min(2.1,pixels/(world*viewScale)));
  const sx=stretch(42,56),sy=stretch(23,25),growth=Math.hypot(28*(sx-1),13*(sy-1));
  const room=growth>0?Math.min(1,clearance/growth):1;
  ctx.save();ctx.translate(0,4);ctx.scale(1+(sx-1)*room,1+(sy-1)*room);ctx.translate(0,-4);
 }
 ctx.fillStyle='#2b352581';
 ctx.beginPath();ctx.ellipse(1,13,29,8,0,0,Math.PI*2);ctx.fill();
 const vertices=[[-28,5],[-22,-3],[-10,-8],[11,-8],[24,-2],[28,7],[20,14],[7,17],[-12,16],[-23,12]];
 const drawOutline=offset=>{
  ctx.beginPath();
  vertices.forEach(([px,py],i)=>i?ctx.lineTo(px,py+offset):ctx.moveTo(px,py+offset));
  ctx.closePath();
 };
 ctx.lineJoin='round';
 ctx.lineWidth=2;
 ctx.strokeStyle='#34362c';
 ctx.fillStyle='#56594a';
 drawOutline(3);ctx.fill();ctx.stroke();
 ctx.fillStyle=selected?'#bc9f63':occupied?'#98957b':'#b1a17b';
 drawOutline(0);ctx.fill();ctx.stroke();
 ctx.beginPath();
 ctx.ellipse(0,4,20,7,0,0,Math.PI*2);
 ctx.fillStyle=occupied?'#777862':'#615f49';ctx.fill();
 ctx.strokeStyle=selected?'#f4d587':'#c3b797';ctx.lineWidth=1.5;
 ctx.beginPath();
 ctx.moveTo(-24,5);ctx.lineTo(-18,0);ctx.lineTo(-9,-4);ctx.lineTo(8,-4);ctx.lineTo(19,0);
 ctx.stroke();
 ctx.strokeStyle='#5c604c';ctx.lineWidth=1.2;
 ctx.beginPath();
 for(const [x1,y1,x2,y2] of [[-22,-3,-17,0],[-10,-8,-7,-2],[11,-8,9,-2],[24,-2,19,1],[28,7,19,7],[20,14,14,10],[7,17,6,11],[-12,16,-10,11],[-23,12,-17,8]]){
  ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
 }
 ctx.stroke();
 ctx.fillStyle='#7e904a';
 ctx.beginPath();ctx.ellipse(-20,12,4,2,-.35,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(16,13,4,1.6,-.4,0,Math.PI*2);ctx.fill();
 if(!occupied){
  if(viewScale)ctx.restore();
  const arm=viewScale?Math.max(5,6/viewScale):5;
  ctx.lineCap='round';ctx.lineWidth=viewScale?Math.max(5,3.5/viewScale):5;ctx.strokeStyle='#4e5140';
  ctx.beginPath();ctx.moveTo(0,4-arm);ctx.lineTo(0,4+arm);ctx.moveTo(-arm,4);ctx.lineTo(arm,4);ctx.stroke();
  ctx.lineWidth=viewScale?Math.max(2.8,1.7/viewScale):2.8;ctx.strokeStyle=selected?'#ffe8a1':'#fff0bd';ctx.stroke();
 }
 ctx.restore();
}

// Continue the surrounding forest outside the playable map.
// These trees are scenery only and never affect pathing or touch targets.
function drawKingdomForestBorder(ctx,images,bounds){
 const tree=images.tree,bush=images['bush-cluster'];if(!tree||!bush)return;
 const step=105,left=Math.floor(bounds.left/step),right=Math.ceil(bounds.right/step),top=Math.floor(bounds.top/step),bottom=Math.ceil(bounds.bottom/step);
 for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
  const seed=((col*73856093)^(row*19349663))>>>0;
  if(seed%7===0)continue;
  const x=col*step+(seed%81)-40,y=row*step+((seed>>>8)%81)-40;
  if(x>-60&&x<1060&&y>-60&&y<610)continue;
  const isTree=(seed%4)!==0,img=isTree?tree:bush,size=(isTree?78:42)*(.83+(seed%29)/100),h=size*(isTree?1.18:1);
  if(x+size/2<bounds.left||x-size/2>bounds.right||y<bounds.top||y-h>bounds.bottom)continue;
  ctx.drawImage(img,x-size/2,y-h,size,h);
 }
}

// Round the visual road bends while keeping every enemy on the original route.
function traceKingdomRoad(ctx,path){
 ctx.beginPath();ctx.moveTo(path[0][0],path[0][1]);
 for(let i=1;i<path.length-1;i++){
  const before=path[i-1],corner=path[i],after=path[i+1];
  const inLength=Math.hypot(corner[0]-before[0],corner[1]-before[1]);
  const outLength=Math.hypot(after[0]-corner[0],after[1]-corner[1]);
  const distance=Math.min(18,inLength/3,outLength/3);
  if(!inLength||!outLength){ctx.lineTo(corner[0],corner[1]);continue;}
  ctx.lineTo(corner[0]+(before[0]-corner[0])*distance/inLength,corner[1]+(before[1]-corner[1])*distance/inLength);
  ctx.quadraticCurveTo(corner[0],corner[1],corner[0]+(after[0]-corner[0])*distance/outLength,corner[1]+(after[1]-corner[1])*distance/outLength);
 }
 ctx.lineTo(path.at(-1)[0],path.at(-1)[1]);
}
