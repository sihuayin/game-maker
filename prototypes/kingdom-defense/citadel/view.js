'use strict';

// Presentation coordinates only; combat continues in the fixed 1040 × 600 world.
const CitadelView = (() => {
  const world={w:1040,h:600},clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const create=home=>({fit:false,x:home.x,y:home.y-30});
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
    const fit=Math.min(safe.w/world.w,safe.h/world.h);
    const k=camera.fit?fit:Math.max(fit,.9,Math.min(safe.w/850,safe.h/300));
    const cx=safe.x+safe.w/2,cy=safe.y+safe.h/2;
    if(camera.fit)return {x:cx-world.w*k/2,y:cy-world.h*k/2,k,squash:1};
    let x=cx-camera.x*k,y=cy-camera.y*k;
    x=world.w*k>=frame.w?clamp(x,frame.x+frame.w-world.w*k,frame.x):frame.x+(frame.w-world.w*k)/2;
    y=world.h*k>=frame.h?clamp(y,frame.y+frame.h-world.h*k,frame.y):frame.y+(frame.h-world.h*k)/2;
    camera.x=(cx-x)/k;camera.y=(cy-y)/k;
    return {x,y,k,squash:1};
  }
  const project=(v,p)=>({x:v.x+p.x*v.k,y:v.y+p.y*v.k});
  const unproject=(v,p)=>({x:(p.x-v.x)/v.k,y:(p.y-v.y)/v.k});
  function pan(camera,dx,dy,frame,safe){if(camera.fit)return;const v=viewport(frame,safe,camera);camera.x-=dx/v.k;camera.y-=dy/v.k;viewport(frame,safe,camera);}
  function center(camera,p,frame,safe){camera.fit=false;camera.x=p.x;camera.y=p.y;return viewport(frame,safe,camera);}
  function bounds(v,rect){const a=unproject(v,rect),b=unproject(v,{x:rect.x+rect.w,y:rect.y+rect.h});return {left:a.x,top:a.y,right:b.x,bottom:b.y};}
  return {world,create,layout,viewport,project,unproject,pan,center,bounds};
})();
