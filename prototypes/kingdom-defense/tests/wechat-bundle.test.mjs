import assert from 'node:assert/strict';
import {readFile,access,readdir,mkdtemp} from 'node:fs/promises';
import {rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
const classicOutput=await mkdtemp(path.join(tmpdir(),'kingdom-classic-bundle-'));
process.on('exit',()=>rmSync(classicOutput,{recursive:true,force:true}));
execFileSync(process.execPath,[new URL('../wechat/build-classic.mjs',import.meta.url).pathname],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:classicOutput},stdio:'pipe'});
const output=pathToFileURL(classicOutput+'/'),bundle=await readFile(new URL('game.js',output),'utf8');
const manifest=JSON.parse(await readFile(new URL('game.json',output),'utf8'));
assert.equal(manifest.deviceOrientation,'landscape','小游戏包请求固定横屏');
const project=JSON.parse(await readFile(new URL('project.config.json',output),'utf8'));
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const assetRegistry=vm.createContext({});
vm.runInContext(await readFile(new URL('../kingdom-assets.js',import.meta.url),'utf8'),assetRegistry);
vm.runInContext(await readFile(new URL('../kingdom-hud.js',import.meta.url),'utf8'),assetRegistry);
const used=new Set([...assetRegistry.kingdomSharedAssetNames(content),...content.levels.flatMap(assetRegistry.kingdomSceneAssetNames),...content.levels.flatMap(level=>assetRegistry.kingdomLevelEnemyAssetNames(content,level)),...content.levels.flatMap((level,index)=>assetRegistry.kingdomSpecialistAssets(content,index))].map(name=>`${name}.png`));
const excluded=new Set(project.packOptions.ignore.filter(item=>item.type==='file').map(item=>item.value));
const seen=new Set();
for(const pack of manifest.subpackages)for(const file of await readdir(new URL(`${pack.root}assets/`,output),{recursive:true})){
 if(!file.endsWith('.png')||excluded.has(`${pack.root}assets/${file}`))continue;
 assert.ok(used.has(file),`${file} 是运行素材`);
 assert.ok(!seen.has(file),`${file} 只打包一次`);seen.add(file);
}
assert.equal(seen.size,used.size,'全部运行素材均打包');
const handlers={},texts=[],labels=[],frames=[],imagePaths=[];
let terrainCopies=0,terrainBuilds=0,canvasCreations=0;
const terrainCtx=new Proxy({setTransform:()=>{terrainBuilds++;},createPattern:()=>({})},{get:(target,key)=>target[key]??(()=>{})});
const terrainCanvas={width:0,height:0,getContext:()=>terrainCtx};
const storage=new Map();
const progressKey='kingdom-defense-progress-v1';
const tutorialKey='kingdom-defense-tutorial-v1';
storage.set(progressKey,JSON.stringify({version:2,level:0,unlocked:4,cleared:[0,1,2,3]}));
const mapView={x:0,y:0,scale:null};
const ctx=new Proxy({
 fillText:(value,x,y)=>{texts.push(value);labels.push({value,x,y});},
 setTransform:()=>{mapView.scale=null;},
 translate:(x,y)=>{if(mapView.scale===null)Object.assign(mapView,{x,y});},
 scale:x=>{mapView.scale??=x;},
 createPattern:()=>({}),drawImage:source=>{if(source===terrainCanvas)terrainCopies++;}
},{get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>(target[key]=value,true)});
const canvas={width:0,height:0,getContext:()=>ctx};
let loadCalls=0;
let audioCalls=0;
const nativePlayers=[],audioAssets=new Map();
for(const file of await readdir(new URL('resources/audio/',output))){
 const bytes=await readFile(new URL('resources/audio/'+file,output));
 assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WAVE');
 assert.equal(bytes.readUInt16LE(20),1,'使用真机支持的PCM WAV');
 assert.equal(bytes.readUInt32LE(40),bytes.length-44,'WAV数据长度正确');
 let nonzero=false;for(let i=44;i<bytes.length;i+=2)if(bytes.readInt16LE(i)!==0){nonzero=true;break;}
 assert.ok(nonzero,`${file} 包含非静音采样`);
 assert.ok(!excluded.has('resources/audio/'+file),`${file} 未被排除出微信包`);
 audioAssets.set('resources/audio/'+file,bytes);
}
assert.equal(audioAssets.size,9,'八种音效及一首背景旋律均在共享分包');
const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:844,windowHeight:390,pixelRatio:1,safeArea:{left:47,right:797,top:0,bottom:369}}),getMenuButtonBoundingClientRect:()=>({left:754,right:836,top:8,bottom:40}),getStorageSync:key=>storage.get(key),setStorageSync:(key,value)=>storage.set(key,value),createWebAudioContext:()=>{audioCalls++;throw new Error('WebAudio unavailable');},createInnerAudioContext:options=>{
 const audio={plays:0,pauses:0,destroyed:false,options,play(){assert.ok(audioAssets.has(this.src),'播放资源已打包');this.plays++;},pause(){this.pauses++;},stop(){},destroy(){this.destroyed=true;},onError(){}};
 nativePlayers.push(audio);return audio;
},setInnerAudioOption(){},loadSubpackage:options=>{loadCalls++;queueMicrotask(()=>loadCalls===1?options.fail():options.success());},createImage:()=>{
 const image={width:192,height:192};Object.defineProperty(image,'src',{set(value){imagePaths.push(value);queueMicrotask(async()=>{try{await access(new URL(value,output));image.onload?.();}catch{image.onerror?.();}});}});return image;
}};
wx.createCanvas=()=>++canvasCreations===1?canvas:terrainCanvas;
for(const name of ['onTouchStart','onTouchMove','onTouchEnd','onTouchCancel','onWindowResize','onHide','onShow','onMemoryWarning'])wx[name]=fn=>handlers[name]=fn;
let shareMenus;
wx.showShareMenu=options=>{shareMenus=Array.from(options.menus);};
wx.onShareAppMessage=fn=>{handlers.shareMessage=fn;};
wx.onShareTimeline=fn=>{handlers.shareTimeline=fn;};
const world=vm.createContext({wx,console,requestAnimationFrame:fn=>frames.push(fn),queueMicrotask});
vm.runInContext(bundle,world);
assert.deepEqual(shareMenus,['shareAppMessage','shareTimeline'],'生成的微信包在资源加载前开启朋友和朋友圈分享');
assert.deepEqual({...handlers.shareMessage()},{title:content.title,query:''},'生成包的朋友分享使用当前配置游戏名');
assert.deepEqual({...handlers.shareTimeline()},{title:content.title,query:''},'生成包的朋友圈分享使用当前配置游戏名');
await new Promise(resolve=>setTimeout(resolve,20));
assert.ok(texts.includes('资源加载失败，点击屏幕重试'),'分包失败时在游戏内提示重试');
tap(422,195);
await new Promise(resolve=>setTimeout(resolve,500));
assert.equal(loadCalls,3,'重试共享分包后按需加载第一章');
assert.ok(frames.length,'游戏请求动画帧');frames.shift()(16);
assert.ok(texts.includes('建造防线'),'微信首次进入直接从第一关开始引导');
assert.equal(canvas.width,844);assert.equal(canvas.height,390);
assert.ok(imagePaths.some(path=>path.endsWith('/ground-valley.png')));
assert.ok(!imagePaths.some(path=>path.endsWith('/ground-highlands.png')),'首关不解码第二关的地形');
assert.ok(!imagePaths.some(path=>/ballista-tower|flame-tower/.test(path)),'首关不解码未解锁的塔');
function tap(x,y){const event={changedTouches:[{identifier:2,clientX:x,clientY:y}]};handlers.onTouchStart(event);handlers.onTouchEnd(event);}
tapLabel('跳过引导');frames.shift()(24);assert.ok(texts.includes('点空地建塔'),'跳过引导后进入首关布防');
tap(390,177);frames.shift()(32);
const archer=labels.findLast(item=>item.value==='箭塔');
assert.ok(archer,'当前首关镜头下点击中央地基可打开建造菜单');
tap(archer.x,archer.y);frames.shift()(40);
assert.ok(texts.includes('开始第1波')&&texts.includes('8 秒'),'微信触摸建塔后显示首波倒计时');
assert.equal(storage.get(tutorialKey),'done','建成首塔后准备自动开波');
assert.equal(audioCalls,0,'微信原生声音不依赖WebAudio创建或振荡器支持');
assert.ok(nativePlayers.some(p=>p.src==='resources/audio/build.wav'&&p.plays>0),'实际触摸建塔触发原生音效播放');
assert.ok(nativePlayers.some(p=>p.src==='resources/audio/music.wav'&&p.loop&&p.plays>0),'实际运行帧触发原生背景音乐播放');
assert.ok(nativePlayers.every(p=>!p.obeyMuteSwitch&&!p.options.useWebAudioImplement),'真机使用可配置静音键的原生驱动');
assert.equal(canvasCreations,2,'微信只创建一张上屏画布和一张离屏缓存');
assert.equal(terrainBuilds,1,'相机未变时地形只绘制一次');
assert.equal(terrainCopies,4,'地形缓存可用于引导和实际操作帧');
handlers.onHide();
assert.ok(nativePlayers.every(p=>p.destroyed),'微信后台切换释放音频');
assert.equal(terrainCanvas.width*terrainCanvas.height,1,'切后台释放离屏像素');
handlers.onShow();
const beforeResume=texts.length;
frames.shift()(48);
assert.equal(texts.length,beforeResume,'微信不支持取消帧时，旧回调在返回前台后失效');
frames.shift()(49);
assert.ok(texts.includes('已暂停'),'微信返回前台后保持暂停，等待玩家继续');
assert.equal(frames.length,0,'微信暂停画面重绘一次后休眠');
assert.equal(terrainBuilds,2,'返回前台只重建一次地形缓存');
function tapLabel(value){
 const label=labels.findLast(item=>item.value===value);
 assert.ok(label,`${value} 已在画布绘制`);
 tap(label.x,label.y);
}
tapLabel('开启省电');frames.shift()(50);
assert.ok(texts.includes('自动开波 · 省电 30 帧'),'微信可在画布设置省电模式');
assert.equal(storage.get('kingdom-defense-power-saving-v1'),'on');
tapLabel('关闭省电');frames.shift()(51);
tapLabel('继续战斗');frames.shift()(52);
assert.ok(nativePlayers.some(p=>!p.destroyed&&p.src==='resources/audio/music.wav'&&p.plays>0),'回前台再次触摸后恢复原生音乐');
tapLabel('选关 1/15');frames.shift()(56);
tapLabel('5  王城守卫');frames.shift()(64);
tapLabel('切换关卡');
assert.equal(terrainCanvas.width*terrainCanvas.height,1,'下载下一关素材前释放上一关的离屏位图');
for(let i=0;i<50&&!texts.includes('选关 5/15');i++){
 await new Promise(resolve=>setTimeout(resolve,10));
 frames.shift()?.(72+i*8);
}
assert.ok(texts.includes('选关 5/15'),'微信触摸可以选取已解锁的第五关');
assert.ok(imagePaths.some(path=>path.endsWith('/royal-keep.png')),'第五关从分包加载专属地图');
assert.ok(['ballista','flame'].every(type=>imagePaths.some(path=>path.endsWith(`/${type}-tower.png`))),'直接进入第五关会载入两种解锁塔');
assert.equal(JSON.parse(storage.get(progressKey)).level,4,'第五关就绪后写入微信进度');
tapLabel('选关 5/15');frames.shift()(480);
tapLabel('双渡口试守');
for(let i=0;i<50&&!texts.includes('喷火＋兵营');i++){
 await new Promise(resolve=>setTimeout(resolve,10));
 frames.shift()?.(488+i*8);
}
assert.ok(texts.includes('喷火＋兵营')&&texts.includes('弩炮＋兵营'),'微信触摸可直接打开两座桥的开局选择');
assert.ok(imagePaths.some(path=>path.endsWith('/ford-signal.png')),'试玩加载独立闸门动画');
assert.equal(JSON.parse(storage.get(progressKey)).level,4,'试玩入口不覆盖战役进度');
assert.ok(texts.includes('选一座桥布防')&&!texts.includes('侧袭换桥'),'微信首次试玩只需选桥');
texts.length=0;
tapLabel('喷火＋兵营');frames.shift()(884);
assert.ok(texts.includes('南桥已布防 · 开波后操作闸门')&&texts.includes('20')&&texts.includes('双渡口试守'),'微信按所选防守桥进入基础试守');
tapLabel('开始第1波');frames.shift()(900);
tapLabel('分流闸门');frames.shift()(908);
assert.ok(texts.includes('可改道：南桥 8'),'微信决策页显示实时改道人数');
tapLabel('确认改道');frames.shift()(916);
assert.ok(texts.includes('已改走南桥')&&texts.includes('8 敌改道'),'微信触摸改道后显示实际结果');
const copiesBeforeWarning=terrainCopies;
handlers.onMemoryWarning();frames.shift()(924);
assert.equal(terrainCanvas.width*terrainCanvas.height,1,'收到内存告警时释放离屏像素');
assert.equal(terrainCopies,copiesBeforeWarning,'内存告警后回到直接绘制');

