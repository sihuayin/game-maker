import{readFile}from'node:fs/promises';import vm from'node:vm';
export async function sourceUI({width=568,height=320,memory=new Map(),now=()=>2,siegeGrowth=false,watchRewardedVideo}={}){
 let controls=[],summary='',frames=[],time=0,refuse=false;const events={},listeners={},draws=[];
 const ctx=new Proxy({clearRect(){draws.length=0;},fillText(t,x,y){draws.push({t:String(t),x,y});},measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),roundRect(x,y,w,h){if(![x,y,w,h].every(Number.isFinite)||w<0||h<0)throw Error('bad panel');}},{get:(o,k)=>o[k]??(()=>{})});
 const canvas={getBoundingClientRect:()=>({left:0,top:0,width,height}),getContext:()=>ctx,addEventListener:(k,f)=>events[k]=f,setAttribute(){},setPointerCapture(){}};
 const document={hidden:false,getElementById:()=>canvas,addEventListener:(k,f)=>listeners[k]=f};const window={devicePixelRatio:2,addEventListener(){},kingdomWatchRewardedVideo:watchRewardedVideo,kingdomInsets:()=>({left:0,right:0,top:0,bottom:4,capsule:{left:width-94,right:width-10,top:4,bottom:32}})};
 const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(refuse)throw Error('full');memory.set(k,v);}};
 const scope=vm.createContext({document,window,Date,console,Image:class{width=128;height=128;set src(v){queueMicrotask(()=>this.onload?.());}},queueMicrotask});
 for(const file of['citadel/config','citadel/model','citadel/progress','citadel/playtest','kingdom-ui-skin','kingdom-hud','siege/art','citadel/view','citadel/art','audio-cues','citadel/app'])vm.runInContext(await readFile(new URL(`../../${file}.js`,import.meta.url),'utf8'),scope);
 scope.options={document,window,Image:scope.Image,localStorage:storage,now,siegeGrowth,requestAnimationFrame:fn=>frames.push(fn),onControls(c,s){controls=c;summary=s;}};
 const app=vm.runInContext('CitadelApp.start(options)',scope);await new Promise(r=>setImmediate(r));
 function control(id){const c=controls.find(c=>c.id===id);if(!c||c.disabled)throw Error('unavailable '+id+' '+controls.map(c=>c.id));return c;}
 function tap(id){control(id);app.dispatch(id);}
 function step(n=1){for(let i=0;i<n;i++){time+=20;frames.shift()?.(time);}}
 function touch(id,{dx=0,dy=0,cancel=false}={}){const c=control(id),x=c.x+c.w/2,y=c.y+c.h/2;events.pointerdown({pointerId:1,clientX:x,clientY:y});if(dx||dy)events.pointermove({pointerId:1,clientX:x+dx,clientY:y+dy});events[cancel?'pointercancel':'pointerup']({pointerId:1,clientX:x+dx,clientY:y+dy});}
 const key='kingdom-defense-citadel-v1'+(siegeGrowth?'-siege-growth':'');
 return {tap,touch,step,control,controls:()=>controls,summary:()=>summary,draws:()=>draws,memory,refuse:v=>refuse=v,hide(){document.hidden=true;listeners.visibilitychange();},show(){document.hidden=false;listeners.visibilitychange();},value:()=>JSON.parse(memory.get(key)),app};
}
