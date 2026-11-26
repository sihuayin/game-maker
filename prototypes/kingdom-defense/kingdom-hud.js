// All controls are drawn and hit-tested in the battlefield canvas.
const KINGDOM_ROUTES={main:{label:'主路',color:'#f5d493'},north:{label:'北路',color:'#a7def0'},south:{label:'南路',color:'#ffc282'}};
const FORD_BRIDGES={north:'北桥',south:'南桥'};
const FORD_OPENING_TIPS={north:'弩炮守直道，先看重甲',south:'喷火接密集敌群，先看来路'};
const FORD_REPORT_ENEMIES={brute:'重甲',goblin:'轻兵',raider:'袭兵'};

function kingdomLandscape(width,height){return width>=440&&width>=height;}

function kingdomMapVisible(width,height,view){
 return !!view.navigation&&(width<height?width>=280&&height>=540:width>=500&&height>=300&&!view.fit);
}

function kingdomRectOverlap(a,b){
 return Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
}

function kingdomBuildTray(w,h,anchor,area,obstacles,roads,preferredSide){
 const clampX=x=>Math.max(area.x,Math.min(area.x+area.w-w,x));
 const clampY=y=>Math.max(area.y,Math.min(area.y+area.h-h,y));
 const x=clampX(anchor.x-w/2),y=clampY(anchor.y-h/2);
 const candidates=[
  {x,y:anchor.y-h-13,w,h},{x,y:anchor.y+14,w,h},
  {x:anchor.x+18,y,w,h},{x:anchor.x-w-18,y,w,h}
 ];
 for(const obstacle of obstacles){
  candidates.push({x:obstacle.x+obstacle.w+6,y,w,h},{x,y:obstacle.y-h-6,w,h});
 }
 let best=null,bestCost=Infinity,bestRoads=Infinity;
 let preferred=null,preferredCost=Infinity,preferredRoads=Infinity;
 for(const candidate of candidates){
  const tray={...candidate,x:clampX(candidate.x),y:clampY(candidate.y)};
  const dx=Math.max(tray.x-anchor.x,anchor.x-tray.x-w,0),dy=Math.max(tray.y-anchor.y,anchor.y-tray.y-h,0);
  const coversSite=kingdomRectOverlap(tray,{x:anchor.x-7,y:anchor.y-7,w:14,h:14});
  const coveredControls=obstacles.reduce((total,rect)=>total+kingdomRectOverlap(tray,rect),0);
  const coveredRoads=roads.reduce((total,point)=>total+(point.x>tray.x-8&&point.x<tray.x+w+8&&point.y>tray.y-8&&point.y<tray.y+h+8?1:0),0);
  const cost=coveredControls*20+coversSite*4+coveredRoads*4+Math.hypot(dx,dy);
  tray.side=tray.y+h<=anchor.y?'above':tray.y>=anchor.y?'below':tray.x+w<=anchor.x?'left':tray.x>=anchor.x?'right':null;
  if(cost<bestCost){best=tray;bestCost=cost;bestRoads=coveredRoads;}
  if(preferredSide&&tray.side===preferredSide&&!coveredControls&&!coversSite&&cost<preferredCost){
   preferred=tray;preferredCost=cost;preferredRoads=coveredRoads;
  }
 }
 return preferred&&preferredRoads<=bestRoads?preferred:best;
}