const directFrames=[];
const direct=vm.createContext({wx:{...wx,createCanvas:()=>canvas,getLaunchOptionsSync:()=>({query:{trial:'fords'}})},console,requestAnimationFrame:fn=>directFrames.push(fn),queueMicrotask});
texts.length=0;
vm.runInContext(bundle,direct);
for(let i=0;i<50&&!texts.includes('喷火＋兵营');i++){
 await new Promise(resolve=>setTimeout(resolve,10));
 directFrames.shift()?.(16+i*8);
}
assert.ok(texts.includes('喷火＋兵营')&&!texts.includes('建造防线')&&!texts.includes('侧袭换桥'),'微信启动参数直接进入两桥开局选择');

// Replay a fresh Stone Pass clear through the packed canvas and WeChat touch APIs.
storage.delete('kingdom-defense-support-guide-v1');
storage.set(progressKey,JSON.stringify({version:2,level:2,unlocked:2,cleared:[0,1]}));
storage.delete('kingdom-defense-progress-backup-v2');
storage.set(tutorialKey,'done');
const campaignFrames=[];
function launchCampaign(script=bundle,device={}){
 let campaignCanvases=0;
 const campaignWx={...wx,...device,createCanvas:()=>++campaignCanvases===1?canvas:terrainCanvas};
 const campaign=vm.createContext({wx:campaignWx,console,requestAnimationFrame:fn=>campaignFrames.push(fn),queueMicrotask,setTimeout,clearTimeout});
 vm.runInContext('Math.random=()=>.7',campaign);
 campaignFrames.length=texts.length=labels.length=0;
 vm.runInContext(script,campaign);
}
launchCampaign();
let campaignTime=0;
function paintCampaignFrame(ms=16){
 campaignTime+=ms;
 if(!campaignFrames.length)return;
 texts.length=labels.length=0;
 campaignFrames.shift()(campaignTime);
}
async function waitForCampaignLabel(label){
 for(let i=0;i<50;i++){
  paintCampaignFrame();
  if(texts.includes(label))return;
  await new Promise(resolve=>setTimeout(resolve,10));
 }
 assert.ok(texts.includes(label),`体验包未绘制 ${label}，当前画布：${texts.join(' / ')}`);
}
function campaignTap(label){tapLabel(label);paintCampaignFrame();}
function buildStonePass(slot,label){
 const [x,y]=content.levels[2].slots[slot];
 assert.ok(mapView.scale>0,'画布已绘制战场坐标');
 tap(mapView.x+x*mapView.scale,mapView.y+y*mapView.scale);paintCampaignFrame();
 campaignTap(label);
 assert.ok(!texts.includes(label),`${label} 建成后收起建造菜单`);
}
function clearStonePass(){
 let supportGuideSeen=false;
 const expectSupportGuide=storage.get('kingdom-defense-support-guide-v1')!=='done';
 const {windowWidth,windowHeight,safeArea}=wx.getWindowInfo();
 if(1000*mapView.scale>safeArea.right-safeArea.left){
  const {buttons}=assetRegistry.kingdomHudLayout(windowWidth,windowHeight,{
   insets:{left:safeArea.left,right:windowWidth-safeArea.right,bottom:windowHeight-safeArea.bottom,capsule:wx.getMenuButtonBoundingClientRect()}
  });
  const zoom=buttons.find(button=>button.id==='zoom');
  tap(zoom.x+zoom.w/2,zoom.y+zoom.h/2);paintCampaignFrame();
 }
 campaignTap('1×');
 buildStonePass(2,'兵营');
 let nextSlot=0;
 const slots=[0,1,3,4,5,6,7,8,9];
 const waves=content.levels[2].waves.length;
 for(let wave=0;wave<waves;wave++){
  const coins=()=>Number(texts[texts.indexOf(`${wave}/${waves}`)-1]);
  assert.ok(Number.isFinite(coins()),'从画布读取当前金币');
  while(nextSlot<slots.length&&coins()>=content.towers.archer.cost)buildStonePass(slots[nextSlot++],'箭塔');
  campaignTap(`开始第${wave+1}波`);
  if(texts.includes('点支援后士兵从城堡沿路迎敌')){
   supportGuideSeen=true;
   assert.ok(texts.includes('继续战斗'),'首次支援说明可在微信中关闭');
   campaignTap('继续战斗');
  }
  if(wave===0){
   campaignTap('王国支援');
   assert.ok(texts.includes('援军出发')||texts.includes('沿路迎敌'),'一次点击后立即派出援军');
   assert.ok(!texts.includes('点击亮起的道路召唤援军'),'微信包不再要求选点');
  }
  const next=wave+1===waves?'守卫成功':`开始第${wave+2}波`;
  for(let frame=0;frame<1000&&!texts.includes(next)&&!texts.includes('城堡失守');frame++)paintCampaignFrame(50);
  if(texts.includes('获得新防御塔！'))paintCampaignFrame(2600);
  assert.ok(texts.includes(next),`石门隘口第 ${wave+1} 波结算`);
 }
 assert.equal(supportGuideSeen,expectSupportGuide,'微信第三关仅在首次进入战斗时展示支援说明');
}
await waitForCampaignLabel('选关 3/15');
clearStonePass();
assert.equal(storage.get('kingdom-defense-support-guide-v1'),'done','首次关闭说明后保存已读状态');
assert.ok(texts.includes('试守双渡口'),'石门隘口首胜在体验包内发出邀约');
campaignTap('试守双渡口');
await waitForCampaignLabel('喷火＋兵营');
campaignTap('喷火＋兵营');campaignTap('开始第1波');
campaignTap('继续战役');assert.ok(texts.includes('结束试守？'));
campaignTap('取消');assert.ok(texts.includes('战斗中')&&!texts.includes('结束试守？'),'取消退出后留在试守战斗');
campaignTap('继续战役');campaignTap('继续战役');
await waitForCampaignLabel('选关 4/15');
assert.ok(texts.includes('开始第1波')&&texts.includes('210')&&texts.includes('8 秒'),'确认退出进入正式双渡口首波，获得 210 金币及 8 秒布防');
assert.equal(JSON.parse(storage.get(progressKey)).level,3,'正式关卡写入微信进度');
campaignTap('选关 4/15');campaignTap('3  石门隘口');
await waitForCampaignLabel('选关 3/15');
clearStonePass();
assert.ok(!texts.includes('试守双渡口'),'石门隘口再次通关不重复邀约');

