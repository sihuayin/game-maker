import assert from 'node:assert/strict';
import { access,readFile } from 'node:fs/promises';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const config=JSON.parse(await readFile(new URL('config/game.json',root),'utf8'));
const page=await readFile(new URL('index.html',root),'utf8');
const events={},documentEvents={},windowEvents={},requests=[],errors=[];
const ctx=new Proxy({createPattern:()=>({})},{get:(target,key)=>target[key]??(()=>{})});
const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:360,height:640}),addEventListener:(name,fn)=>{events[name]=fn;}};
const storage=new Map();
storage.set('kingdom-defense-progress-v1',JSON.stringify({version:2,level:0,unlocked:4,cleared:[0]}));
let fetchWorks=false,hold=null,inFlight=0,peakInFlight=0;
class ImageStub {
 set src(value){
  requests.push(value);
  peakInFlight=Math.max(peakInFlight,++inFlight);
  const loaded=this.onload,failed=this.onerror;
  this.onload=()=>{inFlight--;loaded();};
  this.onerror=()=>{inFlight--;failed();};
  if(hold&&value===(hold.asset??'assets/ground-highlands.png')){hold.image=this;return;}
  queueMicrotask(()=>this.onload());
 }
}
const world=vm.createContext({
 document:{getElementById:()=>canvas,addEventListener(name,fn){documentEvents[name]=fn;}},window:{addEventListener(name,fn){windowEvents[name]=fn;},devicePixelRatio:1},
 console:{error:error=>errors.push(error.message)},localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},
 fetch:async()=>({ok:fetchWorks,json:async()=>config}),Image:ImageStub,requestAnimationFrame(){}
});
for(const [,file] of page.matchAll(/<script src="([^"]+)"/g)){
 vm.runInContext(await readFile(new URL(file,root),'utf8'),world,{filename:file});
}
const run=source=>vm.runInContext(source,world);
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function tap(id){
 const button=run(`layout().buttons.concat(layout().overlayButtons).find(item=>item.id===${JSON.stringify(id)})`);
 assert.ok(button,`画布操作 ${id} 存在`);
 const event={isPrimary:true,pointerId:1,clientX:button.x+button.w/2,clientY:button.y+button.h/2,timeStamp:1};
 events.pointerdown(event);events.pointerup(event);
}
function chooseLevel(index){tap('levels');tap(`campaign:${index}`);}

await settle();
assert.equal(run('overlay.type'),'error','配置加载失败在游戏内提示');
fetchWorks=true;
hold={asset:'assets/ground-valley.png'};
tap('load-retry');await settle();
assert.ok(hold.image,'冷启动图片请求已开始');hold.image.onerror();await settle();
assert.equal(run('overlay.type'),'error');assert.equal(run('Object.keys(images).length'),0,'冷启动失败释放已完成的图片');
hold=null;tap('load-retry');await settle();
assert.equal(run('game.i'),0);
assert.equal(run('overlay.type'),'welcome');
assert.ok(requests.includes('assets/ground-valley.png')&&requests.includes('assets/bridge-crossing.png'));
assert.ok(!requests.includes('assets/ground-highlands.png'),'进入首关只请求本关地形');
assert.ok(!requests.some(name=>name.includes('/highland-')),'首关不加载第二关样板素材');
assert.ok(!requests.some(name=>/stone-gate|twin-fords|royal-keep/.test(name)),'首关不读取后三关专属地形');
assert.ok(!requests.some(name=>/ballista-tower|flame-tower/.test(name)),'首关不读取未解锁塔的素材');
const startupCount=requests.length;
assert.equal(peakInFlight,6,'首关素材请求最多六张同时进行');
const fullManifest=run('[...new Set([...kingdomSharedAssetNames(content),...content.levels.flatMap(kingdomSceneAssetNames),...content.levels.flatMap(level=>kingdomLevelEnemyAssetNames(content,level)),...kingdomSpecialistAssets(content,4)])]');
await Promise.all(fullManifest.map(name=>access(new URL(`assets/${name}.png`,root))));
tap('welcome-campaign');tap('tutorial-skip');

hold={};
chooseLevel(1);
assert.equal(run('overlay.type'),'loading');
assert.equal(run('game.i'),0,'新地形就绪前保留当前战斗');
assert.ok(run("images['ground-valley']&&images['bridge-crossing']"),'切关失败前保留当前画面素材');
events.keydown({key:'Enter',preventDefault(){}});
assert.equal(run('game.wave'),0,'切关加载时不会误开波');
hold.image.onerror();await settle();
assert.equal(run('overlay.type'),'error');
tap('load-cancel');
assert.equal(run('game.i'),0);
assert.equal(run('overlay'),null);
assert.ok(run("images['ground-valley']&&!images['highland-pass']"),'取消下载后清除新关已加载的部分素材');
assert.ok(run("game.countdown===null&&campaignPreparationStep()==='build'"),'切关失败后继续等待首次建塔');
assert.equal(JSON.parse(storage.get('kingdom-defense-progress-v1')).level,0,'失败的切关不覆盖存档');

