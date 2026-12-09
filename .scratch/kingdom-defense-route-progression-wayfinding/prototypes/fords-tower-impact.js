// Compare the same event stream with released effects, attack-shape cues, or local contacts only.
const impactModes = [
  { key:'current', label:'现版' },
  { key:'shape', label:'弹道与命中' },
  { key:'contact', label:'落点优先' }
];
const impactClips = [
  { key:'ballista', label:'贯穿', wave:3, lead:.38, tail:.72 },
  { key:'cannon', label:'炮击', wave:3, lead:.77, tail:1.28 },
  { key:'pressure', label:'夹击', wave:4, lead:.51, tail:1.08 },
  { key:'flame', label:'喷火', wave:5, lead:.65, tail:1.42 }
];
const impactParams = new URLSearchParams(location.search);
const impact = {
  mode:Math.max(0,impactModes.findIndex(mode=>mode.key===impactParams.get('variant'))),
  clip:impactClips.find(clip=>clip.key===impactParams.get('clip'))??impactClips[0],
  traces:new Map(), saved:null, time:0, ready:false, playing:false, speed:1, carry:0,
  wake:false, tick:0, pointer:null
};
const impactStock = {
  open:openKingdomLevel, event:reportEvent, draw:draw, layout:kingdomHudLayout,
  view:hudView, pattern:drawKingdomTowerPattern, ground:drawKingdomGroundImpact,
  effect:drawKingdomCombatEffect, marks:drawKingdomBattleMarks
};
const impactDt=1/60;
const impactRules=()=>({tileSize:60,towers:content.towers,enemies:content.enemies});
const impactColors={ballista:'#ffe5a4', flame:'#ffa35e', cannon:'#f2c289'};

loadLevel=()=>3;
saveLevel=()=>{};
tutorialComplete=()=>true;
kingdomAutoStart=()=>false;
recordKingdomVictory=()=>false;
if (frameRequested) cancelAnimationFrame(frameRequestId);
frameRequested=false;
scheduleKingdomFrame=scheduleImpactFrame;

openKingdomLevel=async (index, options)=>{
  await impactStock.open(index,{...options,shared:kingdomSharedAssetNames(content)});
  if(!game||overlay?.type==='error') return;
  muted=true;
  impact.ready=true;
  setImpactClip(impact.clip, false);
  drawImpactReplay();
};

function placeImpactTower(slot,type) {
  const result=type==='barracks'?buildBarracks(game,slot,content.barracks):buildTower(game,slot,type,content.towers);
  if(!result.ok) throw Error(`回放地基 ${slot} 未能建造 ${type}`);
}
function prepareImpactBattle(wave) {
  reset(3);
  if(wave>3) game.levelConfig.waves=[...game.levelConfig.waves.slice(0,3),...IMPACT_FORDS_WAVES];
  const rules=impactRules();
  const oldOpening=wave===3;
  const turnAt=wave===5?11.35:wave===4?10.8:11.75;
  function opening(turn=Infinity) {
    if(!oldOpening){
      game.countdown=game.wave===0?8:5;
      while(game.countdown>impactDt+1e-7) advanceDefenseGame(game,impactDt,rules);
    }
    beginDefenseWave(game);
    for(let tick=0;game.phase==='wave';tick++){
      if(tick*impactDt+1e-8>=turn&&!game.routeGate.used) switchDefenseRouteGate(game);
      stepDefenseGame(game,impactDt,rules,()=>{});
    }
  }
  placeImpactTower(3,'barracks');placeImpactTower(4,'flame');opening(1);
  placeImpactTower(0,'barracks');placeImpactTower(1,'ballista');opening();
  placeImpactTower(2,oldOpening?'cannon':'archer');
  if(oldOpening){
    const north=game.barracks.find(barracks=>barracks.slot===0);
    setBarracksRally(game,north,{x:520,y:150},north.spec);
  }else{
    opening(11.75);
    upgradeTower(game,game.towers.find(tower=>tower.slot===1),content.towers);
    if(wave===5){
      opening(10.8);
      placeImpactTower(6,'ballista');
    }
    game.countdown=5;
    while(game.countdown>impactDt+1e-7) advanceDefenseGame(game,impactDt,rules);
  }
  impact.time=0;
  impact.tick=0;
  impact.saved={wave,turnAt,attacks:[],lastDirect:new Map(),impacts:new Map(),kills:[],multis:[],loot:[],arrivals:[],seenBlocks:new WeakSet()};
  if(!beginDefenseWave(game)) throw Error('回放无法开始');
  impactStock.event({kind:'wave-started'});
  game.loot.killsUntilDrop=wave===3?8:wave===4?6:14;
  hint='';
}