storage.delete(progressKey);
storage.delete(tutorialKey);
launchCampaign();
await waitForCampaignLabel('建造防线');
campaignTap('跳过引导');
paintCampaignFrame(12000);
assert.ok(texts.includes('点空地建塔')&&texts.includes('0/4'),'新玩家进入战役首次布防，等待超过原倒计时仍未开波');
campaignTap('点空地建塔');assert.ok(texts.includes('0/4'),'未建塔时无法点击开波');
tap(390,177);paintCampaignFrame();campaignTap('箭塔');
paintCampaignFrame(12000);
assert.ok(texts.includes('1/4')&&texts.includes('战斗中'),'微信建成首塔后倒计时自动进入第一波');
assert.equal(storage.get(tutorialKey),'done');

// Inspect the configuration passed to the platform at the actual bundle boundary.
const packed=vm.createContext({capture:config=>{
 assert.deepEqual(Array.from(config.levels[3].waves[2].spawns.filter(spawn=>spawn.enemy==='brute'),spawn=>spawn.at),[0,.62]);
 assert.deepEqual(Array.from(config.levels[3].waves.slice(3),wave=>[
  wave.gateRoute,wave.spawns.length,wave.spawns.filter(spawn=>spawn.route!==undefined).length
 ]),[['south',15,2],['north',19,4]],'体验包确实接入两波双桥夹击');
 assert.deepEqual(Array.from(config.levels[4].waves.slice(3),wave=>wave.spawns.length),[23,29,36]);
}});
const loadConfig=bundle.match(/const platform=createKingdomWeChatPlatform\(wx,([^\n]*)\);/);
assert.ok(loadConfig,'体验包把正式出兵表传给微信适配器');
assert.equal(JSON.parse(loadConfig[1]).adsEnabled,false,'首发包始终关闭广告');
assert.equal(JSON.parse(loadConfig[1]).wechatRewardedAdUnitId,undefined,'首发包不包含广告位');
vm.runInContext(`capture(${loadConfig[1]})`,packed);
console.log('微信体验工程通过加载重试、首关建塔、第五关、触摸改道、首胜邀约与返回战役');

