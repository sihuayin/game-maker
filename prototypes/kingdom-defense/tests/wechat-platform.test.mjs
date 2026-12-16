import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const world=vm.createContext({});
vm.runInContext(await readFile(new URL('../wechat/platform.js',import.meta.url),'utf8'),world);
const handlers={},drawCalls=[],ctx={moveTo:(...p)=>drawCalls.push(p),lineTo:()=>{},quadraticCurveTo:()=>{},closePath:()=>{}};
const surface={width:0,height:0,getContext:()=>ctx};
const storage=new Map();
const audio={};
const capsule={left:754,right:836,top:8,bottom:40};
const wx={createCanvas:()=>surface,createImage:()=>({}),createWebAudioContext:()=>audio,getWindowInfo:()=>({windowWidth:844,windowHeight:390,pixelRatio:2,safeArea:{left:47,right:797,top:0,bottom:369}}),getMenuButtonBoundingClientRect:()=>capsule,getStorageSync:key=>storage.get(key),setStorageSync:(key,value)=>storage.set(key,value)};
for(const name of ['onTouchStart','onTouchMove','onTouchEnd','onTouchCancel','onWindowResize','onHide','onShow'])wx[name]=fn=>handlers[name]=fn;
let adRequests=0;wx.createRewardedVideoAd=()=>{adRequests++;return {};};
const noAds=world.createKingdomWeChatPlatform(wx,{levels:[1,2],adsEnabled:false,wechatRewardedAdUnitId:'ignored'});
assert.equal(noAds.window.kingdomWatchRewardedVideo,undefined,'关闭广告时即使配置残留 ID 也不暴露视频入口');
assert.equal(adRequests,0);
const platform=world.createKingdomWeChatPlatform(wx,{levels:[1,2]});
assert.equal(platform.document.getElementById('game').getBoundingClientRect().width,844);
assert.equal(platform.window.devicePixelRatio,2);
assert.equal(platform.window.kingdomFeedbackMode(),undefined);
wx.getLaunchOptionsSync=()=>({query:{trial:'fords',feedback:'off'}});
assert.equal(platform.window.kingdomFeedbackMode(),'off');
assert.equal(platform.window.kingdomTrial(),true);
wx.getLaunchOptionsSync=()=>({query:{feedback:'classic'}});
assert.equal(platform.window.kingdomFeedbackMode(),'classic');
assert.deepEqual({...platform.window.kingdomInsets()},{left:47,right:47,top:0,bottom:21,capsule},'保留横屏安全区与胶囊矩形');
const readyWindowInfo=wx.getWindowInfo;
wx.getWindowInfo=()=>({...readyWindowInfo(),safeArea:{left:0,right:390,top:47,bottom:810}});
assert.equal(platform.window.kingdomInsets().top,0,'换机型时忽略上一个竖屏报告的安全区');
wx.getWindowInfo=readyWindowInfo;
platform.document.getElementById('game').width=780;assert.equal(surface.width,780);
platform.document.getElementById('game').getContext('2d').roundRect(1,2,50,40,6);assert.ok(drawCalls.length,'不支持圆角矩形时降级绘制');
const received=[];
for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])platform.document.getElementById('game').addEventListener(type,e=>received.push([type,e.pointerId,e.clientX,e.clientY]));
const touch=(id,x,y)=>({changedTouches:[{identifier:id,clientX:x,clientY:y}]});
handlers.onTouchStart(touch(3,10,20));handlers.onTouchStart(touch(4,90,90));handlers.onTouchMove(touch(3,15,25));handlers.onTouchEnd(touch(3,18,28));
assert.deepEqual(received,[['pointerdown',3,10,20],['pointermove',3,15,25],['pointerup',3,18,28]],'仅追踪首个手指，并保留触摸坐标');
handlers.onTouchStart(touch(5,60,90));handlers.onWindowResize();
assert.deepEqual(received.at(-1),['pointercancel',5,undefined,undefined],'机型改变时取消尚未结束的触摸');
handlers.onTouchStart(touch(6,60,90));handlers.onTouchCancel({changedTouches:[]});
assert.deepEqual(received.at(-1),['pointercancel',6,undefined,undefined],'空取消事件也释放手指');
handlers.onTouchStart(touch(7,3,4));handlers.onHide();assert.equal(received.at(-1)[0],'pointercancel','退后台取消触摸');assert.equal(platform.document.hidden,true);
handlers.onShow();assert.equal(platform.document.hidden,false,'返回前台恢复可见状态');
assert.equal((await (await platform.fetch('config/game.json')).json()).levels.length,2,'读取打包的关卡配置');
platform.localStorage.setItem('progress','level-2');assert.equal(platform.localStorage.getItem('progress'),'level-2','通过微信本地存储保存进度');
assert.equal(new platform.AudioContext(),audio,'音效使用微信音频接口');
await assert.rejects(platform.fetch('unknown'));

