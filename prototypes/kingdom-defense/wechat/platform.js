// Small adapter for the APIs actually used by this game. The rules and canvas
// renderer are shared with the browser version; no DOM is created in WeChat.
function kingdomWeChatCanvasContext(canvas,type='2d'){
 const ctx=canvas.getContext(type);
 if(ctx&&!ctx.roundRect)ctx.roundRect=function(x,y,w,h,r){
  const radius=Math.max(0,Math.min(typeof r==='number'?r:0,w/2,h/2));
  this.moveTo(x+radius,y);this.lineTo(x+w-radius,y);this.quadraticCurveTo(x+w,y,x+w,y+radius);
  this.lineTo(x+w,y+h-radius);this.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);
  this.lineTo(x+radius,y+h);this.quadraticCurveTo(x,y+h,x,y+h-radius);
  this.lineTo(x,y+radius);this.quadraticCurveTo(x,y,x+radius,y);this.closePath();
 };
 return ctx;
}
function createKingdomWeChatPlatform(wx, config, host) {
 const nativeCanvas=host?.canvas??wx.createCanvas();
 const listen=(name,fn)=>host?host.listen(name,fn):wx[name]?.(fn);
 const events=Object.create(null), docEvents=Object.create(null), windowEvents=Object.create(null);
 let activePointer=null;
 const info=()=>typeof wx.getWindowInfo==='function'?wx.getWindowInfo():wx.getSystemInfoSync();
 const dimensions=()=>{const i=info();return {width:i.windowWidth,height:i.windowHeight,dpr:i.pixelRatio||1};};
 const on=(registry,type,fn)=>{(registry[type]??=[]).push(fn);};
 const emit=(registry,type,event)=>{for(const fn of registry[type]??[])fn(event);};
 // Shared links open the regular game entry instead of inheriting trial/debug queries.
 const shareContent=()=>({title:config.title,query:''});
 wx.onShareAppMessage?.(shareContent);
 const shareMenus=['shareAppMessage'];
 if(typeof wx.onShareTimeline==='function'){
  wx.onShareTimeline(shareContent);
  shareMenus.push('shareTimeline');
 }
 wx.showShareMenu?.({menus:shareMenus});
 const canvas={
  get width(){return nativeCanvas.width;},set width(v){nativeCanvas.width=v;},
  get height(){return nativeCanvas.height;},set height(v){nativeCanvas.height=v;},
  getContext(type){return kingdomWeChatCanvasContext(nativeCanvas,type);},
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
 if(typeof wx.createInnerAudioContext==='function')window.kingdomAudio=createKingdomNativeAudio(wx);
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
 listen('onTouchStart',e=>dispatchTouch('pointerdown',e));
 listen('onTouchMove',e=>dispatchTouch('pointermove',e));
 listen('onTouchEnd',e=>dispatchTouch('pointerup',e));
 listen('onTouchCancel',e=>{if(e.changedTouches?.length)dispatchTouch('pointercancel',e);else cancelTouch();});
 listen('onWindowResize',()=>{cancelTouch();emit(windowEvents,'resize',{});});
 listen('onMemoryWarning',()=>emit(windowEvents,'memorywarning',{}));
 listen('onHide',()=>{
  cancelTouch();
  window.kingdomAudio?.close();
  document.hidden=true;emit(docEvents,'visibilitychange',{});
 });
 listen('onShow',()=>{document.hidden=false;emit(docEvents,'visibilitychange',{});emit(windowEvents,'resize',{});});
 function Image(){return wx.createImage();}
 function AudioContext(){return wx.createWebAudioContext();}
 function fetch(path){return path==='config/game.json'?Promise.resolve({ok:true,json:()=>Promise.resolve(config)}):Promise.reject(new Error('未知资源路径'));}
 const localStorage={getItem(key){return wx.getStorageSync(key)||null;},setItem(key,value){wx.setStorageSync(key,value);}};
 if(config.adsEnabled===true&&config.wechatRewardedAdUnitId&&typeof wx.createRewardedVideoAd==='function'){
  window.kingdomWatchRewardedVideo=createKingdomRewardedVideoPlayer(wx,config.wechatRewardedAdUnitId);
  window.kingdomRewardedPlacements=config.rewardedPlacements;
 }
 return {document,window,Image,AudioContext,fetch,localStorage};
}

function createKingdomNativeAudio(wx){
 const players=new Map(),warned=new Set();
 let unlocked=false,musicPlaying=false,lastShot=0;
 const warn=(name,error)=>{
  if(warned.has(name))return;
  warned.add(name);console.warn('[kingdom-audio]',name,error?.errCode??'',error?.errMsg??error?.message??String(error));
 };
 // setInnerAudioOption does not affect WebAudio, so explicitly use the native driver.
 try{wx.setInnerAudioOption?.({obeyMuteSwitch:false,fail:error=>warn('options',error)});}catch(error){warn('options',error);}
 function player(name){
  if(players.has(name))return players.get(name);
  const audio=wx.createInnerAudioContext({useWebAudioImplement:false});
  audio.obeyMuteSwitch=false;audio.volume=1;audio.loop=name==='music';
  audio.onError(error=>{
   if(players.get(name)!==audio)return;
   warn(name,error);players.delete(name);if(name==='music')musicPlaying=false;
   try{audio.destroy();}catch{}
  });
  players.set(name,audio);audio.src=`resources/audio/${name}.wav`;return audio;
 }
 return {
  unlock(){unlocked=true;},
  sound(kind){
   if(!unlocked)return;
   const now=Date.now(),shoot=kind.startsWith('shoot');
   if(shoot&&now-lastShot<80)return;
   if(shoot)lastShot=now;
   const name=['build','shoot-archer','shoot-cannon','shoot-mage','hit','wave','win','lose'].includes(kind)?kind:'hit';
   try{const audio=player(name);audio.stop();audio.play();}catch(error){warn(name,error);}
  },
  music(active){
   const play=!!active&&unlocked;
   if(play===musicPlaying)return;
   try{
    if(play)player('music').play();else players.get('music')?.pause();
    musicPlaying=play;
   }catch(error){warn('music',error);}
  },
  close(){
   unlocked=false;musicPlaying=false;lastShot=0;
   for(const audio of players.values())try{audio.destroy();}catch{}
   players.clear();
  }
 };
}

function createKingdomRewardedVideoPlayer(wx,adUnitId){
 let ad,pending;
 function watch(){
  if(pending)return Promise.resolve('unavailable');
  try{ad??=wx.createRewardedVideoAd({adUnitId});}
  catch{return Promise.resolve('unavailable');}
  if(!ad)return Promise.resolve('unavailable');
  const video=ad;
  return new Promise(resolve=>{
   let settled=false,showing=false,loadTimeout,showTimeout;
   const finish=(result,discard=false)=>{
    if(settled)return;
    settled=true;pending=null;
    clearTimeout(loadTimeout);
    clearTimeout(showTimeout);
    try{video.offClose(onClose);video.offError(onError);}catch{}
    if(discard){
     if(ad===video)ad=null;
     try{video.destroy?.();}catch{}
    }
    resolve(result);
   };
   const onClose=result=>{if(showing)finish(result?.isEnded===true?'completed':'skipped');};
   const onError=()=>finish('unavailable');
   pending={cancel(){
    if(showing)return false;
    finish('cancelled',true);
    return true;
   }};
   loadTimeout=setTimeout(()=>finish('unavailable',true),8000);
   try{video.onClose(onClose);video.onError(onError);}
   catch{onError();return;}
   Promise.resolve().then(()=>{if(!settled)return video.load();}).then(()=>{
    if(settled)return;
    clearTimeout(loadTimeout);showing=true;
    showTimeout=setTimeout(()=>finish('unavailable',true),120000);
    return video.show();
   }).catch(onError);
  });
 }
 watch.cancel=()=>pending?.cancel()??false;
 return watch;
}