rollKingdomLoot=(x,y)=>{
  if(game.loot.killsUntilDrop<=0||--game.loot.killsUntilDrop!==0) return;
  game.coins+=10;
  impact.saved.loot.push({t:impact.time,x,y});
  lootAnimations.push({type:'gold',label:'+10 金币袋',glyph:'coin',color:KINGDOM_LOOT.gold.color,amount:10,x,y,elapsed:0});
};

reportEvent=event=>{
  const sample=impact.saved;
  if(event.kind!=='finished') impactStock.event(event);
  if(!sample) return;
  if(event.kind==='fired'&&event.shot.type in impactColors){
    const {shot}=event;
    const attack={t:impact.time,type:shot.type,slot:shot.sourceSlot,contacts:[],radius:shot.splashRadius};
    sample.attacks.push(attack);
    if(shot.direct){
      sample.lastDirect.set(shot.sourceSlot,attack);
      effects.at(-1).trace=attack;
    }else sample.impacts.set(shot,attack);
  }
  if(event.kind==='direct-hit'&&event.hit){
    const {shot,target,impact:point,hit}=event;
    const attack=sample.lastDirect.get(shot.sourceSlot);
    const contact={...point,body:target.a.sprite,armor:combatResistance(target.a,shot)>0,fallen:hit.kind==='enemy-defeated'};
    attack.contacts.push(contact);
    if(shot.attack==='cone') effects.push({kind:'impact-contact',type:shot.type,contact,life:.15,max:.15});
    else effects.at(-1).impactContact=contact;
  }
  if(event.kind==='impact'&&sample.impacts.has(event.shot)){
    const attack=sample.impacts.get(event.shot);
    attack.landed=impact.time;
    attack.point=event.impact;
    effects.at(-1).trace=attack;
    sample.impacts.delete(event.shot);
  }
  if(event.kind==='hit'||event.kind==='soldier-hit'){
    if(event.hit?.kind==='enemy-defeated'){
      sample.kills.push({t:impact.time,type:event.towerType??'barracks',route:event.target.route,enemy:event.target.a.sprite});
    }
  }
  if(event.kind==='multi-kill'){
    sample.multis.push({t:impact.time,type:event.towerType,slot:event.sourceSlot,count:event.count});
  }
};

function stepImpactBattle() {
  const data=impact.saved,rules=impactRules();
  lootAnimations=lootAnimations.filter(loot=>(loot.elapsed+=impactDt)<KINGDOM_LOOT_DURATION);
  if(game.phase==='wave'){
    if(impact.time+1e-8>=data.turnAt-.55&&!game.routeGate.used&&!gatePreview) impactStockGate('gate');
    if(impact.time+1e-8>=data.turnAt&&!game.routeGate.used) impactStockGate('gate-confirm');
    impact.time=++impact.tick*impactDt;
    stepDefenseGame(game,impactDt,rules,reportEvent);
    for(const enemy of game.enemies){
      if(enemy.blockedBy&&!data.seenBlocks.has(enemy)){
        data.seenBlocks.add(enemy);
        data.arrivals.push({t:impact.time,route:enemy.route,fixed:!enemy.gateControlled});
      }
    }
  }else{
    impact.time=++impact.tick*impactDt;
    impactStock.event({kind:'step-start',dt:impactDt});
    advanceKingdomLoot(impactDt);
  }
}
const impactStockGate=performHud;

