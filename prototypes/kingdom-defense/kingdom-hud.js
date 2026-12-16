// All controls are drawn and hit-tested in the battlefield canvas.
const KINGDOM_ROUTES={main:{label:'主路',color:'#f5d493'},north:{label:'北路',color:'#a7def0'},south:{label:'南路',color:'#ffc282'}};
const FORD_BRIDGES={north:'北桥',south:'南桥'};
const FORD_OPENING_TIPS={north:'弩炮守直道，先看重甲',south:'喷火接密集敌群，先看来路'};
const FORD_REPORT_ENEMIES={brute:'重甲',goblin:'轻兵',raider:'袭兵'};

function kingdomLandscape(width,height){return width>=440&&width>=height;}
function isFordChallenge(version){return version==='flank'||version==='armor';}
function isFordPreparation(state){return state?.phase==='build'&&state.wave===0&&isFordChallenge(state.trialVersion);}

function fordBridgeCounts(counts){
 return Object.entries(FORD_BRIDGES).filter(([route])=>counts[route]>0)
  .map(([route,name])=>`${name} ${counts[route]}`).join(' / ')||'无';
}
function fordGateSummary(gate){
 return [`已过线：${fordBridgeCounts(gate.locked)}`,
  `可改道：${gate.movable?`${FORD_BRIDGES[gate.next]} ${gate.movable}（含待出场）`:'无'}`,
  `固定侧袭：${fordBridgeCounts(gate.fixed)}`];
}

function kingdomMapVisible(width,height,view){
 return !!view.navigation&&(width<height?width>=280&&height>=540:width>=500&&height>=300&&!view.fit);
}

function kingdomRectOverlap(a,b){
 return Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
}

function kingdomBuildTray(w,h,anchor,area,obstacles,roads,repairRoads,preferredSide){
 const clampX=x=>Math.max(area.x,Math.min(area.x+area.w-w,x));
 const clampY=y=>Math.max(area.y,Math.min(area.y+area.h-h,y));
 const x=clampX(anchor.x-w/2),y=clampY(anchor.y-h/2);
 const candidates=[
  {x,y:anchor.y-h-13,w,h},{x,y:anchor.y+14,w,h},
  {x:anchor.x+18,y,w,h},{x:anchor.x-w-18,y,w,h}
 ];
 if(repairRoads.length){
  const top=anchor.y-h-13;
  candidates.push({x:area.x,y:top,w,h},{x:area.x+area.w-w,y:top,w,h});
 }
 for(const obstacle of obstacles){
  candidates.push({x:obstacle.x+obstacle.w+6,y,w,h},{x:obstacle.x-w-6,y,w,h},{x,y:obstacle.y-h-6,w,h});
 }
 let best=null,bestCost=Infinity,bestRoads=Infinity;
 let preferred=null,preferredCost=Infinity,preferredRoads=Infinity;
 for(const candidate of candidates){
  const tray={...candidate,x:clampX(candidate.x),y:clampY(candidate.y)};
  const dx=Math.max(tray.x-anchor.x,anchor.x-tray.x-w,0),dy=Math.max(tray.y-anchor.y,anchor.y-tray.y-h,0);
  const coversSite=kingdomRectOverlap(tray,{x:anchor.x-7,y:anchor.y-7,w:14,h:14});
  const coveredControls=obstacles.reduce((total,rect)=>total+kingdomRectOverlap(tray,rect),0);
  const coversRoad=point=>point.x>tray.x-8&&point.x<tray.x+w+8&&point.y>tray.y-8&&point.y<tray.y+h+8;
  const coveredRoads=roads.reduce((total,point)=>total+Number(coversRoad(point)),0);
  const coveredRepair=repairRoads.reduce((total,point)=>total+Number(coversRoad(point)),0);
  const cost=coveredControls*20+coversSite*4+coveredRoads*4+coveredRepair*40+Math.hypot(dx,dy);
  tray.side=tray.y+h<=anchor.y?'above':tray.y>=anchor.y?'below':tray.x+w<=anchor.x?'left':tray.x>=anchor.x?'right':null;
  if(cost<bestCost){best=tray;bestCost=cost;bestRoads=coveredRoads;}
  if(preferredSide&&tray.side===preferredSide&&!coveredControls&&!coversSite&&cost<preferredCost){
   preferred=tray;preferredCost=cost;preferredRoads=coveredRoads;
  }
 }
 return preferred&&preferredRoads<=bestRoads?preferred:best;
}