const adKey='kingdom-defense-trial-order-ad-day-v1';
const adUnitId='test-rewarded-video';
const adConfig={...JSON.parse(loadConfig[1]),adsEnabled:true,wechatRewardedAdUnitId:adUnitId};
const adBundle=bundle.replace(loadConfig[0],`const platform=createKingdomWeChatPlatform(wx,${JSON.stringify(adConfig)});`);
let adCreates=0,adLoads=0,adShows=0,loadFails=false;
const closeListeners=new Set(),errorListeners=new Set();
const video={
 load(){adLoads++;return loadFails?Promise.reject(new Error('no fill')):Promise.resolve();},
 show(){adShows++;return Promise.resolve();},
 onClose:fn=>closeListeners.add(fn),offClose:fn=>closeListeners.delete(fn),
 onError:fn=>errorListeners.add(fn),offError:fn=>errorListeners.delete(fn)
};
const trialDevice={
 getWindowInfo:()=>({windowWidth:568,windowHeight:320,pixelRatio:1}),
 getMenuButtonBoundingClientRect:()=>null,
 getLaunchOptionsSync:()=>({query:{trial:'fords'}}),
 createRewardedVideoAd:options=>{assert.equal(options.adUnitId,adUnitId);adCreates++;return video;}
};
launchCampaign(bundle,trialDevice);
await waitForCampaignLabel('喷火＋兵营');
campaignTap('喷火＋兵营');campaignTap('开始第1波');
for(let i=0;i<2100&&!texts.includes('同桥再试');i++)paintCampaignFrame(50);
assert.ok(texts.includes('同桥再试')&&texts.includes('只打 1 波 · 侧袭走北桥'),'微信结算保留重试并提前说明单波挑战与新敌情');
const challengeKey='kingdom-defense-ford-challenge-v1';
const challengeResultKey='kingdom-defense-ford-challenge-result-v1';
assert.equal(storage.get(challengeKey),'south','首局到达结算即记录可回访的挑战，包括失守');
assert.equal(storage.get(challengeResultKey),undefined,'三波试守不写入单波挑战战果');
campaignTap('挑战末波');
assert.ok(['开打末波','0/1','150','北桥 · 主力×17','侧袭×4 · 固定'].every(label=>texts.includes(label)),'微信从结算直接进入有布防和敌情的单波战场');
paintCampaignFrame(12000);
assert.ok(texts.includes('0/1')&&texts.includes('开打末波'),'末波布防等待玩家手动开打');
campaignTap('开打末波');
assert.ok(texts.includes('1/1')&&texts.includes('战斗中')&&!texts.includes('看视频带战令'),'无广告候选直接开打末波');
assert.equal(adCreates,0);