function kingdomHudLayout(width,height,view){
 const safe=view.insets??{},landscape=kingdomLandscape(width,height);
 const margin=landscape&&height<350?8:12;
 const left=margin+(safe.left??0),right=width-margin-(safe.right??0),bottom=height-margin-(safe.bottom??0);
 const span=right-left,compact=landscape&&(height<350||span<590);
 const centerX=(left+right)/2,centerY=(margin+(safe.top??0)+bottom)/2;
 const tap=landscape&&!compact?(height>=600&&span>=960?52:48):44;
 const actionTap=landscape?tap+4:tap;
 const capsule=safe.capsule;
 const top=margin+Math.max(0,safe.top??view.topInset??0,!landscape&&capsule?capsule.bottom+4:0);
 const rightEdge=landscape&&capsule&&top<capsule.bottom+4&&top+tap>capsule.top-4?Math.min(right,capsule.left-8):right;
 const dockZoom=landscape&&rightEdge-left<401;
 const toolsWidth=tap*(dockZoom?3:4)+(dockZoom?8:16);
 const narrowTop=landscape&&rightEdge-left<244+tap*4+19;
 const statusWidth=landscape?(narrowTop?132:156):Math.min(204,Math.max(0,width-168));
 const levelWidth=narrowTop?64:84;
 const topRight=landscape&&rightEdge-left<statusWidth+levelWidth+toolsWidth+14?right:rightEdge;
 const controlsY=topRight===rightEdge?top:Math.max(top,capsule.bottom+6);
 const levelX=landscape?left+statusWidth+7:left;
 const titleX=landscape?levelX+levelWidth+7:left+96;
 const titleWidth=landscape?Math.min(134,(controlsY===top?topRight-toolsWidth:right)-titleX-6):Math.min(140,Math.max(72,width-158));
 const title={x:titleX,y:landscape?top+4:top+52,w:titleWidth,h:36};
 const buttons=[
  {id:'pause',x:topRight-tap,y:controlsY,w:tap,h:tap},
  {id:'speed',x:topRight-tap*2-4,y:controlsY,w:tap,h:tap},
  {id:'sound',x:topRight-tap*3-8,y:controlsY,w:tap,h:tap},
  {id:view.canContinueCampaign?'continue-campaign':'levels',x:levelX,y:landscape?top:top+48,w:levelWidth,h:tap},
  {id:'zoom',x:dockZoom?left:landscape?topRight-toolsWidth:right-48,y:dockZoom?bottom-tap:landscape?controlsY:top+48,w:tap+4,h:tap},
  {id:view.gate?.preview&&view.gate.available?'gate-confirm':'start',x:right-(landscape?116:108),y:bottom-actionTap,w:landscape?116:108,h:actionTap}
 ];
 const actionSpan=landscape?230:108;
 if(view.gate){
  buttons.push({id:'gate',x:right-actionSpan,y:bottom-(landscape?actionTap:96),w:108,h:actionTap});
 }else if(view.state?.phase==='build'&&!view.state.done){
  buttons.push({id:'scout',x:right-actionSpan,y:bottom-(landscape?actionTap:96),w:108,h:actionTap});
 }
 const lootWidth=90;
 const lootInline=landscape&&span>=actionSpan+lootWidth+6+(dockZoom?tap+12:0)+(view.settingRally?tap+12:0);
 const loot=view.loot?{id:view.loot.ready?'loot':'loot-status',
  x:right-(lootInline?actionSpan+lootWidth+6:landscape?lootWidth:108),
  y:bottom-(lootInline?actionTap:landscape?actionTap*2+6:146),w:landscape?lootWidth:108,h:actionTap}:null;
 if(loot)buttons.push(loot);
 const reserved=loot&&lootInline?actionSpan+lootWidth+6:actionSpan;
 const repairRoutes=view.repairRoutes??[];
 const mapWidth=compact?112:140;
 const map=kingdomMapVisible(width,height,view)&&(!landscape||!dockZoom&&span>=mapWidth+reserved+110)
  ?landscape?{x:left,y:bottom-62,w:mapWidth,h:62}:{x:left,y:bottom-128,w:Math.min(188,width-144),h:78}
  :null;
 const hintX=landscape&&map?map.x+map.w+8:dockZoom?left+tap+12:left;
 const rallyCancel=view.settingRally&&landscape?{id:'rally',x:hintX,y:bottom-tap,w:tap+4,h:tap}:null;
 if(rallyCancel){
  buttons.push(rallyCancel);
 }else if(repairRoutes.length){
  const space=right-reserved-hintX-8,gap=5;
  const available=Math.floor((space-(repairRoutes.length-1)*gap)/repairRoutes.length);
  const raise=(view.fordReport||loot)&&available<44;
  const w=raise?76:Math.min(96,available),y=raise?bottom-actionTap-tap-6:bottom-tap;
  repairRoutes.forEach((route,i)=>buttons.push({id:route.count?`repair-route:${route.id}`:`ford-status:${route.id}`,route,x:hintX+i*(w+gap),y,w,h:tap}));
 }
 const status={x:left,y:top+3,w:statusWidth,h:36};
 let gateMarker=null;
 if(view.gate&&!view.settingRally&&(view.gate.preparing||view.gate.available)){
  const {x,y}=view.gate.anchor;
  const marker={id:'gate',x:x-tap/2,y:y-tap/2,w:tap,h:tap};
  const fixed=[status,...buttons,...[title.w>=66&&title,map].filter(Boolean)];
  if(marker.x>=left&&marker.x+tap<=right&&marker.y>=top&&marker.y+tap<=bottom&&!fixed.some(rect=>kingdomRectOverlap(rect,marker)>0))gateMarker=marker;
 }
 const items=view.items||[],anchor=view.anchor,options=[];
 let tray=null,closeSelection=null;
 const detailLines=view.buildingInfo?.detailLines;
 if(anchor&&items.length&&(landscape||detailLines)){
  const ceiling=landscape?controlsY+tap+3:top+100,floor=bottom-actionTap-3;
  const managing=items[0].glyph!==undefined;
  const idealWidth=managing?tap+8:compact?64:76;
  const obstacles=[map,gateMarker,...buttons].filter(Boolean);
  const availableHeight=floor-ceiling;
  const plainHeader=view.buildingInfo?.details&&availableHeight>=116?60:44;
  const place=(columns,lines,preferredSide)=>{
   const sideDetails=landscape&&lines&&availableHeight<98+lines.length*16;
   const gap=sideDetails?5:managing?10:6,rows=Math.ceil(items.length/columns);
   const detailWidth=sideDetails?Math.min(218,span-18-columns*(44+gap)):0;
   const cardWidth=Math.min(idealWidth,Math.floor((span-18-detailWidth+gap)/columns)-gap);
   const header=lines?(sideDetails?42:42+lines.length*16):plainHeader;
   const cardHeight=Math.max(48,Math.min(managing?56:compact?60:72,Math.floor((availableHeight-header-8-(rows-1)*gap)/rows)));
   const width=Math.min(span,Math.max(managing?(lines?286:236):170,columns*(cardWidth+gap)+18-gap+detailWidth));
   const height=header+8+Math.max(rows*(cardHeight+gap)-gap,sideDetails?lines.length*12:0);
   const panel=kingdomBuildTray(width,height,anchor,{x:left,y:ceiling,w:span,h:Math.max(height,availableHeight)},obstacles,view.roadMarks??[],preferredSide);
   return {panel,cardWidth,cardHeight,gap,header,sideDetails,detailWidth};
  };
  const canGrid=!managing&&landscape&&items.length>4&&availableHeight>=plainHeader+8+2*48+6;
  let columns=canGrid?3:items.length;
  const preferredSide=detailLines?place(columns,null).panel.side:null;
  let arrangement=place(columns,detailLines,preferredSide);
  if(canGrid&&obstacles.some(obstacle=>kingdomRectOverlap(obstacle,arrangement.panel)>0)){
   const singleRow=place(items.length,detailLines,preferredSide);
   if(singleRow.cardWidth>=44&&!obstacles.some(obstacle=>kingdomRectOverlap(obstacle,singleRow.panel)>0)){
    arrangement=singleRow;columns=items.length;
   }
  }
  const {panel,cardWidth,cardHeight,gap,header,sideDetails,detailWidth}=arrangement;
  tray={...panel,sideDetails,detailWidth};
  closeSelection={id:'close-selection',x:tray.x+tray.w-47,y:tray.y,w:44,h:44};
  items.forEach((item,i)=>{
   const row=Math.floor(i/columns),count=Math.min(columns,items.length-row*columns);
   const first=tray.x+(tray.w-detailWidth-count*(cardWidth+gap)+gap)/2;
   options.push({...item,x:first+i%columns*(cardWidth+gap),y:tray.y+header+row*(cardHeight+gap),w:cardWidth,h:cardHeight});
  });
 }else if(anchor&&items.length){
  const size=64,spread=70,menuBottom=Math.min(map?.y??bottom-44,loot?.y??Infinity)-6;
  const minY=top+97+size/2+spread,maxY=menuBottom-size/2-spread;
  if(items.length>4){
   const columns=3,gap=6,w=Math.min(size,Math.floor((span-2*gap)/columns));
   const rows=Math.ceil(items.length/columns),gridW=columns*(w+gap)-gap,gridH=rows*(size+gap)-gap;
   const x=Math.max(left,Math.min(right-gridW,anchor.x-gridW/2)),y=Math.max(top+98,Math.min(menuBottom-gridH,anchor.y-gridH/2));
   items.forEach((item,i)=>options.push({...item,x:x+i%columns*(w+gap),y:y+Math.floor(i/columns)*(size+gap),w,h:size}));
  }else if(minY>maxY){
   // A short landscape viewport cannot contain the radial menu below the HUD.
   // Keep a single row between the top controls and bottom controls.
   const span=items.length*size+(items.length-1)*6,left=Math.max(12,Math.min(width-span-12,anchor.x-span/2));
   const y=Math.max(top+92,Math.min(menuBottom-size,anchor.y-size/2));
   items.forEach((item,i)=>options.push({...item,x:left+i*(size+6),y,w:size,h:size}));
  }else{
   const cx=Math.max(spread+size/2+5,Math.min(width-spread-size/2-5,anchor.x));
   const cy=Math.max(minY,Math.min(maxY,anchor.y));
   const slots=items.length===1?[[0,-spread]]:items.length===2?[[-spread,0],[spread,0]]:items.length===3?[[0,-spread],[-spread,0],[spread,0]]:[[0,-spread],[-spread,0],[spread,0],[0,spread]];
   items.forEach((item,i)=>options.push({...item,x:cx+slots[i][0]-size/2,y:cy+slots[i][1]-size/2,w:size,h:size}));
  }
 }
 let overlayButtons=[],scoutPanel=null,levelPanel=null,dialog=null,resultLoot=null;
 if(view.overlay?.type==='levels'){
  const columns=landscape||width>=560?2:1,rows=Math.ceil((view.overlay.levels.length+(view.trial?1:0))/columns);
  const short=landscape&&bottom-top<292;
  const gap=short?46:51,firstRow=short?42:56,footer=short?60:72;
  const w=Math.min(columns===2?560:350,span),h=firstRow+footer+rows*gap,x=centerX-w/2,y=centerY-h/2;
  const cardWidth=(w-48-(columns-1)*8)/columns;
  levelPanel={x,y,w,h,headingY:firstRow-18};
  overlayButtons=view.overlay.levels.map((level,index)=>({id:`campaign:${index}`,x:x+24+index%columns*(cardWidth+8),y:y+firstRow+Math.floor(index/columns)*gap,w:cardWidth,h:44,...level}));
  if(view.trial){
   const index=view.overlay.levels.length;
   overlayButtons.push({id:'levels-trial',x:x+24+index%columns*(cardWidth+8),y:y+firstRow+Math.floor(index/columns)*gap,w:cardWidth,h:44,active:view.trial.active});
  }
  overlayButtons.push({id:'levels-back',x:centerX-72,y:y+h-(short?52:63),w:144,h:44});
 }else if(view.overlay?.type==='scout'){
  const summaryHeight=view.overlay.lastWave||view.overlay.armor?19:0;
  const columns=landscape?Math.max(1,view.overlay.routes.length):1;
  const rows=Math.ceil(view.overlay.routes.length/columns);
  const w=Math.min(columns>1?564:350,span),h=130+87*rows+summaryHeight,x=centerX-w/2,y=centerY-h/2;
  const cardWidth=(w-48-(columns-1)*10)/columns;
  scoutPanel={x,y,w,h};
  overlayButtons=view.overlay.routes.map((route,i)=>({id:`scout-route:${route.id}`,x:x+24+i%columns*(cardWidth+10),y:y+57+summaryHeight+Math.floor(i/columns)*87,w:cardWidth,h:80}));
  overlayButtons.push({id:'scout-back',x:centerX-72,y:y+h-63,w:144,h:44});
 }else if(view.overlay?.type==='ford-opening'){
  const w=Math.min(414,span),h=202,x=centerX-w/2,y=centerY-h/2;
  dialog={x,y,w,h};
  const cardW=(w-57)/2;
  overlayButtons=[
   {id:'ford-north',x:x+24,y:y+80,w:cardW,h:62,bridge:'north'},
   {id:'ford-south',x:x+33+cardW,y:y+80,w:cardW,h:62,bridge:'south'},
   {id:view.canContinueCampaign?'continue-campaign':'levels',x:centerX-56,y:y+149,w:112,h:44}
  ];
 }else if(view.overlay && view.overlay.type!=='loading'){
  const report=view.overlay.report;
  const unused=view.overlay.unusedLoot;
  const invite=view.overlay.trialInvite;
  const w=Math.min(landscape?414:350,span);
  const h=invite?Math.min(246,bottom-top):report?234:unused?242:view.overlay.nextName?218:194;
  const x=centerX-w/2,y=invite?Math.max(top,centerY-h/2):centerY-h/2;
  dialog={x,y,w,h};
  if(unused)resultLoot={x:centerX-75,y:y+(report?.finalWave?160:report?143:138),w:150,h:report?.finalWave?20:23,type:unused.type};
  const type=view.overlay.type;
  const ids=type==='error'?(view.state?['load-cancel','load-retry']:['load-retry'])
   :type==='confirm'?['confirm-cancel','confirm-accept']:type==='tutorial'?['tutorial-skip',...(view.trial&&view.overlay.step===0?['tutorial-trial']:[]),'tutorial-next']
   :view.overlay.otherBridge?[view.canContinueCampaign?'continue-campaign':'levels','retry','ford-swap','ford-variant']
   :type==='win'?(view.overlay.nextName?['levels','retry','next']:['retry','levels']):type==='pause'?['wave-mode','power-mode','resume']:['retry'];
  const buttonWidth=ids.length===1?172:(w-54-(ids.length-1)*10)/ids.length;
  const start=centerX-(buttonWidth*ids.length+(ids.length-1)*10)/2;
  let primary=ids.at(-1);
  if(report&&type==='lose')primary='retry';
  if(report&&type==='win'&&view.overlay.nextTrialVersion==='base')primary='ford-swap';
  overlayButtons=ids.map((id,index)=>({id,x:start+index*(buttonWidth+10),y:y+h-(invite||report?52:unused?60:73),w:buttonWidth,h:invite||report||unused?44:48,primary:id===primary}));
  if(invite){
   const inviteWidth=unused?(w-54-8)/2:Math.min(210,w-54);
   overlayButtons.push({id:'trial-invite',x:unused?x+27:centerX-inviteWidth/2,y:y+h-102,w:inviteWidth,h:44});
   if(resultLoot)Object.assign(resultLoot,{x:x+w-27-inviteWidth,y:y+h-92,w:inviteWidth});
  }
 }
 const hintLeft=hintX+(rallyCancel?rallyCancel.w+8:0),hintY=bottom-41;
 const hintRight=Math.min(right,...buttons.filter(button=>button.x>=hintLeft&&button.y+button.h>hintY).map(button=>button.x-8));
 const showInfo=view.buildingInfo&&!view.hint&&!tray;
 const showHint=view.hint&&(!tray||view.hint!=='点按建造 · 长按看范围')&&!repairRoutes.length;
 const hintWidth=Math.min(hintRight-hintLeft,showInfo?252:Math.max(110,(view.hint?.length??0)*13+20));
 const hint=hintWidth>=66&&(showInfo||showHint)?{x:hintLeft,y:hintY+(showInfo?0:6),w:hintWidth,h:showInfo?41:35}:null;
 const chrome=[status,...buttons,...(title.w>=66?[title]:[]),...[map,tray,hint].filter(Boolean)];
 if(gateMarker&&[tray,hint].some(rect=>rect&&kingdomRectOverlap(rect,gateMarker)>0))gateMarker=null;
 return {top:0,bottom:height,buttons,options,overlayButtons,map,scoutPanel,levelPanel,dialog,tray,closeSelection,status,title,chrome,hint,gateMarker,loot,resultLoot};
}