function scanImpactTrace(wave) {
  if(impact.traces.has(wave)) return impact.traces.get(wave);
  prepareImpactBattle(wave);
  while(game.phase==='wave'&&impact.time<90) stepImpactBattle();
  const {attacks,kills,multis,loot,arrivals}=impact.saved;
  const trace={attacks,kills,multis,loot,arrivals,duration:impact.time,lives:game.lives,coins:game.coins,leaks:{...waveLeaks}};
  impact.traces.set(wave,trace);
  return trace;
}

function impactMoment(clip,trace) {
  if(clip.key==='pressure'){
    const north=trace.arrivals.find(item=>item.fixed&&item.route==='north');
    const south=trace.arrivals.find(item=>!item.fixed&&item.route==='south');
    return Math.max(north?.t??10,south?.t??10);
  }
  const multi=trace.multis.filter(item=>item.type===clip.key).sort((a,b)=>b.count-a.count||a.t-b.t)[0];
  if(multi) return multi.t;
  const attack=trace.attacks.filter(row=>row.type===clip.key)
    .sort((a,b)=>b.contacts.length-a.contacts.length||a.t-b.t)[0];
  return attack?.landed??attack?.t??12;
}
function seekImpact(time) {
  const goal=Math.max(0,Math.round(time/impactDt));
  if(goal<impact.tick||impact.saved?.wave!==impact.clip.wave) prepareImpactBattle(impact.clip.wave);
  while(impact.tick<goal) stepImpactBattle();
  impact.carry=0;
  impact.playing=false;
}
function rememberImpactUrl() {
  const url=new URL(location.href);
  url.searchParams.set('variant',impactModes[impact.mode].key);
  url.searchParams.set('clip',impact.clip.key);
  history.replaceState(null,'',url);
}
function setImpactClip(clip, replace=true) {
  impact.clip=clip;
  const trace=scanImpactTrace(clip.wave);
  const moment=impactMoment(clip,trace);
  impact.window={start:moment-clip.lead,end:moment+clip.tail,peak:moment};
  seekImpact(impact.window.start);
  if(replace) rememberImpactUrl();
}
function advanceImpactClipFrame() {
  const end=impact.window.end;
  if(impact.time>=end) seekImpact(impact.window.start);
  else seekImpact(Math.min(end,impact.time+.1));
}