// Exercise the native audio route without a WebAudio implementation, as on an
// environment where constructing or resuming that implementation fails.
const nativePlayers=[],audioOptions=[];
const nativeWx={...wx,createWebAudioContext:()=>{throw new Error('WebAudio unavailable');},
 setInnerAudioOption:options=>audioOptions.push(options),
 createInnerAudioContext:options=>{
  const player={options,plays:0,pauses:0,destroyed:false,play(){this.plays++;},pause(){this.pauses++;},stop(){},seek(){},destroy(){this.destroyed=true;},onError(fn){this.error=fn;}};
  nativePlayers.push(player);return player;
 }
};
const nativePlatform=world.createKingdomWeChatPlatform(nativeWx,{title:'面向兴趣的游戏'});
assert.ok(nativePlatform.window.kingdomAudio,'微信原生音频不依赖WebAudio创建成功');
const nativeAudio=nativePlatform.window.kingdomAudio;
nativeAudio.music(true);
assert.equal(nativePlayers.length,0,'首次触摸前不自动播放音乐');
nativeAudio.unlock();nativeAudio.sound('build');nativeAudio.music(true);
assert.equal(nativePlayers.length,2,'建造音效和背景音乐各创建原生播放器');
assert.equal(nativePlayers[0].src,'resources/audio/build.wav');
assert.equal(nativePlayers[1].src,'resources/audio/music.wav');
assert.equal(nativePlayers[1].loop,true);
assert.ok(nativePlayers.every(p=>p.plays===1&&p.obeyMuteSwitch===false&&p.options.useWebAudioImplement===false),'原生播放器实际播放且不复用不兼容的WebAudio驱动');
assert.equal(audioOptions[0].obeyMuteSwitch,false,'配置iOS静音键策略');
nativeAudio.music(true);assert.equal(nativePlayers[1].plays,1,'每帧同步不会重复重启音乐');
nativeAudio.music(false);assert.equal(nativePlayers[1].pauses,1,'暂停和静音会暂停背景音乐');
nativeAudio.music(true);assert.equal(nativePlayers[1].plays,2,'继续时恢复音乐');
handlers.onHide();assert.ok(nativePlayers.every(p=>p.destroyed),'退后台释放原生播放器');
nativeAudio.music(true);assert.equal(nativePlayers.length,2,'回前台等待下一次触摸再恢复音频');
handlers.onShow();nativeAudio.unlock();nativeAudio.sound('build');
assert.equal(nativePlayers.length,3,'再次触摸后可重建播放器');
const failedPlayer=nativePlayers.at(-1);
failedPlayer.error({errCode:10004,errMsg:'test decode failure'});
assert.equal(failedPlayer.destroyed,true,'播放失败释放播放器而非保留失效实例');
nativeAudio.sound('build');assert.equal(nativePlayers.length,4,'后续操作可重试播放失败的资源');
failedPlayer.error({errCode:10004,errMsg:'late failure'});
nativeAudio.sound('build');assert.equal(nativePlayers.length,4,'旧播放器的迟到错误不会销毁新实例');

