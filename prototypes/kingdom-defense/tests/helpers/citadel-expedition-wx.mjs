import assert from 'node:assert/strict';
import vm from 'node:vm';

export async function launchExpedition(bundle,storage,key,width,height,blocked=()=>false,createRewardedVideoAd){
  let frames=[],draws=[],time=0,errors=[];const handlers={},ctx=new Proxy({clearRect(){draws=[];},fillText(t,x,y){draws.push({t:String(t),x,y});},measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),roundRect(x,y,w,h){if(![x,y,w,h].every(Number.isFinite)||w<0||h<0)errors.push([x,y,w,h]);}},{get:(t,k)=>t[k]??(()=>{})}),canvas={width:width*2,height:height*2,getContext:()=>ctx};
  const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:2,safeArea:{left:0,right:width,top:0,bottom:height-4}}),getMenuButtonBoundingClientRect:()=>({left:width-94,right:width-10,top:4,bottom:32}),getStorageSync:k=>storage.get(k)??'',setStorageSync(k,v){if(blocked())throw Error('full');storage.set(k,v);},loadSubpackage({success}){queueMicrotask(success);},createImage(){const im={width:128,height:128};Object.defineProperty(im,'src',{set(){queueMicrotask(()=>im.onload?.());}});return im;},getLaunchOptionsSync:()=>({query:{}}),showShareMenu(){},onShareAppMessage(){},createInnerAudioContext:()=>({onError(){},stop(){},play(){},pause(){},destroy(){}}),setInnerAudioOption(){}};
  if(createRewardedVideoAd)wx.createRewardedVideoAd=createRewardedVideoAd;
  for(const e of ['TouchStart','TouchEnd','TouchMove','TouchCancel','Hide','Show','WindowResize'])wx['on'+e]=fn=>handlers[e]=fn;
  vm.runInContext(bundle,vm.createContext({wx,console,Date,queueMicrotask,setTimeout,clearTimeout,requestAnimationFrame:fn=>frames.push(fn)}));await new Promise(resolve=>setImmediate(resolve));
  function step(){time+=20;frames.shift()?.(time);}
  function tap(label){if(!draws.some(t=>t.t===label)&&['北路','东路','南路','西路'].includes(label)){if(draws.some(t=>t.t==='集火'))tap('集火');else tap('道路');}const t=draws.findLast(t=>t.t===label);assert.ok(t,`displayed ${label}: ${draws.map(t=>t.t).join('/')}`);assert.ok(t.x>=0&&t.x<=width&&t.y>=0&&t.y<=height);const e={changedTouches:[{identifier:1,clientX:t.x,clientY:t.y}]};handlers.TouchStart(e);handlers.TouchEnd(e);}
  return {tap,step,handlers,errors,labels:()=>draws.map(t=>t.t),value:()=>JSON.parse(storage.get(key))};
 }