function kingdomControlEdgePlacement(id,width,height,occupied,left,right,minY,bottom){
 const xs=[right-width,...occupied.flatMap(rect=>[rect.x-width,rect.x+rect.w])].sort((a,b)=>b-a);
 const ys=[bottom-height,...occupied.flatMap(rect=>[rect.y-height,rect.y+rect.h])].sort((a,b)=>b-a);
 for(const y of ys)for(const x of xs){
  if(x<left||x+width>right||y<minY||y+height>bottom)continue;
  const candidate={id,x,y,w:width,h:height};
  if(occupied.every(other=>!kingdomRectOverlap(candidate,other)))return candidate;
 }
 return null;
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
 const choosing=view.gate?.choosing;
 const choiceWidth=Math.min(landscape&&span<480?260:288,span),choiceHeight=64;
 const confirmWidth=choosing?Math.ceil(choiceWidth*.53):landscape?116:108;
 const routeChoice=choosing?{x:right-choiceWidth,y:bottom-choiceHeight-48-6,w:choiceWidth,h:48}:null;
 const buttons=[
  {id:'pause',x:topRight-tap,y:controlsY,w:tap,h:tap},
  {id:'speed',x:topRight-tap*2-4,y:controlsY,w:tap,h:tap},
  {id:'sound',x:topRight-tap*3-8,y:controlsY,w:tap,h:tap},
  {id:view.canContinueCampaign?'continue-campaign':'levels',x:levelX,y:landscape?top:top+48,w:levelWidth,h:tap},
  {id:'zoom',x:dockZoom?left:landscape?topRight-toolsWidth:right-48,y:dockZoom?bottom-tap:landscape?controlsY:top+48,w:tap+4,h:tap},
  {id:view.breachReturn?'breach-return':view.gate?.preview&&view.gate.available?'gate-confirm':'start',disabled:view.gate?.preview&&view.gate.waitingForHeavy,x:right-confirmWidth,y:bottom-(choosing?choiceHeight:actionTap),w:confirmWidth,h:choosing?choiceHeight:actionTap}
 ];
 const laneBattle=view.state?.phase==='wave'&&view.state.levelConfig?.tacticalUpgrades&&!view.state.routeGate;
 const actionSpan=choosing?choiceWidth:landscape?(laneBattle?confirmWidth+6:230):108;
 if(view.gate){
  buttons.push(choosing?{id:'gate-keep',x:right-choiceWidth,y:bottom-choiceHeight,w:choiceWidth-confirmWidth-6,h:choiceHeight}
   :{id:'gate',x:right-actionSpan,y:bottom-(landscape?actionTap:96),w:108,h:actionTap});
 }else if(view.state?.phase==='build'&&!view.state.done){
  buttons.push({id:'scout',x:right-actionSpan,y:bottom-(landscape?actionTap:96),w:108,h:actionTap});
 }
 const lootWidth=90,repairChoiceWidth=68,repairChoiceGap=5,repairPairWidth=repairChoiceWidth*2+repairChoiceGap;
 const mapWidth=compact?112:140;
 const mapVisible=kingdomMapVisible(width,height,view)&&(!choosing||landscape);
 const lootReserve=actionSpan+lootWidth+6;
 const mapInlineWithLoot=mapVisible&&!dockZoom&&span>=mapWidth+lootReserve+110;
 const inlineLootFits=span>=lootReserve+(dockZoom?tap+12:0)+(view.settingRally?tap+12:0);
 const choicesNarrow=view.repairChoices&&view.loot&&span<lootReserve+(dockZoom?tap+12:mapInlineWithLoot?mapWidth+8:0)+repairPairWidth;
 const lootInline=landscape&&inlineLootFits&&!choicesNarrow;
 const compactRepairLoot=choicesNarrow&&height<300;
 const loot=view.loot?{id:view.loot.ready?'loot':'loot-status',
  x:right-(lootInline?lootReserve:compactRepairLoot?44:landscape?lootWidth:108),
  y:bottom-(lootInline?actionTap:landscape?actionTap*2+6:146),w:compactRepairLoot?44:landscape?lootWidth:108,h:actionTap}:null;
 if(loot)buttons.push(loot);
 const reserved=loot&&lootInline?actionSpan+lootWidth+6:actionSpan;
 const repairRoutes=view.repairRoutes??[];
 const map=mapVisible&&(!landscape||!dockZoom&&span>=mapWidth+reserved+110)
  ?landscape?{x:left,y:bottom-52,w:mapWidth,h:52}:{x:left,y:bottom-128,w:Math.min(188,width-144),h:78}
  :null;
 const hintX=landscape&&map?map.x+map.w+8:dockZoom?left+tap+12:left;
 const rallyCancel=view.settingRally&&landscape?{id:'rally',x:hintX,y:bottom-tap,w:tap+4,h:tap}:null;
 if(rallyCancel){
  buttons.push(rallyCancel);
 }else if(view.repairChoices){
  const raise=right-reserved-hintX<repairPairWidth;
  const y=raise?bottom-actionTap-tap-6:bottom-tap;
  view.repairChoices.forEach((choice,i)=>buttons.push({id:`repair-site:${choice.slot}`,choice,
   x:hintX+i*(repairChoiceWidth+repairChoiceGap),y,w:repairChoiceWidth,h:tap}));
 }else if(repairRoutes.length){
  const space=right-reserved-hintX-8,gap=5;
  const available=Math.floor((space-(repairRoutes.length-1)*gap)/repairRoutes.length);
  const wideReport=repairRoutes.some(route=>route.comparison||route.retry||route.repaired||route.followUp!=null);
  const raise=wideReport&&available<76||(view.fordReport||loot)&&available<44;
  const w=raise?(wideReport?88:76):Math.min(96,available),y=raise?bottom-actionTap-tap-6:bottom-tap;
  repairRoutes.forEach((route,i)=>buttons.push({id:route.count?`repair-route:${route.id}`:`ford-status:${route.id}`,route,x:hintX+i*(w+gap),y,w,h:tap}));
 }
 const breaches=view.laneBreaches??[];
 if(breaches.length){
  const gap=5,preferredX=hintX+(rallyCancel?rallyCancel.w+8:0);
  const available=Math.floor((right-reserved-preferredX-8-gap)/2);
  const raised=available<44;
  const w=raised?80:Math.min(86,available),x=raised?left:preferredX;
  const y=raised?Math.min(bottom-actionTap-tap-6,map?map.y-tap-6:Infinity):bottom-tap;
  for(const breach of breaches){
   const index=breach.route==='south'?1:0;
   buttons.push({id:`breach-focus:${breach.route}`,breach,x:x+index*(w+gap),y,w,h:tap});
  }
 }
 const status={x:left,y:top+3,w:statusWidth,h:36};
 let gateMarker=null;
 if(view.gate&&!view.gate.choosing&&!view.settingRally&&(view.gate.preparing||view.gate.available)){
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
  const compactFordMenu=!!(view.gate?.training&&view.gate.choosing&&compact&&!managing&&items.length>4);
  const idealWidth=managing?Math.max(48,tap):compactFordMenu?44:compact?64:76;
  const obstacles=[map,gateMarker,...buttons,...(view.gate?.training&&view.gate.preview?[routeChoice]:[])].filter(Boolean);
  const availableHeight=floor-ceiling;
  const plainHeader=view.buildingInfo?.details&&availableHeight>=116?60:44;
  const traySpan=compactRepairLoot&&span>=items.length*50+62?span-50:span;
  const place=(columns,lines,preferredSide)=>{
   const sideDetails=landscape&&lines&&availableHeight<98+lines.length*16;
   const gap=sideDetails?5:managing?8:6,rows=Math.ceil(items.length/columns);
   const detailWidth=sideDetails?Math.min(218,traySpan-18-columns*(44+gap)):0;
   const cardWidth=Math.min(idealWidth,Math.floor((traySpan-18-detailWidth+gap)/columns)-gap);
   const header=lines?(sideDetails?42:42+lines.length*16):plainHeader;
   const cardHeight=Math.max(48,Math.min(managing?52:compact?60:72,Math.floor((availableHeight-header-8-(rows-1)*gap)/rows)));
   const summaryWidth=Math.min(216,60+(view.buildingInfo?.stats?.length??0)*9);
   const headerWidth=view.buildingInfo?.repairLegend?252:summaryWidth;
   const width=Math.min(traySpan,Math.max(managing?(lines?286:Math.max(168,headerWidth)):170,columns*(cardWidth+gap)+18-gap+detailWidth));
   const height=header+8+Math.max(rows*(cardHeight+gap)-gap,sideDetails?lines.length*12:0);
   const panel=kingdomBuildTray(width,height,anchor,{x:left,y:ceiling,w:traySpan,h:Math.max(height,availableHeight)},obstacles,
    view.roadMarks??[],view.repairRoadMarks??[],preferredSide);
   return {panel,cardWidth,cardHeight,gap,header,sideDetails,detailWidth};
  };
  const canGrid=!managing&&landscape&&items.length>4&&(compactFordMenu||availableHeight>=plainHeader+8+2*48+6);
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
 if(view.overlay?.type==='ford-decision'){
  const w=Math.min(420,span),h=Math.min(230,bottom-top),x=centerX-w/2,y=centerY-h/2;
  dialog={x,y,w,h};
  const mode=view.overlay.mode,ids=mode==='build'?['ford-decision-back']:mode==='waiting'?['ford-decision-back']:
   mode==='lesson'?['ford-decision-back','ford-decision-keep','ford-decision-confirm']:['ford-decision-back','ford-decision-confirm'];
  const gap=8,buttonWidth=(w-24-gap*(ids.length-1))/ids.length;
  overlayButtons=ids.map((id,index)=>({id,x:x+12+index*(buttonWidth+gap),y:y+h-52,w:buttonWidth,h:44,primary:id==='ford-decision-confirm'}));
 }else if(view.overlay?.type==='levels'){
  const columns=landscape||width>=560?2:1;
  const pageSize=5,pageCount=Math.ceil(view.overlay.levels.length/pageSize),page=Math.max(0,Math.min(view.overlay.page??0,pageCount-1));
  const first=page*pageSize,visibleLevels=view.overlay.levels.slice(first,first+pageSize),showTrial=!!view.trial&&page===0;
  const rows=Math.ceil((visibleLevels.length+(showTrial?1:0))/columns);
  const short=landscape&&bottom-top<292;
  const gap=short?46:51,firstRow=short?42:56,footer=short?60:72;
  const w=Math.min(columns===2?560:350,span),h=firstRow+footer+rows*gap,x=centerX-w/2,y=centerY-h/2;
  const cardWidth=(w-48-(columns-1)*8)/columns;
  levelPanel={x,y,w,h,headingY:firstRow-18,page,pageCount};
  overlayButtons=visibleLevels.map((level,index)=>({id:`campaign:${first+index}`,levelIndex:first+index,x:x+24+index%columns*(cardWidth+8),y:y+firstRow+Math.floor(index/columns)*gap,w:cardWidth,h:44,...level}));
  if(showTrial){
   const index=visibleLevels.length;
   overlayButtons.push({id:'levels-trial',x:x+24+index%columns*(cardWidth+8),y:y+firstRow+Math.floor(index/columns)*gap,w:cardWidth,h:44,active:view.trial.active});
  }
  overlayButtons.push({id:'levels-back',x:centerX-72,y:y+h-(short?52:63),w:144,h:44});
  if(pageCount>1){
   if(page>0)overlayButtons.push({id:'levels-prev',x:centerX-128,y:y+h-(short?52:63),w:48,h:44});
   if(page+1<pageCount)overlayButtons.push({id:'levels-next',x:centerX+80,y:y+h-(short?52:63),w:48,h:44});
  }
 }else if(view.overlay?.type==='scout'){
  const compactBoss=!!view.overlay.bossNotice&&landscape&&bottom-(margin+(safe.top??0))<306;
  const summaryHeight=(view.overlay.lastWave||view.overlay.armor?19:0)+(view.overlay.bossNotice?38:0)+(view.overlay.pacing?19:0);
  const columns=landscape?Math.max(1,view.overlay.routes.length):1;
  const rows=Math.ceil(view.overlay.routes.length/columns);
  const cardHeight=compactBoss?78:view.overlay.bossNotice?112:80,cardGap=cardHeight+7;
  const w=Math.min(columns>1?564:350,span),h=compactBoss?220:130+cardGap*rows+summaryHeight,x=centerX-w/2,y=centerY-h/2;
  const cardWidth=(w-48-(columns-1)*10)/columns;
  scoutPanel={x,y,w,h,compactBoss};
  overlayButtons=view.overlay.routes.map((route,i)=>({id:`scout-route:${route.id}`,x:x+24+i%columns*(cardWidth+10),y:y+(compactBoss?77:57+summaryHeight)+Math.floor(i/columns)*cardGap,w:cardWidth,h:cardHeight}));
  overlayButtons.push({id:'scout-back',x:centerX-72,y:y+h-(compactBoss?50:63),w:144,h:44});
 }else if(view.overlay?.type==='ford-opening'){
  const w=Math.min(414,span),h=202,x=centerX-w/2,y=centerY-h/2;
  dialog={x,y,w,h};
  const cardW=(w-57)/2;
  overlayButtons=[
   {id:'ford-north',x:x+24,y:y+80,w:cardW,h:62,bridge:'north'},
   {id:'ford-south',x:x+33+cardW,y:y+80,w:cardW,h:62,bridge:'south'},
   {id:view.canContinueCampaign?'continue-campaign':'levels',x:centerX-56,y:y+149,w:112,h:44}
  ];
 }else if(view.overlay?.type==='welcome'){
  const challenge=!!view.overlay.challengeBridge;
  const armorRaid=challenge&&view.overlay.armorRaid;
  const armorPrimary=armorRaid&&(view.overlay.draft?view.overlay.draft.version==='armor'
   :armorRaid.repair||armorRaid.clears<2&&!view.overlay.challengeRepair);
  const w=Math.min(520,span),stacked=!challenge&&w<345;
  const challengeY=view.overlay.lastChallengeResult?73:60,challengeH=64;
  const cardH=challenge?64:94,cardY=challenge?challengeY+challengeH+4:60;
  const h=cardY+cardH*(stacked?2:1)+(stacked?8:0)+24,x=centerX-w/2,y=centerY-h/2;
  dialog={x,y,w,h};
  const cardWidth=stacked?w-48:armorRaid?(w-66)/3:(w-57)/2;
  overlayButtons=[{id:'tutorial-trial',x:x+24,y:y+cardY,w:cardWidth,h:cardH,primary:!challenge},
   {id:'welcome-campaign',x:stacked?x+24:x+33+cardWidth,y:y+cardY+(stacked?cardH+8:0),w:cardWidth,h:cardH}];
  if(armorRaid)overlayButtons.push({id:'ford-armor',x:x+w-24-cardWidth,y:y+cardY,w:cardWidth,h:cardH,primary:armorPrimary});
  if(challenge){
   const swapWidth=Math.min(128,Math.floor((w-57)*.35));
   overlayButtons.unshift(
    {id:'welcome-challenge',x:x+24,y:y+challengeY,w:w-57-swapWidth,h:challengeH,primary:!armorPrimary},
    {id:'welcome-challenge-swap',x:x+w-24-swapWidth,y:y+challengeY,w:swapWidth,h:challengeH}
   );
  }
 }else if(view.overlay?.trial&&!view.overlay.reportOpen){
  const replay=fordReplayPrimary(view.overlay);
  const campaign=view.canContinueCampaign?'continue-campaign':'levels';
  const armorComplete=view.overlay.armorClears===2&&replay==='ford-swap';
  const primary=armorComplete?campaign:replay;
  const secondary=armorComplete?replay:campaign;
  const offer=fordOffersFlank(view.overlay);
  const extraOffer=offer&&(primary==='retry'||view.overlay.report.peakLeak);
  const actionHeight=offer?62:46;
  const extraSummary=fordTrialResultSummary(view.overlay)[1]?18:0;
  const {armorRaid,armorClears}=view.overlay;
  const armorOffer=armorRaid?50:0;
  const armorProgress=armorClears!=null?20:0;
  const armorPrimary=armorRaid&&armorRaid.clears<2&&view.overlay.type==='win'&&!view.overlay.report.peakLeak;
  const w=Math.min(382,span),h=(extraOffer?194:146)+actionHeight-46+extraSummary+armorOffer+armorProgress;
  const x=centerX-w/2,y=centerY-h/2;
  dialog={x,y,w,h};
  const buttonY=y+(extraOffer?128:80)+extraSummary+armorOffer+armorProgress,gap=8,reportWidth=48,secondaryWidth=Math.min(110,Math.floor(w*(offer ? .24 : .29)));
  const primaryWidth=w-48-reportWidth-secondaryWidth-gap*2;
  const main={id:primary,x:x+24+reportWidth+gap,y:buttonY,w:primaryWidth,h:actionHeight,primary:!armorPrimary};
  overlayButtons=[{id:'trial-report-details',x:x+24,y:buttonY,w:reportWidth,h:actionHeight},
   extraOffer?{...main,id:primary==='retry'?'ford-variant':'retry',primary:false}:main,
   {id:secondary,x:x+w-24-secondaryWidth,y:buttonY,w:secondaryWidth,h:actionHeight}];
  if(extraOffer){
   const mainWidth=Math.min(200,w-48);
   overlayButtons.push({...main,x:centerX-mainWidth/2,y:y+76,w:mainWidth,h:46});
  }
  if(armorOffer){
   const width=Math.min(w-48,200);
   overlayButtons.push({id:'ford-armor',x:centerX-width/2,y:buttonY-50,w:width,h:44,primary:armorPrimary});
  }
 }else if(view.overlay && view.overlay.type!=='loading'){
  const report=view.overlay.report;
  const unused=view.overlay.unusedLoot;
  const invite=view.overlay.trialInvite&&!view.overlay.supportDetails;
  const laneReport=view.overlay.laneRepairResults?.length||view.overlay.failedWaveLeaks;
  const w=Math.min(landscape?414:350,span);
  const h=['treasure','blueprint'].includes(view.overlay.type)?Math.min(194,bottom-top):view.overlay.battleFacts?Math.min(250,bottom-top):view.overlay.supportDetails?Math.min(view.overlay.earlyBattleFacts?250:218,bottom-top):view.overlay.type==='ford-replay'?166:invite?Math.min(246,bottom-top):report?234:view.overlay.nextHint||unused?242:view.overlay.earlyBattleFacts?218:
   view.overlay.nextName?218:laneReport?212:194;
  const x=centerX-w/2,y=invite?Math.max(top,centerY-h/2):centerY-h/2;
  dialog={x,y,w,h};
  if(unused&&!view.overlay.battleFacts&&!view.overlay.supportDetails)resultLoot={x:centerX-75,y:y+(report?.finalWave?160:report?143:view.overlay.nextHint?153:138),w:150,h:report?.finalWave?20:23,type:unused.type};
  const type=view.overlay.type;
  const replay=type==='ford-replay'?view.overlay.video:null;
  const detailCount=(view.overlay.battleFacts?.length??0)+(view.state?.spearStats?1:0);
  const ids=view.overlay.supportDetails?['support-details-back']:view.overlay.battleDetails?['battle-details-back',...(detailCount>6?['battle-details-page']:[]),...(view.state?.supportLastEnd?['support-details']:[])]:view.overlay.battleFacts?(type==='win'&&view.overlay.nextName?['battle-details','levels','retry','next']:['battle-details','retry','levels']):type==='blueprint'?[]:type==='treasure'?view.overlay.options.map((_,index)=>`${type}:${index}`):replay?(['ready','loading'].includes(replay)?['replay-ad','replay-start']:['replay-start'])
   :type==='error'?(view.overlay.recover?['load-recover','load-retry']:view.state&&!view.overlay.retryOnly?['load-cancel','load-retry']:['load-retry'])
   :type==='confirm'?['confirm-cancel','confirm-accept']:type==='tutorial'?['tutorial-skip','tutorial-next']:type==='lesson'?['lesson-close']
   :view.overlay.reportOpen?fordReplayDetails(view.overlay)
   :type==='win'?(view.overlay.nextName?['levels','retry','next']:['retry','levels'])
   :type==='pause'?(isFordPreparation(view.state)?['ford-reset','power-mode','resume']
    :isFordChallenge(view.state?.trialVersion)?['power-mode','resume']:['wave-mode','power-mode','resume']):['retry'];
  if(!view.overlay.supportDetails&&!view.overlay.battleFacts&&!view.overlay.trial&&(view.overlay.earlyBattleFacts||view.state?.supportLastEnd||view.state?.supportBlocks)&&(type==='win'||type==='lose'))ids.unshift('early-support-details');
  const removeCard=type==='confirm'&&view.overlay.action?.type==='remove'?options.find(item=>item.id==='remove'):null;
  // Keep the destructive confirmation outside the original tap area.
  const buttonGap=type==='treasure'?6:removeCard?Math.max(10,removeCard.w):10;
  const buttonWidth=ids.length===1?172:(w-(type==='treasure'?24:54)-(ids.length-1)*buttonGap)/ids.length;
  const start=centerX-(buttonWidth*ids.length+(ids.length-1)*buttonGap)/2;
  const primary=view.overlay.reportOpen?null:ids.at(-1);
  const buttonBottom=type==='treasure'&&h<170?50:view.overlay.battleFacts?54:replay?62:invite||report?52:unused&&view.overlay.failedWaveLeaks?68:view.overlay.nextHint||unused?60:73;
  overlayButtons=ids.map((id,index)=>({id,x:start+index*(buttonWidth+buttonGap),y:y+h-buttonBottom,w:buttonWidth,h:invite||report||unused?44:48,primary:id===primary,disabled:replay==='loading'}));
  if(type==='pause'&&view.modeMenu){
   const width=Math.min(94,w/4);
   overlayButtons.push({id:'mode-menu',x:x+w-width-12,y:y+9,w:width,h:34});
  }
  if(['win','lose'].includes(type)&&view.modeMenu&&!view.overlay.supportDetails&&!view.overlay.battleDetails){
   const width=Math.min(94,w/4);
   overlayButtons.push({id:'mode-menu',x:x+w-width-12,y:y+9,w:width,h:34});
  }
  if(removeCard&&kingdomRectOverlap(removeCard,overlayButtons[1])){
   const [cancel,accept]=overlayButtons;
   [cancel.x,accept.x]=[accept.x,cancel.x];
  }
  if(invite){
   const inviteWidth=unused?(w-54-8)/2:Math.min(210,w-54);
   overlayButtons.push({id:'trial-invite',x:unused?x+27:centerX-inviteWidth/2,y:y+h-102,w:inviteWidth,h:44});
   if(resultLoot)Object.assign(resultLoot,{x:x+w-27-inviteWidth,y:y+h-92,w:inviteWidth});
  }
 }
 const hintLeft=hintX+(rallyCancel?rallyCancel.w+8:0),hintY=bottom-41;
 const hintRight=Math.min(right,...buttons.filter(button=>button.x>=hintLeft&&button.y+button.h>hintY).map(button=>button.x-8));
 const showInfo=view.buildingInfo&&!view.hint&&!tray;
 const showHint=view.hint&&(!tray||view.hint!=='点按建造 · 长按看范围')&&!repairRoutes.length&&!view.repairChoices;
 const hintWidth=Math.min(hintRight-hintLeft,showInfo?252:Math.max(78,(view.hint?.length??0)*12+16));
 let hint=hintWidth>=66&&!breaches.length&&(showInfo||showHint)?{x:hintLeft,y:hintY+(showInfo?0:10),w:hintWidth,h:showInfo?41:27}:null;
 const reinforceHint=view.hint?.includes(' · 可补塔');
 if(reinforceHint&&tray)hint=null;
 if(reinforceHint&&showHint&&!tray&&!breaches.length&&(!hint||hint.w<120)){
  const raised={x:left,y:Math.min(map?.y??bottom-actionTap,bottom-actionTap)-41,w:Math.min(180,right-left),h:35};
  if(raised.y>=top&&buttons.every(button=>!kingdomRectOverlap(raised,button))&&(!map||!kingdomRectOverlap(raised,map)))hint=raised;
 }
 const chrome=[status,...buttons,...(title.w>=66?[title]:[]),...[map,tray,hint,routeChoice].filter(Boolean)];
 if(gateMarker&&[tray,hint].some(rect=>rect&&kingdomRectOverlap(rect,gateMarker)>0))gateMarker=null;
 if(view.state?.barricade&&['build','wave'].includes(view.state.phase)&&!view.state.done&&!view.overlay){
  const occupied=[...buttons,...options,map,tray,closeSelection,gateMarker,status,title,capsule,hint,routeChoice].filter(Boolean);
  const width=height<260?108:88,controlHeight=actionTap;
  const candidates=[];
  for(let y=bottom-controlHeight;y>=top+tap+8;y-=controlHeight+6)for(let x=right-width;x>=left;x-=width+6)candidates.push({id:'barricade-repair',x,y,w:width,h:controlHeight});
  let place=candidates.find(rect=>occupied.every(other=>!kingdomRectOverlap(rect,other)));
  if(!place)place=kingdomControlEdgePlacement('barricade-repair',width,controlHeight,occupied,left,right,top+tap+8,bottom);
  if(!place){
   place=kingdomControlEdgePlacement('barricade-repair',44,44,occupied,left,right,top+tap+8,bottom);
   if(place)place.compact=true;
  }
  if(place){if(width===44)place.compact=true;buttons.push(place);chrome.push(place);}
 }
 if(view.state?.supportCharges>0&&!view.state.done&&!view.overlay){
  const occupied=[...buttons,...options,map,tray,closeSelection,gateMarker,status,title,capsule,hint,routeChoice].filter(Boolean);
  const supportWidth=height<260?108:88,supportHeight=actionTap;
  const candidates=[];
  for(let y=bottom-supportHeight;y>=top+tap+8;y-=supportHeight+6)for(let x=right-supportWidth;x>=left;x-=supportWidth+6)candidates.push({id:'support',x,y,w:supportWidth,h:supportHeight});
  let place=candidates.find(rect=>occupied.every(other=>!kingdomRectOverlap(rect,other)));
  // Try control edges when the coarse grid skips a usable gap.
  if(!place)place=kingdomControlEdgePlacement('support',supportWidth,supportHeight,occupied,left,right,top+tap+8,bottom);
  if(!place){
   place=kingdomControlEdgePlacement('support',44,44,occupied,left,right,top+tap+8,bottom);
   if(place)place.compact=true;
  }
  if(place){if(supportWidth===44)place.compact=true;buttons.push(place);chrome.push(place);}
 }
 let supportNotice=null;
 const supportEnd=view.state?.supportLastEnd;
 if(!view.overlay&&view.state?.phase==='build'&&!view.state.done&&supportEnd&&supportEnd.wave===view.state.wave&&(repairRoutes.length||view.repairChoices)){
  const w=Math.min(116,span),h=28,occupied=[...buttons,...options,status,title.w>=66?title:null,map,tray,closeSelection,gateMarker,capsule,routeChoice].filter(Boolean);
  for(let y=top+tap+6;y+h<=bottom&&!supportNotice;y+=8)for(let x=left;x+w<=right;x+=8){
   const candidate={x,y,w,h};
   if(occupied.every(rect=>!kingdomRectOverlap(candidate,rect))){supportNotice=candidate;break;}
  }
  if(supportNotice)chrome.push(supportNotice);
 }
 let spearHint=null;
 if(!view.overlay&&!hint&&view.state?.phase==='build'&&!view.state.done&&view.state.treasure==='spear'&&!view.state.spearTower&&
  ['先建攻击塔，再装备黄金枪','选择攻击塔装备黄金枪','选择新塔装备黄金枪','点穿刺图标装备黄金枪'].includes(view.hint)){
  const w=Math.min(220,span),h=28,occupied=[...buttons,...options,status,title.w>=66?title:null,map,tray,closeSelection,gateMarker,capsule,routeChoice,supportNotice].filter(Boolean);
  for(let y=top+tap+6;y+h<=bottom&&!spearHint;y+=8)for(let x=left;x+w<=right;x+=8){
   const candidate={x,y,w,h};
   if(occupied.every(rect=>!kingdomRectOverlap(candidate,rect))){spearHint=candidate;break;}
  }
  if(spearHint)chrome.push(spearHint);
 }
 let gateSummary=null;
 if(!view.overlay&&view.gate?.training&&view.gate.preview){
  const h=66;
  const capsuleRect=capsule?{x:capsule.left,y:capsule.top,w:capsule.right-capsule.left,h:capsule.bottom-capsule.top}:null;
  const occupied=[...buttons,...options,status,title.w>=66?title:null,map,tray,closeSelection,gateMarker,hint,routeChoice,supportNotice,spearHint,capsuleRect].filter(Boolean);
  let bestEnemyOverlap=Infinity;
  for(const width of [196,166]){
   const w=Math.min(width,span);
   for(let y=bottom-h;y>=top&&bestEnemyOverlap>0;y-=6)for(let x=right-w;x>=left;x-=6){
    const candidate={x,y,w,h};
    if(occupied.some(rect=>kingdomRectOverlap(candidate,rect)))continue;
    const enemyOverlap=(view.gateEnemies??[]).reduce((sum,rect)=>sum+kingdomRectOverlap(candidate,rect),0);
    if(enemyOverlap<bestEnemyOverlap){gateSummary=candidate;bestEnemyOverlap=enemyOverlap;}
    if(!enemyOverlap)break;
   }
   if(bestEnemyOverlap===0)break;
  }
  if(gateSummary)chrome.push(gateSummary);
 }
 const spearTrayHint=!view.overlay&&!hint&&!spearHint&&!!tray&&view.hint==='点穿刺图标装备黄金枪'&&options.some(item=>item.id==='equip-spear');
 const supportNoticeFallback=!view.overlay&&!supportNotice&&view.state?.phase==='build'&&!view.state.done&&supportEnd&&supportEnd.wave===view.state.wave&&(repairRoutes.length||view.repairChoices);
 return {top:0,bottom:height,buttons,options,overlayButtons,map,scoutPanel,levelPanel,dialog,tray,closeSelection,status,title,chrome,hint,supportNotice,supportNoticeFallback,spearHint,spearTrayHint,gateMarker,loot,resultLoot,routeChoice,gateSummary};
}

function fordOffersFlank({nextTrialVersion,nextRaidRoute}){
 return nextTrialVersion==='flank'&&Boolean(FORD_BRIDGES[nextRaidRoute]);
}

function fordReplayPrimary(detail){
 if(detail.type==='win'&&fordOffersFlank(detail))return 'ford-variant';
 return detail.type==='win'&&!detail.report.peakLeak?'ford-swap':'retry';
}

function fordReplayDetails(detail){
 const needsRepair=detail.type!=='win'||detail.report.peakLeak;
 return ['trial-report-back',needsRepair?'ford-swap':'retry',!needsRepair&&fordOffersFlank(detail)?'ford-swap':'ford-variant'];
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

function fordFinalWaveSummary({finalWave,turns=[]}){
 const turn=turns.find(turn=>turn.wave===finalWave.wave);
 const main=turn?`${turn.count} 名主力改走${FORD_BRIDGES[turn.to]}`:`主力沿原路走${FORD_BRIDGES[finalWave.route]}`;
 const raid=finalWave.raidRoute?` · 侧袭走${FORD_BRIDGES[finalWave.raidRoute]}`:'';
 return `末波 · ${main}${raid}`;
}

function fordBridgeResult(id,leaks){
 return `${FORD_BRIDGES[id]}${leaks[id]?`漏 ${leaks[id]}`:'零漏'}`;
}

function fordBridgeResults(leaks){
 return `${fordBridgeResult('north',leaks)} · ${fordBridgeResult('south',leaks)}`;
}

function fordTrialResultSummary({report,nextTrialVersion,retryComparison}){
 const {peakLeak,finalWave,turns=[]}=report;
 if(nextTrialVersion==='base'){
  const leaks=finalWave?.leaks??report.leaks;
  const follow=retryComparison
   ?`补防前后 · 总漏 ${retryComparison.before} → ${retryComparison.after}`
   :finalWave?fordFinalWaveSummary(report):null;
  return [fordBridgeResults(leaks),follow];
 }
 if(peakLeak){
  const {wave,route,count}=peakLeak;
  return [`第 ${wave} 波${FORD_BRIDGES[route]}漏 ${count}`];
 }
 if(finalWave&&turns.some(turn=>turn.wave===finalWave.wave))return [fordFinalWaveSummary(report)];
 return [turns.length?fordReportHighlight(report,true).join('，'):'两桥全程零漏'];
}

function kingdomStatusCell(status,index){
 const width=status.w/3;
 return {x:status.x+index*width,y:status.y,w:Math.max(0,width-3),h:status.h};
}

function drawKingdomLevels(ctx,images,layout,current,pressed,gameTitle='塔防战役'){
 const {x,y,w,h,headingY,page,pageCount}=layout.levelPanel;
 drawKingdomDialog(ctx,images,{x,y,w,h});
 drawKingdomHeading(ctx,pageCount>1?`${gameTitle} ${page+1}/${pageCount}`:gameTitle,x+w/2,y+headingY,w-48);
 for(const button of layout.overlayButtons){
  const index=button.levelIndex;
  drawKingdomBattlePanel(ctx,button.x,button.y,button.w,button.h,button.locked,index===current||button.id==='levels-trial',pressed===button.id);
  if(button.id==='levels-back'){
   drawKingdomText(ctx,'返回战场',button.x+button.w/2,button.y+22,14,KINGDOM_UI.cream);
   continue;
  }
  if(button.id==='levels-prev'||button.id==='levels-next'){
   drawKingdomText(ctx,button.id==='levels-prev'?'‹':'›',button.x+button.w/2,button.y+22,22,KINGDOM_UI.cream);
   continue;
  }
  if(button.id==='levels-trial'){
   drawKingdomText(ctx,'双渡口试守',button.x+12,button.y+16,14,KINGDOM_UI.gold,'left');
   drawKingdomText(ctx,'3 波',button.x+12,button.y+32,11,KINGDOM_UI.cream,'left');
   if(button.active)drawKingdomGlyph(ctx,'turn',button.x+button.w-20,button.y+22,17,KINGDOM_UI.gold);
   continue;
  }
  const status=button.locked?'lock':button.rating?null:button.cleared?'check':index===current?'turn':null;
  const color=button.locked?KINGDOM_UI.muted:button.cleared?'#b9dfa9':index===current?KINGDOM_UI.gold:KINGDOM_UI.cream;
  const nameWidth=button.w-(button.rating?64:status?44:24);
  if(button.waves){
   drawKingdomText(ctx,`${index+1}  ${button.name}`,button.x+12,button.y+16,14,button.locked?KINGDOM_UI.muted:KINGDOM_UI.cream,'left',nameWidth);
   drawKingdomText(ctx,`${button.waves} 波`,button.x+12,button.y+32,11,KINGDOM_UI.muted,'left');
  }else drawKingdomText(ctx,`${index+1}  ${button.name}`,button.x+12,button.y+22,14,color,'left',nameWidth);
  if(status)drawKingdomGlyph(ctx,status,button.x+button.w-19,button.y+22,17,color);
  else if(button.rating)drawKingdomText(ctx,'★'.repeat(button.rating),button.x+button.w-12,button.y+22,12,color,'right');
 }
}

function kingdomMapPlot(map){
 return {x:map.x+8,y:map.y+7,w:map.w-16,h:map.h-14};
}

function drawKingdomTacticalMap(ctx,images,map,navigation,quietPanels=false){
 if(quietPanels)drawKingdomBattlePanel(ctx,map.x,map.y,map.w,map.h,false,navigation.castleHit);
 else drawKingdomPanel(ctx,images,'plaque',map.x,map.y,map.w,map.h);
 const plot=kingdomMapPlot(map);
 const xAt=x=>plot.x+Math.max(0,Math.min(1000,x))*plot.w/1000;
 const yAt=y=>plot.y+Math.max(0,Math.min(550,y))*plot.h/550;
 const trace=path=>{
  ctx.beginPath();
  path.forEach(([x,y],i)=>i?ctx.lineTo(xAt(x),yAt(y)):ctx.moveTo(xAt(x),yAt(y)));
 };
 ctx.save();
 ctx.fillStyle='#263425';
 ctx.fillRect(plot.x,plot.y,plot.w,plot.h);
 ctx.lineCap='round';
 ctx.lineJoin='round';
 ctx.strokeStyle='#ccb083';
 ctx.lineWidth=2.4;
 for(const path of navigation.paths){
  trace(path);ctx.stroke();
 }
 const {left,top,right,bottom}=navigation.camera;
 ctx.fillStyle='#f8d36f16';
 ctx.fillRect(xAt(left),yAt(top),xAt(right)-xAt(left),yAt(bottom)-yAt(top));
 ctx.strokeStyle='#f0d69c';
 ctx.lineWidth=1;
 ctx.strokeRect(xAt(left),yAt(top),xAt(right)-xAt(left),yAt(bottom)-yAt(top));
 for(const {route,path} of navigation.breachedLanes??[]){
  trace(path);
  ctx.strokeStyle='#182a23';ctx.lineWidth=6;ctx.stroke();
  ctx.strokeStyle=KINGDOM_ROUTES[route].color;ctx.lineWidth=3.6;ctx.stroke();
 }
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
 const {x,y,w,h,compactBoss}=layout.scoutPanel,text=drawKingdomText;
 drawKingdomDialog(ctx,images,{x,y,w,h});
 const threats=[...new Set(scout.routes.flatMap(route=>route.units.filter(unit=>unit.threat).map(unit=>`${unit.name}${unit.threat}`)))];
 if(threats.length)text(ctx,`第${scout.wave}波 · ${threats.join(' · ')}`,x+w/2,y+(compactBoss?20:35),15,KINGDOM_UI.ink,'center',w-48);
 else drawKingdomHeading(ctx,`第${scout.wave}波敌情`,x+w/2,y+(compactBoss?20:35),w-48);
 if(!compactBoss&&scout.lastWave)text(ctx,`上一波 · ${scout.lastWave}`,scout.armor?x+24:x+w/2,y+59,13,KINGDOM_UI.ink,scout.armor?'left':'center',scout.armor?w*.52-24:w-48);
 if(!compactBoss&&scout.armor)text(ctx,`重甲抗箭 ${scout.armor}%`,scout.lastWave?x+w-24:x+w/2,y+59,13,KINGDOM_UI.ink,scout.lastWave?'right':'center',scout.lastWave?w*.45-24:w-48);
 if(scout.pacing)text(ctx,scout.pacing,x+w/2,y+59+(scout.lastWave||scout.armor?19:0),12,KINGDOM_UI.ink,'center',w-48);
 if(scout.bossNotice){
  const top=y+(compactBoss?42:58+(scout.lastWave||scout.armor?19:0));
  text(ctx,scout.bossNotice.title,x+w/2,top,14,KINGDOM_UI.ink,'center',w-48);
  if(compactBoss&&scout.armor){
   if(scout.bossNotice.detail)text(ctx,scout.bossNotice.detail,x+24,top+18,13,KINGDOM_UI.ink,'left',(w-48)*.58);
   text(ctx,`重甲抗箭 ${scout.armor}%`,x+w-24,top+18,13,KINGDOM_UI.ink,'right',(w-48)*.42);
  }else if(scout.bossNotice.detail)text(ctx,scout.bossNotice.detail,x+w/2,top+18,13,KINGDOM_UI.ink,'center',w-48);
 }
 for(const [i,route] of scout.routes.entries()){
  const card=layout.overlayButtons[i],info=KINGDOM_ROUTES[route.id]??KINGDOM_ROUTES.main;
  drawKingdomBattlePanel(ctx,card.x,card.y,card.w,card.h,false,!!route.leaks,pressed===card.id);
  text(ctx,info.label,card.x+12,card.y+(compactBoss?11:15),14,info.color,'left');
  const routeAction=route.leaks?(route.id==='main'?`上波漏${route.leaks} · 查看入口 ›`:`上波漏${route.leaks} · 去补防 ›`):'查看入口 ›';
  text(ctx,routeAction,card.x+card.w-12,card.y+(compactBoss?11:15),12,route.leaks?KINGDOM_UI.gold:KINGDOM_UI.cream,'right');
  const columns=scout.bossNotice?Math.min(2,route.units.length):route.units.length;
  const column=(card.w-20)/columns;
  for(const [index,unit] of route.units.entries()){
   const center=card.x+10+(index%columns+.5)*column,row=Math.floor(index/columns);
   const portrait=images[`portrait-${unit.sprite}`];
   if(scout.bossNotice){
    const size=compactBoss?22:30,rowHeight=compactBoss?25:38,unitTop=compactBoss?23:25;
    if(portrait)ctx.drawImage(portrait,center-column/2+2,card.y+unitTop+row*rowHeight,size,size-2);
    text(ctx,`${unit.name} ×${unit.count}`,center+size/2-3,card.y+unitTop+size/2+row*rowHeight,12,KINGDOM_UI.cream,'center',column-size-6);
   }else{
    if(portrait)ctx.drawImage(portrait,center-24,card.y+22,36,32);
    text(ctx,`×${unit.count}`,center+17,card.y+42,14,KINGDOM_UI.gold);
    text(ctx,unit.name,center,card.y+64,12,KINGDOM_UI.cream,'center',column-6);
   }
  }
 }
 const back=layout.overlayButtons.at(-1);
 drawKingdomBattlePanel(ctx,back.x,back.y,back.w,back.h,false,false,pressed===back.id);
 text(ctx,'返回布防',back.x+back.w/2,back.y+back.h/2,14,KINGDOM_UI.cream);
}

function drawKingdomHud(ctx,width,height,view,images){
 const layout=view.layout??kingdomHudLayout(width,height,view),state=view.state;
 if(view.overlay?.type==='ford-decision'){
  const {x,y,w,h}=layout.dialog,detail=view.overlay,s=detail.snapshot;
  ctx.save();ctx.fillStyle='#1b2a20';ctx.fillRect(0,0,width,height);
  drawKingdomBattlePanel(ctx,x,y,w,h);
  const text=drawKingdomText,cx=x+w/2;
  const compact=h<185,tiny=h<150;
  text(ctx,detail.mode==='build'?'下一波预计 · 尚未改道':'战斗暂停 · 分流决策',cx,y+(tiny?12:18),tiny?12:16,KINGDOM_UI.gold,'center',w-20);
  text(ctx,`入口→北桥/南桥→城堡 · ${FORD_BRIDGES[s.route]}拟改${FORD_BRIDGES[s.next]}`,cx,y+(tiny?27:compact?30:43),tiny?9:compact?11:13,KINGDOM_UI.cream,'center',w-20);
  const rows=detail.mode==='build'?[`预计主力：${FORD_BRIDGES[s.route]} ${s.movable}`,`预计固定侧袭：${fordBridgeCounts(s.fixed)}`,`可引向：${FORD_BRIDGES[s.next]}`]:
   [`已过线：${fordBridgeCounts(s.locked)}`,`可改道：${s.movable?`${FORD_BRIDGES[s.next]} ${s.movable}`:'无'}`,`固定侧袭：${fordBridgeCounts(s.fixed)}`];
  const first=y+(tiny?39:compact?43:58),step=tiny?11:compact?14:Math.min(21,Math.max(14,(h-136)/3));
  rows.forEach((line,index)=>text(ctx,line,x+14,first+index*step,tiny?10:13,KINGDOM_UI.cream,'left',w-28));
  const note=detail.mode==='waiting'?'重甲未过线 · 可改含待出场':detail.mode==='build'?'开战后才能确认':detail.frontDefeated?'重甲已败 · 可改含待出场':'可改人数包含待出场主力';
  text(ctx,note,x+14,y+h-59,tiny?9:compact?10:11,KINGDOM_UI.gold,'left',w-28);
  const labels={'ford-decision-back':detail.mode==='build'?'返回布防':'返回观察','ford-decision-keep':'保留原路','ford-decision-confirm':'确认改道'};
  for(const button of layout.overlayButtons){drawKingdomBattlePanel(ctx,button.x,button.y,button.w,button.h,false,button.primary,view.pressed===button.id);text(ctx,labels[button.id],button.x+button.w/2,button.y+button.h/2,14,KINGDOM_UI.cream,'center',button.w-8);}
  ctx.restore();return layout;
 }
 if(view.overlay?.type==='welcome'){
  ctx.save();
  ctx.fillStyle='#101b15c9';ctx.fillRect(0,0,width,height);
  drawKingdomWelcome(ctx,images,layout,view);
  ctx.restore();return layout;
 }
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
 if(state&&layout.title.w>=66){
  const {x,y,w,h}=layout.title;chrome('plaque',layout.title);
  if(view.gameTitle)text(ctx,view.gameTitle,x+w/2,y+h/2-7,11,KINGDOM_UI.gold,'center',w-12);
  text(ctx,state.levelConfig.name,x+w/2,y+h/2+(view.gameTitle?8:0),view.gameTitle?12:14,KINGDOM_UI.cream,'center',w-16);
 }
 for(const b of layout.buttons){
  if(b.breach){
   const {route,count}=b.breach,{label,color}=KINGDOM_ROUTES[route];
   const cy=b.y+b.h/2;
   drawKingdomBattlePanel(ctx,b.x,b.y,b.w,b.h,false,false,view.pressed===b.id,true);
   text(ctx,`${label}漏 ${count}`,b.x+(b.w-12)/2,cy,13,color,'center',b.w-22);
   drawKingdomGlyph(ctx,'chevron',b.x+b.w-11,cy,12,color);
   continue;
  }
  if(b.choice){
   const {upgrade,price,previewPrice,active}=b.choice;
   const exact=upgrade||previewPrice!==undefined,cost=previewPrice??price;
   const titleY=b.y+b.h/2-8;
   drawKingdomBattlePanel(ctx,b.x,b.y,b.w,b.h,false,active,view.pressed===b.id);
   if(upgrade)drawKingdomGlyph(ctx,'upgrade',b.x+14,titleY,16,KINGDOM_UI.gold);
   else text(ctx,'＋',b.x+14,titleY,17,KINGDOM_UI.gold);
   drawKingdomGlyph(ctx,'coin',b.x+29,titleY,11,KINGDOM_UI.gold);
   text(ctx,exact?cost:`${cost}起`,b.x+38,titleY,12,KINGDOM_UI.gold,'left',b.w-42);
   text(ctx,`${exact?'余':'最多余'} ${state.coins-cost}`,b.x+b.w/2,titleY+18,11,KINGDOM_UI.cream,'center',b.w-8);
   continue;
  }
  if(b.id==='loot'||b.id==='loot-status'){
   const {label,detail,glyph,color}=view.loot;
   const cx=b.x+b.w/2,cy=b.y+b.h/2;
   drawKingdomBattlePanel(ctx,b.x,b.y,b.w,b.h,false,view.loot.ready,view.pressed===b.id);
   if(b.w===44){drawKingdomGlyph(ctx,glyph,cx,cy,23,color);continue;}
   drawKingdomGlyph(ctx,glyph,b.x+12,cy-9,14,color);
   text(ctx,label,cx+6,cy-9,14,color,'center',b.w-28);
   text(ctx,detail,cx,cy+11,11,KINGDOM_UI.cream,'center',b.w-8);
   continue;
  }
  const gate=b.id==='gate'||b.id==='gate-confirm'||b.id==='gate-keep'?view.gate:null;
  const preparation=b.id==='start'?view.campaignPreparation:null;
  const breachReturn=b.id==='breach-return';
  const disabled=b.disabled||!state||(b.id==='start'&&(state.phase!=='build'||state.done||state.paused||preparation==='build'))||(b.id==='pause'&&state.done)||(gate&&!gate.available&&!gate.preparing);
  const previewLesson=b.id==='gate'&&gate&&!gate.preview&&(view.fordPreparationLesson||gate.introSecondWave&&gate.timing==='wait');
  const signal=!disabled&&(preparation==='start'||previewLesson||b.id==='scout'&&view.scoutLesson
   ||gate?.repairTarget&&!gate.preview
   ||gate?.timing==='ready'&&(b.id==='gate-confirm'||!gate.preview)
   ||gate?.guided&&(gate.preview?b.id==='gate-confirm':b.id==='gate'));
  chrome(b.id==='start'||breachReturn||b.id==='scout'||b.route?'plaque':'button',b,disabled,(!disabled&&(b.id==='start'||breachReturn||b.id==='gate-confirm'||gate?.available&&!gate.preview))||!!b.route?.active,signal);
  const color=disabled?KINGDOM_UI.muted:KINGDOM_UI.cream,cx=b.x+b.w/2,cy=b.y+b.h/2;
  if(b.id==='pause'||b.id==='sound')drawKingdomGlyph(ctx,b.id==='pause'?(state?.paused?'play':'pause'):(view.muted?'mute':'sound'),cx,cy,20,color);
  else if(b.id==='zoom')drawKingdomGlyph(ctx,view.fit?'zoom':'overview',cx,cy,23,color);
  else if(b.id==='rally')drawKingdomGlyph(ctx,'close-selection',cx,cy,25,color);
  else if(gate?.intro&&b.id==='gate-confirm'){
   text(ctx,FORD_BRIDGES[gate.next],cx,cy-10,22,KINGDOM_ROUTES[gate.next].color);
   text(ctx,'确认改道',cx,cy+12,14,KINGDOM_UI.cream);
  }
  else if(previewLesson&&gate.timingLesson){
   text(ctx,`重甲留${FORD_BRIDGES[gate.route]}`,cx,cy-10,16,KINGDOM_ROUTES[gate.route].color,'center',b.w-12);
   text(ctx,`轻兵引${FORD_BRIDGES[gate.next]}`,cx,cy+11,16,KINGDOM_ROUTES[gate.next].color,'center',b.w-12);
  }
  else if(gate?.intro||previewLesson){
   const label=gate.used?'闸门已用':gate.preview?'取消预览':'分流闸门';
   const prompt=previewLesson?(gate.preparing?'先点此预览':'过线自动暂停'):signal?`把敌人引到${FORD_BRIDGES[gate.next]}`:null;
   if(prompt){
    drawKingdomGlyph(ctx,'route-fork',cx-32,cy-8,19,KINGDOM_UI.signal);
    text(ctx,label,cx+11,cy-8,15,color,'center',b.w-36);
    text(ctx,prompt,cx,cy+11,12,KINGDOM_UI.signal,'center',b.w-12);
   }else text(ctx,label,cx,cy,15,color,'center',b.w-12);
  }
  else if(gate?.choosing){
   const confirm=b.id==='gate-confirm';
   const bridge=confirm?gate.next:gate.route;
   text(ctx,confirm?`改走${FORD_BRIDGES[bridge]}`:'保留原路',cx,b.y+19,21,color,'center',b.w-12);
   text(ctx,confirm?`${gate.movable} 名轻兵`:`全队走${FORD_BRIDGES[bridge]}`,cx,b.y+44,confirm?22:18,KINGDOM_ROUTES[bridge].color,'center',b.w-12);
  }
  else if(b.id==='gate-confirm'&&gate.timingLesson){
   const ready=gate.timing==='ready';
   const label=disabled?'等重甲过线':ready?'现在改道':'仍可改道';
   const detail=disabled?`轻兵引${FORD_BRIDGES[gate.next]}`:ready?`${gate.movable} 名轻兵`:`${gate.movable} 敌可改`;
   text(ctx,label,cx,cy-10,17,color,'center',b.w-12);
   text(ctx,detail,cx,cy+11,ready?17:14,disabled?color:KINGDOM_ROUTES[gate.next].color,'center',b.w-12);
  }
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
  else if(gate?.keptOriginal){
   text(ctx,'已保留原路',cx,cy-8,15,color);
   text(ctx,`全部走${FORD_BRIDGES[gate.route]}`,cx,cy+11,13,color);
  }
  else if(signal&&gate?.timing==='ready'){
   text(ctx,gate.timingLesson?'轻兵可改':'后队可改',cx,cy-9,17,KINGDOM_UI.signal);
   text(ctx,'点按预览',cx,cy+12,12,KINGDOM_UI.cream);
  }
  else if(gate?.introSecondWave&&!gate.available){
   text(ctx,'已过岔口',cx,cy-8,15,color);
   text(ctx,'本波无法改道',cx,cy+11,13,color);
  }
  else if(gate){
   const destination=FORD_BRIDGES[gate.next],current=FORD_BRIDGES[gate.route];
   const label=gate.preview?(view.fordPreparationLesson?'仅预览':gate.preparing?`预览${destination}`:'取消预览'):'分流闸门';
   const timing=(gate.training?{wait:gate.preview?(gate.timingLesson?'过线自动暂停':'等重甲过线再分流'):'预览可改 · 过线锁定',ready:'后队可改',late:'后队已有敌过线'}
    :{wait:'重甲还可改',ready:'后队可改',late:'后队已有敌过线'})[gate.timing];
   const status=timing??(gate.preview?(view.fordPreparationLesson?'开战后确认':gate.preparing?'开波后可确认':'慢速预览 · 0.5×')
    :gate.repairTarget?`点按${gate.preparing?'预览':'引向'}${destination}`
    :gate.campaignTiming&&gate.preparing?'点按预览换桥'
    :gate.trialFinal?`主力 ${gate.movable} · 固定侧袭 ${gate.fixed.north+gate.fixed.south}`
    :gate.trialStage===1?`开波后引向${destination}`
    :gate.trialStage===2?'重甲先 · 轻兵后'
    :gate.preparing?gate.heavy&&gate.armor?`重甲${gate.heavy} · 抗箭${gate.armor}%`:`${current}先来 · ${gate.first}`
    :gate.guided?`点此引向${destination}`
    :gate.available?`可改道 · ${gate.movable} 敌`:'主力已过岔口');
   text(ctx,label,cx,cy-(status?8:0),15,color);
   if(status)text(ctx,status,cx,cy+11,11,disabled?color:KINGDOM_ROUTES[gate.preview||gate.repairTarget?gate.next:gate.route].color,'center',b.w-10);
  }
  else if(b.id==='support'){
   const title=state.supportSelecting?(b.compact?'取消':'取消选点'):state.support?(state.supportCharges>0?(b.compact?`支援·余${state.supportCharges}`:`王国支援 · 余${state.supportCharges}`):'支援在场'):(b.compact?'支援':'王国支援');
   text(ctx,title,cx,cy-9,b.compact&&state.support?11:14,color,'center',b.w-8);
   const status=state.support?(state.phase==='wave'?'沿路迎敌':'在场 · 波间暂停'):`剩余 ${state.supportCharges} 次`;
   text(ctx,b.compact?(state.support?'在场':`${state.supportCharges}次`):status,cx,cy+11,11,KINGDOM_UI.gold,'center',b.w-8);
  }
  else if(b.id==='barricade-repair'){
   const barricade=state.barricade;
   const engineerAlert=state.phase==='wave'&&barricade.engineerAlert>0;
   const title=engineerAlert?(b.compact?'工兵':'工兵破障'):b.compact?(state.phase==='wave'?'路障':'修障'):state.phase==='wave'?'路障状态':'修复路障';
   text(ctx,title,cx,cy-9,14,engineerAlert?'#ffbb76':color,'center',b.w-8);
   const status=b.compact?(state.phase==='wave'?`${barricade.hp}/${barricade.max}`:`${barricade.repairCost}金`):`${barricade.hp}/${barricade.max} · ${barricade.repairCost}金`;
   text(ctx,status,cx,cy+11,11,KINGDOM_UI.gold,'center',b.w-8);
  }
  else if(b.id==='scout'){
   const titleY=cy-(view.scoutLesson?8:0);
   drawKingdomGlyph(ctx,'scout',cx-23,titleY,22,color);
   text(ctx,'敌情',cx+12,titleY,14,color);
   if(view.scoutLesson)text(ctx,'先看两路',cx,cy+12,11,KINGDOM_UI.signal,'center',b.w-10);
  }
  else if(preparation==='build')text(ctx,'点空地建塔',cx,cy,15,KINGDOM_UI.cream,'center',b.w-12);
  else if(preparation==='start'){
   drawKingdomGlyph(ctx,'play',b.x+23,cy,18,color);
   text(ctx,'开战',cx+7,cy,20,KINGDOM_UI.cream,'center',b.w-36);
  }
  else if(b.id==='start'&&state?.fordTimingLesson==='missed'&&state.phase==='build'){
   text(ctx,'本波无可改主力',cx,cy-9,12,color,'center',b.w-8);
   text(ctx,'开始下一波',cx,cy+11,12,KINGDOM_UI.gold,'center',b.w-8);
  }
  else if(b.id==='start'&&!disabled&&isFordChallenge(state.trialVersion)){
   drawKingdomGlyph(ctx,'play',b.x+18,cy-9,17,color);
   text(ctx,'开打末波',cx+8,cy-9,17,color,'center',b.w-34);
   text(ctx,'预置防线',cx,cy+11,13,KINGDOM_UI.gold,'center',b.w-12);
  }
  else if(b.id==='start'&&!disabled){
   const timer=Number.isFinite(state.countdown);
   const reward=view.nextWaveReward;
   const lesson=view.fordPreparationLesson;
   const seconds=timer?`${Math.ceil(state.countdown)} 秒`:'';
   const wave=state.wave+1;
   if(timer&&view.trial?.active&&wave===state.l.waves){
    text(ctx,`第${wave}波自动开战`,cx,cy-11,16,color,'center',b.w-10);
    drawKingdomGlyph(ctx,'timer',cx-28,cy+11,16,KINGDOM_UI.gold);
    text(ctx,seconds,cx+9,cy+11,18,KINGDOM_UI.gold);
    continue;
   }
   const held=view.repairCountdownHeld;
   const details=lesson?(view.gate?.preview?'':'可先预览'):held?`暂停 · 余 ${seconds}`:timer?seconds:reward?`补给+${reward.base}${reward.bonus?` · 零漏+${reward.bonus}`:''}`:'';
   const titleY=cy-(details?7:0);
   drawKingdomGlyph(ctx,'play',b.x+15,titleY,15,color);
   text(ctx,lesson?'开战':`开始第${wave}波`,cx+8,titleY,15,color,'center',b.w-36);
   if(timer&&!lesson)drawKingdomGlyph(ctx,held?'pause':'timer',cx-(held?38:18),cy+10,13,KINGDOM_UI.gold);
   if(details)text(ctx,details,cx+(timer&&!lesson?7:0),cy+10,12,KINGDOM_UI.gold,'center',b.w-10);
  }
  else if((b.id==='start'||breachReturn)&&state?.phase==='wave'&&!state.done){
   const showCounts=!view.gate?.intro;
   const waiting=view.gate?.introWaiting;
   const titleY=cy-(showCounts?8:0);
   if(breachReturn)drawKingdomGlyph(ctx,'chevron',b.x+15,titleY,15,color,Math.PI);
   text(ctx,breachReturn?'返回视角':waiting?'等你拨闸':'战斗中',cx+(breachReturn?7:0),titleY,waiting?17:14,color);
   if(showCounts){
    const remaining=state.queue?.length??0;
    text(ctx,remaining?`待入场 ${remaining} 敌`:`场上 ${state.enemies?.length??0} 敌`,cx,cy+11,11,color);
   }
  }
  else if(b.route){
   const route=KINGDOM_ROUTES[b.route.id],name=view.gate?FORD_BRIDGES[b.route.id]:route.label;
   const reward=b.route===view.repairRoutes?.[0]?view.lastWaveReward:null;
   if(b.route.repaired||b.route.followUp!=null){
    const gap=b.route.repaired?0:b.route.followUp-state.coins;
    const label=b.route.comparison?kingdomLaneLeakComparison(b.route.comparison):`${b.route.retry?'上局':''}${name}漏${b.route.count}`;
    text(ctx,label,cx,cy-8,12,route.color,'center',b.w-8);
    if(b.route.repaired)drawKingdomGlyph(ctx,'check',cx-25,cy+11,12,KINGDOM_UI.signal);
    const status=b.route.repaired?'已补防':gap>0?`差 ${gap} 金`:`补防 ${b.route.followUp} 金 ›`;
    text(ctx,status,cx+(b.route.repaired?6:0),cy+11,11,gap>0?KINGDOM_UI.danger:KINGDOM_UI.signal,'center',b.w-(b.route.repaired?24:8));
   }else if(view.fordReport){
    const {count,active}=b.route;
    const resultY=cy-8,markColor=count?KINGDOM_UI.danger:'#b9dfa9';
    if(!count)drawKingdomGlyph(ctx,'check',b.x+14,resultY,15,markColor);
    text(ctx,count?`${name}漏${count}`:name,cx+(count?0:6),resultY,13,markColor,'center',b.w-(count?10:26));
    text(ctx,count?(active?'已标记地块':'补防 ›'):'零漏',cx,cy+11,11,count?KINGDOM_UI.cream:KINGDOM_UI.muted,'center',b.w-8);
   }else if(b.route.retry){
    const status=b.route.marked?'已标记地块':b.route.noRepair?'暂无可用补防':'补防 ›';
    text(ctx,`上局${name}漏${b.route.count}`,cx,cy-8,12,route.color,'center',b.w-8);
    text(ctx,status,cx,cy+11,11,b.route.active?KINGDOM_UI.gold:KINGDOM_UI.cream,'center',b.w-8);
   }else if(b.route.comparison){
    const {before,after}=b.route.comparison;
    const status=b.route.marked?'已标记地块':b.route.noRepair?'暂无可用补防'
     :after?`第 ${state.wave} 波 · 补防 ›`:`第 ${state.wave} 波零漏`;
    text(ctx,kingdomLaneLeakComparison(b.route.comparison),cx,cy-8,13,route.color,'center',b.w-8);
    text(ctx,status,cx,cy+11,11,b.route.active?KINGDOM_UI.gold:after>=before?KINGDOM_UI.cream:'#b9dfa9','center',b.w-8);
   }else{
    const status=b.route.marked?'已标记地块':b.route.noRepair?'暂无可用补防':reward?`补给+${reward.base}`:null;
    text(ctx,`${name}漏${b.route.count} ›`,cx,cy-(status?7:0),12,b.route.active?KINGDOM_UI.gold:route.color,'center',b.w-12);
    if(status)text(ctx,status,cx,cy+10,10,KINGDOM_UI.gold,'center',b.w-8);
   }
  }
  else if((b.id==='levels'||b.id==='continue-campaign')&&layout.supportNoticeFallback){
   text(ctx,b.id==='levels'?'选关':'继续战役',cx,cy-8,12,color,'center',b.w-8);
   text(ctx,state.supportLastEnd.reason==='defeated'?'援军阵亡':'援军撤离',cx,cy+10,10,KINGDOM_UI.gold,'center',b.w-6);
  }
  else {
   const label=b.id==='speed'?`${state?.speed||1}×`:b.id==='continue-campaign'?'继续战役':b.id==='levels'?(view.trial?.active?'选关':`选关 ${view.levelIndex+1}/${view.levelCount}`):state?.done?'已结束':state?.phase==='wave'?'战斗中':state?.paused?'已暂停':'开始波次';
   text(ctx,label,cx,cy,b.id==='speed'?16:12,color,'center',b.w-14);
  }
 }
 if(layout.routeChoice){
  const {x,y,w,h}=layout.routeChoice,cx=x+w/2;
  drawKingdomBattlePanel(ctx,x,y,w,h);
  drawKingdomGlyph(ctx,'pause',cx-45,y+14,17,KINGDOM_UI.gold);
  text(ctx,'暂停选路',cx+11,y+14,21,KINGDOM_UI.cream);
  text(ctx,'选路后可继续建塔',cx,y+34,16,KINGDOM_UI.cream,'center',w-20);
 }
 if(layout.gateSummary){
  const {x,y,w,h}=layout.gateSummary;
  drawKingdomBattlePanel(ctx,x,y,w,h);
  fordGateSummary(view.gate).forEach((line,index)=>text(ctx,line,x+9,y+13+index*20,12,KINGDOM_UI.cream,'left',w-18));
 }
 if(layout.hint){
  const {x,y,w,h}=layout.hint,info=view.buildingInfo;
  if(info&&!view.hint&&!layout.tray)chrome('plaque',layout.hint);
  else{ctx.save();ctx.fillStyle='#16241edc';ctx.fillRect(x,y,w,h);ctx.restore();}
  if(info&&!view.hint&&!layout.tray){
   const showRange=info.rangeLabel&&w>=155;
   text(ctx,info.title,x+10,y+13,12,KINGDOM_UI.gold,'left',showRange?w-98:w-20);
   if(showRange)text(ctx,info.rangeLabel,x+w-10,y+13,10,'#b0e8f1','right',77);
   drawKingdomSelectionBenefit(ctx,info,x+10,y+29,w-20);
  }else text(ctx,view.hint,x+8,y+h/2,13,KINGDOM_UI.cream,'left',w-18);
 }
 if(layout.spearHint){
  const {x,y,w,h}=layout.spearHint;
  chrome('plaque',layout.spearHint);
  text(ctx,view.hint,x+8,y+h/2,13,KINGDOM_UI.cream,'left',w-16);
 }
 if(layout.supportNotice){
  const {x,y,w,h}=layout.supportNotice;
  chrome('plaque',layout.supportNotice);
  text(ctx,state.supportLastEnd.reason==='defeated'?'援军阵亡':'援军撤离',x+w/2,y+h/2,13,KINGDOM_UI.cream,'center',w-12);
 }
 if(layout.map)drawKingdomTacticalMap(ctx,images,layout.map,view.navigation,view.quietPanels);
 if(layout.tray){
  const tray=layout.tray,close=layout.closeSelection,info=view.buildingInfo;
  const legend=layout.spearTrayHint?null:info?.repairLegend,reserve=view.repairReserve;
  const benefitWidth=tray.w-(reserve?138:60);
  const managing=layout.options[0].glyph!==undefined;
  const anchor=view.anchor,linkX=Math.max(tray.x+8,Math.min(tray.x+tray.w-8,anchor.x));
  const linkY=Math.max(tray.y+8,Math.min(tray.y+tray.h-8,anchor.y));
  ctx.beginPath();ctx.moveTo(anchor.x,anchor.y);ctx.lineTo(linkX,linkY);
  ctx.strokeStyle='#201c13';ctx.lineWidth=3;ctx.stroke();
  ctx.strokeStyle=KINGDOM_UI.gold;ctx.lineWidth=1;ctx.stroke();
  drawKingdomBattlePanel(ctx,tray.x,tray.y,tray.w,tray.h);
  text(ctx,layout.spearTrayHint?'点枪装备':info?.title??view.buildTitle??(view.settingRally?'设置集结点':managing?'防御建筑':'建造防线'),tray.x+12,tray.y+14,14,KINGDOM_UI.gold,'left',tray.w-(legend?166:60));
  if(legend)text(ctx,legend.label,tray.x+tray.w-50,tray.y+14,12,legend.color,'right',100);
  if(info)drawKingdomSelectionBenefit(ctx,info,tray.x+12,tray.y+32,benefitWidth);
  else if(!managing){
   const mark=layout.options.some(item=>item.coversRepair);
   if(mark)drawKingdomGlyph(ctx,'check',tray.x+18,tray.y+32,14,KINGDOM_UI.signal);
   text(ctx,view.buildTip??'长按预览范围',tray.x+(mark?29:12),tray.y+32,12,KINGDOM_UI.cream,'left',tray.w-(mark?77:60));
  }
  if(reserve)text(ctx,reserve.label,tray.x+tray.w-50,tray.y+32,12,reserve.gap?KINGDOM_UI.danger:KINGDOM_UI.signal,'right',72);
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
   const removing=id==='remove';
   drawKingdomBattlePanel(ctx,x,y,w,h,disabled,id==='upgrade'||item.active,view.pressed===id,removing);
   const color=disabled?KINGDOM_UI.muted:removing?KINGDOM_UI.danger:glyph==='rally'?'#a7def0':glyph==='upgrade'?KINGDOM_UI.gold:KINGDOM_UI.cream;
   const priced=price!==undefined;
   drawKingdomGlyph(ctx,glyph,center,y+h*(priced?.34:.5),priced?26:30,color);
   if(priced)drawKingdomPrice(ctx,price,center,y+h-11,disabled);
   continue;
  }
  chrome('button',item,item.disabled,item.id===view.previewId);
  if(item.id===view.previewId){
   ctx.beginPath();ctx.roundRect(item.x+4,item.y+4,item.w-8,item.h-8,5);
   ctx.lineWidth=1.6;ctx.strokeStyle=KINGDOM_UI.gold;ctx.stroke();
  }
  const img=item.asset&&images[item.asset],hasImage=img&&(img.naturalWidth||img.width);
  if(hasImage){
   const iconSize=Math.min(30,item.h-(item.role?44:31));
   const imageScale=Math.min(30/(img.naturalWidth||img.width),iconSize/(img.naturalHeight||img.height||img.width));
   const w=(img.naturalWidth||img.width)*imageScale,h=(img.naturalHeight||img.height||img.width)*imageScale;
   ctx.save();if(item.disabled)ctx.globalAlpha=.55;
   ctx.drawImage(img,item.x+(item.w-w)/2,item.y+3,w,h);ctx.restore();
  }
  if(item.attackIcon)drawKingdomGlyph(ctx,item.attackIcon,item.x+item.w-10,item.y+11,13,item.disabled?KINGDOM_UI.muted:item.attackColor);
  if(item.coversRepair)drawKingdomGlyph(ctx,'check',item.x+11,item.y+11,14,KINGDOM_UI.signal);
  if(item.role)text(ctx,item.role,center,item.y+item.h-35,10,item.disabled?KINGDOM_UI.muted:KINGDOM_UI.gold,'center',item.w-6);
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
   drawKingdomLevels(ctx,images,layout,view.levelIndex,view.pressed,view.gameTitle);
  }else if(view.overlay.type==='ford-opening'){
   drawKingdomFordOpening(ctx,images,layout,view.pressed);
  }else if(view.overlay.trial&&!view.overlay.reportOpen){
   drawKingdomTrialResult(ctx,images,layout,view);
  }else{
   drawKingdomDialog(ctx,images,layout.dialog);
   const {x,y,w}=layout.dialog,detail=view.overlay,report=detail.report;
   const firstBattle=state?.i===0&&state.wave===0;
   const steps=[
    ['建造防线','点空地打开建造菜单。长按可看射程。'],
    ['选择防御塔','箭塔快射，火炮群伤，法师塔减速。'],
    ['守住城堡',firstBattle?'建好第一座塔后倒计时开战。':'倒计时结束自动开波，也可提前开战。'],
    ['巩固防守','↑ 升级，旗帜设集结点，锤子拆除。']
   ];
   let title,message,progress;
   switch(detail.type){
    case 'ford-replay':
     title=isFordChallenge(state.trialVersion)?'挑战末波':`再守${FORD_BRIDGES[detail.bridge]}`;
     message={ready:'战令可在战斗中加快塔的攻击',loading:'正在准备视频…',rewarded:'已带上 1 枚战令',skipped:'视频提前关闭，可以直接开战',unavailable:'视频暂不可用，可以直接开战'}[detail.video];
     break;
    case 'pause': title='已暂停';message=`${view.autoStart?'自动开波':'手动开波'} · ${view.powerSaving?'省电 30 帧':'标准画面'}`;break;
    case 'error': title='加载失败';message=detail.message;break;
    case 'confirm': title=detail.title;message=detail.message;break;
    case 'lesson': title=detail.title;message=detail.message;break;
    case 'treasure': title='选择本关宝物';message=detail.supportEnd?(detail.supportEnd==='defeated'?'援军阵亡 · 宝物仅本关生效':'援军撤离 · 宝物仅本关生效'):'选择一项 · 只在本关生效';break;
    case 'blueprint': title='获得新防御塔！';message=detail.item.label;break;
    case 'tutorial': {
     const step=detail.step??0;
     [title,message]=steps[step];progress=`${step+1} / ${steps.length}`;
     break;
    }
    case 'win':
     title=detail.trial&&report?'双渡口战报':detail.trial?'双渡口守住了':detail.complete?(view.levelCount>=15?`${view.gameTitle??'塔防战役'} · 战役完成`:'恭喜通关！'):'守卫成功';
     message=`${state.levelConfig.name} · 守住 ${state.wave} 波 · 剩余 ${state.lives} 点生命`;
     if(detail.battleFacts&&detail.nextName&&Number.isFinite(detail.nextIn)&&!detail.battleDetails&&!detail.supportDetails)message=`剩余 ${state.lives} 命 · ${Math.ceil(detail.nextIn)} 秒后进入下一关`;
     if(detail.rating)progress=`${'★'.repeat(detail.rating)}${detail.improved?' · 新纪录':''}${detail.rating===3?' · 全程零漏':` · ${Math.ceil(state.levelConfig.initialLives*.6)}命二星 · 满命三星`}`;
     break;
    default:
     title='城堡失守';
     message=detail.retryAdvice&&!detail.battleDetails&&!detail.supportDetails?detail.retryAdvice:detail.failedWaveLeaks?`第 ${state.wave} 波 · 失守前漏怪`
      :detail.report?`守到第 ${state.wave} 波`:detail.message?`本波 · ${detail.message}`:'调整防线，再试一次';
   }
   if(detail.type==='blueprint'){
    const image=images[detail.item.asset];
    const size=48+Math.sin((2.5-detail.remaining)*7)*4;
    if(image&&(image.naturalWidth||image.width))ctx.drawImage(image,x+w/2-size/2,y+93-size/2,size,size);
    text(ctx,'✦',x+w/2-45,y+91,18,KINGDOM_UI.gold);
    text(ctx,'✦',x+w/2+45,y+91,18,KINGDOM_UI.gold);
    text(ctx,detail.item.description,x+w/2,y+128,14,KINGDOM_UI.ink,'center',w-48);
    text(ctx,'已解锁 · 本关可建造',x+w/2,y+150,13,KINGDOM_UI.gold,'center',w-48);
   }
   if(detail.earlyBattleFacts&&!detail.supportDetails){
    message=detail.earlyBattleFacts.slice(0,2).join(' · ');
   }else if(!detail.trial&&!detail.battleFacts&&state?.bestMultiKill){
    if(detail.type==='win')message=`第 ${state.wave} 波 · 余 ${state.lives} 命 · 多杀 ${state.bestMultiKill} 人`;
    else if(detail.type==='lose')title=`失守 · 多杀 ${state.bestMultiKill} 人`;
   }
   const finalWave=report?.finalWave;
   const inviteTop=layout.dialog.h-108,invite=detail.trialInvite&&!detail.supportDetails;
   const compactTreasure=detail.type==='treasure'&&layout.dialog.h<170;
   if(compactTreasure)text(ctx,title,x+w/2,y+14,16,KINGDOM_UI.ink,'center',w-32);
   else drawKingdomHeading(ctx,title,x+w/2,y+(detail.type==='blueprint'?24:detail.supportDetails&&detail.earlyBattleFacts?24:detail.battleDetails?28:invite?inviteTop*.23:finalWave?28:report?34:44),w-48);
   if(report&&detail.trial){
    const metaY=y+(finalWave?55:63),cx=x+w/2;
    drawKingdomGlyph(ctx,'heart',cx-47,metaY,15,KINGDOM_UI.danger);
    text(ctx,state.lives,cx-34,metaY,14,KINGDOM_UI.ink,'left');
    drawKingdomGlyph(ctx,'wave',cx+13,metaY,15,KINGDOM_UI.ink);
    text(ctx,`${state.wave}/${state.l.waves}`,cx+27,metaY,14,KINGDOM_UI.ink,'left');
   }else{
    text(ctx,message,x+w/2,y+(compactTreasure?34:detail.type==='blueprint'?53:detail.supportDetails&&detail.earlyBattleFacts?48:detail.battleDetails?51:invite?inviteTop*.52:report?60:81),14,KINGDOM_UI.ink,'center',w-52);
    if(detail.type==='lesson')text(ctx,detail.extra,x+w/2,y+103,14,KINGDOM_UI.ink,'center',w-52);
    if(detail.type==='pause'&&state?.levelConfig?.barricadeChallenge&&state.barricade)text(ctx,'挑战：胜利时路障仍有耐久',x+w/2,y+103,13,KINGDOM_UI.ink,'center',w-52);
    if(progress&&!detail.supportDetails)text(ctx,progress,x+w/2,y+(detail.battleDetails?69:invite?inviteTop*.71:report?78:103),11,KINGDOM_UI.ink);
   }
   if(detail.supportDetails){
     const end=state.supportLastEnd;
     if(detail.earlyBattleFacts){
      text(ctx,detail.earlyBattleFacts.slice(0,2).join(' · '),x+w/2,y+68,12,KINGDOM_UI.ink,'center',w-48);
      if(detail.earlyBattleFacts.length>2)text(ctx,detail.earlyBattleFacts.slice(2).join(' · '),x+w/2,y+84,12,KINGDOM_UI.ink,'center',w-48);
      if(end)text(ctx,`第 ${end.wave} 波 · ${end.reason==='defeated'?'援军全部阵亡':end.reason==='arrived'?'援军抵达道路尽头':'援军时间结束'}`,x+w/2,y+(detail.earlyBattleFacts.length>2?100:84),12,KINGDOM_UI.ink,'center',w-48);
     }else if(end)text(ctx,`第 ${end.wave} 波 · ${end.reason==='defeated'?'援军全部阵亡':end.reason==='arrived'?'援军抵达道路尽头':'援军时间结束'}`,x+w/2,y+102,13,KINGDOM_UI.ink,'center',w-48);
   }else if(detail.battleFacts){
    if(detail.battleDetails){
     const facts=[...detail.battleFacts,...(state.spearStats?[`黄金枪击杀 ${state.spearStats.kills} 人`]:[])];
     const page=detail.battleDetailsPage??0,visible=facts.slice(page*6,page*6+6);
     for(let row=0;row<3;row++)if(visible.slice(row*2,row*2+2).length)text(ctx,visible.slice(row*2,row*2+2).join(' · '),x+w/2,y+86+row*16,12,KINGDOM_UI.ink,'center',w-48);
     if(!page&&state.treasureChoice?.selected){
      const choice=state.treasureChoice,selected=choice.options.find(item=>item.id===choice.selected);
      if(selected)text(ctx,`宝物：${choice.options.map(item=>item.label).join('、')} · 选${selected.label}`,x+w/2,y+134,11,KINGDOM_UI.ink,'center',w-48);
     }
    }else{
     text(ctx,(detail.battleHighlights??detail.battleFacts).slice(0,2).join(' · '),x+w/2,y+119,13,KINGDOM_UI.ink,'center',w-48);
     if(detail.barricadeChallenge!==undefined)text(ctx,detail.barricadeChallenge?'挑战完成 · 路障仍有耐久':'挑战未完成 · 守住路障',x+w/2,y+141,12,KINGDOM_UI.ink,'center',w-48);
    }
   }
   if(detail.earlyBattleFacts&&!detail.supportDetails&&detail.type==='lose'&&detail.message)text(ctx,detail.message,x+w/2,y+103,13,KINGDOM_UI.ink,'center',w-48);
   if(detail.nextName&&!detail.battleFacts&&!detail.supportDetails){
    const next=Number.isFinite(detail.nextIn)?`${Math.ceil(detail.nextIn)} 秒后进入`:'下一关';
    text(ctx,`${next} · ${detail.nextName}`,x+w/2,y+(detail.trialInvite?inviteTop*.90:detail.nextHint?119:125),14,KINGDOM_UI.ink,'center',w-48);
    if(detail.nextHint)text(ctx,detail.nextHint,x+w/2,y+137,14,KINGDOM_UI.ink,'center',w-48);
   }
   const comparisons=detail.supportDetails?[]:detail.laneRepairResults??[];
   const comparisonWidth=(w-48)/Math.max(1,comparisons.length);
   comparisons.forEach((result,index)=>text(ctx,kingdomLaneLeakComparison(result),
    x+24+(index+.5)*comparisonWidth,y+122,14,KINGDOM_UI.ink,'center',comparisonWidth-8));
   if(detail.failedWaveLeaks&&!detail.supportDetails&&!detail.battleDetails&&detail.battleFacts){
    const lanes=Object.entries(detail.failedWaveLeaks).map(([route,count])=>`${KINGDOM_ROUTES[route].label}${count?`漏 ${count}`:'未漏'}`);
    text(ctx,lanes.join(' · '),x+w/2,y+141,12,KINGDOM_UI.ink,'center',w-48);
   }else if(detail.failedWaveLeaks&&!detail.supportDetails&&!detail.battleDetails){
    const lanes=Object.entries(detail.failedWaveLeaks),gap=8;
    const laneWidth=(w-48-gap*(lanes.length-1))/lanes.length;
    lanes.forEach(([route,count],index)=>{
     const lane=KINGDOM_ROUTES[route],left=x+24+index*(laneWidth+gap);
     drawKingdomBattlePanel(ctx,left,y+102,laneWidth,26,false,false,false,count>0);
     text(ctx,`${lane.label}${count?`漏 ${count}`:'未漏'}`,left+laneWidth/2,y+115,14,lane.color,'center',laneWidth-12);
    });
   }
   if(report){
    const [lead,follow]=fordReportHighlight(report,detail.type==='win');
    if(lead)text(ctx,lead,x+w/2,y+(finalWave?81:94),14,KINGDOM_UI.ink,'center',w-48);
    if(follow)text(ctx,follow,x+w/2,y+(finalWave?96:109),13,KINGDOM_UI.ink,'center',w-48);
    if(finalWave)text(ctx,fordFinalWaveSummary(report),x+w/2,y+113,13,KINGDOM_UI.ink,'center',w-44);
    for(const [i,route] of ['north','south'].entries()){
     const dx=x+w/2+(i?56:-56),cy=y+(finalWave?134:follow?131:126);
     drawKingdomBattlePanel(ctx,dx-52,cy-11,104,22);
     text(ctx,fordBridgeResult(route,finalWave?.leaks??report.leaks),dx,cy,13,KINGDOM_ROUTES[route].color,'center',96);
    }
    if(finalWave&&(report.leaks.north!==(finalWave.leaks.north??0)||report.leaks.south!==(finalWave.leaks.south??0))){
     const total=`全局 · ${fordBridgeResults(report.leaks)}`;
     text(ctx,total,x+w/2,y+153,11,KINGDOM_UI.ink,'center',w-44);
    }else if(!finalWave){
     text(ctx,FORD_OPENING_TIPS[detail.otherBridge]??'',x+w/2,y+(layout.resultLoot?174:160),12,KINGDOM_UI.ink,'center',w-44);
    }
   }
   if(layout.resultLoot){
    const {x,y,w,h}=layout.resultLoot,{label,glyph,color}=detail.unusedLoot;
    drawKingdomBattlePanel(ctx,x,y,w,h);
    drawKingdomGlyph(ctx,glyph,x+15,y+h/2,15,color);
    text(ctx,`${label} · 本局未使用`,x+w/2+8,y+h/2,12,KINGDOM_UI.cream,'center',w-32);
   }
   const confirmation=detail.action?.type;
   const actions={'battle-details':'战绩详情','battle-details-back':'返回结算','battle-details-page':detail.battleDetailsPage?'上一页':'更多战绩','support-details':'援军记录','early-support-details':detail.earlyBattleFacts?'战绩详情':'援军记录','support-details-back':detail.battleFacts?'返回战绩':'返回结算','replay-start':'开战','replay-ad':'看视频带战令','trial-report-back':'返回结算',
    'confirm-cancel':'取消','confirm-accept':({remove:'确认拆除','campaign-return':'继续战役','ford-reset':'确认重置','barricade-repair':'确认修复','equip-spear':'确认装备'})[confirmation]??'切换关卡',
    'tutorial-skip':'跳过引导','tutorial-next':detail.step>=3?'开始布防':'下一步','lesson-close':detail.supportGuide?(detail.keepPaused?'关闭说明':'继续战斗'):'开始布防',
    'ford-reset':'重置布防','mode-menu':'选择模式',
    'wave-mode':view.autoStart?'改为手动开波':'开启自动开波',
    'power-mode':view.powerSaving?'关闭省电':'开启省电',
    'load-cancel':'返回当前关','load-retry':'重新加载','load-recover':'恢复可用进度',next:'立即进入',levels:'返回选关','continue-campaign':'继续战役',
    retry:detail.otherBridge?fordRetryLabel(detail):detail.failedWaveLeaks?'从第 1 波重来':'重新挑战',
    'ford-swap':detail.otherBridge?`改守${FORD_BRIDGES[detail.otherBridge]}`:'',
    'ford-variant':detail.nextTrialVersion==='flank'?'挑战末波':'基础试守',
    resume:isFordPreparation(state)?'继续布防':'继续战斗'};
   for(const b of layout.overlayButtons){
    const destructive=b.id==='confirm-accept'&&(confirmation==='remove'||confirmation==='ford-reset');
    drawKingdomBattlePanel(ctx,b.x,b.y,b.w,b.h,b.disabled,b.primary,view.pressed===b.id,destructive);
    if(b.id==='trial-invite'){
     text(ctx,'试守双渡口',b.x+b.w/2,b.y+14,14,KINGDOM_UI.gold,'center',b.w-10);
     text(ctx,'练习把前后队分到两桥',b.x+b.w/2,b.y+31,11,KINGDOM_UI.cream,'center',b.w-10);
    }else if(b.id.startsWith('treasure:')||b.id.startsWith('blueprint:')){
     const item=detail.options[Number(b.id.split(':')[1])];
     const lines=item.description.split(' · ');
     text(ctx,item.label,b.x+b.w/2,b.y+(lines.length>1?10:14),13,KINGDOM_UI.gold,'center',b.w-8);
     lines.forEach((line,index)=>text(ctx,line,b.x+b.w/2,b.y+(lines.length>1?24+index*13:32),10,KINGDOM_UI.cream,'center',b.w-8));
    }else if(b.id==='battle-details')text(ctx,actions[b.id],b.x+b.w/2,b.y+b.h/2,12,KINGDOM_UI.cream,'center',b.w-8);
    else if(b.id==='ford-variant'&&fordOffersFlank(detail))drawFordChallengeLabel(ctx,b,detail);
    else text(ctx,actions[b.id],b.x+b.w/2,b.y+b.h/2,15,KINGDOM_UI.cream,'center',b.w-16);
   }
  }
 }
 ctx.restore();return layout;
}