const returningDevice={...trialDevice,getLaunchOptionsSync:()=>({query:{}})};
const campaignSave=storage.get(progressKey);
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('挑战末波');
assert.ok(['只打 1 波 · 侧袭走北桥','兵营在南桥','改守北桥','兵营换位 · 1 波','双渡口试守','继续战役'].every(label=>texts.includes(label)),'重开后可选原桥或换桥，并保留战役及三波入口');
assert.ok(!texts.some(label=>label.startsWith('上次末波')),'尚未完成末波时不显示战果');
campaignTap('挑战末波');
await waitForCampaignLabel('开打末波');
assert.ok(['0/1','150','预置防线'].every(label=>texts.includes(label)),'一次点按就到单波预置布防');
campaignTap('开打末波');
assert.ok(texts.includes('1/1')&&texts.includes('战斗中'),'回访确实开打唯一一波');
campaignTap('继续战役');campaignTap('继续战役');
await waitForCampaignLabel('选关 1/15');
assert.equal(storage.get(progressKey),campaignSave,'单波回访不覆盖战役进度');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('改守北桥');
campaignTap('改守北桥');
await waitForCampaignLabel('开打末波');
assert.ok(['0/1','150','预置防线'].every(label=>texts.includes(label)),'换桥也一步直达同样预算的布防');
assert.equal(storage.get(challengeKey),'south','只进入布防尚未改变下次的默认桥');
campaignTap('开打末波');
assert.ok(texts.includes('1/1')&&texts.includes('战斗中'),'换桥后可主动开打同一波');
assert.equal(storage.get(challengeKey),'north','末波实际开战后保存新选的桥');
for(let i=0;i<1000&&!texts.includes('守住末波')&&!texts.includes('城堡失守');i++)paintCampaignFrame(50);
assert.ok(texts.includes('守住末波')||texts.includes('城堡失守'),'通过实际交战产生单波结算');
const lastResult=JSON.parse(storage.get(challengeResultKey));
assert.equal(lastResult.bridge,'north','末波战果关联实际开战的兵营位置');
const bridgeResults=['north','south'].map(bridge=>{
 const label=bridge==='north'?'北桥':'南桥';
 return lastResult[bridge]?`${label}漏 ${lastResult[bridge]}`:`${label}零漏`;
}).join(' · ');
assert.ok(texts.includes(bridgeResults),'保存的两桥漏怪与真实结算一致');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('挑战末波');
const fordBridges={north:'北桥',south:'南桥'};
const lastRepair=lastResult.repairRoute?fordBridges[lastResult.repairRoute]:null;
const lastSetup=lastRepair?`兵营在北桥 · 补防${lastRepair}`:'兵营在北桥';
assert.ok([lastSetup,'改守南桥',`上次末波 · ${lastResult.north||lastResult.south?bridgeResults:'双桥零漏'}`].every(label=>texts.includes(label)),
 '冷启动恢复末波战果和实际选择的北桥布防');