chooseLevel(1);
hold.image.onerror();await settle();
tap('load-retry');
hold.image.onload();hold=null;await settle();
assert.equal(run('game.i'),1);
assert.equal(JSON.parse(storage.get('kingdom-defense-progress-v1')).level,1);
assert.ok(run("images['highland-pass']&&!images['ground-valley']&&!images['bridge-crossing']"),'切关成功后只保留当前关专属素材');
const terrain='assets/ground-highlands.png';
const sceneNames=Array.from(run('kingdomSceneAssetNames(content.levels[1])'),name=>`assets/${name}.png`);
assert.deepEqual(requests.slice(startupCount),[...sceneNames,...sceneNames,...sceneNames],'失败后释放目标关素材，重试重新解码');
const switchedCount=requests.length;
chooseLevel(0);await settle();
assert.ok(run("images['ground-valley']&&!images['highland-pass']"),'返回前一关时重新加载该关并释放离开的背景');
chooseLevel(1);await settle();
assert.deepEqual(requests.slice(switchedCount),['assets/ground-valley.png','assets/bridge-crossing.png',...sceneNames],'反复切关只重新请求相异素材');
for(const [offset,asset] of ['stone-gate','twin-fords','royal-keep'].entries()){
 const index=offset+2,previousCount=requests.length;
 chooseLevel(index);await settle();
 assert.equal(run('game.i'),index);
 const added=index===3?['ground-valley',asset,'ford-signal','ford-bridge']:index===4?['ground-highlands',asset]:[asset];
 const unlock=index===2?'ballista':index===3?'flame':null;
 if(unlock)added.push(...Array.from(run(`kingdomTowerAssetNames(content.towers.${unlock})`)));
 assert.deepEqual(requests.slice(previousCount),added.map(name=>`assets/${name}.png`),'切关只下载该关尚未加载的资源');
 assert.ok(run("['highland-pass','stone-gate','twin-fords','royal-keep'].filter(name=>images[name]).length===1"),'每次切关只持有一张专属大背景');
}
assert.equal(errors.length,4);
await run('openKingdomLevel(0)');
hold={};
run("game.done=true;game.wave=game.l.waves;reportEvent({kind:'finished',win:true});last=100;frame(7100)");
assert.equal(run('overlay.type'),'loading','过关倒计时结束后按需加载下一关');
hold.image.onerror();await settle();
tap('load-cancel');
assert.equal(run('overlay.type'),'win','取消失败的转场后回到本关结算');
run('frame(4200);frame(10200)');
assert.equal(run('overlay.type'),'win','返回结算后无需再次等待加载失败');
tap('next');
hold.image.onload();hold=null;await settle();
assert.equal(run('game.i'),1,'结算仍可手动再试一次转场');
assert.equal(run('game.countdown'),8,'异步加载成功后才开始新关布防倒计时');
run("saveKingdomTutorialStage('done')");
await run('openKingdomLevel(0)');
hold={asset:'assets/ballista-tower.png'};
run("reset(0);for(const name of kingdomTowerAssetNames(content.towers.ballista))delete images[name];Math.random=()=>.95;performHud('start');game.loot.killsUntilDrop=1;rollKingdomLoot(220,150)");
assert.equal(run('game.loot.loading'),true,'首关抽中援军后按需载入弩炮素材');
assert.equal(run('overlay'),null,'加载援军期间仍可交战');
hold.image.onerror();await settle();
assert.equal(run('game.loot.held'),null,'援军加载失败腾出道具槽');
assert.equal(run('game.coins'),194,'援军加载失败换成金币袋');
run('game.loot.killsUntilDrop=1;rollKingdomLoot(220,150)');
hold.image.onload();hold=null;await settle();
assert.ok(run("game.loot.held==='ballista'&&!game.loot.loading"),'素材就绪后才允许部署援军');
await run('openKingdomLevel(1)');
assert.ok(run("!images['ballista-tower']&&!images['animation/ballista-tower-east-1']"),'离开首关后回收临时援军素材');
await run('openKingdomLevel(0)');
hold={asset:'assets/ballista-tower.png'};
run("performHud('start');game.loot.killsUntilDrop=1;rollKingdomLoot(220,150)");
await run('openKingdomLevel(1)');
hold.image.onload();hold=null;await settle();
assert.ok(run("!images['ballista-tower']&&!game.loot.held"),'已离开的关卡的延迟回调不会重新持有图片');
// A late level load must never replace a newer transition, even if it succeeds or fails.
await run('openKingdomLevel(0)');hold={asset:'assets/ground-highlands.png'};
const staleSuccess=run('openKingdomLevel(1)');await settle();assert.ok(hold.image);
await run('openKingdomLevel(0)');hold.image.onload();hold=null;await staleSuccess;await settle();
assert.equal(run('game.i'),0,'旧请求成功不能覆盖较新的关卡');
assert.equal(JSON.parse(storage.get('kingdom-defense-progress-v1')).level,0,'旧请求不能写入旧关卡进度');
hold={asset:'assets/ground-highlands.png'};const staleFailure=run('openKingdomLevel(1)');await settle();assert.ok(hold.image);
await run('openKingdomLevel(0)');hold.image.onerror();hold=null;await staleFailure;await settle();
assert.equal(run('game.i'),0);assert.notEqual(run('overlay?.type'),'error','旧请求失败不能覆盖当前画面');
// The newer request can share the same in-flight image and still enter once.
await run('openKingdomLevel(0)');hold={asset:'assets/ground-highlands.png'};
const oldShared=run('openKingdomLevel(1)');await settle();const newShared=run('openKingdomLevel(2)');
hold.image.onload();hold=null;await Promise.all([oldShared,newShared]);await settle();assert.equal(run('game.i'),2,'共享下载的较新请求正常进入');
await run('openKingdomLevel(0)');hold={asset:'assets/ground-highlands.png'};
const background=run('openKingdomLevel(1)');await settle();world.document.hidden=true;documentEvents.visibilitychange();world.document.hidden=false;documentEvents.visibilitychange();hold.image.onload();hold=null;await background;await settle();
assert.equal(run('game.i'),1);assert.equal(run('game.paused'),true,'后台完成加载后保持暂停');world.document.hidden=false;
// Out-of-order startup config responses must not restore the older request.
const priorFetch=world.fetch;let completeOld,completeNew;
world.fetch=()=>new Promise(resolve=>{if(!completeOld)completeOld=resolve;else completeNew=resolve;});
const oldStart=run('startKingdomGame()'),newStart=run('startKingdomGame()');
completeNew({ok:true,json:async()=>config});await newStart;
completeOld({ok:false});await oldStart;assert.notEqual(run('overlay?.type'),'error','旧配置失败不能覆盖最新启动');world.fetch=priorFetch;
// Package acquisition failure follows the same retry and return path as a missing image.
await run('openKingdomLevel(4)');
let rejectPackage=true,resolvePackage;
world.window.kingdomLoadAssetPackage=name=>name==='ground-valley'&&rejectPackage?Promise.reject(new Error('章节下载失败')):Promise.resolve();
await run('openKingdomLevel(5)');
assert.equal(run('overlay.type'),'error');assert.equal(run('game.i'),4,'章节失败保留原关');
assert.equal(JSON.parse(storage.get('kingdom-defense-progress-v1')).level,4,'失败不写入目标关');
tap('load-cancel');assert.equal(run('game.i'),4);
await run('openKingdomLevel(10)');assert.equal(run('overlay.type'),'error','第三章失败可返回');
assert.equal(run('incomingLevelAssets'),null,'加载失败后不再保留目标关的图片集合');
run("images['unused-test-image']={}");windowEvents.memorywarning();
assert.equal(run("images['unused-test-image']"),undefined,'内存告警释放非当前关图片');
assert.ok(run("images['royal-keep']"),'内存告警保留当前关素材');
rejectPackage=false;tap('load-retry');await settle();assert.equal(run('game.i'),10,'重试成功后进入第三章');
await run('openKingdomLevel(4)');
world.window.kingdomLoadAssetPackage=name=>name==='ground-valley'?new Promise(resolve=>{resolvePackage=resolve;}):Promise.resolve();
const oldChapter=run('openKingdomLevel(5)');await settle();assert.ok(resolvePackage);
await run('openKingdomLevel(4)');resolvePackage();await oldChapter;await settle();
assert.equal(run('game.i'),4,'迟到的章节下载不能覆盖较新的关卡');
delete world.window.kingdomLoadAssetPackage;
const beforeTrial=storage.get('kingdom-defense-progress-v1');
world.window.location={search:'?trial=fords'};
await run('startKingdomGame()');
assert.equal(run('game.i'),'ford-trial','浏览器试玩链接直接进入双渡口');
assert.equal(run('overlay.type'),'ford-opening','独立试玩直达两桥开局选择');
assert.equal(storage.get('kingdom-defense-progress-v1'),beforeTrial,'试玩不会改写战役存档');
assert.equal(inFlight,0,'结束时所有图片加载均已结算');
assert.equal(peakInFlight,6,'切关与援军共享同一图片加载并发限制');
console.log(`分关加载检查通过：首关 ${startupCount} 个请求，完整资源清单 ${fullManifest.length} 张图片`);