function drawKingdomWelcome(ctx,images,layout,{state,trial,pressed,levelIndex,overlay,gameTitle='塔防战役'}){
 const {x,y,w}=layout.dialog;
 const chapter=levelIndex>0?`第 ${levelIndex+1} 关`:'首关';
 drawKingdomDialog(ctx,images,layout.dialog);
 drawKingdomHeading(ctx,gameTitle,x+w/2,y+34,w-48);
 if(overlay.lastChallengeResult){
  const {north,south}=overlay.lastChallengeResult;
  const summary=north||south?fordBridgeResults(overlay.lastChallengeResult):'双桥零漏';
  drawKingdomText(ctx,`上次末波 · ${summary}`,x+w/2,y+56,14,KINGDOM_UI.ink,'center',w-48);
 }
 for(const button of layout.overlayButtons){
  const {id,x,y,w,h,primary}=button;
  const isTrial=id==='tutorial-trial';
  drawKingdomBattlePanel(ctx,x,y,w,h,false,primary,pressed===id);
  const draft=overlay.draft;
  if(draft&&(draft.version==='flank'&&id==='welcome-challenge'||draft.version==='armor'&&id==='ford-armor')){
   const challenge=draft.version==='armor'?'重甲侧袭':'末波挑战';
   drawKingdomText(ctx,'继续布防',x+w/2,y+21,18,KINGDOM_UI.cream,'center',w-12);
   drawKingdomText(ctx,`${challenge} · ${FORD_BRIDGES[draft.bridge]}兵营`,x+w/2,y+44,13,KINGDOM_UI.gold,'center',w-12);
   continue;
  }
  if(id==='welcome-challenge'){
   drawFordChallengeLabel(ctx,button,overlay,overlay.challengeBridge);
   continue;
  }
  if(id==='welcome-challenge-swap'){
   const bridge=overlay.challengeBridge==='north'?'south':'north';
   drawKingdomText(ctx,`改守${FORD_BRIDGES[bridge]}`,x+w/2,y+20,17,KINGDOM_ROUTES[bridge].color,'center',w-12);
   drawKingdomText(ctx,'兵营换位 · 1 波',x+w/2,y+41,12,KINGDOM_UI.cream,'center',w-12);
   continue;
  }
  if(id==='ford-armor'){
   drawFordArmorLabel(ctx,button,overlay.armorRaid);
   continue;
  }
  if(overlay.challengeBridge){
   drawKingdomText(ctx,isTrial?'双渡口试守':overlay.resumeCampaign?'继续战役':'先学建塔',x+w/2,y+21,18,KINGDOM_UI.cream,'center',w-16);
   drawKingdomText(ctx,isTrial?`已有防线 · ${trial.waves} 波`:state.levelConfig.name,x+w/2,y+44,14,KINGDOM_UI.gold,'center',w-16);
   continue;
  }
  const action=isTrial?'引敌换路线':'先学建塔';
  const waves=isTrial?`已有防线 · ${trial.waves} 波`:`${chapter} ${state.l.waves} 波`;
  const titleY=y+h*.27;
  if(isTrial){
   const iconSize=28,gap=8;
   const titleWidth=Math.min(action.length*25,w-16-iconSize-gap);
   const titleSize=Math.floor(titleWidth/action.length);
   const groupX=x+(w-iconSize-gap-titleWidth)/2;
   drawKingdomGlyph(ctx,'route-fork',groupX+iconSize/2,titleY,iconSize,KINGDOM_UI.gold);
   drawKingdomText(ctx,action,groupX+iconSize+gap+titleWidth/2,titleY,titleSize,KINGDOM_UI.cream,'center',titleWidth);
  }else drawKingdomText(ctx,action,x+w/2,titleY,25,KINGDOM_UI.cream,'center',w-16);
  if(isTrial){
   drawKingdomText(ctx,'重甲留北桥',x+w*.25,y+h*.56,16,KINGDOM_ROUTES.north.color,'center',w*.5-12);
   drawKingdomText(ctx,'轻兵引南桥',x+w*.75,y+h*.56,16,KINGDOM_ROUTES.south.color,'center',w*.5-12);
  }else drawKingdomText(ctx,`战役 · ${state.levelConfig.name}`,x+w/2,y+h*.56,16,KINGDOM_UI.cream,'center',w-16);
  drawKingdomText(ctx,waves,x+w/2,y+h*.79,16,KINGDOM_UI.gold,'center',w-16);
 }
}