function fordReportHighlight(report,won){
 const {turns=[],peakLeak,finalWave}=report;
 if(!won&&peakLeak){
  const {wave,route,count,raids}=peakLeak;
  return [`漏怪最多 · 第 ${wave} 波${FORD_BRIDGES[route]}漏 ${count}`,raids?`其中固定侧袭 ${raids} 名`:null];
 }
 const earlierTurns=finalWave?turns.filter(turn=>turn.wave!==finalWave.wave):turns;
 const divided=turn=>Object.keys(turn.retained).length>0;
 const turn=earlierTurns.find(turn=>turn.wave===2&&divided(turn))??earlierTurns.filter(divided).at(-1)??earlierTurns.at(-1);
 if(!turn)return turns.length?[]:['本局主力沿原路线'];
 const units=(group,total)=>{
  const types=Object.keys(group);
  return types.length===1?`${group[types[0]]} 名${FORD_REPORT_ENEMIES[types[0]]??'主力'}`:`${total} 名主力`;
 };
 const move=`${units(turn.redirected,turn.count)}改派${FORD_BRIDGES[turn.to]}`;
 const kept=Object.values(turn.retained).reduce((sum,count)=>sum+count,0);
 return kept?[`第 ${turn.wave} 波 · ${units(turn.retained,kept)}留${FORD_BRIDGES[turn.from]}`,move]:[`第 ${turn.wave} 波 · ${move}`];
}

