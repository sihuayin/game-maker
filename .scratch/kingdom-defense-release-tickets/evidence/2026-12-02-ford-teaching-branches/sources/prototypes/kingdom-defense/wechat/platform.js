// Small adapter for the APIs actually used by this game. The rules and canvas
// renderer are shared with the browser version; no DOM is created in WeChat.
function createKingdomWeChatPlatform(wx, config) {
 const nativeCanvas=wx.createCanvas();
 const events=Object.create(null), docEvents=Object.create(null), windowEvents=Object.create(null);
 let activePointer=null;
 const info=()=>typeof wx.getWindowInfo==='function'?wx.getWindowInfo():wx.getSystemInfoSync();
 const dimensions=()=>{const i=info();return {width:i.windowWidth,height:i.windowHeight,dpr:i.pixelRatio||1};};
 const on=(registry,type,fn)=>{(registry[type]??=[]).push(fn);};
 const emit=(registry,type,event)=>{for(const fn of registry[type]??[])fn(event);};
 const canvas={
  get width(){return nativeCanvas.width;},set width(v){nativeCanvas.width=v;},
  get height(){return nativeCanvas.height;},set height(v){nativeCanvas.height=v;},
  getContext(type){
   const ctx=nativeCanvas.getContext(type);
   if(ctx&&!ctx.roundRect)ctx.roundRect=function(x,y,w,h,r){
    const radius=Math.max(0,Math.min(typeof r==='number'?r:0,w/2,h/2));
    this.moveTo(x+radius,y);this.lineTo(x+w-radius,y);this.quadraticCurveTo(x+w,y,x+w,y+radius);
    this.lineTo(x+w,y+h-radius);this.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);
    this.lineTo(x+radius,y+h);this.quadraticCurveTo(x,y+h,x,y+h-radius);
    this.lineTo(x,y+radius);this.quadraticCurveTo(x,y,x+radius,y);this.closePath();
   };
   return ctx;
  },
  getBoundingClientRect(){const {width,height}=dimensions();return {left:0,top:0,width,height};},
  addEventListener(type,fn){on(events,type,fn);},setPointerCapture(){}
 };
 const document={hidden:false,getElementById(id){return id==='game'?canvas:null;},addEventListener(type,fn){on(docEvents,type,fn);}};
 const window={get devicePixelRatio(){return dimensions().dpr;},kingdomCreateTerrainCanvas(){
  const surface=wx.createCanvas();
  return surface===nativeCanvas?null:surface;
 },kingdomTrial(){return wx.getLaunchOptionsSync?.()?.query?.trial==='fords';},
 kingdomFeedbackMode(){return wx.getLaunchOptionsSync?.()?.query?.feedback;},
 kingdomInsets(){
  const {windowWidth:width,windowHeight:height,safeArea}=info();
  let capsule;
  try{capsule=wx.getMenuButtonBoundingClientRect?.();}catch{}
  const inset=(value,limit)=>Number.isFinite(value)&&value>0&&value<limit/4?Math.ceil(value):0;
  // Some simulator profiles briefly report the previous orientation's safe area.
  const validSafe=safeArea&&safeArea.left>=0&&safeArea.top>=0&&safeArea.right<=width+1&&safeArea.bottom<=height+1
   &&safeArea.right-safeArea.left>=width*.6&&safeArea.bottom-safeArea.top>=height*.6;
  const validCapsule=capsule&&capsule.top>=0&&capsule.bottom>capsule.top&&capsule.bottom<=height
   &&capsule.left>=width/2&&capsule.right>capsule.left&&capsule.right<=width+1;
  return {
   left:validSafe?inset(safeArea.left,width):0,right:validSafe?inset(width-safeArea.right,width):0,
   top:validSafe?inset(safeArea.top,height):0,bottom:validSafe?inset(height-safeArea.bottom,height):0,
   capsule:validCapsule?capsule:undefined
  };
 },addEventListener(type,fn){on(windowEvents,type,fn);}};
 function cancelTouch(){
  if(activePointer===null)return;
  const pointerId=activePointer;
  activePointer=null;
  emit(events,'pointercancel',{pointerId});
 }
 function dispatchTouch(kind,event){
  const touches=event.changedTouches||[];
  if(kind==='pointerdown'){
   if(activePointer!==null||!touches.length)return;
   activePointer=touches[0].identifier??0;
  }
  if(activePointer===null)return;
  const touch=touches.find(item=>(item.identifier??0)===activePointer);
  if(!touch)return;
  emit(events,kind,{pointerId:activePointer,isPrimary:true,clientX:touch.clientX??touch.x,clientY:touch.clientY??touch.y});
  if(kind==='pointerup'||kind==='pointercancel')activePointer=null;
 }
 wx.onTouchStart(e=>dispatchTouch('pointerdown',e));
 wx.onTouchMove(e=>dispatchTouch('pointermove',e));
 wx.onTouchEnd(e=>dispatchTouch('pointerup',e));
 wx.onTouchCancel(e=>{if(e.changedTouches?.length)dispatchTouch('pointercancel',e);else cancelTouch();});
 if(wx.onWindowResize)wx.onWindowResize(()=>{cancelTouch();emit(windowEvents,'resize',{});});
 wx.onMemoryWarning?.(()=>emit(windowEvents,'memorywarning',{}));
 if(wx.onHide)wx.onHide(()=>{
  cancelTouch();
  document.hidden=true;emit(docEvents,'visibilitychange',{});
 });
 if(wx.onShow)wx.onShow(()=>{document.hidden=false;emit(docEvents,'visibilitychange',{});emit(windowEvents,'resize',{});});
 function Image(){return wx.createImage();}
 function AudioContext(){return wx.createWebAudioContext();}
 function fetch(path){return path==='config/game.json'?Promise.resolve({ok:true,json:()=>Promise.resolve(config)}):Promise.reject(new Error('未知资源路径'));}
 const localStorage={getItem(key){return wx.getStorageSync(key)||null;},setItem(key,value){wx.setStorageSync(key,value);}};
 if(config.adsEnabled===true&&config.wechatRewardedAdUnitId&&typeof wx.createRewardedVideoAd==='function'){
  window.kingdomWatchRewardedVideo=createKingdomRewardedVideoPlayer(wx,config.wechatRewardedAdUnitId);
 }
 return {document,window,Image,AudioContext,fetch,localStorage};
}

function createKingdomRewardedVideoPlayer(wx,adUnitId){
 let ad,active=false;
 return function watch(){
  if(active)return Promise.resolve('unavailable');
  try{ad??=wx.createRewardedVideoAd({adUnitId});}
  catch{return Promise.resolve('unavailable');}
  if(!ad)return Promise.resolve('unavailable');
  active=true;
  return new Promise(resolve=>{
   let settled=false,showing=false;
   const finish=result=>{
    if(settled)return;
    settled=true;active=false;
    clearTimeout(loadTimeout);
    ad.offClose(onClose);ad.offError(onError);
    resolve(result);
   };
   const onClose=result=>{if(showing)finish(result?.isEnded===true?'completed':'skipped');};
   const onError=()=>finish('unavailable');
   const loadTimeout=setTimeout(onError,8000);
   ad.onClose(onClose);ad.onError(onError);
   Promise.resolve().then(()=>{if(!settled)return ad.load();}).then(()=>{
    if(settled)return;
    clearTimeout(loadTimeout);showing=true;
    return ad.show();
   }).catch(onError);
  });
 };
}