function drawFordArmorCompletion(ctx,x,y,celebration){
 for(const [bridge,offset] of [['north',-76],['south',76]]){
  const cx=x+offset,color=KINGDOM_ROUTES[bridge].color;
  let size=21;
  if(celebration?.bridge===bridge){
   const elapsed=celebration.elapsed,stamp=Math.min(1,elapsed/.39);
   size*=.5+.5*stamp+.36*Math.sin(Math.PI*stamp);
   if(elapsed>.14)drawKingdomLootBurst(ctx,cx,y,Math.min(1,(elapsed-.14)/.65),KINGDOM_UI.bronze,16,6);
  }
  ctx.save();
  ctx.beginPath();ctx.arc(cx,y,size/2,0,2*Math.PI);
  ctx.fillStyle=KINGDOM_UI.wood;ctx.fill();
  ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();
  drawKingdomGlyph(ctx,'check',cx,y,size*.72,color);
  ctx.restore();
 }
}

function drawKingdomTrialResult(ctx,images,layout,view){
 const {x,y,w}=layout.dialog,cx=x+w/2,detail=view.overlay;
 const title=detail.type==='lose'?'城堡失守':detail.trialVersion==='armor'?'守住重甲侧袭'
  :detail.nextTrialVersion==='base'?'守住末波':detail.report.peakLeak?'双渡口守住了':'满命守住双渡口';
 const [lead,follow]=fordTrialResultSummary(detail);
 drawKingdomDialog(ctx,images,layout.dialog);
 drawKingdomHeading(ctx,title,cx,y+33,w-48);
 drawKingdomText(ctx,lead,cx,y+59,14,KINGDOM_UI.ink,'center',w-48);
 if(follow)drawKingdomText(ctx,follow,cx,y+78,detail.retryComparison?15:14,KINGDOM_UI.ink,'center',w-48);
 if(detail.armorClears!=null){
  const progressY=y+(follow?97:78);
  if(detail.armorClears===2)drawFordArmorCompletion(ctx,cx,progressY,detail.armorCelebration);
  const progress=detail.armorClears===2?'两种布防均零漏':`零漏布防 ${detail.armorClears}/2`;
  drawKingdomText(ctx,progress,cx,progressY,14,KINGDOM_UI.ink,'center',w-48);
 }
 const labels={'continue-campaign':'继续战役',levels:'返回选关',retry:fordRetryLabel(detail),'ford-swap':`改守${FORD_BRIDGES[detail.otherBridge]}`};
 for(const button of layout.overlayButtons){
  const {id,x,y,w,h,primary}=button;
  drawKingdomBattlePanel(ctx,x,y,w,h,false,primary,view.pressed===id);
  if(id==='trial-report-details')drawKingdomGlyph(ctx,'tower-details',x+w/2,y+h/2,24);
  else if(id==='ford-variant')drawFordChallengeLabel(ctx,button,detail);
  else if(id==='ford-armor')drawFordArmorLabel(ctx,button,detail.armorRaid);
  else if(id==='continue-campaign'&&primary&&view.campaignReturnName){
   drawKingdomText(ctx,labels[id],x+w/2,y+h/2-8,16,KINGDOM_UI.cream,'center',w-12);
   drawKingdomText(ctx,view.campaignReturnName,x+w/2,y+h/2+10,12,KINGDOM_UI.gold,'center',w-12);
  }else if(id==='retry'&&detail.repair){
   drawKingdomText(ctx,`补防${FORD_BRIDGES[detail.repair.route]}`,x+w/2,y+h/2-8,16,KINGDOM_UI.cream,'center',w-12);
   drawKingdomText(ctx,'兵营原位 · 1 波',x+w/2,y+h/2+10,12,KINGDOM_UI.gold,'center',w-12);
  }else drawKingdomText(ctx,labels[id],x+w/2,y+h/2,primary?16:14,KINGDOM_UI.cream,'center',w-12);
 }
}