function kingdomStatusCell(status,index){
 const width=status.w/3;
 return {x:status.x+index*width,y:status.y,w:Math.max(0,width-3),h:status.h};
}

function drawKingdomLevels(ctx,images,layout,current,pressed){
 const {x,y,w,h,headingY}=layout.levelPanel;
 drawKingdomDialog(ctx,images,{x,y,w,h});
 drawKingdomHeading(ctx,'边境战役',x+w/2,y+headingY,w-48);
 for(const [index,button] of layout.overlayButtons.entries()){
  drawKingdomBattlePanel(ctx,button.x,button.y,button.w,button.h,button.locked,index===current||button.id==='levels-trial',pressed===button.id);
  if(button.id==='levels-back'){
   drawKingdomText(ctx,'返回战场',button.x+button.w/2,button.y+22,14,KINGDOM_UI.cream);
   continue;
  }
  if(button.id==='levels-trial'){
   drawKingdomText(ctx,'双渡口试守',button.x+12,button.y+16,14,KINGDOM_UI.gold,'left');
   drawKingdomText(ctx,button.active?'当前试玩':'3 波 · 直接体验',button.x+12,button.y+32,11,KINGDOM_UI.cream,'left');
   continue;
  }
  const status=button.locked?'未解锁':button.rating?'★'.repeat(button.rating):button.cleared?'已通关':index===current?'当前关卡':'可挑战';
  const color=button.locked?KINGDOM_UI.muted:button.cleared?'#b9dfa9':index===current?KINGDOM_UI.gold:KINGDOM_UI.cream;
  if(button.waves){
   drawKingdomText(ctx,`${index+1}  ${button.name}`,button.x+12,button.y+16,14,button.locked?KINGDOM_UI.muted:KINGDOM_UI.cream,'left',button.w-74);
   drawKingdomText(ctx,`${button.waves} 波`,button.x+12,button.y+32,11,KINGDOM_UI.muted,'left');
  }else drawKingdomText(ctx,`${index+1}  ${button.name}`,button.x+12,button.y+22,14,color,'left',button.w-74);
  drawKingdomText(ctx,status,button.x+button.w-12,button.y+22,12,color,'right');
 }
}

function kingdomMapPlot(map){
 return {x:map.x+10,y:map.y+22,w:map.w-20,h:map.h-30};
}

function drawKingdomTacticalMap(ctx,images,map,navigation,quietPanels=false){
 if(quietPanels)drawKingdomBattlePanel(ctx,map.x,map.y,map.w,map.h,false,navigation.castleHit);
 else drawKingdomPanel(ctx,images,'plaque',map.x,map.y,map.w,map.h);
 drawKingdomText(ctx,'战场地图',map.x+12,map.y+13,12,KINGDOM_UI.cream,'left');
 if(map.w>=130)drawKingdomText(ctx,'点按定位',map.x+map.w-10,map.y+13,11,'#e1c89a','right');
 const plot=kingdomMapPlot(map);
 const xAt=x=>plot.x+Math.max(0,Math.min(1000,x))*plot.w/1000;
 const yAt=y=>plot.y+Math.max(0,Math.min(550,y))*plot.h/550;
 ctx.save();
 ctx.fillStyle='#263425';
 ctx.fillRect(plot.x,plot.y,plot.w,plot.h);
 ctx.lineCap='round';
 ctx.lineJoin='round';
 ctx.strokeStyle='#ccb083';
 ctx.lineWidth=2.4;
 for(const path of navigation.paths){
  ctx.beginPath();
  path.forEach(([x,y],i)=>i?ctx.lineTo(xAt(x),yAt(y)):ctx.moveTo(xAt(x),yAt(y)));
  ctx.stroke();
 }
 const {left,top,right,bottom}=navigation.camera;
 ctx.fillStyle='#f8d36f16';
 ctx.fillRect(xAt(left),yAt(top),xAt(right)-xAt(left),yAt(bottom)-yAt(top));
 ctx.strokeStyle='#f0d69c';
 ctx.lineWidth=1;
 ctx.strokeRect(xAt(left),yAt(top),xAt(right)-xAt(left),yAt(bottom)-yAt(top));
 for(const [i,path] of navigation.paths.entries()){
  ctx.fillStyle=KINGDOM_ROUTES[navigation.routeIds?.[i]]?.color??KINGDOM_ROUTES.main.color;
  ctx.fillRect(xAt(path[0][0])+1,yAt(path[0][1])-2,4,4);
 }
 ctx.fillStyle='#f0a080';
 for(const enemy of navigation.enemies){
  ctx.beginPath();
  ctx.arc(xAt(enemy.x),yAt(enemy.y),2.2,0,2*Math.PI);
  ctx.fill();
 }
 const castleX=xAt(navigation.castle.x),castleY=yAt(navigation.castle.y);
 if(navigation.castleHit){
  ctx.beginPath();ctx.arc(castleX,castleY,7,0,2*Math.PI);
  ctx.strokeStyle='#ffb184';ctx.lineWidth=2;ctx.stroke();
 }
 ctx.fillStyle=navigation.castleHit?'#fff0bd':'#a8e5df';
 ctx.fillRect(castleX-3,castleY-3,6,6);
 ctx.restore();
}