function traceStroke(points,color,width,alpha=1) {
  ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;
  ctx.beginPath();
  for(const [i,point] of points.entries()){
    if(i) ctx.lineTo(point.x,point.y);
    else ctx.moveTo(point.x,point.y);
  }
  ctx.stroke();
}
function drawFiredArc(x,y,angle,spec,progress) {
  const trace=spec.trace;
  const type=trace?.type??spec.type;
  const pixel=1/camera.scale;
  const contact=impactModes[impact.mode].key==='contact';
  const ux=Math.cos(angle),uy=Math.sin(angle),contacts=trace?.contacts??[];
  const reach=Math.max(0,...contacts.map(hit=>(hit.x-x)*ux+(hit.y-y)*uy));
  const muzzle={x:x+ux*16,y:y+uy*16-(TOWER_MUZZLE_HEIGHT[type]??42)*kingdomTowerScale()};
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  if(spec.attack==='pierce'&&!contact&&contacts.length){
    const end=contacts.reduce((a,b)=>Math.hypot(b.x-x,b.y-y)>Math.hypot(a.x-x,a.y-y)?b:a);
    const tip={x:end.x,y:end.y-kingdomEnemyTargetLift({a:{sprite:end.body}})};
    const alpha=Math.max(0,1-progress*1.3);
    traceStroke([muzzle,tip],'#352c23',4*pixel,alpha*.83);
    traceStroke([muzzle,tip],'#ffdf91',1.9*pixel,alpha);
  }
  if(spec.attack==='cone'&&!contact){
    // Four distinct flame silhouettes per real damage pulse, fading before the next pulse.
    const poses=[
      {reach:.61,turn:-.16,alpha:.77},{reach:.94,turn:.09,alpha:.94},
      {reach:1,turn:-.11,alpha:.76},{reach:.73,turn:.15,alpha:.33}
    ];
    const pose=poses[Math.min(3,Math.floor(progress*4))];
    const length=Math.min(spec.range,Math.max(reach+7,spec.range*.55))*pose.reach;
    const spread=Math.tan(spec.coneDegrees*Math.PI/360)*length;
    const fy=kingdomEnemyTargetLift({a:{sprite:'goblin'}});
    const tipX=x+ux*length,tipY=y+uy*length-fy;
    ctx.globalAlpha=pose.alpha;
    for(const [bias,color] of [[-.60,'#f88342'],[.58,'#f99844'],[.02,'#ffe5a1']]){
      const dx=-uy*spread*(bias+pose.turn),dy=ux*spread*(bias+pose.turn);
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(muzzle.x,muzzle.y);
      const midX=.46*tipX+.54*muzzle.x,midY=.46*tipY+.54*muzzle.y;
      ctx.quadraticCurveTo(midX+dx-uy*8,midY+dy+ux*8,tipX+dx,tipY+dy);
      ctx.quadraticCurveTo(midX+dx+uy*6,midY+dy-ux*6,muzzle.x,muzzle.y);
      ctx.fill();
    }
  }
  if(contact&&progress<.53&&contacts.length){
    const color=impactColors[type];
    traceStroke([{x:muzzle.x-ux*7,y:muzzle.y-uy*7},muzzle,{x:muzzle.x+ux*9,y:muzzle.y+uy*9}],color,2.2*pixel,1-progress*1.65);
  }
  ctx.restore();
}
drawKingdomTowerPattern=(x,y,angle,spec,preview,progress=0)=>{
  if(!impact.mode||preview||!spec.trace) return impactStock.pattern(x,y,angle,spec,preview,progress);
  drawFiredArc(x,y,angle,spec,progress);
};

drawKingdomGroundImpact=effect=>{
  impactStock.ground(effect);
  if(!impact.mode||!effect.trace||effect.kind!=='splash') return;
  const progress=1-effect.life/effect.max,pixel=1/camera.scale;
  const radius=effect.radius*Math.min(1,.31+progress*1.12);
  ctx.save();
  ctx.globalAlpha=(1-progress)*.86;
  ctx.strokeStyle='#ffc783';ctx.lineWidth=1.6*pixel;
  for(const [start,end] of [[.08,.8],[1.1,2.59],[3,3.93],[4.29,5.8]]){
    ctx.beginPath();ctx.ellipse(effect.x,effect.y+pixel,radius,radius*.57,0,start,end);ctx.stroke();
  }
  if(impact.mode===2&&progress<.48){
    ctx.fillStyle='#ffecb8';ctx.beginPath();
    ctx.ellipse(effect.x,effect.y,Math.min(radius,9*pixel),4*pixel,0,0,2*Math.PI);ctx.fill();
  }
  ctx.restore();
};

drawKingdomCombatEffect=(effect,bars,rewards,focus)=>{
  if(effect.kind!=='impact-contact'){
    impactStock.effect(effect,bars,rewards,focus);
    if(impact.mode!==2||!effect.impactContact) return;
  }else if(!impact.mode) return;
  const {life,max}=effect,pixel=1/camera.scale;
  const contact=effect.contact??effect.impactContact;
  const {x,y}=contact;
  const halo={x:x-5*pixel,y:y-6*pixel,w:10*pixel,h:8*pixel};
  const healthOverlap=bars.some(bar=>kingdomRectOverlap(halo,{x:bar.x-bar.width/2,y:bar.y,w:bar.width,h:5*pixel}));
  if(healthOverlap||kingdomBattleCover(halo,focus)>1e-6) return;
  ctx.save();
  const alpha=life/max;
  const r=(impact.mode===2?5.5:3.5)*pixel*(1.2-alpha*.3);
  ctx.fillStyle=contact.fallen?'#fff0c2':contact.armor?'#ffe29d':'#ffad62';
  ctx.globalAlpha=alpha*.9;
  ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x,y-r*1.45);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r*.2);ctx.closePath();ctx.fill();
  ctx.restore();
};