function fordRetryLabel(detail){return detail.nextTrialVersion==='base'?'再打这 1 波':'同桥再试';}

function drawFordArmorLabel(ctx,{x,y,w,h},raid){
 const cx=x+w/2,cy=y+h/2;
 const subtitle=raid.repair?`补防${FORD_BRIDGES[raid.repair.route]} · ${FORD_BRIDGES[raid.bridge]}兵营`
  :raid.clears===2?'两种布防均零漏':raid.clears===1?`${FORD_BRIDGES[raid.bridge]}兵营 · 待零漏`
  :`1 波 · ${FORD_BRIDGES[raid.route]} ${raid.heavy} 重甲`;
 drawKingdomText(ctx,'重甲侧袭',cx,cy-9,17,KINGDOM_UI.cream,'center',w-10);
 drawKingdomText(ctx,subtitle,cx,cy+10,13,KINGDOM_UI.gold,'center',w-10);
}

function drawFordChallengeLabel(ctx,{x,y,w,h},detail,bridge){
 const cx=x+w/2,cy=y+h/2;
 drawKingdomText(ctx,'挑战末波',cx,cy-(bridge?18:9),18,KINGDOM_UI.cream,'center',w-10);
 drawKingdomText(ctx,`只打 1 波 · 侧袭走${FORD_BRIDGES[detail.nextRaidRoute]}`,cx,cy+(bridge?1:10),14,KINGDOM_UI.gold,'center',w-10);
 if(bridge){
  const repair=detail.challengeRepair;
  const setup=`兵营在${FORD_BRIDGES[bridge]}${repair?` · 补防${FORD_BRIDGES[repair.route]}`:''}`;
  drawKingdomText(ctx,setup,cx,cy+19,13,KINGDOM_ROUTES[bridge].color,'center',w-10);
 }
}