const shareConfig={title:'面向兴趣的游戏'};
for(const supportsTimeline of [false,true]){
 const shareHandlers={},shareMenus=[];
 let automaticShares=0;
 const shareWx={...wx,
  onShareAppMessage:fn=>{shareHandlers.message=fn;},
  showShareMenu:options=>shareMenus.push(options.menus),
  shareAppMessage:()=>{automaticShares++;}
 };
 if(supportsTimeline)shareWx.onShareTimeline=fn=>{shareHandlers.timeline=fn;};
 world.createKingdomWeChatPlatform(shareWx,shareConfig);
 assert.equal(typeof shareHandlers.message,'function','启动时注册发送给朋友的分享内容');
 assert.deepEqual({...shareHandlers.message()},{title:shareConfig.title,query:''},'分享使用配置中的游戏名，从默认入口进入，不继承调试参数');
 assert.deepEqual(Array.from(shareMenus[0]??[]),supportsTimeline?['shareAppMessage','shareTimeline']:['shareAppMessage'],'仅开启当前环境支持的分享菜单');
 if(supportsTimeline)assert.deepEqual({...shareHandlers.timeline()},{title:shareConfig.title,query:''},'朋友圈分享使用相同游戏名和默认入口');
 assert.equal(automaticShares,0,'启动仅配置菜单，不自动发起分享');
}

let expireLoad,finishLoad,shown=0;
world.setTimeout=fn=>{expireLoad=fn;return 1;};
world.clearTimeout=()=>{};
const timeoutVideo={
 onClose(){},offClose(){},onError(){},offError(){},
 load:()=>new Promise(resolve=>{finishLoad=resolve;}),
 show(){shown++;return Promise.resolve();}
};
const watch=world.createKingdomRewardedVideoPlayer({createRewardedVideoAd:()=>timeoutVideo},'timeout-test');
const waiting=watch();
await Promise.resolve();
assert.equal(typeof finishLoad,'function','广告开始异步加载');
expireLoad();
assert.equal(await waiting,'unavailable','广告加载超时可回到开战');
finishLoad();
await new Promise(resolve=>setImmediate(resolve));
assert.equal(shown,0,'超时后迟到的资源不会在战斗中打开视频');

const timers=new Map(),videos=[];
world.setTimeout=(callback,delay)=>{timers.set(delay,callback);return delay;};
world.clearTimeout=delay=>timers.delete(delay);
const watchWithoutClose=world.createKingdomRewardedVideoPlayer({createRewardedVideoAd(){
 const video={onClose(fn){this.close=fn;},offClose(){},onError(){},offError(){},
  load(){},show(){},destroy(){this.destroyed=true;}};
 videos.push(video);
 return video;
}},'close-test');
const missingClose=watchWithoutClose();
await new Promise(resolve=>setImmediate(resolve));
assert.ok(timers.has(120000));
timers.get(120000)();
assert.equal(await missingClose,'unavailable');
assert.ok(videos[0].destroyed);
const recoveredVideo=watchWithoutClose();
await new Promise(resolve=>setImmediate(resolve));
videos[0].close({isEnded:true});
videos[1].close({isEnded:false});
assert.equal(await recoveredVideo,'skipped','旧实例的迟到回调不能发放新请求的奖励');
assert.equal(timers.size,0);

let releaseAd,shownAfterCancel=0;
const lateVideo={
 onClose(fn){this.close=fn;},offClose(){},onError(){},offError(){},
 load:()=>new Promise(resolve=>{releaseAd=resolve;}),
 show(){shownAfterCancel++;},destroy(){this.destroyed=true;}
};
const cancellable=world.createKingdomRewardedVideoPlayer({createRewardedVideoAd:()=>lateVideo},'cancel-test');
const cancelled=cancellable();
await Promise.resolve();
assert.equal(typeof releaseAd,'function');
assert.ok(cancellable.cancel());
assert.equal(await cancelled,'cancelled');
assert.ok(lateVideo.destroyed);
releaseAd();
await new Promise(resolve=>setImmediate(resolve));
lateVideo.close({isEnded:true});
assert.equal(shownAfterCancel,0);
assert.equal(timers.size,0);
console.log('微信环境适配：画布、触摸、后台切换、分享菜单和配置检查通过（模拟 API）');