const impactOriginalShot=drawKingdomShot;
drawKingdomShot=shot=>{
  if(impact.mode===1&&shot.type==='cannon'&&shot.visualOrigin&&shot.target){
    const point=kingdomShotVisualPoint(shot);
    const aim=positionAlongPath(game.l.paths[shot.target.route],shot.target.d);
    if(aim){
      const dx=aim.x-point.x,dy=aim.y-kingdomEnemyTargetLift(shot.target)-point.y;
      const length=Math.hypot(dx,dy)||1,pixel=1/camera.scale;
      const trail=Math.min(15*pixel,Math.hypot(shot.x-shot.visualOrigin.x,shot.y-shot.visualOrigin.y));
      const end={x:point.x-dx*trail/length,y:point.y-dy*trail/length};
      ctx.save();
      traceStroke([end,point],'#efbd7b',1.65*pixel,.63);
      ctx.restore();
    }
  }
  impactOriginalShot(shot);
};

const impactBadgeOffsets=[...KINGDOM_BATTLE_MARK_OFFSETS,
  [76,-45],[-76,-45],[77,26],[-77,26],[-47,-76],[47,-76],[0,-84],[0,70]];
drawKingdomBattleMarks=(focus,bars,rewards,marks)=>{
  if(!impact.mode)return impactStock.marks(focus,bars,rewards,marks);
  const px=1/camera.scale,gap=3*px;
  for(const bar of bars)focus.zones.push({x:bar.x-bar.width/2-gap,y:bar.y-gap,w:bar.width+2*gap,h:8*px});
  for(const label of rewards)focus.zones.push({
    x:label.x-label.halfWidth-gap,y:label.y-label.halfHeight-gap,
    w:2*(label.halfWidth+gap),h:2*(label.halfHeight+gap)
  });
  ctx.save();
  for(const mark of marks){
    const {x,y,text,width,life,color}=mark;
    const multi=/^(.*?)塔 · .*? (\d+) 杀$/.exec(text);
    // A compact badge is still attached to the actual firing slot.
    const labels=multi?[[text,width],[`${multi[1]} ×${multi[2]}`,66]]:[[text,width]];
    for(const [label,w] of labels){
      const h=20*px;
      const box=impactBadgeOffsets
        .filter(([dx,dy])=>!multi||label!==text||Math.hypot(dx,dy)<=69)
        .map(([dx,dy])=>({x:x+dx*px-w*px/2,y:y+dy*px-h/2,w:w*px,h}))
        .find(rect=>kingdomBattleCover(rect,focus)<1e-6);
      if(!box)continue;
      focus.zones.push(box);
      ctx.globalAlpha=Math.min(1,life/.27);
      drawKingdomBattlePanel(ctx,box.x,box.y,box.w,box.h);
      drawKingdomText(ctx,label,box.x+box.w/2,box.y+box.h/2,12*px,color,'center',box.w-8*px);
      impact.visibleMarks.push(label);
      break;
    }
  }
  ctx.restore();
};