assert.ok(lastRepair,'只靠预置防线的末波产生可补防战果');
campaignTap('挑战末波');
await waitForCampaignLabel('可拨闸引主力去南桥 · 金边可补防');
assert.ok(['0/1','150','开打末波'].every(label=>texts.includes(label)),'冷启动后可直接补防普通末波');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('改守南桥');
campaignTap('改守南桥');
await waitForCampaignLabel('开打末波');
assert.ok(!texts.some(label=>String(label).includes('金边可补防')),'换兵营布防不套用上次补防基准');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('重甲侧袭');
assert.ok(['重甲侧袭','1 波 · 南桥 2 重甲'].every(label=>texts.includes(label)),'打完末波后可以从微信首页进入新敌情');
campaignTap('重甲侧袭');
await waitForCampaignLabel('开打末波');
assert.ok(['0/1','150','南桥 · 主力×17','侧袭×4 · 固定'].every(label=>texts.includes(label)),'重甲侧袭仍是一波，主力与侧袭默认来南桥');
campaignTap('开打末波');
assert.ok(texts.includes('1/1')&&texts.includes('战斗中'),'重甲侧袭可从回访首页操作到实战');
const armorClearsKey='kingdom-defense-ford-armor-clears-v1';
assert.equal(storage.get(armorClearsKey),undefined,'开打不会提前计入零漏布防');
for(let i=0;i<1000&&!texts.includes('兵营原位 · 1 波');i++)paintCampaignFrame(50);
assert.ok(texts.includes('补防南桥'),'重甲侧袭漏怪后可从微信结算直接补防');
campaignTap('补防南桥');
const armorRepairHint='可拨闸引主力去北桥 · 金边可补防';
assert.ok(['0/1','150',armorRepairHint,'开打末波'].every(label=>texts.includes(label)),
 '微信补防回到预置战场，标记漏怪桥并等待手动开战');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('补防南桥 · 北桥兵营');