function drawKingdomScout(ctx,images,layout,scout,pressed){
 const {x,y,w,h}=layout.scoutPanel,text=drawKingdomText;
 drawKingdomDialog(ctx,images,{x,y,w,h});
 drawKingdomHeading(ctx,`第${scout.wave}波敌情`,x+w/2,y+35,w-48);
 if(scout.lastWave)text(ctx,`上一波 · ${scout.lastWave}`,scout.armor?x+24:x+w/2,y+59,13,KINGDOM_UI.ink,scout.armor?'left':'center',scout.armor?w*.52-24:w-48);
 if(scout.armor)text(ctx,`重甲抗箭 ${scout.armor}%`,scout.lastWave?x+w-24:x+w/2,y+59,13,KINGDOM_UI.ink,scout.lastWave?'right':'center',scout.lastWave?w*.45-24:w-48);
 for(const [i,route] of scout.routes.entries()){
  const card=layout.overlayButtons[i],info=KINGDOM_ROUTES[route.id]??KINGDOM_ROUTES.main;
  drawKingdomBattlePanel(ctx,card.x,card.y,card.w,card.h,false,!!route.leaks,pressed===card.id);
  text(ctx,info.label,card.x+12,card.y+15,14,info.color,'left');
  text(ctx,route.leaks?`上波漏${route.leaks} · 去补防 ›`:'查看入口 ›',card.x+card.w-12,card.y+15,12,route.leaks?KINGDOM_UI.gold:KINGDOM_UI.cream,'right');
  const column=(card.w-20)/route.units.length;
  for(const [index,unit] of route.units.entries()){
   const center=card.x+10+(index+.5)*column;
   const portrait=images[`portrait-${unit.sprite}`];
   if(portrait)ctx.drawImage(portrait,center-24,card.y+22,36,32);
   text(ctx,`×${unit.count}`,center+17,card.y+42,14,KINGDOM_UI.gold);
   text(ctx,unit.name,center,card.y+64,12,KINGDOM_UI.cream,'center',column-6);
  }
 }
 const back=layout.overlayButtons.at(-1);
 drawKingdomBattlePanel(ctx,back.x,back.y,back.w,back.h,false,false,pressed===back.id);
 text(ctx,'返回布防',back.x+back.w/2,back.y+back.h/2,14,KINGDOM_UI.cream);
}