function drawKingdomFordOpening(ctx,images,{dialog,overlayButtons},pressed){
 const {x,y,w}=dialog,cx=x+w/2;
 drawKingdomDialog(ctx,images,dialog);
 drawKingdomHeading(ctx,'双渡口试守',cx,y+34,w-48);
 drawKingdomText(ctx,'选一座桥布防',cx,y+61,13,KINGDOM_UI.ink,'center',w-48);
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

function drawKingdomSelectionBenefit(ctx,{stats,metric},x,y,width){
 if(metric){
  drawKingdomGlyph(ctx,metric.icon,x+7,y,15,metric.icon==='heart'?KINGDOM_UI.danger:KINGDOM_UI.gold);
  drawKingdomText(ctx,metric.value,x+20,y,13,KINGDOM_UI.cream,'left',width-20);
 }else if(stats)drawKingdomText(ctx,stats,x,y,12,KINGDOM_UI.cream,'left',width);
}

function kingdomLaneLeakComparison({route,before,after}){
 return `${KINGDOM_ROUTES[route].label}漏 ${before} → ${after}`;
}

function drawKingdomPrice(ctx,price,x,y,disabled){
 const color=disabled?KINGDOM_UI.danger:KINGDOM_UI.gold;
 const numberWidth=String(price).length*7;
 const left=x-(numberWidth+15)/2;
 drawKingdomGlyph(ctx,'coin',left+6,y,12,color);
 drawKingdomText(ctx,price,left+15,y,12,color,'left');
}