campaignTap('重甲侧袭');
await waitForCampaignLabel(armorRepairHint);
assert.ok(['0/1','150','开打末波','点按预览北桥'].every(label=>texts.includes(label)),'重开也可补防重甲侧袭并预览建议路线');
campaignTap('分流闸门');
assert.ok(texts.includes('下一波预计 · 尚未改道'),'补防仅预览');
campaignTap('返回布防');campaignTap('开打末波');campaignTap('分流闸门');
assert.ok(texts.includes('可改道：北桥 17'),'开打后展示真实可改人数');
campaignTap('确认改道');
assert.ok(texts.includes('已改走北桥')&&texts.includes('17 敌改道'),'微信触控可确认本次改道');
storage.set(armorClearsKey,'["north","north","west"]');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('南桥兵营 · 待零漏');
campaignTap('重甲侧袭');
await waitForCampaignLabel('开打末波');
assert.ok(['0/1','150'].every(label=>texts.includes(label)),'回访推荐的未达成布防可直接进入');
assert.equal(storage.get(challengeKey),'north','普通末波的默认桥仍独立');
assert.equal(storage.get(challengeResultKey),JSON.stringify(lastResult),'普通末波的战果仍独立');
const draftKey='kingdom-defense-ford-draft-v1';
const fordLevel=content.levels.find(level=>level.id===content.fordTrial.mapId);
const [centerX,centerY]=fordLevel.slots[2];
tap(mapView.x+centerX*mapView.scale,mapView.y+centerY*mapView.scale);paintCampaignFrame();
campaignTap('火炮塔');
assert.equal(JSON.parse(storage.get(draftKey)).coins,60,'微信建塔后立即保存单波布防');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('继续布防');
assert.ok(texts.includes('重甲侧袭 · 南桥兵营'),'首页点按前标明挑战和原兵营');
campaignTap('继续布防');
await waitForCampaignLabel('开打末波');
assert.equal(Number(texts[texts.indexOf('0/1')-1]),60,'微信冷启动恢复剩余金币和布防波次');
tap(mapView.x+centerX*mapView.scale,mapView.y+centerY*mapView.scale);paintCampaignFrame();
assert.ok(texts.includes('火炮塔 · 1级'),'微信触控可打开恢复后的火炮升级菜单');
tap(538,30);paintCampaignFrame();
assert.ok(texts.includes('重置布防'),'微信暂停菜单可重置单波布防');
campaignTap('重置布防');
assert.ok(texts.includes('恢复预置防线和初始金币'),'重置先说明影响');
campaignTap('确认重置');
assert.ok(['0/1','150','开打末波'].every(label=>texts.includes(label)),'重置后回到预置布防');
assert.equal(JSON.parse(storage.get(draftKey)),null,'重置及时清除旧草稿');
tap(mapView.x+centerX*mapView.scale,mapView.y+centerY*mapView.scale);paintCampaignFrame();
campaignTap('火炮塔');
assert.equal(JSON.parse(storage.get(draftKey)).coins,60,'重置后新布防可继续保存');
campaignTap('开打末波');
assert.equal(JSON.parse(storage.get(draftKey)),null,'开打后不再恢复上次布防草稿');
campaignTap('继续战役');campaignTap('继续战役');
await waitForCampaignLabel('选关 1/15');
storage.set(armorClearsKey,'["north","south"]');
storage.set('kingdom-defense-ford-armor-result-v1','{"north":0,"south":0,"bridge":"south"}');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('两种布防均零漏');
campaignTap('继续战役');
assert.ok(texts.includes('选关 1/15')&&!texts.includes('建造防线'),'已有引导记录的玩家继续原战役，不重复弹教程');
storage.set(challengeResultKey,'{"north":999,"south":0}');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('挑战末波');
assert.ok(!texts.some(label=>label.startsWith('上次末波')),'损坏的战果记录不显示，末波入口仍可用');
storage.set(challengeResultKey,'{"north":1,"south":0,"bridge":"north","repairRoute":{"toString":null}}');
launchCampaign(bundle,returningDevice);
await waitForCampaignLabel('上次末波 · 北桥漏 1 · 南桥零漏');
assert.ok(texts.includes('兵营在北桥'),'无效补防字段时仍可显示有效战果和布防入口');
storage.delete(challengeResultKey);

function settleTrial(){
 if(texts.includes('1×'))campaignTap('1×');
 for(let i=0;i<2100&&!texts.includes('同桥再试');i++)paintCampaignFrame(50);
 assert.ok(texts.includes('同桥再试'),'通过正常试玩触控和出兵到达结算');
 assert.ok(!texts.includes('看视频带战令'),'广告入口在结算之后出现');
}
launchCampaign(adBundle,trialDevice);
await waitForCampaignLabel('喷火＋兵营');
campaignTap('喷火＋兵营');
assert.ok(!texts.includes('看视频带战令'),'第一次进入试守时无广告');
settleTrial();campaignTap('同桥再试');
assert.ok(texts.includes('开战')&&texts.includes('看视频带战令'),'选择重试后才看到可选视频');
assert.equal(adCreates,0,'未点视频时不创建广告');
for(let i=0;i<220;i++)paintCampaignFrame(50);
assert.ok(texts.includes('开战')&&texts.includes('8 秒'),'准备页停留时不消耗首波倒计时');
campaignTap('开战');
assert.ok(texts.includes('开始第1波')&&!texts.includes('点按加速'),'直接开战不播放广告也不发战令');
assert.equal(adCreates,0);

settleTrial();campaignTap('同桥再试');
campaignTap('看视频带战令');campaignTap('看视频带战令');
await new Promise(resolve=>setImmediate(resolve));
assert.deepEqual([adCreates,adLoads,adShows],[1,1,1],'快速连点只请求一次广告');
assert.equal(storage.get(adKey),undefined,'打开视频不消耗当天奖励');
for(const close of closeListeners)close({isEnded:false});
await waitForCampaignLabel('视频提前关闭，可以直接开战');
campaignTap('开战');
assert.ok(!texts.includes('点按加速')&&!storage.has(adKey),'提前关闭不发奖');