hudView=(drawMap=false)=>{
  const view=impactStock.view(drawMap);
  if(!impact.ready||!game)return view;
  return {...view,hint:'',repairRoutes:[],navigation:false,lastWaveReward:null};
};
function impactDock(width,height,insets){
  const available=width-(insets.left??0)-(insets.right??0)-16;
  const w=Math.min(570,available),x=(width+(insets.left??0)-(insets.right??0)-w)/2;
  return {x,y:height-(insets.bottom??0)-67,w,h:59};
}
kingdomHudLayout=(width,height,view)=>{
  const box=impactStock.layout(width,height,view);
  if(!impact.ready||!view.state||view.overlay) return box;
  const dock=impactDock(width,height,view.insets);
  const parked=new Set(['start','gate-confirm','gate']);
  const suppress=rect=>parked.has(rect.id)&&kingdomRectOverlap(rect,dock)>0;
  return {...box,buttons:box.buttons.filter(rect=>!suppress(rect)),chrome:[...box.chrome.filter(rect=>!suppress(rect)),{...dock,y:dock.y-7,h:dock.h+7}]};
};
function impactDockParts(dock){
  const {x,y,w}=dock;
  const scale=Math.min(1.04,(w-39)/513);
  const position=(id,naturalWidth)=>{
    const item={id,x:x+6+position.used,y:y+15,w:naturalWidth*scale,h:44};
    position.used+=item.w+3;
    return item;
  };
  position.used=0;
  const items=[
    ...impactClips.map(clip=>({...position(clip.key,47),label:clip.label,active:clip===impact.clip})),
    {...position('play',44),glyph:impact.playing?'pause':'play'},
    {...position('step',44),label:'步进'},
    {...position('speed',47),label:impact.speed===1?'1×':'0.5×'},
    {...position('previous',44),glyph:'chevron',turn:Math.PI},
    {...position('mode',102),label:impactModes[impact.mode].label,active:true},
    {...position('next',44),glyph:'chevron'}
  ];
  return items;
}
function drawImpactReplay() {
  impact.visibleMarks=[];
  impactStock.draw();
  if(!impact.ready||!game||overlay?.type==='error')return;
  const dock=impactDock(screen.width,screen.height,screen.insets);
  const mode=impactModes[impact.mode];
  const trace=impact.traces.get(impact.clip.wave);
  const anchor=impact.window.peak;
  const moment=trace.multis.find(event=>event.t===anchor&&event.type===impact.clip.key);
  const detail=moment&&impact.time>=anchor?` · ${moment.count} 杀`:'';
  const title=`回放原型 · 第 ${impact.clip.wave} 波 · ${impact.time.toFixed(2)} 秒${detail}`;
  const parts=impactDockParts(dock);
  ctx.save();
  ctx.beginPath();ctx.roundRect(dock.x,dock.y-7,dock.w,dock.h+7,9);
  ctx.fillStyle='#142323f3';ctx.fill();ctx.strokeStyle='#86a4a0';ctx.lineWidth=1;ctx.stroke();
  drawKingdomText(ctx,title,dock.x+9,dock.y+6,11,'#d8eeeb','left',dock.w*.57);
  const track={x:dock.x+dock.w*.62,y:dock.y+4,w:dock.w*.35,h:4};
  const progress=Math.max(0,Math.min(1,(impact.time-impact.window.start)/(impact.window.end-impact.window.start)));
  ctx.fillStyle='#435d58';ctx.fillRect(track.x,track.y,track.w,track.h);
  ctx.fillStyle='#a6ddcc';ctx.fillRect(track.x,track.y,track.w*progress,track.h);
  for(const item of parts){
    const {x,y,w,h}=item;
    drawKingdomBattlePanel(ctx,x,y,w,h,false,item.active);
    if(item.glyph) drawKingdomGlyph(ctx,item.glyph,x+w/2,y+h/2,17,'#e6e9d4',item.turn);
    else drawKingdomText(ctx,item.label,x+w/2,y+h/2,13,item.active?'#ffe6a1':'#e9e4cc','center',w-7);
  }
  ctx.restore();
  canvas.dataset.replay=JSON.stringify({
    wave:impact.clip.wave,clip:impact.clip.key,mode:mode.key,t:+impact.time.toFixed(3),playing:impact.playing,
    peak:+anchor.toFixed(3),kills:trace.kills.length,lives:trace.lives,coins:trace.coins,leaks:trace.leaks,
    multi:trace.multis,drop:trace.loot.map(row=>+row.t.toFixed(3)),
    contactClips:trace.attacks.filter(row=>row.t===anchor).map(row=>({type:row.type,slot:row.slot,contacts:row.contacts.length})),
    liveFX:effects.filter(effect=>['cone','pierce','splash','armor-spark','battle-mark','reward'].includes(effect.kind)).map(effect=>effect.kind),
    liveLoot:lootAnimations.map(item=>({type:item.type,elapsed:+item.elapsed.toFixed(2)})),marks:impact.visibleMarks
  });
}
function scheduleImpactFrame(){
  if(impact.wake||document.hidden)return;
  impact.wake=true;
  requestAnimationFrame(now=>{
    impact.wake=false;
    const elapsed=impact.clock?Math.min(.12,(now-impact.clock)/1000):0;
    impact.clock=now;
    if(impact.ready&&impact.playing){
      impact.carry+=elapsed*impact.speed;
      while(impact.carry+1e-9>=impactDt&&impact.time<impact.window.end){
        stepImpactBattle();impact.carry-=impactDt;
      }
      if(impact.time>=impact.window.end)impact.playing=false;
    }
    if(impact.ready)drawImpactReplay();
    else impactStock.draw();
    if(impact.playing)scheduleImpactFrame();
    else impact.clock=0;
  });
}
function selectImpactMode(delta){
  impact.playing=false;
  impact.mode=(impact.mode+delta+impactModes.length)%impactModes.length;
  rememberImpactUrl();
}
function performImpact(id){
  const clip=impactClips.find(entry=>entry.key===id);
  if(clip) setImpactClip(clip);
  else if(id==='play'){
    if(impact.time>=impact.window.end-impactDt/2)seekImpact(impact.window.start);
    impact.playing=!impact.playing;
  }else if(id==='step')advanceImpactClipFrame();
  else if(id==='speed')impact.speed=impact.speed===1?.5:1;
  else if(id==='previous'||id==='next'||id==='mode')selectImpactMode(id==='previous'?-1:1);
  else if(id==='zoom')impactStockGate('zoom');
  scheduleImpactFrame();
}
function impactTarget(point) {
  if(!point||!impact.ready)return null;
  const dock=impactDock(screen.width,screen.height,screen.insets);
  const controls=impactDockParts(dock);
  const hit=canvasHudHit(controls,point.x,point.y);
  if(hit)return hit.id;
  const zoom=kingdomHudTarget(layout(),point.x,point.y);
  return zoom?.id==='zoom'?zoom.id:null;
}
canvas.addEventListener('pointerdown',event=>{
  if(!impact.ready)return;
  event.stopImmediatePropagation();
  if(event.isPrimary===false)return;
  impact.pointer={id:event.pointerId,action:impactTarget(pointerPoint(event))};
  canvas.setPointerCapture?.(event.pointerId);
},true);
canvas.addEventListener('pointerup',event=>{
  if(!impact.ready)return;
  event.stopImmediatePropagation();
  const action=impactTarget(pointerPoint(event));
  if(action&&impact.pointer?.id===event.pointerId&&impact.pointer.action===action)performImpact(action);
  impact.pointer=null;
},true);
canvas.addEventListener('pointercancel',()=>{impact.pointer=null;},true);
canvas.addEventListener('keydown',event=>{
  if(!impact.ready)return;
  event.stopImmediatePropagation();
  const id={ArrowLeft:'previous',ArrowRight:'next',' ':'play','.':'step','1':'ballista','2':'cannon','3':'pressure','4':'flame'}[event.key];
  if(id){event.preventDefault();performImpact(id);}
},true);
document.addEventListener('visibilitychange',()=>{
  if(!impact.ready)return;
  impact.clock=0;
  if(document.hidden)impact.playing=false;
  else {game.paused=false;scheduleImpactFrame();}
});
startImpactPrototype();
