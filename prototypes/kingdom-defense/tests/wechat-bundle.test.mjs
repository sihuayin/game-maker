import assert from 'node:assert/strict';
import {readFile,access,readdir} from 'node:fs/promises';
import vm from 'node:vm';
const output=new URL('../dist-wechat/',import.meta.url),bundle=await readFile(new URL('game.js',output),'utf8');
const manifest=JSON.parse(await readFile(new URL('game.json',output),'utf8'));
assert.equal(manifest.deviceOrientation,'landscape','小游戏包请求固定横屏');
const project=JSON.parse(await readFile(new URL('project.config.json',output),'utf8'));
const content=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const assetRegistry=vm.createContext({});
vm.runInContext(await readFile(new URL('../kingdom-assets.js',import.meta.url),'utf8'),assetRegistry);
const used=new Set([...assetRegistry.kingdomSharedAssetNames(content),...content.levels.flatMap(assetRegistry.kingdomSceneAssetNames),...assetRegistry.kingdomSpecialistAssets(content,4)].map(name=>`${name}.png`));
const excluded=new Set(project.packOptions.ignore.filter(item=>item.type==='file').map(item=>item.value));
for(const file of await readdir(new URL('resources/assets/',output),{recursive:true})){
 if(file.endsWith('.png'))assert.equal(excluded.has(`resources/assets/${file}`),!used.has(file),`${file} 的打包状态和资源清单一致`);
}
const handlers={},texts=[],labels=[],frames=[],imagePaths=[];
let terrainCopies=0,terrainBuilds=0,canvasCreations=0;
const terrainCtx=new Proxy({setTransform:()=>{terrainBuilds++;},createPattern:()=>({})},{get:(target,key)=>target[key]??(()=>{})});
const terrainCanvas={width:0,height:0,getContext:()=>terrainCtx};
const storage=new Map();
storage.set('kingdom-defense-progress-v1',JSON.stringify({version:2,level:0,unlocked:4,cleared:[0,1,2,3]}));
const ctx=new Proxy({fillText:(value,x,y)=>{texts.push(value);labels.push({value,x,y});},createPattern:()=>({}),drawImage:source=>{if(source===terrainCanvas)terrainCopies++;}},{get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>(target[key]=value,true)});
const canvas={width:0,height:0,getContext:()=>ctx};
let loadCalls=0;
let audioCalls=0;
const param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:844,windowHeight:390,pixelRatio:1,safeArea:{left:47,right:797,top:0,bottom:369}}),getMenuButtonBoundingClientRect:()=>({left:754,right:836,top:8,bottom:40}),getStorageSync:key=>storage.get(key),setStorageSync:(key,value)=>storage.set(key,value),createWebAudioContext:()=>{audioCalls++;return {currentTime:1,state:'running',destination:{},createOscillator:()=>({frequency:param,connect(){},start(){},stop(){}}),createGain:()=>({gain:param,connect(){}}),close(){}};},loadSubpackage:options=>{loadCalls++;queueMicrotask(()=>loadCalls===1?options.fail():options.success());},createImage:()=>{
 const image={width:192,height:192};Object.defineProperty(image,'src',{set(value){imagePaths.push(value);queueMicrotask(async()=>{try{await access(new URL(value,output));image.onload?.();}catch{image.onerror?.();}});}});return image;
}};
wx.createCanvas=()=>++canvasCreations===1?canvas:terrainCanvas;
for(const name of ['onTouchStart','onTouchMove','onTouchEnd','onTouchCancel','onWindowResize','onHide','onShow','onMemoryWarning'])wx[name]=fn=>handlers[name]=fn;
const world=vm.createContext({wx,console,requestAnimationFrame:fn=>frames.push(fn),queueMicrotask});
vm.runInContext(bundle,world);
await new Promise(resolve=>setTimeout(resolve,20));
assert.ok(texts.includes('资源加载失败，点击屏幕重试'),'分包失败时在游戏内提示重试');
tap(422,195);
await new Promise(resolve=>setTimeout(resolve,500));
assert.equal(loadCalls,2,'点击后重新加载战场素材分包');
assert.ok(frames.length,'游戏请求动画帧');frames.shift()(16);
assert.ok(texts.includes('绿谷边境'),'实际游戏初始化并绘制第一关');
assert.ok(texts.includes('建造防线'),'游戏内显示新手引导');
assert.equal(canvas.width,844);assert.equal(canvas.height,390);
assert.ok(imagePaths.some(path=>path.endsWith('/ground-valley.png')));
assert.ok(!imagePaths.some(path=>path.endsWith('/ground-highlands.png')),'首关不解码第二关的地形');
assert.ok(!imagePaths.some(path=>/ballista-tower|flame-tower/.test(path)),'首关不解码未解锁的塔');
function tap(x,y){const event={changedTouches:[{identifier:2,clientX:x,clientY:y}]};handlers.onTouchStart(event);handlers.onTouchEnd(event);}
tapLabel('跳过引导');frames.shift()(24);assert.ok(texts.includes('点击空地建塔 · 拖动战场'),'跳过引导后进入战场');
tap(390,177);frames.shift()(32);
const archer=labels.findLast(item=>item.value==='箭塔');
assert.ok(archer,'当前首关镜头下点击中央地基可打开建造菜单');
tap(archer.x,archer.y);frames.shift()(40);
assert.ok(texts.includes('点击右下开始波次'),'通过微信触摸路径建塔并显示下一步');
assert.equal(audioCalls,1,'建造事件调用微信音效接口');
assert.equal(canvasCreations,2,'微信只创建一张上屏画布和一张离屏缓存');
assert.equal(terrainBuilds,1,'相机未变时地形只绘制一次');
assert.equal(terrainCopies,4,'地形缓存可用于引导和实际操作帧');
handlers.onHide();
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
tapLabel('选关 1/5');frames.shift()(56);
tapLabel('5  王城守卫');frames.shift()(64);
tapLabel('切换关卡');
assert.equal(terrainCanvas.width*terrainCanvas.height,1,'下载下一关素材前释放上一关的离屏位图');
for(let i=0;i<50&&!texts.includes('选关 5/5');i++){
 await new Promise(resolve=>setTimeout(resolve,10));
 frames.shift()?.(72+i*8);
}
assert.ok(texts.includes('选关 5/5'),'微信触摸可以选取已解锁的第五关');
assert.ok(imagePaths.some(path=>path.endsWith('/royal-keep.png')),'第五关从分包加载专属地图');
assert.ok(['ballista','flame'].every(type=>imagePaths.some(path=>path.endsWith(`/${type}-tower.png`))),'直接进入第五关会载入两种解锁塔');
assert.equal(JSON.parse(storage.get('kingdom-defense-progress-v1')).level,4,'第五关就绪后写入微信进度');
tapLabel('选关 5/5');frames.shift()(480);
tapLabel('双渡口试守');
for(let i=0;i<50&&!texts.includes('喷火＋兵营');i++){
 await new Promise(resolve=>setTimeout(resolve,10));
 frames.shift()?.(488+i*8);
}
assert.ok(texts.includes('喷火＋兵营')&&texts.includes('弩炮＋兵营'),'微信触摸可直接打开两座桥的开局选择');
assert.ok(imagePaths.some(path=>path.endsWith('/ford-signal.png')),'试玩加载独立闸门动画');
assert.equal(JSON.parse(storage.get('kingdom-defense-progress-v1')).level,4,'试玩入口不覆盖战役进度');
assert.ok(texts.includes('选一座桥布防')&&!texts.includes('侧袭换桥'),'微信首次试玩只需选桥');
texts.length=0;
tapLabel('喷火＋兵营');frames.shift()(884);
assert.ok(texts.includes('南桥已布防 · 开波后操作闸门')&&texts.includes('20')&&texts.includes('双渡口试守'),'微信按所选防守桥进入基础试守');
tapLabel('开始第1波');frames.shift()(900);
tapLabel('分流闸门');frames.shift()(908);
assert.ok(texts.includes('8 敌'),'微信画布确认区显示实时改道人数');
tapLabel('确认改走南桥');frames.shift()(916);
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
// Inspect the configuration passed to the platform at the actual bundle boundary.
const packed=vm.createContext({capture:config=>{
 assert.deepEqual(Array.from(config.levels[3].waves[2].spawns.filter(spawn=>spawn.enemy==='brute'),spawn=>spawn.at),[0,.62]);
 assert.deepEqual(Array.from(config.levels[4].waves.slice(3),wave=>wave.spawns.length),[23,29,36]);
}});
const loadConfig=bundle.match(/const platform=createKingdomWeChatPlatform\(wx,([^\n]*)\);/);
assert.ok(loadConfig,'体验包把正式出兵表传给微信适配器');
vm.runInContext(`capture(${loadConfig[1]})`,packed);
console.log('微信体验工程通过加载重试、首关建塔、第五关、试玩入口和触摸改道');