settleTrial();campaignTap('同桥再试');
loadFails=true;
campaignTap('看视频带战令');
await waitForCampaignLabel('视频暂不可用，可以直接开战');
assert.equal(adShows,1,'加载失败不播放视频');
campaignTap('开战');
assert.ok(!texts.includes('点按加速')&&!storage.has(adKey),'加载失败照常开战');

settleTrial();campaignTap('同桥再试');
loadFails=false;
campaignTap('看视频带战令');
await new Promise(resolve=>setImmediate(resolve));
assert.equal(adShows,2);
const complete=[...closeListeners][0];
assert.ok(complete);
handlers.onHide();complete({isEnded:true});complete({isEnded:true});handlers.onShow();
await waitForCampaignLabel('已带上 1 枚战令');
assert.ok(storage.has(adKey)&&closeListeners.size===0&&errorListeners.size===0,'完整观看记录当日奖励并解绑回调');
campaignTap('开战');
assert.ok(texts.includes('开始第1波')&&texts.includes('点按加速'),'广告返回后直接进入正常布防，战令在道具槽');
campaignTap('开始第1波');campaignTap('点按加速');
assert.ok(texts.some(value=>value.startsWith('攻速 · ')),'奖励使用既有攻速战令');
settleTrial();campaignTap('同桥再试');
assert.ok(texts.includes('开始第1波')&&!texts.includes('看视频带战令')&&!texts.includes('点按加速'),'当日再重试进入正常布防，战令不带到下一局');
launchCampaign(adBundle,trialDevice);
await waitForCampaignLabel('喷火＋兵营');
campaignTap('喷火＋兵营');settleTrial();campaignTap('同桥再试');
assert.ok(texts.includes('开始第1波')&&!texts.includes('看视频带战令'),'重新启动仍沿用当天领取记录');
console.log('微信试守复玩广告通过跳过、提前关闭、加载失败、完整发奖和本机每日限领');

// Verify default entry through the generated package, rather than only checking
// the save reader: first launch starts at level 1, later launches resume progress.
storage.clear();
launchCampaign();
await waitForCampaignLabel('建造防线');
assert.ok(texts.includes('选关 1/15')&&texts.includes('0/4'),'无存档默认第一关、尚未开波');
const returningProgress={version:3,level:8,unlocked:8,cleared:[0,1,2,3,4,5,6,7],bestLives:{0:10}};
storage.set(progressKey,JSON.stringify(returningProgress));
storage.set(tutorialKey,'done');
launchCampaign();
await waitForCampaignLabel('选关 9/15');
assert.ok(texts.includes('0/4'),'有存档继续原关卡，从该关第一波重新布防');
const restoredProgress=JSON.parse(storage.get(progressKey));
assert.equal(restoredProgress.level,8);
assert.deepEqual(restoredProgress.cleared,returningProgress.cleared,'返回玩家保留已通关关卡');
assert.deepEqual(restoredProgress.bestLives,returningProgress.bestLives,'返回玩家保留历史成绩');
console.log('微信默认入口通过首次第一关、回访续关及成绩保留检查');

// Drive the generated package's animation callbacks without any touch events.
// Old preview builds could leave manual mode enabled across package updates.
// Only manual mode explicitly selected in the current setting should persist.
for(const {legacy,preference,automatic} of [
 {legacy:null,preference:null,automatic:true},
 {legacy:'on',preference:null,automatic:true},
 {legacy:'off',preference:null,automatic:true},
 {legacy:'off',preference:'on',automatic:true},
 {legacy:'on',preference:'off',automatic:false}
]){
 storage.clear();
 storage.set(progressKey,JSON.stringify({...returningProgress,level:7}));
 storage.set(tutorialKey,'done');
 storage.set('kingdom-defense-support-guide-v1','done');
 if(legacy!==null)storage.set('kingdom-defense-auto-start-v2',legacy);
 if(preference!==null)storage.set('kingdom-defense-auto-start-v3',preference);
 launchCampaign();
 await waitForCampaignLabel('选关 8/15');
 assert.ok(texts.includes('0/3'),'第八关进入时尚未开始实战首波');
 assert.ok(!texts.includes('开始布防'),'第八关没有路障教学弹窗');
 assert.equal(texts.includes('8 秒'),automatic,'旧手动设置不阻止新版默认倒计时，当前设置仍可选择手动');
 for(let second=0;second<10;second++)paintCampaignFrame(1000);
 assert.ok(texts.includes(automatic?'1/3':'0/3'),`设置${preference??'默认'}时，不触摸等待十秒后的波次符合开波设置`);
 assert.equal(JSON.parse(storage.get(progressKey)).level,7,'修正开波默认值不改变当前关卡');
 assert.deepEqual(JSON.parse(storage.get(progressKey)).bestLives,returningProgress.bestLives,'开波设置不改变成绩');
 console.log(`微信无触摸开波检查：旧设置${legacy??'无'}，当前设置${preference??'默认'}，${automatic?'首波已自动开始':'当前主动选择的手动模式仍生效'}`);
}