function drawKingdomHud(ctx,width,height,view,images){
 const layout=view.layout??kingdomHudLayout(width,height,view),state=view.state;
 const panel=(kind,r,disabled=false)=>drawKingdomPanel(ctx,images,kind,r.x,r.y,r.w,r.h,disabled);
 const chrome=(kind,r,disabled=false,important=false,signal=false)=>{
  if(view.quietPanels||signal)drawKingdomBattlePanel(ctx,r.x,r.y,r.w,r.h,disabled,important,!!r.id&&view.pressed===r.id,false,signal);
  else panel(kind,r,disabled);
 };
 const text=drawKingdomText;
 ctx.save();
 const stats=[['heart',state?.lives??'—','#f18a73'],['coin',state?.coins??'—','#f5c553'],['wave',state?`${state.wave}/${state.l.waves}`:'—','#e7dab1']];
 const statW=layout.status.w/3;
 stats.forEach(([icon,value,color],i)=>{
  const rect=kingdomStatusCell(layout.status,i);chrome('plaque',rect);
  const compact=statW<50;
  drawKingdomGlyph(ctx,icon,rect.x+(compact?9:13),rect.y+18,compact?12:15,color);
  text(ctx,value,rect.x+rect.w-(compact?4:7),rect.y+18,compact?12:14,KINGDOM_UI.cream,'right',Math.max(10,rect.w-(compact?18:25)));
 });
 if(state&&layout.title.w>=66){const {x,y,w,h}=layout.title;chrome('plaque',layout.title);text(ctx,state.levelConfig.name,x+w/2,y+h/2,14,KINGDOM_UI.cream,'center',w-16);}
 for(const b of layout.buttons){
  if(b.id==='loot'||b.id==='loot-status'){
   const {label,detail,glyph,color}=view.loot;
   const cx=b.x+b.w/2,cy=b.y+b.h/2;
   drawKingdomBattlePanel(ctx,b.x,b.y,b.w,b.h,false,view.loot.ready,view.pressed===b.id);
   drawKingdomGlyph(ctx,glyph,b.x+12,cy-9,14,color);
   text(ctx,label,cx+6,cy-9,14,color,'center',b.w-28);
   text(ctx,detail,cx,cy+11,11,KINGDOM_UI.cream,'center',b.w-8);
   continue;
  }
  const gate=b.id==='gate'||b.id==='gate-confirm'?view.gate:null;
  const disabled=!state||(b.id==='start'&&(state.phase!=='build'||state.done||state.paused))||(b.id==='pause'&&state.done)||(gate&&!gate.available&&!gate.preparing);
  const signal=!disabled&&(b.id==='scout'&&view.scoutLesson||gate?.training&&(gate.timing==='ready'&&(b.id==='gate-confirm'||!gate.preview)||gate.guided&&(gate.preview?b.id==='gate-confirm':b.id==='gate')));
  chrome(b.id==='start'||b.id==='scout'||b.route?'plaque':'button',b,disabled,(!disabled&&(b.id==='start'||b.id==='gate-confirm'||gate?.available&&!gate.preview))||!!b.route?.active,signal);
  const color=disabled?KINGDOM_UI.muted:KINGDOM_UI.cream,cx=b.x+b.w/2,cy=b.y+b.h/2;
  if(b.id==='pause'||b.id==='sound')drawKingdomGlyph(ctx,b.id==='pause'?(state?.paused?'play':'pause'):(view.muted?'mute':'sound'),cx,cy,20,color);
  else if(b.id==='zoom'){drawKingdomGlyph(ctx,'zoom',cx,cy-7,16,color);text(ctx,view.fit?'近景':'全图',cx,cy+11,12,color,'center',b.w-10);}
  else if(b.id==='rally')drawKingdomGlyph(ctx,'close-selection',cx,cy,25,color);
  else if(b.id==='gate-confirm'){
   const color=KINGDOM_ROUTES[gate.next].color;
   drawKingdomGlyph(ctx,'turn',b.x+14,cy-11,16,color);
   text(ctx,`确认改走${FORD_BRIDGES[gate.next]}`,cx+7,cy-11,14,KINGDOM_UI.cream,'center',b.w-28);
   text(ctx,`${gate.movable} 敌`,cx,cy+11,20,signal?KINGDOM_UI.signal:KINGDOM_UI.gold);
  }
  else if(gate?.used&&gate.result){
   drawKingdomGlyph(ctx,'check',b.x+15,cy-10,16,KINGDOM_UI.signal);
   text(ctx,`已改走${FORD_BRIDGES[gate.result.route]}`,cx+7,cy-10,15,KINGDOM_UI.cream,'center',b.w-28);
   text(ctx,`${gate.result.count} 敌改道`,cx,cy+11,17,KINGDOM_UI.signal,'center',b.w-12);
  }
  else if(signal&&gate?.timing==='ready'){
   text(ctx,'后队可改',cx,cy-9,17,KINGDOM_UI.signal);
   text(ctx,'点按预览',cx,cy+12,12,KINGDOM_UI.cream);
  }
  else if(gate){
   const destination=FORD_BRIDGES[gate.next],current=FORD_BRIDGES[gate.route];
   const label=gate.preview?(gate.preparing?`预览${destination}`:'取消预览'):'分流闸门';
   const timing=(gate.training?{wait:gate.preview?'等两名重甲过线':'先预览，再等过线',ready:'后队可改',late:'后队已有敌过线'}
    :{wait:'仍有重甲未过线',ready:'重甲已过线',late:'后队已有敌过线'})[gate.timing];
   const status=timing??(gate.preview?(gate.preparing?'开波后可确认':'慢速预览 · 0.5×')
    :gate.trialStage===1?`开波后引向${destination}`
    :gate.trialStage===2?'重甲先 · 轻兵后'
    :gate.trialStage===3?`主力 ${gate.movable} · 固定侧袭 ${gate.fixed.north+gate.fixed.south}`
    :gate.preparing?gate.heavy&&gate.armor?`重甲${gate.heavy} · 抗箭${gate.armor}%`:`${current}先来 · ${gate.first}`
    :gate.guided?`点此引向${destination}`
    :gate.available?`可改道 · ${gate.movable} 敌`:'主力已过岔口');
   text(ctx,label,cx,cy-8,15,color);
   text(ctx,status,cx,cy+11,11,disabled?color:KINGDOM_ROUTES[gate.preview?gate.next:gate.route].color,'center',b.w-10);
  }
  else if(b.id==='scout'){
   const titleY=cy-(view.scoutLesson?8:0);
   drawKingdomGlyph(ctx,'scout',cx-23,titleY,22,color);
   text(ctx,'敌情',cx+12,titleY,14,color);
   if(view.scoutLesson)text(ctx,'先看两路',cx,cy+12,11,KINGDOM_UI.signal,'center',b.w-10);
  }
  else if(b.id==='start'&&!disabled){
   const timer=Number.isFinite(state.countdown);
   const reward=view.nextWaveReward;
   const details=timer?`自动 · ${Math.ceil(state.countdown)} 秒`:reward?`补给+${reward.base}${reward.bonus?` · 零漏+${reward.bonus}`:''}`:'';
   const titleY=cy-(details?7:0);
   drawKingdomGlyph(ctx,'play',b.x+15,titleY,15,color);
   text(ctx,`开始第${state.wave+1}波`,cx+8,titleY,15,color,'center',b.w-36);
   if(details)text(ctx,details,cx,cy+10,11,KINGDOM_UI.gold,'center',b.w-10);
  }
  else if(b.id==='start'&&state?.phase==='wave'&&!state.done){
   text(ctx,'战斗中',cx,cy-8,14,color);
   const remaining=state.queue?.length??0;
   text(ctx,remaining?`待入场 ${remaining} 敌`:`场上 ${state.enemies?.length??0} 敌`,cx,cy+11,11,color);
  }
  else if(b.route){
   const route=KINGDOM_ROUTES[b.route.id],name=view.gate?FORD_BRIDGES[b.route.id]:route.label;
   const reward=b.route===view.repairRoutes?.[0]?view.lastWaveReward:null;
   if(view.fordReport){
    const {count,active}=b.route;
    const resultY=cy-8,markColor=count?KINGDOM_UI.danger:'#b9dfa9';
    if(!count)drawKingdomGlyph(ctx,'check',b.x+14,resultY,15,markColor);
    text(ctx,count?`${name}漏${count}`:name,cx+(count?0:6),resultY,13,markColor,'center',b.w-(count?10:26));
    text(ctx,count?(active?'已标记地块':'补防 ›'):'零漏',cx,cy+11,11,count?KINGDOM_UI.cream:KINGDOM_UI.muted,'center',b.w-8);
   }else{
    text(ctx,`${name}漏${b.route.count} ›`,cx,cy-(reward?7:0),12,b.route.active?KINGDOM_UI.gold:route.color,'center',b.w-12);
    if(reward)text(ctx,`补给+${reward.base}`,cx,cy+10,10,KINGDOM_UI.gold,'center',b.w-8);
   }
  }
  else {
   const label=b.id==='speed'?`${state?.speed||1}×`:b.id==='continue-campaign'?'继续战役':b.id==='levels'?(view.trial?.active?'选关':`选关 ${view.levelIndex+1}/${view.levelCount}`):state?.done?'已结束':state?.phase==='wave'?'战斗中':state?.paused?'已暂停':'开始波次';
   text(ctx,label,cx,cy,b.id==='speed'?16:12,color,'center',b.w-14);
  }
 }
 if(layout.hint){
  const {x,y,w,h}=layout.hint,info=view.buildingInfo;
  chrome('plaque',layout.hint);
  if(info&&!view.hint&&!layout.tray){
   const showRange=info.rangeLabel&&w>=155;
   text(ctx,info.title,x+10,y+13,12,KINGDOM_UI.gold,'left',showRange?w-98:w-20);
   if(showRange)text(ctx,info.rangeLabel,x+w-10,y+13,10,'#b0e8f1','right',77);
   text(ctx,info.stats,x+10,y+29,12,KINGDOM_UI.cream,'left',w-20);
  }else text(ctx,view.hint,x+8,y+h/2,13,KINGDOM_UI.cream,'left',w-18);
 }
 if(layout.map)drawKingdomTacticalMap(ctx,images,layout.map,view.navigation,view.quietPanels);
 if(layout.tray){
  const tray=layout.tray,close=layout.closeSelection,info=view.buildingInfo;
  const managing=layout.options[0].glyph!==undefined;
  const anchor=view.anchor,linkX=Math.max(tray.x+8,Math.min(tray.x+tray.w-8,anchor.x));
  const linkY=Math.max(tray.y+8,Math.min(tray.y+tray.h-8,anchor.y));
  ctx.beginPath();ctx.moveTo(anchor.x,anchor.y);ctx.lineTo(linkX,linkY);
  ctx.strokeStyle='#201c13';ctx.lineWidth=3;ctx.stroke();
  ctx.strokeStyle=KINGDOM_UI.gold;ctx.lineWidth=1;ctx.stroke();
  drawKingdomBattlePanel(ctx,tray.x,tray.y,tray.w,tray.h);
  text(ctx,info?.title??(view.settingRally?'设置集结点':managing?'防御建筑':'建造防线'),tray.x+12,tray.y+14,14,KINGDOM_UI.gold,'left',tray.w-60);
  const subtitle=info?.stats??(!managing?(view.buildTip??'长按预览范围'):null);
  if(subtitle)text(ctx,subtitle,tray.x+12,tray.y+32,11,KINGDOM_UI.cream,'left',tray.w-60);
  if(info?.details&&layout.options[0].y-tray.y>=60)text(ctx,info.details,tray.x+12,tray.y+48,11,KINGDOM_UI.muted,'left',tray.w-24);
  info?.detailLines?.forEach((line,index)=>text(ctx,line,
   tray.x+(tray.sideDetails?tray.w-tray.detailWidth:12),tray.y+49+index*(tray.sideDetails?12:16),
   tray.sideDetails?11:12,KINGDOM_UI.muted,'left',tray.sideDetails?tray.detailWidth-10:tray.w-24));
  const closeFace={...close,x:close.x+9,y:close.y+9,w:26,h:26};
  chrome('button',closeFace,false,view.pressed===close.id);
  drawKingdomGlyph(ctx,close.id,close.x+22,close.y+22,17);
 }
 for(const item of layout.options){
  const center=item.x+item.w/2;
  if(item.glyph){
   const {id,x,y,w,h,disabled,glyph,price}=item;
   drawKingdomBattlePanel(ctx,x,y,w,h,disabled,id==='upgrade'||item.active,view.pressed===id,id==='remove');
   const color=disabled?KINGDOM_UI.muted:glyph==='remove'?KINGDOM_UI.danger:glyph==='rally'?'#a7def0':glyph==='upgrade'?KINGDOM_UI.gold:KINGDOM_UI.cream;
   const priced=price!==undefined;
   const detail=id==='tower-details';
   const caption=priced||detail;
   drawKingdomGlyph(ctx,glyph,center,y+h*(caption?.35:.5),caption?26:30,color);
   if(priced)drawKingdomPrice(ctx,price,center,y+h-11,disabled);
   if(detail)text(ctx,item.active?'收起':'详情',center,y+h-11,11,color);
   continue;
  }
  chrome('button',item,item.disabled,item.id===view.previewId);
  if(item.id===view.previewId){
   ctx.beginPath();ctx.roundRect(item.x+4,item.y+4,item.w-8,item.h-8,5);
   ctx.lineWidth=1.6;ctx.strokeStyle=KINGDOM_UI.gold;ctx.stroke();
  }
  const img=item.asset&&images[item.asset],hasImage=img&&(img.naturalWidth||img.width);
  if(hasImage){
   const iconSize=Math.min(38,item.h-31);
   const imageScale=Math.min(38/(img.naturalWidth||img.width),iconSize/(img.naturalHeight||img.height||img.width));
   const w=(img.naturalWidth||img.width)*imageScale,h=(img.naturalHeight||img.height||img.width)*imageScale;
   ctx.save();if(item.disabled)ctx.globalAlpha=.55;
   ctx.drawImage(img,item.x+(item.w-w)/2,item.y+3,w,h);ctx.restore();
  }
  if(item.attackIcon)drawKingdomGlyph(ctx,item.attackIcon,item.x+item.w-10,item.y+11,13,item.disabled?KINGDOM_UI.muted:item.attackColor);
  text(ctx,item.label,center,item.y+item.h-23,13,item.disabled?KINGDOM_UI.muted:KINGDOM_UI.cream,'center',item.w-6);
  if(item.price!==undefined)drawKingdomPrice(ctx,item.price,center,item.y+item.h-10,item.disabled);
 }
 if(view.overlay){
  ctx.fillStyle='#101b15c9';ctx.fillRect(0,0,width,height);
  if(view.overlay.type==='loading'){
   const w=Math.min(width-24,280);panel('plaque',{x:(width-w)/2,y:height/2-27,w,h:54});text(ctx,view.overlay.message,width/2,height/2,14,KINGDOM_UI.cream,'center',w-24);
  }else if(view.overlay.type==='scout'){
   drawKingdomScout(ctx,images,layout,view.overlay,view.pressed);
  }else if(view.overlay.type==='levels'){
   drawKingdomLevels(ctx,images,layout,view.levelIndex,view.pressed);
  }else if(view.overlay.type==='ford-opening'){
   drawKingdomFordOpening(ctx,images,layout,view.pressed,view.overlay);
  }else{
   drawKingdomDialog(ctx,images,layout.dialog);
   const {x,y,w}=layout.dialog,detail=view.overlay;
   const steps=[
    ['建造防线','点空地打开建造菜单。长按可看射程。'],
    ['选择防御塔','箭塔快射，火炮群伤，法师塔减速。'],
    ['守住城堡','倒计时结束自动开波，也可提前开战。'],
    ['巩固防守','↑ 升级，旗帜设集结点，红色 × 拆除。']
   ];
   let title,message,progress;
   switch(detail.type){
    case 'pause': title='已暂停';message=`${view.autoStart?'自动开波':'手动开波'} · ${view.powerSaving?'省电 30 帧':'标准画面'}`;break;
    case 'error': title='加载失败';message=detail.message;break;
    case 'confirm': title=detail.title;message=detail.message;break;
    case 'tutorial': {
     const step=detail.step??0;
     [title,message]=steps[step];progress=`${step+1} / ${steps.length}`;
     break;
    }
    case 'win':
     title=detail.trial?'双渡口守住了':detail.complete?'恭喜通关！':'守卫成功';
     message=`${state.levelConfig.name} · 守住 ${state.wave} 波 · 剩余 ${state.lives} 点生命`;
     if(detail.rating)progress=`${'★'.repeat(detail.rating)}${detail.improved?' · 新纪录':''}${detail.rating===3?' · 全程零漏':` · ${Math.ceil(state.levelConfig.initialLives*.6)}命二星 · 满命三星`}`;
     break;
    default: title='城堡失守';message=detail.report?`守到第 ${state.wave} 波`:detail.message?`本波 · ${detail.message}`:'调整防线，再试一次';
   }
   const report=detail.report;
   const finalWave=report?.finalWave;
   const inviteTop=layout.dialog.h-108;
   drawKingdomHeading(ctx,title,x+w/2,y+(detail.trialInvite?inviteTop*.23:finalWave?28:report?34:44),w-48);
   text(ctx,message,x+w/2,y+(detail.trialInvite?inviteTop*.52:finalWave?51:report?60:81),14,KINGDOM_UI.ink,'center',w-52);
   if(progress)text(ctx,progress,x+w/2,y+(detail.trialInvite?inviteTop*.71:finalWave?66:report?78:103),11,KINGDOM_UI.ink);
   if(detail.nextName){
    const next=Number.isFinite(detail.nextIn)?`${Math.ceil(detail.nextIn)} 秒后进入`:'下一关';
    text(ctx,`${next} · ${detail.nextName}`,x+w/2,y+(detail.trialInvite?inviteTop*.90:125),14,KINGDOM_UI.ink,'center',w-48);
   }
   if(report){
    const bridgeResult=(id,leaks)=>`${FORD_BRIDGES[id]}${leaks[id]?`漏 ${leaks[id]}`:'零漏'}`;
    const [lead,follow]=fordReportHighlight(report,detail.type==='win');
    if(lead)text(ctx,lead,x+w/2,y+(finalWave?81:94),14,KINGDOM_UI.ink,'center',w-48);
    if(follow)text(ctx,follow,x+w/2,y+(finalWave?96:109),13,KINGDOM_UI.ink,'center',w-48);
    if(finalWave){
     const turn=report.turns.find(turn=>turn.wave===finalWave.wave);
     const main=turn?`${turn.count} 名主力改走${FORD_BRIDGES[turn.to]}`:`主力沿原路走${FORD_BRIDGES[finalWave.route]}`;
     const raid=finalWave.raidRoute?` · 侧袭走${FORD_BRIDGES[finalWave.raidRoute]}`:'';
     text(ctx,`末波 · ${main}${raid}`,x+w/2,y+113,13,KINGDOM_UI.ink,'center',w-44);
    }
    for(const [i,route] of ['north','south'].entries()){
     const dx=x+w/2+(i?56:-56),cy=y+(finalWave?134:follow?131:126);
     drawKingdomBattlePanel(ctx,dx-52,cy-11,104,22);
     text(ctx,bridgeResult(route,finalWave?.leaks??report.leaks),dx,cy,13,KINGDOM_ROUTES[route].color,'center',96);
    }
    if(finalWave){
     const total=`全局 · ${bridgeResult('north',report.leaks)} · ${bridgeResult('south',report.leaks)}`;
     text(ctx,total,x+w/2,y+153,11,KINGDOM_UI.ink,'center',w-44);
    }else{
     text(ctx,FORD_OPENING_TIPS[detail.otherBridge]??'',x+w/2,y+(layout.resultLoot?174:160),12,KINGDOM_UI.ink,'center',w-44);
    }
   }
   if(layout.resultLoot){
    const {x,y,w,h}=layout.resultLoot,{label,glyph,color}=detail.unusedLoot;
    drawKingdomBattlePanel(ctx,x,y,w,h);
    drawKingdomGlyph(ctx,glyph,x+15,y+h/2,15,color);
    text(ctx,`${label} · 本局未使用`,x+w/2+8,y+h/2,12,KINGDOM_UI.cream,'center',w-32);
   }
   const actions={'confirm-cancel':'取消','confirm-accept':detail.action?.type==='remove'?'确认拆除':detail.action?.type==='campaign-return'?'继续战役':'切换关卡',
    'tutorial-skip':'跳过引导','tutorial-trial':'试守双渡口','tutorial-next':detail.step>=3?'开始守卫':'下一步',
    'wave-mode':view.autoStart?'改为手动开波':'开启自动开波',
    'power-mode':view.powerSaving?'关闭省电':'开启省电',
    'load-cancel':'返回当前关','load-retry':'重新加载',next:'立即进入',levels:'返回选关','continue-campaign':'继续战役',
    retry:detail.otherBridge?'同桥重试':'重新挑战','ford-swap':detail.otherBridge?`改守${FORD_BRIDGES[detail.otherBridge]}`:'',
    'ford-variant':detail.nextTrialVersion==='flank'?'侧袭换桥':'基础试守',
    resume:'继续战斗'};
   for(const b of layout.overlayButtons){
    drawKingdomBattlePanel(ctx,b.x,b.y,b.w,b.h,false,b.primary,view.pressed===b.id,b.id==='confirm-accept'&&detail.action?.type==='remove');
    if(b.id==='trial-invite'){
     text(ctx,'试守双渡口',b.x+b.w/2,b.y+14,14,KINGDOM_UI.gold,'center',b.w-10);
     text(ctx,'练习把前后队分到两桥',b.x+b.w/2,b.y+31,11,KINGDOM_UI.cream,'center',b.w-10);
    }else text(ctx,actions[b.id],b.x+b.w/2,b.y+b.h/2,15,KINGDOM_UI.cream,'center',b.w-16);
   }
  }
 }
 ctx.restore();return layout;
}

