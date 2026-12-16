'use strict';

// Presentation coordinates only; combat continues in the fixed 1040 × 600 world.
const CitadelView = (() => {
  const world={w:1040,h:600},clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function create(home,lanes,routeVersion=CitadelConfig.routeVersion){
    lanes??=CitadelConfig.levels.find(l=>l.home.x===home.x&&l.home.y===home.y)?.lanes??Object.keys(CitadelConfig.directions);
    const roads=lanes.flatMap(id=>CitadelConfig.route(home,id,routeVersion).points);
    const left=Math.max(0,Math.min(home.x-90,...roads.map(p=>p.x-75)));
    const right=Math.min(world.w,Math.max(home.x+90,...roads.map(p=>p.x+75)));
    const top=Math.max(0,Math.min(home.y-105,...roads.map(p=>p.y-85)));
    const bottom=Math.min(world.h,Math.max(home.y+120,...roads.map(p=>p.y+75)));
    const combatRoads=roads.filter(p=>Math.hypot(p.x-home.x,p.y-home.y)<=355);
    return {fit:false,x:home.x,y:home.y-(routeVersion<3?30:5),home:{...home},homeOffset:routeVersion<3?30:5,compact:routeVersion>=3,initial:true,
      focusY:routeVersion>=3?{min:Math.min(home.y,...combatRoads.map(p=>p.y)),max:Math.max(home.y,...combatRoads.map(p=>p.y))}:null,
      dock:{x:!lanes.includes('west')&&lanes.includes('east')?'left':!lanes.includes('east')&&lanes.includes('west')?'right':null,
        y:!lanes.includes('north')&&lanes.includes('south')?'top':!lanes.includes('south')&&lanes.includes('north')?'bottom':null},
      arena:{left,top,right,bottom,w:right-left,h:bottom-top}};
  }
  function layout(width,height,insets,state,fit){
    // Use the published mode's actual control placement and safe-area rules.
    const hud=kingdomHudLayout(width,height,{insets,fit,navigation:true,
      state:{phase:'build',wave:state.wave,l:{waves:3},levelConfig:{}},
      levelIndex:state.level,levelCount:CitadelConfig.levels.length});
    const tools=hud.buttons.filter(b=>!['start','scout'].includes(b.id));
    const top=Math.max(hud.status.y+hud.status.h,...tools.filter(b=>b.y<height/2).map(b=>b.y+b.h))+8;
    const bottom=Math.min(...hud.buttons.filter(b=>['start','scout'].includes(b.id)).map(b=>b.y))-8;
    const safe={x:(insets.left??0)+8,y:top,w:Math.max(1,width-(insets.left??0)-(insets.right??0)-16),h:Math.max(60,bottom-top)};
    return {hud,safe,frame:{x:insets.left??0,y:insets.top??0,w:width-(insets.left??0)-(insets.right??0),h:height-(insets.top??0)-(insets.bottom??0)}};
  }
  function viewport(frame,safe,camera){
    const a=camera.arena??{left:0,top:0,right:world.w,bottom:world.h,w:world.w,h:world.h};
    const fit=Math.min(safe.w/a.w,safe.h/a.h);
    const k=camera.fit?fit:Math.max(fit,.9,Math.min(safe.w/850,safe.h/300));
    const cx=safe.x+safe.w/2,cy=safe.y+safe.h/2;
    if(camera.fit)return {x:cx-(a.left+a.w/2)*k,y:cy-(a.top+a.h/2)*k,k,squash:1};
    let x=cx-camera.x*k,y=cy-camera.y*k;
    if(camera.initial){
      if(camera.dock.x)x=camera.dock.x==='left'?safe.x-a.left*k:safe.x+safe.w-a.right*k;
      if(camera.dock.y)y=camera.dock.y==='top'?safe.y-a.top*k:safe.y+safe.h-a.bottom*k;
      if(camera.focusY&&(camera.focusY.max-camera.focusY.min)*k<=safe.h)y=clamp(y,safe.y-camera.focusY.min*k,safe.y+safe.h-camera.focusY.max*k);
      camera.initial=false;
    }
    // Keep occupied sides scrollable. Grass can extend behind the HUD; empty
    // sides no longer force the castle back to the centre of the screen.
    const horizontal=camera.dock?.x?safe:frame,vertical=camera.compact||camera.dock?.y?safe:frame;
    x=a.w*k>=horizontal.w?clamp(x,horizontal.x+horizontal.w-a.right*k,horizontal.x-a.left*k):
      camera.dock?.x==='left'?horizontal.x-a.left*k:camera.dock?.x==='right'?horizontal.x+horizontal.w-a.right*k:horizontal.x+(horizontal.w-a.w*k)/2-a.left*k;
    y=a.h*k>=vertical.h?clamp(y,vertical.y+vertical.h-a.bottom*k,vertical.y-a.top*k):
      camera.dock?.y==='top'?vertical.y-a.top*k:camera.dock?.y==='bottom'?vertical.y+vertical.h-a.bottom*k:vertical.y+(vertical.h-a.h*k)/2-a.top*k;
    camera.x=(cx-x)/k;camera.y=(cy-y)/k;
    return {x,y,k,squash:1};
  }
  const project=(v,p)=>({x:v.x+p.x*v.k,y:v.y+p.y*v.k});
  const unproject=(v,p)=>({x:(p.x-v.x)/v.k,y:(p.y-v.y)/v.k});
  function pan(camera,dx,dy,frame,safe){if(camera.fit)return;const v=viewport(frame,safe,camera);camera.x-=dx/v.k;camera.y-=dy/v.k;viewport(frame,safe,camera);}
  function center(camera,p,frame,safe){camera.fit=false;camera.initial=!!camera.home&&Math.hypot(p.x-camera.home.x,p.y-camera.home.y)<1e-7;camera.x=camera.initial?camera.home.x:p.x;camera.y=camera.initial?camera.home.y-(camera.homeOffset??0):p.y;return viewport(frame,safe,camera);}
  function bounds(v,rect){const a=unproject(v,rect),b=unproject(v,{x:rect.x+rect.w,y:rect.y+rect.h});return {left:a.x,top:a.y,right:b.x,bottom:b.y};}
  return {world,create,layout,viewport,project,unproject,pan,center,bounds};
})();