function drawKingdomFordOpening(ctx,images,{dialog,overlayButtons},pressed,{version,raidRoute}){
 const {x,y,w}=dialog,cx=x+w/2;
 const flank=version==='flank';
 drawKingdomDialog(ctx,images,dialog);
 drawKingdomHeading(ctx,flank?'侧袭换桥':'双渡口试守',cx,y+34,w-48);
 drawKingdomText(ctx,flank?`末波侧袭改走${FORD_BRIDGES[raidRoute]} · 选一座桥布防`:'选一座桥布防',cx,y+61,13,KINGDOM_UI.ink,'center',w-48);
 for(const button of overlayButtons){
  const {id,bridge,x,y,w,h}=button;
  drawKingdomBattlePanel(ctx,x,y,w,h,false,false,pressed===id);
  if(!bridge){drawKingdomText(ctx,id==='continue-campaign'?'继续战役':'返回选关',x+w/2,y+h/2,13);continue;}
  const north=bridge==='north',color=KINGDOM_ROUTES[bridge].color;
  const image=images[north?'ballista-tower':'flame-tower'];
  const iconSize=Math.min(39,w*.3),start=x+(image?.width?iconSize+12:10);
  if(image?.width){
   const scale=iconSize/Math.max(image.width,image.height);
   ctx.drawImage(image,x+8,y+(h-image.height*scale)/2,image.width*scale,image.height*scale);
  }
  drawKingdomText(ctx,FORD_BRIDGES[bridge],start,y+22,16,color,'left',x+w-start-6);
  drawKingdomText(ctx,north?'弩炮＋兵营':'喷火＋兵营',start,y+44,11,KINGDOM_UI.cream,'left',x+w-start-6);
 }
}

function drawKingdomPrice(ctx,price,x,y,disabled){
 const color=disabled?KINGDOM_UI.danger:KINGDOM_UI.gold;
 const numberWidth=String(price).length*7;
 const left=x-(numberWidth+15)/2;
 drawKingdomGlyph(ctx,'coin',left+6,y,12,color);
 drawKingdomText(ctx,price,left+15,y,12,color,'left');
}
