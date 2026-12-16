import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const events={},documentEvents={},frameQueue=new Map();
let nextFrameId=0;
const drawn=[];
let textStyles,strokes,flameFlashes=0,combatLabels;
const context=new Proxy({
 fillText:(value,x,y)=>{drawn.push(value);combatLabels?.push({value,x,y});textStyles?.set(value,{font:context.font,color:context.fillStyle});},createPattern:()=>({}),
 fill:()=>{if(context.fillStyle==='#ffbd77')flameFlashes++;},
 stroke:()=>strokes?.push([context.strokeStyle,context.lineWidth]),
 ellipse:(...args)=>assert.ok(args.length>=7,'画布椭圆包含旋转角、起始角和结束角')
},{get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>{target[key]=value;return true;}});
const viewport={left:0,top:0,width:390,height:844};
const canvas={width:0,height:0,getContext:()=>context,getBoundingClientRect:()=>viewport,addEventListener:(name,fn)=>{events[name]=fn;},setPointerCapture:()=>{}};
const document={getElementById:()=>canvas,addEventListener:(name,fn)=>{documentEvents[name]=fn;},hidden:false};
const portraitViewport={matches:false};
const reducedMotion={matches:false};
const window={devicePixelRatio:2,matchMedia:query=>query.includes('reduced-motion')?reducedMotion:portraitViewport,addEventListener:()=>{}};
const saved=new Map(),localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
saved.set('kingdom-defense-support-guide-v1','done');
class ImageStub{set src(value){this.name=value;queueMicrotask(()=>this.onload());}}
const settleAssets=()=>new Promise(resolve=>setImmediate(resolve));
const world=vm.createContext({document,window,localStorage,console,fetch:()=>new Promise(()=>{}),
 Image:ImageStub,
 requestAnimationFrame(callback){frameQueue.set(++nextFrameId,callback);return nextFrameId;},
 cancelAnimationFrame(id){frameQueue.delete(id);}
});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js','canvas-hud.js'])vm.runInContext(await readFile(new URL('../../homestead/'+file,import.meta.url),'utf8'),world);
for(const file of ['touch-controls.js','scene-details.js','kingdom-ui-skin.js','kingdom-hud.js','kingdom-loot-motion.js','kingdom-assets.js','ford-decision-rules.js','audio-cues.js','game.js'])vm.runInContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),world);
world.fixture=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
world.fixture.levels=world.fixture.levels.slice(0,5);
await vm.runInContext('content=fixture;openKingdomLevel(0)',world);
assert.ok(vm.runInContext('screen.width/camera.scale',world)>=550&&vm.runInContext('screen.width/camera.scale',world)<=700,'竖屏战术视野可看到大部分路线');
assert.ok(vm.runInContext('camera.x',world)>0,'初始视野聚焦战场中央');
vm.runInContext('draw()',world);
assert.ok(drawn.includes('绿谷边境'),'关卡文字在画布内绘制');
assert.match(vm.runInContext('hint',world),/点击空地建塔/,'新玩家看到建造提示');
function tap(x,y,duration=0){events.pointerdown({pointerId:1,isPrimary:true,clientX:x,clientY:y,timeStamp:100});events.pointerup({pointerId:1,clientX:x,clientY:y,timeStamp:100+duration});}
function paintFrame(time){
 assert.equal(frameQueue.size,1,'同一时刻最多有一个待处理的画布帧');
 const [[id,callback]]=frameQueue;frameQueue.delete(id);callback(time);
}
function control(id){return vm.runInContext(`layout().buttons.concat(layout().options).find(item=>item.id===${JSON.stringify(id)})`,world);}
function button(id,duration){const rect=control(id);assert.ok(rect,`${id} 按钮存在`);tap(rect.x+rect.w/2,rect.y+rect.h/2,duration);}
function mapTap(x,y){const pos=vm.runInContext(`(()=>{const offset=cameraOffset();return {x:offset.x+${x}*camera.scale,y:offset.y+${y}*camera.scale}})()`,world);tap(pos.x,pos.y);}
// New-player guide is in the canvas and can be skipped.
assert.equal(vm.runInContext('game.countdown',world),8,'首关默认 8 秒后自动开波');
vm.runInContext("overlay={type:'tutorial',step:0};last=100",world);
const countdown=vm.runInContext('game.countdown',world);vm.runInContext('frame(1100)',world);
assert.equal(vm.runInContext('game.countdown',world),countdown,'阅读引导时不自动开波');
paintFrame(1110);
assert.equal(frameQueue.size,0,'静止引导停止帧调度');
function tutorialButton(id){const r=vm.runInContext(`layout().overlayButtons.find(item=>item.id===${JSON.stringify(id)})`,world);tap(r.x+r.w/2,r.y+r.h/2);}
function finishBlueprint(){assert.equal(vm.runInContext('overlay?.type',world),'blueprint');vm.runInContext('last=100;frame(2600)',world);}
tutorialButton('tutorial-next');assert.equal(vm.runInContext('overlay.step',world),1);
drawn.length=0;paintFrame(1120);
assert.ok(drawn.includes('选择防御塔'),'触摸可以唤醒静止画布');
assert.equal(frameQueue.size,0,'引导按钮反馈完成后重新休眠');
tutorialButton('tutorial-next');assert.equal(vm.runInContext('overlay.step',world),2);
tutorialButton('tutorial-next');assert.equal(vm.runInContext('overlay.step',world),3);
tutorialButton('tutorial-next');assert.equal(vm.runInContext('overlay',world),null);
assert.equal(vm.runInContext('campaignPreparationStep()',world),'build','引导结束进入首关布防');
assert.equal(saved.get('kingdom-defense-tutorial-v1'),'first-build','重启仍可继续首玩布防');
vm.runInContext("overlay={type:'tutorial',step:0}",world);tutorialButton('tutorial-skip');assert.equal(vm.runInContext('overlay',world),null,'引导可跳过');
vm.runInContext("saveKingdomTutorialStage('done');reset(0)",world);
document.hidden=true;documentEvents.visibilitychange();assert.equal(vm.runInContext('game.paused',world),true,'切后台时暂停战斗');
assert.equal(frameQueue.size,0,'切后台取消未执行的绘制');
drawn.length=0;vm.runInContext('frame(4000)',world);
assert.deepEqual(drawn,[],'后台收到迟到的回调也不会重绘');
document.hidden=false;documentEvents.visibilitychange();paintFrame(5000);assert.ok(drawn.includes('已暂停'),'恢复前台时重画暂停画面');
assert.equal(frameQueue.size,0,'暂停画面绘制一次后休眠');
tutorialButton('resume');assert.equal(vm.runInContext('game.paused',world),false,'玩家可继续战斗');
button('pause');tutorialButton('wave-mode');tutorialButton('resume');
assert.equal(vm.runInContext('game.countdown',world),null,'暂停菜单可切换手动开波');
assert.equal(saved.get('kingdom-defense-auto-start-v3'),'off');
button('pause');tutorialButton('wave-mode');tutorialButton('resume');
assert.equal(vm.runInContext('game.countdown',world),8,'重新开启自动开波后恢复短倒计时');
button('pause');tutorialButton('power-mode');
assert.equal(saved.get('kingdom-defense-power-saving-v1'),'on','省电模式可从画布开启并保存在本机');
vm.runInContext('powerSaving=undefined',world);
assert.equal(vm.runInContext('kingdomPowerSaving()',world),true,'重新载入设置可恢复省电模式');
tutorialButton('resume');
const frameRates=vm.runInContext(`(()=>{
 const render=draw;
 const replay=saving=>{
  powerSaving=saving;reset('ford-trial','north');performHud('start');
  let renders=0;draw=()=>{renders++;};
  last=1000;lastPaint=nextPaint=0;
  for(let i=1;i<=120;i++)frame(1000+i*1000/60);
  return {renders,clock:game.clock,preview:kingdomGateView().preview,coins:game.coins,lives:game.lives};
 };
 try{return {saving:replay(true),standard:replay(false)};}
 finally{draw=render;powerSaving=true;camera.fit=false;reset(0);}
})()`,world);
assert.equal(frameRates.standard.renders,120);
assert.equal(frameRates.saving.renders,60,'两秒交战中省电模式把稳定画面更新限制为 60 次');
assert.equal(frameRates.saving.clock,frameRates.standard.clock,'省电与标准使用相同战斗时间');
assert.ok(!frameRates.saving.preview&&!frameRates.standard.preview,'帧率对照保持普通战斗');
assert.equal(frameRates.saving.coins,frameRates.standard.coins);
assert.equal(frameRates.saving.lives,frameRates.standard.lives);
button('pause');tutorialButton('power-mode');tutorialButton('resume');
assert.equal(saved.get('kingdom-defense-power-saving-v1'),'off','恢复标准呈现');
const musicNotes=[],param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
world.audioMock={currentTime:1,destination:{},createOscillator:()=>({frequency:param,connect(){},start(){musicNotes.push('note');},stop(){}}),createGain:()=>({gain:param,connect(){}})};
vm.runInContext('audioContext=audioMock;lastMusic=0;playKingdomMusic(1000)',world);assert.equal(musicNotes.length,1,'游戏开始后播放背景旋律');
vm.runInContext('muted=true;playKingdomMusic(2000)',world);assert.equal(musicNotes.length,1,'静音同时停止背景旋律');
vm.runInContext('muted=false;game.paused=true;playKingdomMusic(3000)',world);assert.equal(musicNotes.length,1,'暂停时不继续播放音符');
vm.runInContext('audioContext=null;game.paused=false',world);
let resumes=0;
world.resumeAudio={state:'suspended',resume(){resumes++;return Promise.resolve();}};
vm.runInContext('audioContext=resumeAudio;unlockKingdomAudio();unlockKingdomAudio()',world);
assert.equal(resumes,2,'已有但仍暂停的音频上下文在后续触摸中也会重试恢复');
vm.runInContext('audioContext=null',world);
const nativeMusic=[],nativeEffects=[];
window.kingdomAudio={unlock(){},sound:kind=>nativeEffects.push(kind),music:active=>nativeMusic.push(active)};
vm.runInContext("muted=false;performHud('sound');playKingdomMusic(4000)",world);
assert.equal(nativeMusic.at(-1),false,'静音设置会暂停微信原生音乐');
vm.runInContext("performHud('sound');playKingdomMusic(4500)",world);
assert.equal(nativeEffects.at(-1),'build','开启音效立即播放确认音');
assert.equal(nativeMusic.at(-1),true,'重新开启音效会恢复微信原生音乐');
delete window.kingdomAudio;
vm.runInContext("reportEvent({kind:'wave-ended',reward:41,baseReward:35,bonus:6});draw()",world);
assert.ok(drawn.includes('补给+35 · 零漏+6'),'波后明确显示补给与零漏奖金');
vm.runInContext("reportEvent({kind:'hit',target:{a:content.enemies.goblin,d:100},hit:{kind:'enemy-defeated',reward:12}});draw()",world);
assert.ok(drawn.includes('+12'),'击败敌人的金币收益在战场显示');
vm.runInContext('effects=[];game.deaths=[]',world);
// Center the battlefield on the first chosen slot.
vm.runInContext("camera.x=300;clampCamera()",world);
// Select a visible first-level slot and buy a barracks via the canvas menu.
mapTap(...world.fixture.levels[0].slots[4]);
assert.equal(vm.runInContext('selected',world),4,'点击地图选中建造位');
assert.match(vm.runInContext('hint',world),/长按看范围/,'建造菜单包含长按提示');
button('build:cannon',450);vm.runInContext('draw()',world);
assert.ok(drawn.includes('火炮塔 · 90金币')&&drawn.includes('射程 130 · 亮线为覆盖路段'),'长按火炮显示实际射程和价格');
assert.equal(vm.runInContext('game.towers.length',world),0,'长按不建塔');
assert.equal(vm.runInContext('game.coins',world),180,'免费查看射程');
const barracksOption=vm.runInContext("layout().options.find(item=>item.id==='build:barracks')",world);
const touch={pointerId:6,isPrimary:true,clientX:barracksOption.x+32,clientY:barracksOption.y+32};
let touchClock=100;
world.Date={now:()=>touchClock};
events.pointerdown(touch);touchClock=550;events.pointerup(touch);
delete world.Date;
vm.runInContext('draw()',world);
assert.ok(drawn.includes('集结距离 160 · 士兵拦截'),'长按兵营查看集结距离');
const held=vm.runInContext("layout().options.find(item=>item.id==='build:archer')",world);
const press={pointerId:7,isPrimary:true,clientX:held.x+32,clientY:held.y+32,timeStamp:100};
events.pointerdown(press);events.pointercancel({pointerId:7});events.pointerup({...press,timeStamp:600});
assert.equal(vm.runInContext('buildPreview.type',world),'barracks','取消触摸保留上一次预览');
assert.equal(vm.runInContext('game.coins',world),180,'取消触摸不会购买');
vm.runInContext('game.coins=0',world);button('build:barracks');
assert.equal(vm.runInContext('hint',world),'金币不足','点击不可购买的建筑时给出原因');
vm.runInContext('game.coins=180',world);
button('build:barracks');assert.equal(vm.runInContext('game.barracks.length',world),1,'通过画布菜单建造兵营');
assert.equal(vm.runInContext('buildPreview',world),null,'购买后结束预览');
assert.equal(vm.runInContext('hint',world),'点击兵营设置集结点','兵营建成后提示下一步');
mapTap(...world.fixture.levels[0].slots[4]);
vm.runInContext('draw()',world);
assert.ok(drawn.includes('兵员生命 120→160 · 伤害 +5'),'选中兵营可看到士兵升级收益');
assert.equal(vm.runInContext('game.coins',world),105,'查看升级收益无需金币');
button('upgrade');
assert.equal(vm.runInContext('game.barracks[0].level',world),1,'从同一菜单升级兵营');
assert.equal(vm.runInContext('game.coins',world),45,'升级只扣规则表中的费用');
assert.equal(vm.runInContext('hudView().buildingInfo.title',world),'兵营 · 2级','升级提示出现时仍保留建筑等级');
button('rally');assert.equal(vm.runInContext('settingRally',world),true);
button('rally');assert.equal(vm.runInContext('settingRally',world),false,'画布内可取消集结');
button('rally');mapTap(420,360);assert.equal(vm.runInContext('settingRally',world),false);assert.equal(vm.runInContext('game.barracks[0].rally.y',world),350,'点击道路附近可设置集结');
button('remove');assert.equal(vm.runInContext('overlay.type',world),'confirm','移除先告知无退款');
vm.runInContext('draw()',world);
assert.ok(['拆除兵营？','拆除后不返还金币','确认拆除'].every(label=>drawn.includes(label)),'拆除确认显示建筑名称与后果');
const confirmCountdown=vm.runInContext('game.countdown',world);vm.runInContext('last=100;frame(1100)',world);assert.equal(vm.runInContext('game.countdown',world),confirmCountdown,'确认期间战斗暂停');
tutorialButton('confirm-cancel');assert.equal(vm.runInContext('game.barracks.length',world),1,'取消移除保留兵营');
button('remove');tutorialButton('confirm-accept');assert.equal(vm.runInContext('game.barracks.length',world),0,'确认后移除兵营');
mapTap(...world.fixture.levels[0].slots[4]);vm.runInContext('game.coins=180',world);button('build:barracks');
button('zoom');assert.equal(vm.runInContext('camera.fit',world),true,'全图视图可通过画布切换');
button('zoom');assert.equal(vm.runInContext('camera.fit',world),false);
const chart=vm.runInContext('kingdomMapPlot(layout().map)',world);
button('zoom');
tap(chart.x+chart.w-8,chart.y+chart.h/2);
assert.equal(vm.runInContext('camera.fit',world),false,'点按战场地图返回近景');
assert.ok(vm.runInContext('camera.x',world)>300,'点按城堡侧可浏览战场右端');
assert.equal(vm.runInContext('selected',world),null,'操作战场地图不会误选建造位');
button('pause');assert.equal(vm.runInContext('game.paused',world),true);tutorialButton('resume');
vm.runInContext('camera.x=100;clampCamera()',world);
const pause=vm.runInContext("layout().buttons.find(item=>item.id==='pause')",world);
const cameraBefore=vm.runInContext('camera.x',world);
events.pointerdown({pointerId:4,isPrimary:true,clientX:pause.x+20,clientY:pause.y+20});events.pointermove({pointerId:4,clientX:pause.x-20,clientY:pause.y+20});events.pointerup({pointerId:4,clientX:pause.x-20,clientY:pause.y+20});
assert.equal(vm.runInContext('camera.x',world),cameraBefore,'从悬浮按钮拖动不会移动战场');
// A swipe moves the camera and must not select a build slot.
vm.runInContext('selected=null;camera.x=0',world);
const y=vm.runInContext('(layout().top+layout().bottom)/2',world);
events.pointerdown({pointerId:2,isPrimary:true,clientX:320,clientY:y});events.pointermove({pointerId:2,clientX:120,clientY:y});events.pointerup({pointerId:2,clientX:120,clientY:y});
assert.ok(vm.runInContext('camera.x',world)>0,'滑动战场移动镜头');assert.equal(vm.runInContext('selected',world),null,'拖动不会误选建筑');
events.pointerdown({pointerId:3,isPrimary:true,clientX:200,clientY:y});events.pointercancel({pointerId:3});
assert.equal(vm.runInContext('pointer.id',world),null,'触摸取消后不会卡住操作');
button('levels');tutorialButton('campaign:1');
assert.equal(vm.runInContext('overlay.type',world),'levels','新玩家无法跳过未解锁的关卡');
tutorialButton('levels-back');
saved.set('kingdom-defense-progress-v1',JSON.stringify({version:1,level:1}));
vm.runInContext('campaignProgress=undefined',world);
assert.equal(vm.runInContext('loadLevel()',world),1,'旧存档可继续已到达的第二关');
assert.equal(vm.runInContext('kingdomProgress().cleared.length',world),0,'旧存档不会凭空获得通关记录');
button('levels');tutorialButton('campaign:1');assert.equal(vm.runInContext('overlay.type',world),'confirm','切关前提示重置');
tutorialButton('confirm-cancel');assert.equal(vm.runInContext('game.i',world),0,'取消切关保留战斗');
button('levels');tutorialButton('campaign:1');tutorialButton('confirm-accept');await settleAssets();
assert.equal(vm.runInContext('game.i',world),1,'确认后切换第二关');
assert.equal(vm.runInContext('loadLevel()',world),1,'退出重进时可恢复当前关卡');
saved.set('kingdom-defense-progress-v1','invalid');vm.runInContext('campaignProgress=undefined',world);
assert.throws(()=>vm.runInContext('loadLevel()',world),/存档损坏/,'损坏存档保留原始数据并提示');
saved.delete('kingdom-defense-progress-v1');vm.runInContext('campaignProgress=undefined',world);
vm.runInContext('reset(1);camera.fit=true;configureCamera()',world);
const cannonSlot=world.fixture.levels[1].slots[3];
mapTap(...cannonSlot);button('build:cannon');mapTap(...cannonSlot);vm.runInContext('draw()',world);
assert.ok(drawn.includes('火炮塔 · 1级')&&drawn.includes('伤害 24→38 · 爆炸半径 +10'),'升级前显示火炮塔当前等级与具体收益');
assert.ok(drawn.includes('蓝圈为升级射程'),'画布解释升级范围预览');
assert.equal(vm.runInContext('game.coins',world),100,'预览没有扣金币');
button('upgrade');
assert.equal(vm.runInContext('game.coins',world),30,'火炮升级实际扣除70金币');
mapTap(...cannonSlot);vm.runInContext('draw()',world);
assert.ok(drawn.includes('伤害 38→52 · 爆炸半径 +10'),'二级火炮显示三级升级收益');
button('upgrade');assert.equal(vm.runInContext('game.coins',world),30,'余额不足不能升三级');
vm.runInContext('game.coins=110',world);button('upgrade');
assert.equal(vm.runInContext('game.coins',world),0,'三级火炮按配置扣除 110 金币');
mapTap(...cannonSlot);vm.runInContext('draw()',world);
assert.ok(drawn.includes('已达最高等级'),'升级完成后显示满级状态');
assert.equal(vm.runInContext("layout().options.some(option=>option.id==='upgrade')",world),false,'满级建筑收起升级按钮');
// Play the whole campaign through the normal canvas controls and earned coins.
// Keep the baseline strategy checks independent of random bonus income.
const rollLoot=world.rollKingdomLoot;
world.rollKingdomLoot=()=>{};
saved.delete('kingdom-defense-progress-v1');
Object.assign(viewport,{width:844,height:390});
window.kingdomInsets=()=>({left:47,right:47,top:0,bottom:21,capsule:{left:754,right:836,top:8,bottom:40}});
await vm.runInContext('resize();campaignProgress=undefined;openKingdomLevel(0)',world);
vm.runInContext('camera.fit=true;configureCamera()',world);
for(let levelIndex=0;levelIndex<world.fixture.levels.length;levelIndex++){
 const level=world.fixture.levels[levelIndex];
 assert.equal(vm.runInContext('game.i',world),levelIndex);
 if(levelIndex===2){
  const [x,y]=level.slots[2];
  drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(!drawn.includes('长按比较弯道群伤与直道贯穿'),'长按教学等到打开塔卡才出现');
  mapTap(x,y);drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(drawn.includes('长按比较弯道群伤与直道贯穿'),'第一次打开塔卡时能看到覆盖教学');
  button('build:ballista',450);drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(drawn.some(text=>text.includes('贯穿 2 敌')),'长按已进入弩炮覆盖预览');
  assert.equal(vm.runInContext('game.coveragePreviewed',world),true);
  assert.ok(!drawn.includes('长按比较弯道群伤与直道贯穿'),'完成长按后收起教学');
 }
 const finale=levelIndex===world.fixture.levels.length-1;
 const fords=levelIndex===3;
 const finalOrder=[5,6,4,0,9,2,8,7,3,1];
 const fordsOrders=[[[3,'barracks'],[4,'flame']],[[0,'barracks'],[1,'ballista']],[[2,'cannon']]];
 let buildIndex=0;
 if(!finale&&!fords){const [bx,by]=level.slots[2];mapTap(bx,by);button('build:barracks');}
 for(let wave=0;wave<level.waves.length;wave++){
  if(vm.runInContext("overlay?.type==='treasure'",world)){
   const index=vm.runInContext("overlay.options.findIndex(item=>item.id==='coins')",world);
   tutorialButton(`treasure:${index}`);
  }
  if(vm.runInContext("overlay?.type==='blueprint'",world))finishBlueprint();
  if(levelIndex===1&&wave===1){
   drawn.length=0;vm.runInContext('draw()',world);
   assert.ok(drawn.some(text=>/^北路 \d+ · 重甲1$/.test(text)),'第二关能直接从战场旗标读到下一波重甲路线');
   button('scout');
   assert.equal(vm.runInContext('overlay.wave',world),2,'第一波过后敌情更新为第二波');
   assert.equal(vm.runInContext('hudView().scoutLesson',world),false,'查看敌情后收起教学提示');
   assert.equal(vm.runInContext("overlay.routes.find(route=>route.id==='north').units.find(unit=>unit.sprite==='brute').count",world),1,'第二波的重甲兽人来自北路');
   assert.equal(vm.runInContext("overlay.routes.find(route=>route.id==='south').units.some(unit=>unit.sprite==='brute')",world),false,'南路没有显示未排入该路线的敌人');
   tutorialButton('scout-back');
  }
  if(fords)for(const [slot,type] of fordsOrders[wave]??[]){
   const actual=type==='ballista'&&!vm.runInContext("kingdomTowerUsable('ballista')",world)?'archer':type;
   mapTap(...level.slots[slot]);button(`build:${actual}`);
   assert.ok(vm.runInContext(`game.${actual==='barracks'?'barracks':'towers'}.some(building=>building.slot===${slot})`,world));
  }
  while(!fords&&vm.runInContext('game.coins',world)>=world.fixture.towers.archer.cost){
   const slot=finale?finalOrder[buildIndex]:vm.runInContext('game.l.slots.findIndex((_,i)=>!game.towers.some(t=>t.slot===i)&&!game.barracks.some(b=>b.slot===i))',world);
   if(slot===undefined||slot<0)break;
   const type=finale?['barracks','cannon'][buildIndex%2]:'archer';
   const spec=type==='barracks'?world.fixture.barracks:world.fixture.towers[type];
   if(vm.runInContext('game.coins',world)<spec.cost)break;
   const [x,y]=level.slots[slot];mapTap(x,y);button(`build:${type}`);
   buildIndex++;
  }
  if(level.routeGate&&wave===2){
   drawn.length=0;vm.runInContext('draw()',world);
   assert.ok(drawn.includes('北桥 · 主力×11')&&drawn.includes('南桥 · 侧袭×2'),'战役预告主攻和固定侧袭');
   assert.ok(drawn.includes('点按预览换桥'),'正式波次布防提示玩家可以先看换桥路线');
   mapTap(...level.slots[1]);drawn.length=0;vm.runInContext('draw()',world);
   assert.ok(drawn.some(label=>label.startsWith('贯穿'))&&!drawn.some(label=>label.includes('次首目标命中')),'未决定改道的单桥地基显示贯穿专精');
   const close=vm.runInContext('layout().closeSelection',world);
   tap(close.x+close.w/2,close.y+close.h/2);
   mapTap(...level.slots[2]);drawn.length=0;vm.runInContext('draw()',world);
   assert.ok(drawn.includes('轻兵 2→1 炮'),'双渡口合流火炮显示正式下一波的击杀门槛');
   const balance=vm.runInContext('game.coins',world);
   vm.runInContext('game.coins=12',world);
   assert.equal(control('upgrade').disabled,true,'补火炮后余额小于升级价格');
   button('tower-details');drawn.length=0;vm.runInContext('draw()',world);
   assert.ok(drawn.includes('按满血敌人、单塔连续命中计算')&&drawn.includes('爆破 24→38 · 射程 130→145'));
   assert.equal(vm.runInContext('game.coins',world),12,'免费详情无需升级费用');
   vm.runInContext(`game.coins=${balance}`,world);
   button('tower-details');drawn.length=0;vm.runInContext('draw()',world);
   assert.ok(!drawn.includes('按满血敌人、单塔连续命中计算'));
   const cannonClose=vm.runInContext('layout().closeSelection',world);
   tap(cannonClose.x+cannonClose.w/2,cannonClose.y+cannonClose.h/2);
  }
  if(levelIndex===4&&wave===0){
   button('scout');vm.runInContext('draw()',world);
   assert.ok(drawn.includes('重甲抗箭 30%'),'终章敌情明示重甲的箭塔伤害减免');
   tutorialButton('scout-back');
  }
  const entranceTime=levelIndex===1?7:8;
  const seconds=wave===0?entranceTime:5;
  assert.equal(vm.runInContext('game.countdown',world),seconds,'战役首波 8 秒，后续 5 秒，阅读敌情后继续原计时');
  vm.runInContext('game.speed=2;last=100',world);
  vm.runInContext(`frame(${100+(seconds-1)*1000})`,world);
  assert.equal(vm.runInContext('game.wave',world),wave,'二倍速不缩短布防秒数');
  assert.equal(vm.runInContext('game.countdown',world),1);
  vm.runInContext(`game.speed=1;frame(${100+seconds*1000})`,world);
  assert.equal(vm.runInContext('game.wave',world),wave+1,'无需点按，倒计时结束自动开始下一波');
  assert.ok(drawn.some(label=>label.startsWith('待入场 ')),'战斗中显示尚未入场的怪物数');
  if(fords&&wave===0){
   button('gate');button('gate-confirm');
   assert.equal(vm.runInContext('game.routeGate.route',world),'south','战役第四关可以通过画布改道');
  }
  if(fords&&wave===2){
   const advance="advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)";
   const early=drawTrialGateFeedback();
   assert.ok(early.labels.has('重甲还可改')&&!early.signals.includes('gate'),'前排未锁定时保留提前改道选择');
   for(let i=0;i<235;i++)vm.runInContext(advance,world);
   assert.equal(vm.runInContext('kingdomGateView().timing',world),'ready');
   const ready=drawTrialGateFeedback();
   assert.ok(ready.labels.has('后队可改')&&ready.signals.includes('gate'),'正式第三波提示后队改道窗口');
   button('speed');
   assert.equal(vm.runInContext('game.speed',world),2);
   button('gate');
   const beforePreviewFrame=vm.runInContext('game.clock',world);
   vm.runInContext('last=100;frame(150)',world);
   assert.ok(Math.abs(beforePreviewFrame-vm.runInContext('game.clock',world)-.025)<1e-6,'2× 下打开预览以 0.5× 推进');
   button('gate');
   assert.ok(!vm.runInContext('gatePreview||game.routeGate.used',world),'取消并未消耗改道');
   button('gate');
   const preview=drawTrialGateFeedback();
   assert.ok(preview.signals.includes('gate-confirm'),'预览中的确认键同步突出后队改道窗口');
   assert.ok(drawn.includes('北桥 · 锁定 2')&&drawn.includes('9 敌'));
   assert.ok(drawn.includes('南桥 · 固定侧袭 2')&&!drawn.includes('南桥 · 改道 9'));
   button('gate-confirm');
   assert.equal(vm.runInContext('gateResult.count',world),9,'正式第三波在画布确认后改道九名主力');
   drawn.length=0;vm.runInContext('draw()',world);
   assert.ok(drawn.includes('南桥改道 9')&&drawn.includes('北桥留队 2'),'确认后两桥各自绘制分队人数');
   const bridgeMarks=vm.runInContext('effects.filter(effect=>effect.bridge)',world);
   assert.equal(bridgeMarks.length,2);
   for(const mark of bridgeMarks){
    assert.deepEqual([mark.x,mark.y],level.routeGate.bridges[mark.bridge]);
    assert.equal(mark.life,1.8);
   }
   button('speed');
  }
  for(let i=0;i<20000&&vm.runInContext("game.phase==='wave'",world);i++)vm.runInContext('advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)',world);
  assert.ok(vm.runInContext('game.lives>0',world),`${level.name} 正常金币下守住城堡`);
  assert.notEqual(vm.runInContext('game.phase',world),'wave',`${level.name} 波次结束`);
 }
 assert.equal(vm.runInContext('overlay.type',world),'win',`${level.name} 显示胜利`);
 drawn.length=0;vm.runInContext('draw()',world);
 const hasNext=levelIndex+1<world.fixture.levels.length;
 assert.ok(drawn.includes(hasNext?'守卫成功':'恭喜通关！'),'中间关结算与终章恭喜均在画布内显示');
 assert.ok(vm.runInContext('kingdomProgress().cleared.includes(game.i)',world),'保存本关通关记录');
 if(levelIndex===2){
  assert.ok(drawn.includes('试守双渡口')&&drawn.includes('练习把前后队分到两桥'),'首次通关石门隘口在结算画布上发出试守邀约');
 }
 console.log(`${level.name}横屏触控回归通关：剩余 ${vm.runInContext('game.lives',world)} 点生命`);
 if(hasNext){
  assert.equal(vm.runInContext('loadLevel()',world),levelIndex+1,'胜利后保存下一关进度');
  const transitionSeconds=levelIndex===0?7:4;
  assert.ok(drawn.includes(`${transitionSeconds} 秒后进入 · ${world.fixture.levels[levelIndex+1].name}`),'过关时显示下一关倒计时');
  if(levelIndex===0){
   assert.ok(drawn.includes('两路来敌，守住合流口'),'首关结算预告下一关的双路战术');
   vm.runInContext('game.speed=2',world);
  }
  vm.runInContext(`last=100;frame(${100+1000*(transitionSeconds-1)})`,world);
  assert.equal(vm.runInContext('game.i',world),levelIndex,'倒计时未结束时留在结算');
  if(levelIndex===0){
   document.hidden=true;documentEvents.visibilitychange();vm.runInContext('frame(7200);frame(9200)',world);
   assert.equal(vm.runInContext('overlay.nextIn',world),1,'战斗 2 倍速仍有实足 7 秒，切后台不扣读屏时间');
   document.hidden=false;documentEvents.visibilitychange();vm.runInContext('frame(10100)',world);
  }
  vm.runInContext('frame(last+1000)',world);
  await settleAssets();
  assert.equal(vm.runInContext('game.i',world),levelIndex+1,'倒计时到 0 后自动进入下一关');
  assert.equal(vm.runInContext('game.countdown',world),8,'转场耗时不扣下一关的首波时间');
 }else{
  vm.runInContext('last=100;frame(6100)',world);
  assert.equal(vm.runInContext('overlay.complete',world),true,'终章恭喜保留至玩家操作');
 }
 if(levelIndex===0){
  assert.equal(vm.runInContext('layout().map',world),null,'横屏全图已有完整路线，无需重复显示小地图');
  drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(drawn.includes('先看两路'),'布防前在敌情按钮提示读取两路');
  button('scout');
  assert.equal(vm.runInContext('overlay.wave',world),1,'敌情展示即将开始的第一波');
  assert.equal(vm.runInContext("overlay.routes.map(route=>route.id).join(',')",world),'north,south','敌情分别列出第二关两个入口');
  assert.equal(vm.runInContext('overlay.routes.flatMap(route=>route.units).reduce((sum,unit)=>sum+unit.count,0)',world),world.fixture.levels[1].waves[0].spawns.length,'预览人数与共享出兵表一致');
  const planningTime=vm.runInContext('game.countdown',world);
  vm.runInContext('last=100;frame(60100)',world);
  assert.equal(vm.runInContext('game.countdown',world),planningTime,'阅读敌情时自动开波倒计时暂停');
  events.keydown({key:'Enter',preventDefault(){}});
  assert.equal(vm.runInContext('game.wave',world),0,'敌情中按回车不触发开波');
  tutorialButton('scout-route:north');
  assert.equal(vm.runInContext('overlay',world),null,'点选路线返回战场');
  assert.equal(vm.runInContext('camera.fit',world),false,'进入路线近景');
  assert.equal(vm.runInContext('hudView(true).navigation.paths.length',world),2,'横屏近景保留第二关的两条路线');
  assert.ok(vm.runInContext('cameraOffset().y+kingdomRouteEntry(game.l.paths.north).y*camera.scale<screen.height/2',world),'近景将北路入口放在战场上半部');
  assert.equal(vm.runInContext('scoutedRoute',world),'north','镜头同时容纳两个入口时仍标明玩家选中的路线');
  assert.match(vm.runInContext('hint',world),/北路入口/);
  vm.runInContext('frame(60200);frame(61200)',world);
  assert.equal(vm.runInContext('game.countdown',world),planningTime-1,'返回战场后从原时间继续倒计时');
  button('scout');tutorialButton('scout-back');
  assert.equal(vm.runInContext('overlay',world),null,'直接返回布防不移动镜头');
  drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(!drawn.includes('先看两路'),'读过敌情后返回战场不会再提示');
  const plot=vm.runInContext('kingdomMapPlot(layout().map)',world);
  tap(plot.x+plot.w/2,plot.y+plot.h-4);
  assert.ok(vm.runInContext('camera.y',world)>0,'横屏近景可以点小地图定位南路侧');
  button('zoom');
 }
}
const campaignSave=JSON.parse(saved.get('kingdom-defense-progress-v1'));
assert.deepEqual(campaignSave.cleared,[0,1,2,3,4],'五关通关记录持久保存');
assert.equal(campaignSave.level,4);assert.equal(campaignSave.unlocked,4);
assert.equal(campaignSave.bestLives[0],10,'保存首次满命纪录');
for(const [index,lives] of Object.entries(campaignSave.bestLives))assert.ok(lives>0&&lives<=world.fixture.levels[index].initialLives);
assert.equal(Object.keys(campaignSave.bestLives).length,5);
vm.runInContext('recordKingdomVictory(0,5)',world);
assert.equal(JSON.parse(saved.get('kingdom-defense-progress-v1')).bestLives[0],10,'较低分重玩不会覆盖最佳纪录');
tutorialButton('levels');
assert.equal(vm.runInContext('overlay.levels.filter(level=>level.cleared).length',world),5,'最终结算可回到选关并显示五关记录');
assert.equal(vm.runInContext('overlay.levels[0].rating',world),3,'满命三星显示在选关卡片上');
tutorialButton('campaign:4');
assert.equal(vm.runInContext('game.wave',world),0,'在选关中点按刚通关的终章可以重玩');
button('levels');
tutorialButton('campaign:0');await settleAssets();
assert.equal(vm.runInContext('game.i',world),0,'通关后可以重玩第一关');
vm.runInContext('campaignProgress=undefined',world);
assert.equal(vm.runInContext('kingdomProgress().unlocked',world),4,'重玩前关后重启仍保留解锁进度');
delete window.kingdomInsets;
Object.assign(viewport,{width:360,height:640});
vm.runInContext('resize();reset(1)',world);
for(let wave=0;wave<world.fixture.levels[1].waves.length&&!vm.runInContext('game.done',world);wave++){
 button('start');
 assert.equal(vm.runInContext("layout().buttons.some(button=>button.id==='scout')",world),false,'战斗中收起敌情入口');
 for(let i=0;i<20000&&vm.runInContext("game.phase==='wave'",world);i++)vm.runInContext('advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)',world);
 if(wave===0){
  assert.match(vm.runInContext('hint',world),/北路漏5 · 南路漏4/,'漏怪后贴边提示带路线和数量');
  button('repair-route:south');
  assert.equal(vm.runInContext('scoutedRoute',world),'south','在战场直接定位南路');
  assert.equal(vm.runInContext('camera.fit',world),false,'漏怪入口打开近景');
  button('scout');vm.runInContext('draw()',world);
  assert.ok(drawn.includes('上一波 · 北路漏5 · 南路漏4'),'下一波敌情保留上一波漏怪记录');
  assert.ok(drawn.includes('上波漏5 · 去补防 ›')&&drawn.includes('上波漏4 · 去补防 ›'),'敌情按路线标出各自漏怪和补防入口');
  tutorialButton('scout-route:north');
  assert.equal(vm.runInContext('scoutedRoute',world),'north');
 }
}
assert.equal(vm.runInContext('overlay.type',world),'lose','失守时在画布内显示失败');
vm.runInContext('draw()',world);
assert.ok(drawn.some(text=>text.startsWith('北路漏')),'失败面板显示失守路线');
const retry=vm.runInContext("layout().overlayButtons.find(item=>item.id==='retry')",world);tap(retry.x+retry.w/2,retry.y+retry.h/2);
assert.equal(vm.runInContext('game.lives',world),world.fixture.levels[1].initialLives,'画布重试恢复初始生命');
assert.equal(vm.runInContext('game.coins',world),world.fixture.levels[1].initialCoins,'画布重试恢复初始金币');
// Run the retry through the same touch controls without changing starting resources.
if(!vm.runInContext('camera.fit',world))button('zoom');
const mountain=world.fixture.levels[1];
button('scout');
tutorialButton('scout-route:north');
assert.equal(vm.runInContext('scoutedRoute',world),'north');
button('zoom');
mapTap(...mountain.slots[3]);button('build:cannon',450);
assert.equal(vm.runInContext('game.coins',world),190,'第二关开局比较射程不会花费金币');
button('build:cannon');
mapTap(...mountain.slots[2]);button('build:barracks');
assert.equal(vm.runInContext('game.coins',world),25,'按正式价格建造北路火炮和南路兵营');
function finishCurrentWave(){
 for(let i=0;i<20000&&vm.runInContext("game.phase==='wave'",world);i++){
  vm.runInContext('advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)',world);
 }
 assert.notEqual(vm.runInContext('game.phase',world),'wave','本波模拟正常结束');
 if(vm.runInContext("overlay?.type==='blueprint'",world))finishBlueprint();
}
button('start');finishCurrentWave();
assert.equal(vm.runInContext('game.lives',world),9,'双路开局首波后还有补防空间');
button('scout');vm.runInContext('draw()',world);
assert.ok(drawn.includes('上一波 · 北路漏1'),'下一波敌情指出该补的入口');
tutorialButton('scout-back');
button('repair-route:north');
assert.equal(vm.runInContext('scoutedRoute',world),'north','首波漏怪后直接跳到北路补防');
button('zoom');
mapTap(...mountain.slots[4]);button('build:archer',450);button('build:archer');
for(let wave=2;wave<=4;wave++){
 if(wave===3){mapTap(...mountain.slots[6]);button('build:barracks');}
 if(wave===4){mapTap(...mountain.slots[8]);button('build:mage');}
 button('start');
 if(wave===4){
  button('zoom');
  const before=vm.runInContext('camera.x',world);
  events.pointerdown({pointerId:8,isPrimary:true,clientX:280,clientY:460});
  events.pointermove({pointerId:8,clientX:75,clientY:460});
  events.pointerup({pointerId:8,clientX:75,clientY:460});
  assert.notEqual(vm.runInContext('camera.x',world),before,'末波交战中仍可拖动近景');
  button('zoom');
  assert.equal(vm.runInContext('camera.fit',world),true,'末波交战中仍可切到全图');
 }
 finishCurrentWave();
}
assert.equal(vm.runInContext('overlay.type',world),'win','重试后按路线布防并完整通关第二关');
console.log(`第二关触控入口回归：重试后通关，剩余生命 ${vm.runInContext('game.lives',world)}`);
portraitViewport.matches=true;
Object.assign(viewport,{width:390,height:795,left:8,top:24});
vm.runInContext('resize();reset(0);camera.fit=true;configureCamera()',world);
assert.equal(canvas.width,1590,'竖拿手机时网页画布仍按横屏宽度绘制');
assert.equal(canvas.height,780);
function tapRotated(x,y){tap(viewport.left+viewport.width-y,viewport.top+x);}
const site=vm.runInContext('({x:cameraOffset().x+440*camera.scale,y:cameraOffset().y+260*camera.scale})',world);
tapRotated(site.x,site.y);
assert.equal(vm.runInContext('selected',world),4,'旋转后的触摸命中正确地基');
const rotatedArcher=vm.runInContext("layout().options.find(item=>item.id==='build:archer')",world);
const toClient=(x,y)=>({clientX:viewport.left+viewport.width-y,clientY:viewport.top+x});
const edgeY=rotatedArcher.y+rotatedArcher.h/2;
events.pointerdown({pointerId:9,isPrimary:true,...toClient(rotatedArcher.x-2,edgeY)});
events.pointerup({pointerId:9,...toClient(rotatedArcher.x+2,edgeY)});
assert.equal(vm.runInContext('game.towers.length',world),0,'短滑入按钮不会误建塔');
const close=vm.runInContext('layout().closeSelection',world);
tapRotated(close.x+22,close.y+22);
assert.equal(vm.runInContext('selected',world),null,'关闭选址面板会回到战场');
tapRotated(site.x,site.y);
tapRotated(rotatedArcher.x+rotatedArcher.w/2,rotatedArcher.y+rotatedArcher.h/2);
assert.equal(vm.runInContext('game.towers[0].slot',world),4,'旋转后的触摸通过横屏菜单建塔');
portraitViewport.matches=false;
Object.assign(viewport,{width:795,height:390,left:24,top:8});
vm.runInContext('resize()',world);
tap(site.x+viewport.left,site.y+viewport.top);
assert.equal(vm.runInContext('selected',world),4,'实际转到横屏后操作保持同一地基与进度');
const closeBuilding=vm.runInContext('layout().closeSelection',world);
tap(viewport.left+closeBuilding.x+closeBuilding.w/2,viewport.top+closeBuilding.y+closeBuilding.h/2);
assert.equal(vm.runInContext('selected',world),null,'右上角 × 关闭建筑菜单');
assert.equal(vm.runInContext('overlay',world),null,'关闭建筑菜单不会打开拆除确认');
assert.equal(vm.runInContext('game.towers.length',world),1,'关闭建筑菜单保留箭塔');
for(const [width,height,left,right,bottom] of [[480,270,24,0,18],[540,300,24,0,18],[667,375,0,0,0],[812,375,44,44,21],[923,412,24,0,18],[1133,744,0,0,20]]){
 Object.assign(viewport,{width,height,left:0,top:0});
 window.kingdomInsets=()=>({left,right,bottom,capsule:{left:width-96,right:width-8,top:8,bottom:40}});
 vm.runInContext('resize(true);camera.fit=true;configureCamera()',world);
 for(const [index,level] of world.fixture.levels.entries()){
  vm.runInContext('camera.fit=false',world);
  vm.runInContext(`reset(${index})`,world);
  if(level.routeGate)assert.equal(vm.runInContext('camera.fit',world),true,'双渡口开局同屏查看两座桥');
  else assert.ok(vm.runInContext('camera.scale*1000',world)>=.8*(width-left-right),'打开关卡时战场占满大部分横屏');
  const opening=vm.runInContext('layout().buttons.filter(({id})=>id==="start"||id==="scout")',world);
  assert.ok(opening.every(button=>button.h>=48),'开波与敌情的触摸高度至少 48 像素');
  if(!level.routeGate)button('zoom');
  assert.equal(vm.runInContext('camera.fit',world),true,'一键全图查看所有建造位');
  for(const [slot,[x,y]] of level.slots.entries()){
   mapTap(x,y);
   assert.equal(vm.runInContext('selected',world),slot,`${width}×${height} ${level.name} 地基 ${slot+1} 可点击`);
   const close=vm.runInContext('layout().closeSelection',world);
   tap(close.x+22,close.y+22);
  }
 }
}
// Exercise both directions before and after the wave starts on small landscape screens.
function bridgeLabels(){
 drawn.length=0;vm.runInContext('draw()',world);
 return drawn.filter(label=>/^[南北]桥 · (主力|原路|侧袭|固定侧袭|改道|锁定)|^侧袭×/.test(label));
}
for(const [width,height] of [[568,320],[667,375]]){
 Object.assign(viewport,{width,height,left:0,top:0});
 window.kingdomInsets=()=>({});
 for(const [wave,from,to,main,raid] of [[4,'南桥','北桥',13,2],[5,'北桥','南桥',15,4]]){
  vm.runInContext(`resize(true);reset(3);game.wave=${wave-1}`,world);
  const initial=bridgeLabels().sort();
  assert.deepEqual(initial,[`${from} · 主力×${main}`,`${to} · 侧袭×${raid}`].sort());
  button('gate');
  assert.deepEqual(bridgeLabels().sort(),[`${from} · 原路`,`${to} · 主力×${main}`,`侧袭×${raid} · 固定`].sort(),`${width}×${height} 第 ${wave} 波只在目标桥预览主力`);
  button('gate');
  assert.deepEqual(bridgeLabels().sort(),initial,'取消布防预览恢复两桥敌情');
  button('gate');button('start');
  assert.deepEqual(bridgeLabels(),[`${to} · 固定侧袭 ${raid}`],'开波后桥牌只显示相关的固定侧袭');
  assert.equal(drawn.filter(label=>label===`${main} 敌`).length,1,'改道人数只在确认按钮显示一次');
  button('gate-confirm');
  assert.equal(vm.runInContext('gateResult.count',world),main);
  assert.deepEqual(Array.from(vm.runInContext('game.queue.filter(spawn=>spawn.route!==undefined).map(spawn=>spawn.route)',world)),
   Array(raid).fill(to==='北桥'?'north':'south'),'确认后固定侧袭仍走原定桥');
 }
 vm.runInContext("reset('ford-trial','north','flank')",world);
 button('gate');
 bridgeLabels();
 assert.ok(drawn.includes('下一波预计 · 尚未改道')&&drawn.includes('预计主力：北桥 17'),'波间显示预计信息，不提前改变路线');
}
Object.assign(viewport,{width:480,height:270});
window.kingdomInsets=()=>({left:24,bottom:18,capsule:{left:384,right:472,top:8,bottom:40}});
vm.runInContext('resize(true);reset(0)',world);
mapTap(...world.fixture.levels[0].slots[4]);button('build:barracks');
mapTap(...world.fixture.levels[0].slots[4]);button('rally');
assert.equal(vm.runInContext('layout().tray',world),null,'选择集结点时收起面板');
button('rally');
assert.equal(vm.runInContext('settingRally',world),false,'小屏可以直接取消集结');
button('rally');mapTap(420,350);
assert.ok(Math.abs(vm.runInContext('game.barracks[0].rally.x',world)-420)<.01,'低矮横屏可直接点到道路设置集结点');
vm.runInContext('camera.fit=false;reset(4);centerKingdomCamera(500,-50)',world);
const highCamera=vm.runInContext('camera.y',world);
events.pointerdown({pointerId:11,isPrimary:true,clientX:220,clientY:175});
events.pointermove({pointerId:11,clientX:220,clientY:103});
events.pointerup({pointerId:11,clientX:220,clientY:103});
assert.ok(vm.runInContext('camera.y',world)>highCamera,'超短屏可纵向拖动连到下半场');
console.log('单画布触摸建造、集结、缩放、暂停、拖动和关卡切换通过');

Object.assign(viewport,{width:568,height:320});
window.kingdomInsets=()=>({});
vm.runInContext("resize(true);saveKingdomTutorialStage('');reset(0);overlay={type:'welcome'}",world);
const beforeTrial=saved.get('kingdom-defense-progress-v1');
const welcome=drawTrialGateFeedback().labels;
assert.ok([world.fixture.title,'引敌换路线','重甲留北桥','轻兵引南桥','已有防线 · 3 波','先学建塔','战役 · 绿谷边境','首关 4 波'].every(label=>welcome.has(label)),'首屏直接展示游戏名、分流玩法和两种开局方式');
for(const [action,detail] of [['引敌换路线','重甲留北桥'],['先学建塔','战役 · 绿谷边境']]){
 const size=label=>Number(welcome.get(label).font.match(/(\d+)px/)[1]);
 assert.ok(size(action)>size(detail),'动作是入口卡中最醒目的文字');
}
assert.ok(!['开始第1波','8 秒','选关 1/5'].some(label=>welcome.has(label)),'欢迎页隐藏背景战场控件');
drawn.length=0;vm.runInContext(`{
 const levelConfig=kingdomLevelConfig(2);
 const state={...game,levelConfig,l:{...game.l,waves:levelConfig.waves.length}};
 drawKingdomHud(ctx,screen.width,screen.height,{...hudView(),state,levelIndex:2},images);
}`,world);
assert.ok(drawn.includes('战役 · 石门隘口')&&drawn.includes('第 3 关 5 波'),'已有战役进度时标注当前关卡和波数');
assert.equal(vm.runInContext('layout().overlayButtons.find(button=>button.primary).id',world),'tutorial-trial');
tutorialButton('welcome-campaign');
assert.ok(vm.runInContext("overlay.type==='tutorial'&&overlay.step===0&&game.i===0&&game.wave===0",world),'战役卡在绿谷边境打开建塔引导');
vm.runInContext("overlay={type:'welcome'}",world);
tutorialButton('tutorial-trial');await settleAssets();
assert.equal(vm.runInContext('game.i',world),'ford-trial','试守卡进入双渡口');
assert.ok(vm.runInContext("fordIntroActive()&&!overlay&&game.trialBridge==='south'&&game.towers[0].type==='flame'",world),'一键进入已布防的南桥首战');
const approach=vm.runInContext('game.enemies[0].d',world);
vm.runInContext('frame(100);frame(6100)',world);
assert.equal(vm.runInContext('game.enemies[0].d',world),approach,'读提示时首队在岔口前等待');
const firstPrompt=drawTrialGateFeedback();
assert.deepEqual(firstPrompt.signals,['gate']);
assert.ok(firstPrompt.labels.has('把敌人引到南桥')&&!firstPrompt.labels.has('点闸门 · 把主力引向南桥'));
assert.ok(firstPrompt.labels.has('等你拨闸')&&!firstPrompt.labels.has('战斗中'),'首波停在岔口时交代在等玩家操作');
mapTap(140,450);
assert.equal(vm.runInContext('layout().hint',world),null,'误点地图不会增加第二条操作提示');
button('gate');
assert.ok(vm.runInContext("layout().overlayButtons.find(item=>item.id==='ford-decision-confirm').h>=44",world),'小屏确认保留触控面积');
const firstPreview=drawTrialGateFeedback();
assert.ok(firstPreview.labels.has('确认改道')&&firstPreview.labels.has('战斗暂停 · 分流决策'));
vm.runInContext('frame(6200);frame(6250)',world);
assert.equal(vm.runInContext('game.enemies[0].d',world),approach,'决策页冻结敌人');
tutorialButton('ford-decision-back');
assert.ok(vm.runInContext('!game.routeGate.used&&!fordDecision',world),'返回观察不消耗机会');
button('gate');
const beforeIntroTurn=Array.from(vm.runInContext('game.enemies.map(enemy=>enemy.d)',world));
tutorialButton('ford-decision-confirm');
assert.deepEqual(Array.from(vm.runInContext('game.enemies.map(enemy=>enemy.d)',world)),beforeIntroTurn,'确认不改变敌人位置');
assert.equal(vm.runInContext('gateResult.count',world),8,'首波实际改道八名敌人');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('8 敌改道'),'首波确认后保留实际改道反馈');
const introReport=world.reportEvent;
let introSeconds=0,flameHits=0,firstGroupHit,firstIntroMultiKill;
world.reportEvent=event=>{
 if(event.kind==='step-start')introSeconds+=event.dt;
 if(event.kind==='fired')flameHits=0;
 if(event.kind==='direct-hit'&&event.hit&&event.shot.type==='flame'&&++flameHits===2)firstGroupHit??=introSeconds;
 if(event.kind==='multi-kill'&&event.towerType==='flame')firstIntroMultiKill??=introSeconds;
 introReport(event);
};
try{
 vm.runInContext("last=9400;for(let t=9450;t<=24400&&game.phase==='wave';t+=50)frame(t)",world);
}finally{world.reportEvent=introReport;}
assert.ok(firstGroupHit>=3&&firstGroupHit<=5,`拨闸到首次喷火群伤 ${firstGroupHit?.toFixed(2)} 秒`);
assert.ok(firstIntroMultiKill>=firstGroupHit&&firstIntroMultiKill<=5,`首次真实喷火多杀 ${firstIntroMultiKill?.toFixed(2)} 秒`);
assert.ok(vm.runInContext("game.phase==='build'&&game.lives===10&&game.countdown===null&&fordPreparationLesson()",world),'首轮第二波等玩家布防');
const nextWavePrompt=drawTrialGateFeedback();
assert.deepEqual(nextWavePrompt.signals,['gate'],'第二波开打前高亮预览入口');
assert.ok(['重甲留北桥','轻兵引南桥','北桥 · 原路','可先预览','开战'].every(label=>drawn.includes(label)),'布防说明默认路线、两队去向和预览入口');
vm.runInContext('frame(24500);frame(34500)',world);
assert.equal(vm.runInContext('game.wave',world),1,'看提示和布防时没有自动开波');
button('pause');tutorialButton('wave-mode');tutorialButton('wave-mode');tutorialButton('resume');
assert.equal(vm.runInContext('game.countdown',world),null,'暂停中切换自动模式不跳过首次布防');
console.log(`首玩试守确认后 ${firstGroupHit.toFixed(2)} 秒群伤、${firstIntroMultiKill.toFixed(2)} 秒多杀`);
const openingTrial=vm.runInContext("kingdomLevelConfig(FORD_TRIAL,'south')",world);
{
 const outcome=vm.runInContext(`(()=>{
  const old=game,oldCrossings=fordCrossings,oldHint=hint,oldSelected=selected,oldDetails=detailedBuilding,oldRally=settingRally,oldPreview=buildPreview,oldDirty=viewDirty,oldDecision=fordDecision;
  try{
   game={...old,routeGate:{...old.routeGate},loot:{...old.loot}};
   game.phase='wave';game.wave=2;game.fordTimingLesson='approach';
   game.routeGate.used=false;game.routeGate.route='north';
   game.queue=[{id:'goblin'}];
   game.enemies=[{a:{sprite:'brute'},gateControlled:true,route:'north',d:0,hp:0,remove:true}];
   fordCrossings={seen:new WeakSet(),counts:{},frontCount:1};
   reportEvent({kind:'step-end'});
   return {lesson:game.fordTimingLesson,defeated:game.fordFrontDefeated,canConfirm:!kingdomGateView().waitingForHeavy};
  }finally{game=old;fordCrossings=oldCrossings;hint=oldHint;selected=oldSelected;detailedBuilding=oldDetails;settingRally=oldRally;buildPreview=oldPreview;viewDirty=oldDirty;fordDecision=oldDecision;}
 })()`,world);
 assert.equal(outcome.lesson,'choose','重甲在过线前被击败时教学仍进入选择');
 assert.equal(outcome.defeated,true,'被击败提示依据真实过线记录');
 assert.equal(outcome.canConfirm,true,'重甲被击败后不应禁止改道');
}
for(const {slot,type} of world.fixture.fordTrial.openings.north){mapTap(...openingTrial.slots[slot]);button(`build:${type}`);}
button('gate');
assert.ok(drawTrialGateFeedback().labels.has('下一波预计 · 尚未改道'),'波间明确未改道');
tutorialButton('ford-decision-back');button('start');
assert.equal(saved.get('kingdom-defense-ford-preparation-v1'),undefined,'选择路线前不记为完成教学');
button('gate');
assert.equal(vm.runInContext('kingdomActiveOverlay().mode',world),'waiting','提前查看提示等待重甲');
assert.ok(!vm.runInContext("layout().overlayButtons.some(item=>item.id==='ford-decision-confirm')",world),'等待时不可确认');
tutorialButton('ford-decision-back');
vm.runInContext("for(let t=34600;t<=44500&&game.fordTimingLesson!=='choose';t+=50)frame(t)",world);
assert.equal(vm.runInContext('kingdomActiveOverlay().mode',world),'lesson','重甲处理后自动进入教学决策');
const choiceState=vm.runInContext(`({
 lesson:game.fordTimingLesson,preview:gatePreview,used:game.routeGate.used,seen:fordPreparationSeen
})`,world);
const waitingDistances=vm.runInContext('JSON.stringify(game.enemies.map(enemy=>enemy.d))',world);
vm.runInContext('frame(50000);frame(80000);draw()',world);
assert.equal(vm.runInContext('JSON.stringify(game.enemies.map(enemy=>enemy.d))',world),waitingDistances,'等待选择期间敌人未移动');
mapTap(...openingTrial.slots[2]);
assert.ok(vm.runInContext("kingdomGateView().choosing&&kingdomGateView().preview&&kingdomGateView().movable===11",world),'误点地图不会关闭选择或消耗完整改道窗口');
tutorialButton('ford-decision-keep');
assert.ok(vm.runInContext("kingdomLiveBattle()&&game.routeGate.used&&game.routeGate.route==='north'&&game.enemies.every(enemy=>enemy.route==='north')",world),'保留原路后全部敌人继续走北桥');
assert.ok(drawTrialGateFeedback().labels.has('已保留原路'),'明确反馈保留原路');
assert.ok(vm.runInContext("!game.trialReport.turns.some(turn=>turn.wave===2)",world),'保留原路不会记为一次改道');
assert.equal(saved.get('kingdom-defense-ford-preparation-v1'),'done','选择保留原路也完成教学');
world.choiceState=choiceState;
vm.runInContext('game.fordTimingLesson=choiceState.lesson;gatePreview=choiceState.preview;game.routeGate.used=choiceState.used;fordPreparationSeen=choiceState.seen;fordDecision=openFordDecision(game)',world);
saved.delete('kingdom-defense-ford-preparation-v1');
const secondWave=measureTrialSecondWave();
assert.equal(saved.get('kingdom-defense-ford-preparation-v1'),'done','确认后记录完成教学');
assert.ok(vm.runInContext(`(()=>{
 const turn=game.trialReport.turns.find(turn=>turn.wave===2);
 return turn.from==='north'&&turn.to==='south'&&turn.retained.brute===2&&turn.redirected.goblin===11;
})()`,world),'实际战报记录两名重甲留北和十一名轻兵改南');
assert.ok(secondWave.groupHit<=6.8&&secondWave.multiKill<=8,`引导第二波确认后 ${secondWave.groupHit} 秒群伤、${secondWave.multiKill} 秒多杀`);
assert.equal(vm.runInContext('game.lives',world),10,'从首屏进场的南桥打法仍可零漏');
assert.equal(vm.runInContext('game.countdown',world),5,'第三波继续用短倒计时');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('第3波自动开战')&&drawn.includes('5 秒'),'试守倒计时明确标出下一波自动开打');
button('pause');tutorialButton('wave-mode');tutorialButton('resume');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('开始第3波')&&!drawn.includes('第3波自动开战'),'手动模式仍显示手动开波');
button('pause');tutorialButton('wave-mode');tutorialButton('resume');
vm.runInContext('last=100;frame(4100);draw()',world);
assert.ok(drawn.includes('1 秒'),'自动倒计时显示剩余秒数');
vm.runInContext('frame(5100)',world);
assert.ok(vm.runInContext("game.wave===3&&game.phase==='wave'",world),'倒计时到零自动进入第三波');
button('continue-campaign');tutorialButton('confirm-cancel');
assert.ok(vm.runInContext("game.i===FORD_TRIAL&&!overlay",world),'取消离开后保留试守');
button('continue-campaign');tutorialButton('confirm-accept');await settleAssets();
assert.ok(vm.runInContext("game.i===0&&game.wave===0&&overlay.type==='tutorial'",world),'从首屏试守返回的新玩家进入战役引导');
assert.equal(saved.get('kingdom-defense-progress-v1'),beforeTrial,'首屏试守独立于战役进度');
tutorialButton('tutorial-skip');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('点空地建塔')&&!drawn.includes('开战'),'跳过说明仍先布防');
button('start');events.keydown({key:'Enter',preventDefault(){}});
vm.runInContext('last=100;frame(20100)',world);
assert.ok(vm.runInContext("game.wave===0&&game.countdown===null",world),'未建塔时触控、键盘和等候均无法开波');
vm.runInContext("tutorialStage=undefined;openKingdomLevel(0,{tutorial:'welcome'})",world);
assert.ok(vm.runInContext("overlay.type==='welcome'&&overlay.challengeBridge==='south'&&game.countdown===null",world),'旧档完成分流教学后升级可找到末波入口');
tutorialButton('welcome-campaign');
assert.ok(vm.runInContext("!overlay&&campaignPreparationStep()==='build'&&game.countdown===null",world),'选择继续战役后恢复首关布防');
button('pause');tutorialButton('wave-mode');tutorialButton('wave-mode');tutorialButton('resume');
assert.equal(vm.runInContext('game.countdown',world),null,'切回自动开波仍等待首次布防');
mapTap(...world.fixture.levels[0].slots[4]);button('build:archer');
assert.equal(vm.runInContext('game.countdown',world),8,'建成第一座塔后开始倒计时');
vm.runInContext('last=100;frame(8100)',world);
assert.ok(vm.runInContext("game.wave===1&&game.phase==='wave'",world),'首波无需点击自动开始');
assert.equal(saved.get('kingdom-defense-tutorial-v1'),'done','建成首塔后保存首玩完成记录');
mapTap(...world.fixture.levels[0].slots[2]);button('build:barracks');
finishCurrentWave();
assert.equal(vm.runInContext('game.countdown',world),5,'战役第二波恢复 5 秒倒计时');
vm.runInContext("tutorialStage=undefined;openKingdomLevel(0,{tutorial:'welcome'})",world);
tutorialButton('welcome-campaign');
assert.ok(vm.runInContext('!overlay&&game.countdown===8',world),'已完成首玩的玩家重进时沿用原倒计时');

Object.assign(viewport,{width:812,height:375});
window.kingdomInsets=()=>({left:44,right:44,bottom:21,capsule:{left:714,right:804,top:8,bottom:40}});
vm.runInContext('resize(true)',world);
button('levels');tutorialButton('levels-trial');await settleAssets();
assert.equal(vm.runInContext('overlay.type',world),'ford-opening','试玩先选择桥和开局组合');
assert.equal(vm.runInContext('overlay.version',world),'base','首局默认从基础试守开始');
assert.equal(vm.runInContext("layout().overlayButtons.map(button=>button.id).join(',')",world),'ford-north,ford-south,levels','首局只有两座桥和返回');
tutorialButton('ford-south');
assert.equal(vm.runInContext('game.coins',world),20,'南桥开局使用初始金币支付喷火塔和兵营');
const trial=vm.runInContext("kingdomLevelConfig(FORD_TRIAL,'south')",world);
const gateTap=vm.runInContext("layout().gateMarker",world);
assert.ok(gateTap,'可点战场闸门，也可点底部按钮');
tap(gateTap.x+gateTap.w/2,gateTap.y+gateTap.h/2);
vm.runInContext('draw()',world);
assert.ok(drawn.includes('下一波预计 · 尚未改道'),'波间预览不消耗改道');
tutorialButton('ford-decision-back');button('speed');button('start');button('gate');
const frozenClock=vm.runInContext('game.clock',world);
vm.runInContext('last=100;frame(150);frame(200)',world);
assert.equal(vm.runInContext('game.clock',world),frozenClock,'决策页冻结战斗');
tutorialButton('ford-decision-back');
vm.runInContext('last=200;frame(250)',world);
assert.equal(vm.runInContext('game.speed',world),2,'返回保留先前速度');
assert.equal(vm.runInContext('game.routeGate.used',world),false,'返回不消耗改道');

function buildTrial(slot,type){mapTap(...trial.slots[slot]);button(`build:${type}`);}
function buildTrialBridge(bridge){
 for(const {slot,type} of world.fixture.fordTrial.openings[bridge])buildTrial(slot,type);
}
const combatStep='advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)';
function runTrialSteps(count){for(let i=0;i<count;i++)vm.runInContext(combatStep,world);}
function measureTrialSecondWave(){
 const original=world.reportEvent;
 let battleTime=0,hitsInAttack=0,groupHit,multiKill;
 tutorialButton('ford-decision-confirm');
 world.reportEvent=event=>{
  if(event.kind==='step-start')battleTime+=event.dt;
  if(event.kind==='fired')hitsInAttack=0;
  if(event.kind==='direct-hit'&&event.hit&&event.shot.type==='flame'&&++hitsInAttack===2)groupHit??=battleTime;
  if(event.kind==='multi-kill'&&event.towerType==='flame')multiKill??=battleTime;
  original(event);
 };
 try{finishCurrentWave();}finally{world.reportEvent=original;}
 return {groupHit,multiKill};
}
function waitForTrialGateWindow(){
 let steps=0;
 while(steps<240&&vm.runInContext('kingdomGateView().timing',world)!=='ready'){
  runTrialSteps(1);steps++;
 }
 assert.equal(vm.runInContext('kingdomGateView().timing',world),'ready','第二波在 12 秒内进入完整改道窗口');
 assert.ok(vm.runInContext("game.enemies.some(enemy=>enemy.a.sprite==='goblin')",world),'重甲过线时，后队已经出场');
}
function drawTrialGateFeedback(){
 const buttons=vm.runInContext("layout().buttons",world);
 const panel=world.drawKingdomBattlePanel,signals=[];
 world.drawKingdomBattlePanel=(ctx,x,y,w,h,disabled,important,pressed,danger,signal)=>{
  if(signal)signals.push(buttons.find(button=>button.x===x&&button.y===y)?.id);
  panel(ctx,x,y,w,h,disabled,important,pressed,danger,signal);
 };
 drawn.length=0;textStyles=new Map();
 try{
  vm.runInContext('draw()',world);
  return {signals,labels:textStyles};
 }finally{
  textStyles=null;world.drawKingdomBattlePanel=panel;
 }
}
function confirmTrialGate(previewOpen=false){
 if(!previewOpen)button('gate');
 const before=vm.runInContext('game.enemies.map(({route,d})=>positionAlongPath(game.l.paths[route],d))',world);
 tutorialButton('ford-decision-confirm');
 vm.runInContext('draw()',world);
 const after=vm.runInContext('game.enemies.map(({route,d})=>positionAlongPath(game.l.paths[route],d))',world);
 assert.deepEqual(after,before,'岔口前的敌人改道时落点不跳动');
 assert.ok(vm.runInContext('gateAnimation>0&&gatePulse>0',world),'确认后同时启动闸门逐帧转向和目标桥短暂高亮');
 assert.ok(!vm.runInContext("layout().buttons.some(({id})=>id==='gate-confirm')",world),'一次改道后确认消失');
 runTrialSteps(12);
 assert.ok(vm.runInContext('gateAnimation===0&&gatePulse>0',world),'桥面高亮在闸门转向结束时仍然可见');
 runTrialSteps(14);
 assert.equal(vm.runInContext('gatePulse',world),0,'目标桥的高亮自动退场');
}

vm.runInContext("reset('ford-trial','south')",world);
assert.equal(vm.runInContext('game.countdown',world),8,'试守默认 8 秒后自动开波');
button('speed');
vm.runInContext('last=100;frame(4100)',world);
assert.equal(vm.runInContext('game.countdown',world),4,'二倍速下仍保留真实布防时间');
vm.runInContext('frame(8100)',world);
assert.equal(vm.runInContext('game.wave',world),1,'自动首波到点立即开始');
button('speed');
confirmTrialGate();finishCurrentWave();
assert.equal(vm.runInContext('game.countdown',world),5,'自动接波留 5 秒补防');
button('pause');tutorialButton('wave-mode');tutorialButton('resume');
assert.equal(vm.runInContext('game.countdown',world),null,'可退出自动开波继续手动布防');
button('pause');tutorialButton('wave-mode');tutorialButton('resume');

vm.runInContext("reset('ford-trial')",world);
tutorialButton('ford-south');
for(const bridge of ['south','north']){
 const other=bridge==='south'?'north':'south';
 assert.equal(vm.runInContext('game.trialBridge',world),bridge);
 assert.equal(vm.runInContext('game.towers[0].type',world),bridge==='south'?'flame':'ballista','两桥从不同专精塔开局');
 assert.equal(vm.runInContext('game.coins',world),bridge==='south'?20:15);
 button('start');
 assert.equal(vm.runInContext('game.routeGate.route',world),other,'第一波主力初始走未布防的桥');
 assert.equal(vm.runInContext('kingdomGateView().guided',world),true);
 drawn.length=0;vm.runInContext('draw()',world);
 const [currentBridge,targetBridge]=bridge==='north'?['南桥','北桥']:['北桥','南桥'];
 assert.ok(drawn.includes(`${currentBridge} · 原路`)&&drawn.includes(`${targetBridge} · 引导`),'首波标明主力现在走的桥和引导目标');
 runTrialSteps(32);
 confirmTrialGate();
 assert.equal(vm.runInContext('game.routeGate.route',world),bridge,'首战亲手把主力引到布防桥');
 finishCurrentWave();
 assert.equal(vm.runInContext('game.lives',world),10,'首波及时改道可以零漏');

 buildTrialBridge(other);
 button('start');
 assert.equal(vm.runInContext('game.routeGate.route',world),'north','第二波无论哪种开局都先走北桥');
 const waiting=drawTrialGateFeedback();
 assert.ok(waiting.labels.has('预览可改 · 过线锁定'),'提示可以提前改道，过线后锁定');
 assert.deepEqual(waiting.signals,[],'等待阶段不高亮确认时机');
 button('gate');
 assert.ok(drawTrialGateFeedback().labels.has('战斗暂停 · 分流决策'),'打开决策页暂停战斗');
 assert.ok(vm.runInContext("layout().overlayButtons.some(item=>item.id==='ford-decision-confirm')",world),'普通试守可提前改道');
 tutorialButton('ford-decision-back');
 waitForTrialGateWindow();
 const ready=drawTrialGateFeedback();
 assert.deepEqual(ready.signals,['gate'],'完整分流窗口高亮预览入口');
 assert.ok(ready.labels.has('后队可改')&&ready.labels.has('点按预览'),'由实战位置开启时机提示');
 assert.equal(vm.runInContext('kingdomGateView().movable',world),11,'时机窗口包含已出场和待出场的全部轻兵');
 assert.equal(vm.runInContext('kingdomGateView().locked.north',world),2,'真实战斗中两名过线重甲仍走北桥');
 vm.runInContext(`(()=>{
  const enemy=game.enemies.find(enemy=>enemy.gateControlled);
  const before=kingdomGateView(), old=enemy.hp;
  enemy.hp=0;
  const after=kingdomGateView(),turn=fordTurnSnapshot(after);
  if(after.locked.north!==before.locked.north-1||Object.values(turn.retained).reduce((a,b)=>a+b,0)!==after.locked.north+after.locked.south)throw new Error('死亡敌人不能计入视图或留队');
  enemy.hp=old;
 })()`,world);
 button('gate');
 const confirm=drawTrialGateFeedback();
 assert.ok(confirm.labels.has('已过线：北桥 2')&&confirm.labels.has('可改道：南桥 11')&&confirm.labels.has('固定侧袭：无'),'决策页按真实状态显示三组');
 tutorialButton('ford-decision-back');
 assert.ok(!vm.runInContext('game.routeGate.used',world),'返回不消耗改道');
 button('gate');
 confirmTrialGate(true);
 const result=drawTrialGateFeedback();
 assert.deepEqual(result.signals,[],'改道后结束操作高亮');
 assert.ok(result.labels.has('已改走南桥'),'结果明确显示实际目标桥');
 assert.match(result.labels.get('11 敌改道').font,/17px/,'结果保留大字实际改道人数');
 assert.ok(vm.runInContext(`game.enemies.every(enemy=>enemy.route===(enemy.a.sprite==='brute'?'north':'south'))`,world),'重甲留北桥，轻兵改走南桥');
 finishCurrentWave();
 assert.equal(vm.runInContext('game.lives',world),10,'两种开局在正确时机改道都能零漏');

 if(bridge==='north'){
  buildTrial(2,'mage');buildTrial(6,'cannon');
 }else{
  mapTap(...trial.slots[4]);button('upgrade');
  const close=vm.runInContext('layout().closeSelection',world);
  tap(close.x+close.w/2,close.y+close.h/2);
  buildTrial(2,'cannon');
 }
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('北桥 · 主力×17')&&drawn.includes('南桥 · 侧袭×4'),'末波给两种开局相同的敌情，预告主力与固定侧袭');
 button('start');runTrialSteps(42);
 if(bridge==='south'){
  button('gate');drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(drawn.includes('可改道：南桥 17')&&drawn.includes('固定侧袭：南桥 4'),'决策页区分主力和固定侧袭');
  assert.ok(drawn.includes('已过线：无')&&drawn.includes('可改人数包含待出场主力'),'末波清单解释待出场主力');
  confirmTrialGate(true);
 }
 assert.equal(vm.runInContext('game.routeGate.route',world),bridge,'北桥打法留主力原路，南桥打法主动改道');
 assert.ok(vm.runInContext("game.enemies.some(enemy=>!enemy.gateControlled&&enemy.route==='south')",world),'已经出场的侧袭保持原桥');
 assert.ok(vm.runInContext("game.queue.some(enemy=>enemy.route==='south')",world),'待出场侧袭保持原桥');
 finishCurrentWave();
 assert.equal(vm.runInContext('overlay.type',world),'win','每种开局均能完赛');
 assert.equal(vm.runInContext('game.lives',world),10,'两种补防策略都能满命完赛');
 assert.equal(vm.runInContext('overlay.otherBridge',world),other,'战报仍可切换另一桥');
 const expectedRedirected=bridge==='north'?19:36;
 assert.equal(vm.runInContext('overlay.report.redirected',world),expectedRedirected,'只统计成功改道的可移动主力');
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(['满命守住双渡口','挑战末波','只打 1 波 · 侧袭走北桥'].every(label=>drawn.includes(label))&&!drawn.includes('详细战报'),'满命主层明确末波挑战的范围和新敌情');
 assert.equal(vm.runInContext('layout().overlayButtons.find(button=>button.primary).id',world),'ford-variant');
 tutorialButton('trial-report-details');drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(['第 2 波 · 2 名重甲留北桥','11 名轻兵改派南桥','北桥零漏','南桥零漏'].every(text=>drawn.includes(text)),'通关时突出第二波实战分流和两桥漏怪');
 const finalDecision=bridge==='north'?'主力沿原路走北桥':'17 名主力改走南桥';
 assert.ok(drawn.includes(`末波 · ${finalDecision} · 侧袭走南桥`),'基础试守按实际拨闸记录末波走向');
 assert.ok(!drawn.some(label=>label.startsWith('漏怪最多')),'两桥零漏时省去漏怪重点');
 if(bridge==='north'){
  tutorialButton('trial-report-back');
  tutorialButton('ford-variant');
  assert.ok(vm.runInContext("!overlay&&game.trialVersion==='flank'&&game.wave===0&&game.l.waves===1&&game.countdown===null",world),'从满命主层直接进入单波布防');
  drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(['开打末波','预置防线','主力 17 · 固定侧袭 4'].every(label=>drawn.includes(label)),'布防说明预置防线和新敌情');
  continue;
 }
 tutorialButton('ford-swap');
 assert.equal(vm.runInContext('game.wave',world),0,'换桥从第 1 波开始');
 assert.equal(vm.runInContext('game.towers.length+game.barracks.length',world),2,'换桥重新放置两座起始建筑');
 assert.equal(vm.runInContext('game.trialReport.redirected+game.trialReport.leaks.north+game.trialReport.leaks.south',world),0,'换桥清空上局战报');
 assert.equal(vm.runInContext('game.trialReport.peakLeak',world),null,'换桥清空漏怪最多的波次');
}
assert.equal(saved.get('kingdom-defense-progress-v1'),beforeTrial,'通关与换桥均不影响战役进度');

world.rollKingdomLoot=rollLoot;
const variantStrategies=[
 ['north',true,[[2,'cannon']]],
 ['north',false,[[2,'cannon'],[6,'archer']]],
 ['south',true,[[2,'cannon'],[6,'archer']]]
];
for(const [index,[bridge,turn,pads]] of variantStrategies.entries()){
 if(index>0)vm.runInContext(`reset('ford-trial','${bridge}','flank')`,world);
 vm.runInContext('Math.random=()=>.72',world);
 assert.ok(vm.runInContext("game.l.waves===1&&game.wave===0&&game.countdown===null&&game.coins===150&&game.towers.length===2&&game.barracks.length===1&&!game.loot.held&&!game.trialReport.turns.length",world),'单波用固定预算和两桥防线开局，无旧战报或道具');
 assert.equal(vm.runInContext('game.barracks[0].slot',world),world.fixture.fordTrial.openings[bridge].find(site=>site.type==='barracks').slot,'选择桥决定预置兵营位置');
 for(const [slot,type] of pads)buildTrial(slot,type);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('北桥 · 主力×17')&&drawn.includes('侧袭×4 · 固定'),'变体开波前区分同桥主力和固定侧袭');
 button('start');runTrialSteps(42);
 assert.equal(vm.runInContext('game.wave',world),1,'直接开始唯一一波');
 if(turn)confirmTrialGate();
 assert.equal(vm.runInContext('game.routeGate.route',world),turn?'south':'north');
 assert.ok(vm.runInContext("game.enemies.some(enemy=>!enemy.gateControlled&&enemy.route==='north')&&game.queue.some(spawn=>spawn.route==='north')",world),'已入场和待入场的固定侧袭始终走北桥');
 finishCurrentWave();
 assert.equal(vm.runInContext('game.lives',world),10,'常规资源下变体的不同打法均可零漏');
 const finalDecision=turn?'17 名主力改走南桥':'主力沿原路走北桥';
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes(`末波 · ${finalDecision} · 侧袭走北桥`),'变体结算直接展示玩家本局的末波战术结果');
  assert.ok(drawn.includes('北桥零漏 · 南桥零漏'),'零漏的两桥结果直接展示');
 tutorialButton('trial-report-details');
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes(`末波 · ${finalDecision} · 侧袭走北桥`),'侧袭换桥战报独立记录主力决策与侧袭路线');
 assert.ok(drawn.includes('战令 · 本局未使用'),'结算显示此前获得且保留的道具');
 if(!turn)tutorialButton('trial-report-back');
 tutorialButton(turn?'retry':'ford-swap');
 assert.ok(vm.runInContext("game.trialVersion==='flank'&&game.l.waves===1&&!game.loot.held&&game.wave===0&&!game.trialReport.turns.length",world),'重试和换桥均可直打末波，清空道具和拨闸记录');
}
vm.runInContext("reset('ford-trial');Math.random=()=>.5",world);
world.rollKingdomLoot=()=>{};

const armorClearsKey='kingdom-defense-ford-armor-clears-v1';
const historyKey='kingdom-defense-ford-challenge-result-v1';
const history=saved.get(historyKey);
saved.set('kingdom-defense-ford-challenge-v1','north');
saved.set(armorClearsKey,'[null,"west"]');
await vm.runInContext("openKingdomLevel(0,{tutorial:'welcome'})",world);
tutorialButton('ford-armor');await settleAssets();
button('start');
vm.runInContext('game.towers=[];game.barracks=[]',world);
finishCurrentWave();
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(['城堡失守','零漏布防 0/2','补防南桥','兵营原位 · 1 波'].every(label=>drawn.includes(label)),
 '重甲挑战失守显示漏怪路线，且无效存档不计入零漏布防');
assert.equal(saved.get(armorClearsKey),'[null,"west"]','未达成目标不改写纪录');
tutorialButton('retry');
assert.equal(vm.runInContext('game.trialBridge',world),'north','失守后主按钮仍重试本桥');
assert.ok(vm.runInContext("camera.fit&&game.countdown===null&&repairSlots.length>0&&hint==='可拨闸引主力去北桥 · 金边可补防'",world),
 '主力与侧袭挤在南桥时，补防保留全景并提示可拨主力去北桥');
for(const [bridge,redirect,offerLabel,cleared] of [
 ['north',true,'补防南桥 · 北桥兵营',['north']],
 ['south',false,'南桥兵营 · 待零漏',['north','south']]
]){
 await vm.runInContext("openKingdomLevel(0,{tutorial:'welcome'})",world);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(['重甲侧袭',offerLabel].every(label=>drawn.includes(label)),'回访先预告重甲，再提示待零漏布防');
 assert.equal(vm.runInContext('layout().overlayButtons.find(button=>button.primary).id',world),'ford-armor','首页优先展示未完成的挑战');
 tutorialButton('ford-armor');await settleAssets();
 assert.ok(vm.runInContext("game.trialVersion==='armor'&&game.l.waves===1&&game.coins===150&&game.countdown===null",world),'重甲侧袭从首页直接进入普通预算的单波布防');
 assert.equal(vm.runInContext('game.trialBridge',world),bridge,'回访进入推荐桥的兵营布防');
 assert.equal(vm.runInContext('game.repairAttempt?.route??null',world),redirect?'south':null,
  '只在同一兵营布防下恢复重甲侧袭的漏怪基准');
 if(redirect){
  mapTap(...trial.slots[1]);button('upgrade');
  const close=vm.runInContext('layout().closeSelection',world);
  tap(close.x+close.w/2,close.y+close.h/2);
  buildTrial(2,'archer');
 }else{
  button('start');finishCurrentWave();
  assert.ok(vm.runInContext("overlay.type==='win'&&overlay.repair?.route==='south'&&!overlay.retryComparison",world),'首局漏怪可进入补防');
  const before=vm.runInContext('overlay.repair.totalLeaks',world);
  tutorialButton('retry');
  button('start');finishCurrentWave();
  drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(drawn.includes(`补防前后 · 总漏 ${before} → ${before}`),'原防线重试时如实显示漏怪数持平');
  tutorialButton('retry');
  assert.ok(vm.runInContext('repairSlots.includes(2)',world),'南桥补防标出可放火炮的地基');
  buildTrial(2,'cannon');
 }
 button('start');runTrialSteps(42);
 if(redirect)confirmTrialGate();
 assert.equal(vm.runInContext('game.routeGate.route',world),redirect?'north':'south','可以拨主力走北桥或留南桥接敌');
 assert.equal(vm.runInContext(`game.enemies.filter(enemy=>enemy.a.sprite==='brute'&&!enemy.gateControlled&&enemy.route==='south'&&
  enemy.a.damageReductionByAttribute.piercing===0.25).length+game.queue.filter(spawn=>spawn.id==='brute'&&spawn.route==='south').length`,world),
  2,'两个重甲固定走南桥，拨闸前后不变');
 finishCurrentWave();
 assert.equal(vm.runInContext('game.lives',world),10,'南桥火炮与北桥弩炮两种布防均可零漏');
 assert.equal(vm.runInContext('layout().overlayButtons.find(button=>button.primary).id',world),redirect?'ford-swap':'continue-campaign',
  '完成第一侧优先换桥，完成双布防优先继续战役');
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(['守住重甲侧袭','北桥零漏 · 南桥零漏',redirect?'零漏布防 1/2':'两种布防均零漏']
  .every(label=>drawn.includes(label)),'结算显示路线战果和累计零漏布防进度');
 if(redirect){
  assert.equal(vm.runInContext('overlay.armorCelebration',world),null,'第一侧零漏只更新进度');
  const before=vm.runInContext('game.repairAttempt.totalLeaks',world);
  assert.ok(drawn.includes(`补防前后 · 总漏 ${before} → 0`),'冷启动后的补防也能对照上一次漏怪结果');
 }
 else{
  assert.equal(vm.runInContext('overlay.armorCelebration.bridge',world),'south','第二侧零漏触发对应桥的庆祝');
  vm.runInContext('last=1000;frame(1050)',world);
  assert.ok(vm.runInContext('overlay.armorCelebration.elapsed>0&&kingdomResultAnimating()',world),'结算动画接入帧调度');
  const before=vm.runInContext('game.repairAttempt.totalLeaks',world);
  assert.ok(drawn.includes(`补防前后 · 总漏 ${before} → 0`),'补防后结算显示前后总漏怪数');
  assert.ok(!drawn.some(label=>label.startsWith('末波 · 主力')),'对比使用原有摘要行');
  tutorialButton('trial-report-details');
  assert.equal(vm.runInContext('overlay.armorCelebration',world),null,'庆祝期间可以打开战报并关闭特效');
  drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(drawn.includes('末波 · 主力沿原路走南桥 · 侧袭走南桥'),'详细战报仍可读本轮主力和侧袭路线');
  assert.ok(!drawn.some(label=>String(label).startsWith('全局 ·')),'单波零漏的详细战报只展示一次两桥漏怪数');
  tutorialButton('trial-report-back');
  drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(['继续战役','绿谷边境','改守北桥'].every(label=>drawn.includes(label)),'完成结算写明战役目的地并保留换桥');
  const campaignSave=saved.get('kingdom-defense-progress-v1');
  tutorialButton('continue-campaign');await settleAssets();
  assert.ok(vm.runInContext("game.i===0&&!overlay",world),'结算可直接回到原战役');
  assert.equal(saved.get('kingdom-defense-progress-v1'),campaignSave,'完成双布防不改变战役进度');
 }
 assert.deepEqual(JSON.parse(saved.get(armorClearsKey)),cleared,'分别保存实际达成零漏的桥');
 assert.equal(saved.get('kingdom-defense-ford-challenge-v1'),'north','重甲侧袭的换桥不改变普通末波的默认桥');
 assert.equal(saved.get(historyKey),history,'新挑战结果不覆盖原末波战果');
}
await vm.runInContext("openKingdomLevel(0,{tutorial:'welcome'})",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('两种布防均零漏'),'已达成的目标在冷启动后继续显示');
assert.equal(vm.runInContext('layout().overlayButtons.find(button=>button.primary).id',world),'welcome-challenge','达成后恢复常规首页优先级');
for(const reduce of [false,true]){
 if(reduce)saved.set(armorClearsKey,'["north"]');
 reducedMotion.matches=reduce;
 vm.runInContext("reset('ford-trial','south','armor')",world);
 buildTrial(2,'cannon');button('start');finishCurrentWave();
 assert.equal(vm.runInContext('overlay.armorClears',world),2);
 assert.equal(vm.runInContext('overlay.armorCelebration',world),null,reduce?'减少动态效果时显示静态勾章':'重复零漏不再播放首次庆祝');
}
reducedMotion.matches=false;

for(const timing of ['early','late','none']){
 vm.runInContext("reset('ford-trial','south')",world);
 button('start');confirmTrialGate();finishCurrentWave();
 buildTrialBridge('north');
 button('start');
 if(timing==='early')confirmTrialGate();
 if(timing==='late'){
  waitForTrialGateWindow();
  assert.equal(vm.runInContext('kingdomGateView().movable',world),11,'开始观察仍有十一名轻兵可以改道');
  for(let i=0;i<160&&vm.runInContext('kingdomGateView().movable',world)>2;i++)runTrialSteps(1);
  assert.equal(vm.runInContext('kingdomGateView().timing',world),'late','后队有敌人越过岔口时显示部分错过');
  const remaining=vm.runInContext('kingdomGateView().movable',world);
  const locked=vm.runInContext('kingdomGateView().locked.north',world);
  assert.ok(remaining>0&&remaining<11&&locked>2,'轻兵过线后，改道人数减少且锁定人数增加');
  assert.equal(remaining+locked,vm.runInContext('game.queue.length+game.enemies.length',world),'两牌人数和仍在波次中的主力一致');
  button('gate');
  const late=drawTrialGateFeedback();
  assert.ok(late.labels.has(`已过线：北桥 ${locked}`)&&late.labels.has(`可改道：南桥 ${remaining}`),'决策页显示实际人数');
  confirmTrialGate(true);
  assert.equal(vm.runInContext('gateResult.count',world),remaining,'实际改道数量与确认时的预览相同');
  assert.ok(drawTrialGateFeedback().labels.has(`${remaining} 敌改道`),'晚拨的结果使用实际改道人数');
 }
 if(timing==='none'){
  waitForTrialGateWindow();
  for(let i=0;i<160&&vm.runInContext('defenseGateAvailable(game)',world);i++)runTrialSteps(1);
  assert.equal(vm.runInContext('defenseGateAvailable(game)',world),false,'全部主力过线后窗口关闭');
  assert.ok(vm.runInContext("!gatePreview&&!gateResult&&game.routeGate.route==='north'",world),'窗口关闭后不会误拨');
  assert.deepEqual(drawTrialGateFeedback().signals,[],'窗口关闭后卸下时机高亮');
 }
 finishCurrentWave();
 assert.ok(vm.runInContext('game.lives>0&&game.lives<10',world),`${timing} 比准时改道多漏怪，仍可以继续第三波`);
 console.log(`试守第二波 ${timing} · 剩余 ${vm.runInContext('game.lives',world)} 命`);
}

// Recreate presentation state, but use an independent copy of one battle state for every choice.
const timingComparison=[];
let secondWaveBaseline,baselineBeforeComparisons,presentationBaseline,waveStartBaseline;
for(const speed of [1,2])for(const timing of ['early','ready','late','none']){
 vm.runInContext("reset('ford-trial','south');Math.random=()=>.5",world);
 button('start');confirmTrialGate();finishCurrentWave();buildTrialBridge('north');
 const presentation=vm.runInContext(`JSON.stringify({camera,selected,settingRally,buildPreview,detailedBuilding,
  hint,overlay,scoutedRoute,gatePreview,gateAnimation,gatePulse,gateResult,fordDecision,repairSlots,waveLeaks,
  effects,lootAnimations,lastWaveReward,pointer})`,world);
 if(presentationBaseline===undefined)presentationBaseline=presentation;
 else assert.equal(presentation,presentationBaseline,'重建的波前画布和操作状态一致');
 if(!secondWaveBaseline){
  secondWaveBaseline=structuredClone(vm.runInContext('game',world));
  baselineBeforeComparisons=structuredClone(secondWaveBaseline);
 }
 world.copiedFordState=structuredClone(secondWaveBaseline);
 vm.runInContext('game=copiedFordState',world);
 assert.notEqual(world.copiedFordState,secondWaveBaseline,'每组使用独立的波前战斗状态');
 assert.notEqual(world.copiedFordState.loot,secondWaveBaseline.loot,'掉落状态不会在各组间共享');
 assert.notEqual(world.copiedFordState.barracks[0].soldiers,secondWaveBaseline.barracks[0].soldiers,'士兵状态不会在各组间共享');
 const opening=vm.runInContext("JSON.stringify({wave:game.wave,phase:game.phase,coins:game.coins,lives:game.lives,loot:game.loot,treasure:game.treasure,countdown:game.countdown,routeGate:game.routeGate,towers:game.towers,barracks:game.barracks.map(({slot,type,level,rally,soldiers})=>({slot,type,level,rally,soldiers})),queue:game.queue,enemies:game.enemies,shots:game.shots,nextWave:game.levelConfig.waves[game.wave]})",world);
 if(speed===2)button('speed');
 button('start');
 const waveStart=vm.runInContext(`JSON.stringify({waveLeaks,gatePreview,gateAnimation,gatePulse,gateResult,fordDecision,
  crossing:fordCrossings&&{counts:fordCrossings.counts,frontCount:fordCrossings.frontCount},
  lesson:game.fordTimingLesson,queue:game.queue,routeGate:game.routeGate})`,world);
 if(waveStartBaseline===undefined)waveStartBaseline=waveStart;
 else assert.equal(waveStart,waveStartBaseline,'开波后分流计数、队列和教学状态一致');
 let battleTime=0,kills=0;
 const original=world.reportEvent;
 world.reportEvent=event=>{if(event.kind==='step-start')battleTime+=event.dt;if((event.kind==='hit'||event.kind==='soldier-hit')&&event.hit?.kind==='enemy-defeated')kills++;original(event);};
 const step=()=>vm.runInContext(`advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,world);
 try{
  if(timing==='ready'||timing==='late'){
   for(let i=0;i<500&&vm.runInContext("kingdomGateView().timing!=='ready'",world);i++)step();
   assert.equal(vm.runInContext('kingdomGateView().timing',world),'ready');
  }
  if(timing==='late'){
   for(let i=0;i<500&&vm.runInContext("kingdomGateView().timing!=='late'",world);i++)step();
   assert.equal(vm.runInContext('kingdomGateView().timing',world),'late');
  }
  let snapshot=null,components=null,redirected=0;
  if(timing!=='none'){
   button('gate');
   snapshot=JSON.parse(vm.runInContext('JSON.stringify(fordDecision.snapshot)',world));
   components=JSON.parse(vm.runInContext(`JSON.stringify({
    queued:game.queue.filter(spawn=>spawn.route===undefined).length,
    active:game.enemies.filter(enemy=>enemy.gateControlled&&!enemy.remove&&!enemy.removed&&(enemy.hp===undefined||enemy.hp>0)&&enemyBeforeDefenseFork(enemy,game.routeGate)).length
   })`,world));
   assert.equal(components.queued+components.active,snapshot.movable,'可改人数区分在场和待出场主力');
   tutorialButton('ford-decision-confirm');
   redirected=vm.runInContext('gateResult.count',world);
   assert.equal(redirected,snapshot.movable,'确认数量来自真实决策状态');
   assert.equal(vm.runInContext('game.routeGate.route',world),snapshot.next);
   assert.ok(vm.runInContext('game.enemies.filter(enemy=>enemy.gateControlled&&enemyBeforeDefenseFork(enemy,game.routeGate)).every(enemy=>enemy.route===game.routeGate.route)',world),'岔口前主力实际改走目标桥');
  }
  const decisionTime=battleTime;
  for(let i=0;i<20000&&vm.runInContext("game.phase==='wave'&&!game.done",world);i++)step();
  assert.notEqual(vm.runInContext('game.phase',world),'wave','第二波完成结算');
  timingComparison.push({speed,timing,opening,snapshot,components,redirected,decisionTime,kills,lives:vm.runInContext('game.lives',world),leaks:JSON.parse(vm.runInContext('JSON.stringify(waveLeaks)',world))});
 }finally{world.reportEvent=original;}
}
assert.deepEqual(secondWaveBaseline,baselineBeforeComparisons,'各组战斗不会修改用于复制的波前状态');
for(const timing of ['early','ready','late','none']){
 const [one,two]=timingComparison.filter(result=>result.timing===timing);
 assert.equal(one.opening,two.opening,'两种速度使用相同波前布防与资源');
 assert.deepEqual({...one,speed:0},{...two,speed:0},`${timing} 使用相同模拟状态时战果一致`);
}
assert.equal(new Set(timingComparison.map(result=>result.opening)).size,1,'四种时机共用相同波前布防、资源、掉落与敌情');
assert.equal(timingComparison[0].snapshot.locked.north,0,'提前时前队尚未过线');
assert.equal(timingComparison[1].snapshot.locked.north,2,'准时选择时两名重甲已过线');
assert.ok(timingComparison[2].snapshot.locked.north>2&&timingComparison[2].snapshot.movable>0,'晚拨时轻兵已有过线且仍有可改主力');
console.log('双渡口第二波触控对照 '+JSON.stringify(timingComparison));

// Replay the same two waves, then inspect and reroute the third wave at both speeds.
const flankComparison=[];
for(const speed of [1,2]){
 vm.runInContext("reset('ford-trial','south');Math.random=()=>.5",world);
 button('start');confirmTrialGate();finishCurrentWave();buildTrialBridge('north');
 button('start');waitForTrialGateWindow();confirmTrialGate();finishCurrentWave();
 const opening=vm.runInContext("JSON.stringify({coins:game.coins,lives:game.lives,loot:game.loot,towers:game.towers.map(({slot,type,level})=>({slot,type,level})),barracks:game.barracks.map(({slot,level,rally})=>({slot,level,rally}))})",world);
 if(speed===2)button('speed');
 button('start');
 for(let i=0;i<42;i++)vm.runInContext(`advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,world);
 const routes=()=>JSON.parse(vm.runInContext("JSON.stringify({active:game.enemies.filter(enemy=>!enemy.gateControlled).map(enemy=>enemy.route),queued:game.queue.filter(spawn=>spawn.route!==undefined).map(spawn=>spawn.route)})",world));
 const before=routes();
 assert.ok(before.active.length&&before.queued.length,'侧袭已有出场且仍有待出场单位');
 assert.ok([...before.active,...before.queued].every(route=>route==='south'),'侧袭按配置固定走南桥');
 button('gate');
 const snapshot=JSON.parse(vm.runInContext('JSON.stringify(fordDecision.snapshot)',world));
 assert.equal(snapshot.fixed.south,before.active.length+before.queued.length,'预览按实际在场和待出场统计侧袭');
 assert.deepEqual(routes(),before,'打开预览不改变固定侧袭');
 tutorialButton('ford-decision-back');
 assert.deepEqual(routes(),before,'返回观察不改变固定侧袭');
 assert.equal(vm.runInContext('game.routeGate.used',world),false,'返回不消耗改道');
 button('gate');tutorialButton('ford-decision-confirm');
 assert.deepEqual(routes(),before,'确认改道后固定侧袭仍走原桥');
 assert.equal(vm.runInContext('game.routeGate.route',world),snapshot.next);
 assert.equal(vm.runInContext('gateResult.count',world),snapshot.movable);
 assert.ok(vm.runInContext('game.enemies.filter(enemy=>enemy.gateControlled&&enemyBeforeDefenseFork(enemy,game.routeGate)).every(enemy=>enemy.route===game.routeGate.route)',world),'岔口前主力走改道目标桥');
 const redirected=vm.runInContext('gateResult.count',world);
 let kills=0;
 const original=world.reportEvent;
 world.reportEvent=event=>{if((event.kind==='hit'||event.kind==='soldier-hit')&&event.hit?.kind==='enemy-defeated')kills++;original(event);};
 try{
  for(let i=0;i<20000&&vm.runInContext("game.phase==='wave'&&!game.done",world);i++){
   vm.runInContext(`advanceDefenseGame(game,${.05/speed},{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,world);
   assert.ok(routes().active.every(route=>route==='south'),'后续出场侧袭仍走原桥');
  }
 }finally{world.reportEvent=original;}
 assert.notEqual(vm.runInContext('game.phase',world),'wave','第三波结束');
 flankComparison.push({speed,opening,before,snapshot,redirected,kills,lives:vm.runInContext('game.lives',world),leaks:JSON.parse(vm.runInContext('JSON.stringify(waveLeaks)',world))});
}
assert.deepEqual({...flankComparison[0],speed:0},{...flankComparison[1],speed:0},'两种速度下同模拟状态的侧袭与改道一致');
console.log('双渡口第三波固定侧袭触控对照 '+JSON.stringify(flankComparison));

// In an undefended run, allow the first group to pass the fork to check split reports.
vm.runInContext("reset('ford-trial','south');game.towers=[];game.barracks=[]",world);
button('start');runTrialSteps(162);
assert.ok(vm.runInContext("game.enemies.some(e=>e.d>=game.routeGate.forkDistance)&&game.enemies.some(e=>e.d<game.routeGate.forkDistance)",world),'同屏存在已过和未过岔口的敌人');
button('gate');tutorialButton('ford-decision-confirm');
assert.ok(vm.runInContext("game.enemies.every(e=>e.route===(e.d>=game.routeGate.forkDistance?'north':'south'))",world),'过岔口的敌人不会换桥');
finishCurrentWave();
assert.ok(vm.runInContext("game.phase==='build'&&waveLeaks.north>0&&waveLeaks.south>0",world),'改道后按实际经过的桥统计漏怪');
const firstLeaks=vm.runInContext('({...waveLeaks})',world);
button('repair-route:south');
assert.equal(vm.runInContext('scoutedRoute',world),'south','漏怪可回到南桥补防');
assert.ok(vm.runInContext('repairSlots.length>0',world),'标出可覆盖南桥的地基');
assert.ok(vm.runInContext('layout().buttons.filter(button=>button.route).length===2',world),'波后同时显示两桥结果');
for(let i=0;i<2;i++){button('start');finishCurrentWave();if(vm.runInContext('game.done',world))break;}
assert.equal(vm.runInContext('overlay.type',world),'lose','持续空防触发试玩失败');
const finalReport=vm.runInContext('overlay.report',world);
assert.ok(finalReport.leaks.north>firstLeaks.north,'失败结算合计本局多波漏怪');
assert.equal(finalReport.leaks.south,firstLeaks.south,'下一波仍保留前一波南桥漏怪');
tutorialButton('trial-report-details');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(`北桥漏 ${finalReport.leaks.north}`)&&drawn.includes(`南桥漏 ${finalReport.leaks.south}`),'失败结算也会显示两桥漏怪');
const lastNorth=finalReport.leaks.north-firstLeaks.north;
const peakCount=Math.max(firstLeaks.north,firstLeaks.south,lastNorth);
assert.equal(finalReport.peakLeak.count,peakCount,'比较首波和失守波次中的实际漏怪');
assert.equal(finalReport.peakLeak.wave,lastNorth>Math.max(firstLeaks.north,firstLeaks.south)?2:1,'并列时保留较早达到此漏怪数的波次');
const peakBridge=finalReport.peakLeak.route==='north'?'北桥':'南桥';
assert.ok(drawn.includes(`漏怪最多 · 第 ${finalReport.peakLeak.wave} 波${peakBridge}漏 ${peakCount}`),'标出漏怪最多的波次和桥');
tutorialButton('trial-report-back');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(`第 ${finalReport.peakLeak.wave} 波${peakBridge}漏 ${peakCount}`)&&drawn.includes('同桥再试')&&drawn.includes('只打 1 波 · 侧袭走北桥'),'失守主层给真实漏怪与同桥重试，可另选末波挑战');
tutorialButton('retry');
assert.equal(vm.runInContext('game.trialBridge',world),'south','同桥重试沿用原开局');
assert.equal(vm.runInContext('game.wave',world),0);
assert.equal(vm.runInContext('game.coins',world),20,'重试使用原开局金币');
console.log('双渡口三波试玩通过改道时机、累计战报、固定侧袭、换桥重玩和失败重试');

Object.assign(viewport,{width:923,height:412});
window.kingdomInsets=()=>({left:24,right:24,bottom:18});
const specialistPlans=[
 {level:3,name:'南桥合围',route:'south',focusSlot:4,upgrades:[2,3],build:[[3,'barracks'],[4,'flame'],[1,'cannon'],[2,'ballista'],[6,'archer'],[0,'mage'],[5,'flame'],[7,'mage']]},
 {level:3,name:'北桥贯穿',route:'north',focusSlot:1,upgrades:[2,3],build:[[1,'ballista'],[0,'barracks'],[2,'cannon'],[4,'flame'],[6,'archer'],[3,'mage'],[7,'archer']]},
 {level:4,name:'远程分路',focusSlot:4,upgrades:[2,3],build:[[5,'barracks'],[6,'cannon'],[4,'ballista'],[0,'cannon'],[9,'archer'],[2,'barracks'],[8,'ballista'],[7,'barracks'],[3,'flame'],[1,'mage']]},
 {level:4,name:'南路扇形封锁',focusSlot:3,upgrades:[3,4],build:[[5,'barracks'],[6,'cannon'],[4,'barracks'],[0,'cannon'],[2,'barracks'],[3,'flame'],[8,'cannon'],[7,'flame'],[9,'archer'],[1,'mage']]}
];
for(const plan of specialistPlans){
 const level=world.fixture.levels[plan.level];
 vm.runInContext(`resize(true);reset(${plan.level});camera.fit=true;configureCamera()`,world);
 vm.runInContext('game.blueprints=Object.keys(content.towers)',world); // 原战术覆盖测试使用既定塔池。
 let purchased=0;
 for(let wave=0;wave<level.waves.length;wave++){
  if(vm.runInContext("overlay?.type==='treasure'",world)){
   const index=vm.runInContext("overlay.options.findIndex(item=>item.id==='coins')",world);
   tutorialButton(`treasure:${index}`);
  }
  if(vm.runInContext("overlay?.type==='blueprint'",world))finishBlueprint();
  if(plan.upgrades.includes(wave)){
   mapTap(...level.slots[plan.focusSlot]);button('upgrade');
   const close=vm.runInContext('layout().closeSelection',world);
   tap(close.x+close.w/2,close.y+close.h/2);
  }
  while(purchased<plan.build.length){
   const [slot,type]=plan.build[purchased],spec=type==='barracks'?world.fixture.barracks:world.fixture.towers[type];
   if(vm.runInContext('game.coins',world)<spec.cost)break;
   mapTap(...level.slots[slot]);
   if(wave===0&&(type==='ballista'||type==='flame')){
    drawn.length=0;button(`build:${type}`,450);vm.runInContext('draw()',world);
    assert.ok(drawn.some(label=>label.startsWith(type==='ballista'?'穿刺 34 · 贯穿':'火焰 8/跳')),'长按展示专精塔的攻击信息');
   }
   button(`build:${type}`);
   assert.ok(vm.runInContext(`game.${type==='barracks'?'barracks':'towers'}.some(building=>building.slot===${slot})`,world),'画布点击完成指定地基的建造');
   purchased++;
  }
  button('start');
  if(plan.route&&vm.runInContext('game.routeGate.route',world)!==plan.route){button('gate');button('gate-confirm');}
  finishCurrentWave();
 }
 assert.equal(vm.runInContext('overlay.type',world),'win',`${plan.name} 通过触控通关`);
 assert.equal(vm.runInContext(`game.towers.find(tower=>tower.slot===${plan.focusSlot}).level`,world),2,'使用正式金币升至三级');
 console.log(`${level.name} / ${plan.name}触控通关：剩余 ${vm.runInContext('game.lives',world)} 点生命`);
}

const fordSlots=world.fixture.levels[3].slots;
vm.runInContext("reset(3);buildTower(game,4,'flame',content.towers);buildTower(game,2,'archer',content.towers);game.wave=4;waveLeaks={north:1,south:1}",world);
const repairCountdown=vm.runInContext('game.countdown',world);
const repairCoins=vm.runInContext('game.coins',world);
button('repair-route:south');
assert.ok(vm.runInContext("scoutedRoute==='south'&&repairSlots.includes(5)",world),'正式双渡口的波后战报标出南桥地基');
mapTap(...fordSlots[5]);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('长按塔卡看南桥覆盖'),'建造菜单明确当前补防桥');
button('build:flame',450);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('射程够不到南桥 · 可换地基'),'短射程塔在当前地基够不到南桥');
button('build:cannon',450);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('射程覆盖南桥 · 见亮线'),'同一地基的火炮可以覆盖部分南桥路段');
assert.equal(vm.runInContext('game.coins',world),repairCoins,'长按预览不扣金币');
const fordRepairMenuClose=vm.runInContext('layout().closeSelection',world);
tap(fordRepairMenuClose.x+fordRepairMenuClose.w/2,fordRepairMenuClose.y+fordRepairMenuClose.h/2);
button('repair-route:north');
mapTap(...fordSlots[0]);button('build:cannon',450);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('射程覆盖北桥 · 见亮线'),'改选北桥战报后射程预览更新目标');
assert.equal(vm.runInContext('game.countdown',world),repairCountdown,'补防定位和射程预览沿用原倒计时');
vm.runInContext("performHud('start')",world);
assert.ok(vm.runInContext("game.wave===5&&!repairSlots.length&&scoutedRoute===null",world),'开波清除上一波的补防标记');
vm.runInContext("reset(3);game.wave=2",world);
mapTap(...fordSlots[2]);button('build:ballista');
mapTap(...fordSlots[2]);drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('重甲 7→5 次首目标命中'),'两路覆盖均支持时，弩炮门槛按首目标的实际破甲伤害计算');
button('tower-details');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.some(label=>label.includes('后续 45%')&&label.includes('破甲 65%')));
const royalSlots=world.fixture.levels[4].slots;
vm.runInContext("reset(4);game.blueprints=Object.keys(content.towers);game.wave=4;waveLeaks={north:2,south:1};lastWaveReward={base:63,bonus:0}",world);
const royalRepairCoins=vm.runInContext('game.coins',world);
button('repair-route:north');
assert.ok(vm.runInContext("repairSlots.includes(8)&&!repairSlots.includes(7)&&!camera.fit",world),
 '王城北路优先标出分路地基，排除只覆盖合流段的地基');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('已标记地块'),'波后卡片反馈已定位补防');
mapTap(...royalSlots[8]);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('北路 7 敌 · 重甲 3')&&drawn.includes('可覆盖 · 长按预览'),'北路建造菜单直接显示下一波敌情和勾选含义');
assert.ok(control('build:ballista').coversRepair&&!control('build:barracks').coversRepair,'预先标出覆盖该路的塔');
button('build:ballista',450);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('射程覆盖北路 · 见亮线'),'王城复用桥路射程预览，并使用北路名称');
assert.equal(vm.runInContext('game.coins',world),royalRepairCoins,'预览不花费补给');
const royalRepairClose=vm.runInContext('layout().closeSelection',world);
tap(royalRepairClose.x+royalRepairClose.w/2,royalRepairClose.y+royalRepairClose.h/2);
button('repair-route:south');
assert.ok(vm.runInContext("scoutedRoute==='south'&&repairSlots.includes(0)&&!repairSlots.includes(8)",world),
 '点击另一侧漏怪卡片后只标记南路候选地基');
mapTap(...royalSlots[0]);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('南路 22 敌 · 重甲 2'),'换路时标题随实际下一波敌情更新');
button('build:cannon',450);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('射程覆盖南路 · 见亮线'),'南路候选和预览随补防选择更新');
vm.runInContext("performHud('start')",world);
assert.ok(vm.runInContext("game.wave===5&&!repairSlots.length&&scoutedRoute===null",world),'王城开波清除上次补防');
vm.runInContext(`reset(4);game.blueprints=Object.keys(content.towers);game.wave=4;waveLeaks={south:1};game.coins=500;
 for(const slot of [0,3,6])buildTower(game,slot,'archer',content.towers);
 game.coins=95;
`,world);
button('repair-route:south');
assert.ok(vm.runInContext('repairSlots.includes(9)',world));
mapTap(...royalSlots[9]);
assert.ok(control('build:cannon').coversRepair,'预算够且射程覆盖时显示勾选');
assert.ok(!control('build:flame').disabled&&!control('build:flame').coversRepair,'买得起但够不到目标路时省略勾选');
assert.ok(control('build:ballista').disabled&&!control('build:ballista').coversRepair,'射程够但买不起时保留禁用状态');
button('build:flame',450);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('射程够不到南路 · 可换地基'),'未勾选的塔仍可长按检查实际覆盖');
vm.runInContext("reset(4);game.wave=4;waveLeaks={north:2};buildTower(game,4,'archer',content.towers);game.coins=49",world);
button('repair-route:north');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('暂无可用补防')&&vm.runInContext("scoutedRoute==='north'&&!repairSlots.length",world),
 '余额只差一金时可定位漏怪，但不标出买不起的塔或地基');
vm.runInContext('game.coins=50',world);
button('repair-route:north');
assert.deepEqual([...vm.runInContext('repairSlots',world)],[4],'只够升塔时绕过仍有空位的地基');
mapTap(...royalSlots[4]);
assert.ok(!control('upgrade').disabled,'备选升级可按精确价格买下');
const royalBudgetClose=vm.runInContext('layout().closeSelection',world);
tap(royalBudgetClose.x+royalBudgetClose.w/2,royalBudgetClose.y+royalBudgetClose.h/2);
vm.runInContext('game.coins=60',world);
button('repair-route:north');
assert.deepEqual([...vm.runInContext('repairSlots',world)],[8,4],'60 金币时同时标出可建箭塔的空地和可扩到北路的旧塔');
const repairGlyph=world.drawKingdomGlyph,repairArrows=[];
world.drawKingdomGlyph=(ctx,id,x,y,size,color)=>{
 if(id==='upgrade')repairArrows.push([x,y]);
 repairGlyph(ctx,id,x,y,size,color);
};
vm.runInContext('draw()',world);
world.drawKingdomGlyph=repairGlyph;
assert.equal(repairArrows.length,1,'有建有升时地图上只为升级候选画箭头');
mapTap(...royalSlots[4]);
assert.ok(control('upgrade')?.price===50&&!control('upgrade').disabled,'同一镜头可直接查看已有塔的升塔价');
assert.equal(control('repair-site:8').choice.price,60);
assert.equal(control('repair-site:4').choice.price,50);
assert.equal(control('repair-site:4').choice.active,true);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(['60起','最多余 0','余 10'].every(label=>drawn.includes(label)),'预算对照区分建造起价和升级准确余额');
button('repair-site:8');
assert.ok(control('repair-site:8').choice.active&&vm.runInContext('selected===8&&game.coins===60&&game.towers.length===1',world),'切换到新建免费');
button('build:cannon',450);
assert.equal(control('repair-site:8').choice.previewPrice,undefined,'预览买不起的塔保留可负担方案的起价');
button('build:archer',450);
assert.ok(vm.runInContext("buildPreview?.type==='archer'",world),'新建菜单可长按预览而不扣费');
assert.equal(control('repair-site:8').choice.previewPrice,60,'长按可购买的塔后使用实际价格');
button('repair-site:4');
assert.ok(control('repair-site:4').choice.active&&vm.runInContext('selected===4&&!buildPreview&&game.coins===60&&game.towers[0].level===0',world),'切换到升塔清除旧预览且不升级');
button('repair-site:8');
assert.ok(!control('build:archer').disabled&&control('build:cannon').disabled);
button('build:archer');
assert.ok(vm.runInContext("game.coins===0&&!repairSlots.length&&scoutedRoute==='north'",world),'新建后立即撤下超预算的金边');
assert.ok(!control('repair-site:4')&&!control('repair-site:8'),'成交后同时撤下失效的对照按钮');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('已补防')&&control('repair-route:north').route.repaired,'花完金币后战报仍确认北路补防');
button('start');
assert.equal(vm.runInContext('game.laneRepairBaselines[0].before',world),2,'开波时保留已建且覆盖北路的塔对应的基准');
vm.runInContext("game.queue=[];game.enemies=[]",world);runTrialSteps(1);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('北路漏 2 → 0')&&drawn.includes('第 5 波零漏'),'清波后北路零漏仍显示对照卡');
assert.ok(control('ford-status:north')&&!control('repair-route:north'),'零漏后的对照为只读');
button('start');
assert.equal(vm.runInContext('game.laneRepairBaselines.length',world),0,'下一波不沿用更早的补防对照');
vm.runInContext("reset(4);game.wave=4;waveLeaks={north:2,south:1};buildTower(game,4,'archer',content.towers);game.coins=110",world);
button('repair-route:north');mapTap(...royalSlots[8]);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(['60起','最多余 50','余 60'].every(label=>drawn.includes(label)));
button('build:cannon',450);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('余 20')&&drawn.includes('余 60')&&!drawn.includes('最多余 50'),'长按火炮按 90 金币预估，升塔仍按 50 金币预估');
assert.ok(drawn.includes('南路差 40'),'北路火炮支出后，余款距南路最低补防价差 40');
assert.equal(vm.runInContext('game.coins',world),110,'预估金额不影响当前余额');
button('repair-site:4');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('南路可补')&&drawn.includes('0.55 → 0.48 秒/击'),'达到南路最低预算时，同时保留升塔收益');
vm.runInContext('game.coins=109',world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('南路差 1'),'刚好差一金时不显示可补');
vm.runInContext('game.coins=110',world);
button('upgrade');
assert.equal(vm.runInContext('game.coins',world),60,'实际升级后留下预览所示的 60 金币');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(control('repair-route:south')?.route.followUp===60&&drawn.includes('补防 60 金 ›'),'升塔菜单仍打开时直接显示南路下一笔补防');
button('repair-route:south');
assert.ok(vm.runInContext("scoutedRoute==='south'&&selected===0&&game.coins===60&&game.towers.length===1",world),'点路线卡只打开最低价地基');
assert.ok(control('build:archer').coversRepair);
button('build:archer');
assert.ok(vm.runInContext('game.coins===0&&!kingdomLaneFollowUp()',world),'两路都花钱补防后清除接续提示');
assert.ok(['north','south'].every(route=>control(`repair-route:${route}`).route.repaired),'开波前确认双路均已补防');
button('start');
assert.deepEqual(Array.from(vm.runInContext('game.laneRepairBaselines.map(entry=>entry.route)',world)),['north','south']);
assert.ok(vm.runInContext('kingdomRepairedRoutes().size===0',world),'开战后清除本轮布防状态');
vm.runInContext("reset(4);game.wave=4;waveLeaks={north:2,south:1};buildTower(game,4,'archer',content.towers);game.coins=110",world);
button('repair-route:north');mapTap(...royalSlots[4]);button('upgrade');
button('repair-route:south');button('build:archer');
mapTap(...royalSlots[0]);button('remove');tutorialButton('confirm-cancel');
assert.ok(['north','south'].every(route=>control(`repair-route:${route}`)?.route.repaired),'取消拆除保留两路补防状态');
button('remove');tutorialButton('confirm-accept');
assert.ok(control('repair-route:north')?.route.repaired&&!control('repair-route:south')?.route.repaired&&
 control('repair-route:south')?.route.followUp===60,'拆除南路最后一座补防塔后，只恢复南路的补防入口');
button('start');
assert.deepEqual(Array.from(vm.runInContext('game.laneRepairBaselines.map(entry=>entry.route)',world)),['north']);
vm.runInContext("reset(4);game.wave=4;waveLeaks={north:2,south:1};buildTower(game,4,'archer',content.towers);game.coins=110;game.countdown=.2",world);
button('repair-route:north');
assert.ok(vm.runInContext('selected===null&&game.countdown===3&&kingdomLiveBattle()',world),'最后一秒点路线时补到三秒，继续计时');
vm.runInContext('frame(100);frame(2700)',world);
const nearExpiry=vm.runInContext('game.countdown',world);
assert.ok(nearExpiry>0&&nearExpiry<.5);
button('repair-route:north');button('repair-route:south');button('repair-route:north');
assert.equal(vm.runInContext('game.countdown',world),nearExpiry,'同一波重复点路线不会刷新时间');
mapTap(...royalSlots[8]);
vm.runInContext('last=100;frame(1600)',world);
assert.ok(vm.runInContext("game.phase==='build'&&!kingdomLiveBattle()",world),'补防菜单打开时保留即将结束的倒计时');
assert.equal(vm.runInContext('game.countdown',world),nearExpiry);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('暂停 · 余 1 秒')&&drawn.includes('开始第5波'),'显示剩余时间及手动开波入口');
button('build:cannon',450);
button('repair-site:4');button('tower-details');
vm.runInContext('last=1600;frame(3600)',world);
assert.equal(vm.runInContext('game.countdown',world),nearExpiry,'切换塔或读详情时计时仍暂停');
const countdownClose=vm.runInContext('layout().closeSelection',world);
tap(countdownClose.x+countdownClose.w/2,countdownClose.y+countdownClose.h/2);
vm.runInContext('frame(5000);frame(5100)',world);
assert.ok(vm.runInContext("game.phase==='build'",world)&&vm.runInContext('game.countdown',world)<nearExpiry,'关菜单后从原时间继续');
vm.runInContext('frame(5600)',world);
assert.ok(vm.runInContext("game.wave===5&&game.phase==='wave'",world),'恢复后的倒计时能自动开波');

vm.runInContext("reset(4);game.wave=4;waveLeaks={north:2};buildTower(game,4,'archer',content.towers);game.coins=50;game.countdown=.2",world);
button('repair-route:north');
assert.equal(vm.runInContext('game.countdown',world),3,'仅够升级时同样留出定位时间');
mapTap(...royalSlots[4]);button('upgrade');
vm.runInContext('last=100;frame(700)',world);
assert.ok(vm.runInContext('game.countdown===3&&game.coins===0&&!repairSlots.length',world),'升塔确认后菜单仍开着时保留计时');
button('start');
assert.ok(vm.runInContext("game.wave===5&&game.phase==='wave'&&!kingdomRepairCountdownHeld()",world),'直接点开战跳过暂停的倒计时');

vm.runInContext("reset(4);game.wave=4;waveLeaks={north:2,south:1};game.coins=120;game.countdown=.2",world);
button('repair-route:north');vm.runInContext('game.countdown=.2',world);mapTap(...royalSlots[8]);
vm.runInContext('last=100;frame(700)',world);
button('build:archer');
assert.ok(vm.runInContext('selected===null&&game.coins===60&&game.countdown===3',world),'建第一座补防塔后，给仍可负担的另一条路至少三秒');
vm.runInContext('frame(1000);frame(3200)',world);
assert.ok(vm.runInContext("game.phase==='build'&&game.countdown>.7&&game.countdown<.9",world),'补防机会按正常时间倒计时');
button('repair-route:south');
const continuationTime=vm.runInContext('game.countdown',world);
vm.runInContext('frame(7000)',world);
assert.equal(vm.runInContext('game.countdown',world),continuationTime,'点另一条路后菜单暂停倒计时');
button('build:archer');
assert.equal(vm.runInContext('game.countdown',world),continuationTime,'两路都补完即接着倒计时');
vm.runInContext('frame(8000);frame(9000)',world);
assert.ok(vm.runInContext("game.wave===5&&game.phase==='wave'",world));

for(const [coins,countdown] of [[119,.2],[120,4],[120,null]]){
 vm.runInContext(`reset(4);game.wave=4;waveLeaks={north:2,south:1};game.coins=${coins};game.countdown=4`,world);
 button('repair-route:north');
 assert.equal(vm.runInContext('game.countdown',world),4,'时间足够时点路线不会补时');
 vm.runInContext(`game.countdown=${countdown}`,world);
 mapTap(...royalSlots[8]);button('build:archer');
 assert.equal(vm.runInContext('game.countdown',world),countdown,'预算不足、时间足够或手动开波时沿用原设置');
}
for(const [coins,countdown] of [[49,.2],[120,null]]){
 vm.runInContext(`reset(4);game.wave=4;waveLeaks={north:2};game.coins=${coins};game.countdown=${countdown}`,world);
 button('repair-route:north');
 assert.equal(vm.runInContext('game.countdown',world),countdown,'没有可用补防或手动开波时，点路线沿用原设置');
}

vm.runInContext('reset(4);camera.fit=true;configureCamera();game.countdown=.2',world);
mapTap(...royalSlots[8]);
vm.runInContext('last=100;frame(700)',world);
assert.ok(vm.runInContext("game.wave===1&&game.phase==='wave'",world),'未从漏怪战报选路的普通布防按时开战');
vm.runInContext('reset(4);camera.fit=false;configureCamera();centerKingdomCamera(150,164)',world);
button('start');
vm.runInContext("game.speed=2;last=100;reportEvent({kind:'goal-contact',contact:{route:'north'}});frame(1100)",world);
vm.runInContext("reportEvent({kind:'goal-contact',contact:{route:'north'}});frame(2100);reportEvent({kind:'goal-contact',contact:{route:'south'}})",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('北路漏 2')&&drawn.includes('南路漏 1'),'同路连续漏怪合并，两条路各显示数量');
const breachedLanes=vm.runInContext('hudView(true).navigation.breachedLanes',world);
assert.deepEqual(Array.from(breachedLanes,({route})=>route),['north','south']);
for(const {path} of breachedLanes)assert.deepEqual([...path.at(-1)],[640,257],'小地图只亮合流前的分路');
strokes=[];vm.runInContext('drawKingdomRouteFlags(game.l.paths)',world);
assert.ok(['#a7def0','#ffc282'].every(color=>strokes.some(([stroke])=>stroke===color)),'画布路旗同步亮起两路入口');
const beforeBreachFocus=vm.runInContext('JSON.stringify({lives:game.lives,coins:game.coins,wave:game.wave,queue:game.queue.length,speed:game.speed,leaks:waveLeaks})',world);
const viewBeforeBreachFocus=vm.runInContext('JSON.stringify(camera)',world);
assert.equal(control('breach-return'),undefined);
button('breach-focus:north');
const northBreachY=vm.runInContext('camera.y',world);
button('breach-focus:south');
assert.ok(vm.runInContext('camera.y',world)>northBreachY,'分别点两路的漏怪提示会定位到不同路段');
button('breach-return');
assert.equal(vm.runInContext('JSON.stringify(camera)',world),viewBeforeBreachFocus,'连续查看两路后返回第一次定位前的战术视角');
assert.equal(control('breach-return'),undefined);
assert.equal(vm.runInContext('JSON.stringify({lives:game.lives,coins:game.coins,wave:game.wave,queue:game.queue.length,speed:game.speed,leaks:waveLeaks})',world),beforeBreachFocus,'定位不改战斗状态');
button('zoom');
const overviewBeforeBreachFocus=vm.runInContext('JSON.stringify(camera)',world);
assert.equal(vm.runInContext('camera.fit',world),true);
button('breach-focus:south');
assert.equal(vm.runInContext('camera.fit',world),false);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('返回视角')&&drawn.some(label=>/^待入场 \d+ 敌$|^场上 \d+ 敌$/.test(label)),'返回入口保留战斗人数');
const oldBreach=control('breach-focus:north');
const departedTouch={pointerId:1,isPrimary:true,clientX:oldBreach.x+oldBreach.w/2,clientY:oldBreach.y+oldBreach.h/2,timeStamp:100};
events.pointerdown(departedTouch);
vm.runInContext('frame(3550)',world);drawn.length=0;vm.runInContext('draw()',world);
assert.ok(!drawn.includes('北路漏 2')&&drawn.includes('南路漏 1'),'两条路各自按真实时间消退，二倍速不缩短反馈');
const beforeRelease=vm.runInContext('JSON.stringify({camera,selected})',world);
events.pointerup({...departedTouch,timeStamp:200});
assert.equal(vm.runInContext('JSON.stringify({camera,selected})',world),beforeRelease,'按下后提示消失时松手不会触发旧路线或场内选址');
assert.deepEqual(Array.from(vm.runInContext('hudView(true).navigation.breachedLanes',world),({route})=>route),['south']);
strokes=[];vm.runInContext('drawKingdomRouteFlags(game.l.paths)',world);
assert.ok(!strokes.some(([color])=>color==='#a7def0')&&strokes.some(([color])=>color==='#ffc282'),'到期后只保留仍在提示的路旗高亮');
strokes=undefined;
vm.runInContext('frame(4600)',world);
assert.ok(vm.runInContext('!game.laneBreachNotices&&waveLeaks.north===2&&waveLeaks.south===1',world),'提示消退后波后战报仍保留完整数据');
button('breach-return');
assert.equal(vm.runInContext('JSON.stringify(camera)',world),overviewBeforeBreachFocus,'漏怪提示消退后仍可还原全图视角');
vm.runInContext("reportEvent({kind:'goal-contact',contact:{route:'north'}})",world);
button('breach-focus:north');
const departingReturn=control('breach-return');
const returnTouch={pointerId:1,isPrimary:true,clientX:departingReturn.x+departingReturn.w/2,clientY:departingReturn.y+departingReturn.h/2,timeStamp:100};
events.pointerdown(returnTouch);
vm.runInContext('game.queue=[];game.enemies=[]',world);runTrialSteps(1);
events.pointerup({...returnTouch,timeStamp:200});
assert.equal(vm.runInContext('hudView().laneBreaches',world),undefined,'回到布防时恢复原战报');
assert.equal(control('breach-return'),undefined);
assert.ok(vm.runInContext("game.phase==='build'&&game.wave===1&&!game.laneBreachReturnView",world),'波次结算关闭返回视角，旧点按松手不会提前开波');
button('start');
assert.equal(vm.runInContext('game.laneBreachNotices',world),undefined,'下一波起始没有上一波提示');
vm.runInContext("reset(4);game.wave=4;waveLeaks={north:2,south:1};buildTower(game,4,'archer',content.towers);game.coins=110",world);
button('repair-route:north');mapTap(...royalSlots[8]);button('build:cannon');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('差 40 金')&&control('repair-route:south')?.route.followUp===60,'新建火炮后按实际余额显示南路差额');
button('repair-route:south');
assert.ok(vm.runInContext("scoutedRoute==='south'&&selected===null&&game.coins===20",world),'不足时可以定位南路，不打开买不起的菜单');
vm.runInContext(`reset(4);game.wave=4;waveLeaks={north:2,south:1};game.coins=650;
 for(const slot of [1,2,3,6,9])buildBarracks(game,slot,content.barracks);
 game.coins=150;
`,world);
button('repair-route:north');
button('zoom');mapTap(...royalSlots[0]);button('build:archer',450);
assert.equal(vm.runInContext("kingdomRepairReserve('north',60)",world),null,'两路唯一共用地基时不重复计算为独立补防机会');
vm.runInContext(`reset(4);game.wave=4;waveLeaks={north:2};game.coins=800;
 for(const slot of [0,1,3,4,5,6,8])buildTower(game,slot,'archer',content.towers);
 game.coins=60;
`,world);
button('repair-route:north');
assert.ok(vm.runInContext('repairSlots.includes(4)&&!repairSlots.includes(8)',world),'地基占满时标记可负担的升级');
button('zoom');
mapTap(...royalSlots[8]);button('remove');tutorialButton('confirm-cancel');
assert.ok(vm.runInContext('!repairSlots.includes(8)&&game.coins===60',world),'取消拆除不改变补防标记');
button('remove');tutorialButton('confirm-accept');
assert.deepEqual([...vm.runInContext('repairSlots',world)],[8,3],'拆塔后立即标记释放的空地，并保留最近的可扩射程塔');
mapTap(...royalSlots[8]);button('build:archer');
mapTap(...royalSlots[8]);button('remove');tutorialButton('confirm-accept');
button('start');
assert.equal(vm.runInContext('game.laneRepairBaselines.length',world),0,'开波前拆掉补防塔时不保留它的对照');
vm.runInContext(`reset(4);game.wave=4;waveLeaks={north:2};
 game.coins=800;
 for(const slot of [0,1,4,5,6,8])buildTower(game,slot,'archer',content.towers);
 buildBarracks(game,3,content.barracks);
`,world);
button('repair-route:north');
assert.equal(vm.runInContext('repairSlots[0]',world),4,'北路地基占满时，优先提示升级后才够得到北路的塔');
mapTap(...royalSlots[4]);
drawn.length=0;strokes=[];vm.runInContext('draw()',world);
assert.ok(drawn.includes('北路 · 升级后覆盖')&&drawn.includes('0.55 → 0.48 秒/击'),'升级前同时看到新路线覆盖和攻速收益');
assert.ok(strokes.some(([color,width])=>color==='#b0e8f1'&&width>=5),'新增射程以蓝色路径绘制');
strokes=undefined;
const royalUpgradeCoins=vm.runInContext('game.coins',world);
button('tower-details');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.some(label=>String(label).includes('射程 145→160')),'详细数值仍可查看');
assert.equal(vm.runInContext('game.coins',world),royalUpgradeCoins,'预览和详情免费');
vm.runInContext('game.coins=50',world);
button('upgrade');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('北路 · 蓝线新增')&&drawn.includes('0.48 → 0.42 秒/击'),'升级后即时更新路线说明和下一级攻速');
assert.ok(vm.runInContext('game.coins===0&&!repairSlots.length',world),'升塔后撤下负担不起的补防点，同时保留当前选择的射程预览');
const royalComparisonClose=vm.runInContext('layout().closeSelection',world);
tap(royalComparisonClose.x+royalComparisonClose.w/2,royalComparisonClose.y+royalComparisonClose.h/2);
button('start');
assert.equal(vm.runInContext('game.laneRepairBaselines[0].route',world),'north','升级同样记入下一波对照');
vm.runInContext("game.queue=[];game.enemies=[];waveLeaks={north:3}",world);runTrialSteps(1);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('北路漏 2 → 3')&&control('repair-route:north'),'漏怪增多如实展示且仍可继续补防');
button('repair-route:north');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('北路漏 2 → 3'),'选中路线后仍保留数据对照');
vm.runInContext("reset(4);game.wave=5;waveLeaks={north:3,south:2}",world);
button('repair-route:north');
mapTap(...royalSlots[8]);button('build:archer');
button('repair-route:south');
mapTap(...royalSlots[0]);button('build:cannon');
button('start');
vm.runInContext("game.queue=[];game.enemies=[];waveLeaks={north:1}",world);runTrialSteps(1);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(['恭喜通关！','北路漏 3 → 1','南路漏 2 → 0'].every(label=>drawn.includes(label)),'双路末波对照显示在通关结算中');
vm.runInContext("reset(4);game.wave=3;waveLeaks={north:2,south:1};buildTower(game,0,'ballista',content.towers)",world);
button('repair-route:north');mapTap(...royalSlots[0]);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('北路 · 蓝线新增')&&drawn.some(label=>/^重甲 \d+→\d+ 次首目标命中$/.test(label)),
 '北路有重甲时，保留对应的击杀门槛');
const royalNorthClose=vm.runInContext('layout().closeSelection',world);
tap(royalNorthClose.x+royalNorthClose.w/2,royalNorthClose.y+royalNorthClose.h/2);
button('repair-route:south');mapTap(...royalSlots[0]);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('南路 · 蓝线新增')&&drawn.includes('贯穿宽度 26→28')&&
 !drawn.some(label=>String(label).includes('次首目标命中')),'同一座塔切到无重甲的南路时只展示贯穿收益');
vm.runInContext("reset(4);game.wave=4;game.lives=1;waveLeaks={north:3,south:2}",world);
button('repair-route:north');
mapTap(...royalSlots[8]);button('build:archer');
button('start');
assert.equal(vm.runInContext('game.laneRepairBaselines[0].before',world),3);
for(let i=0;i<1600&&!vm.runInContext('game.done',world);i++)runTrialSteps(1);
assert.equal(vm.runInContext('overlay.type',world),'lose');
const failedLanes=vm.runInContext('overlay.failedWaveLeaks',world);
assert.equal(failedLanes.north+failedLanes.south,1,'战报只计本波实际接敌，含造成失守的敌人');
assert.ok(vm.runInContext('game.queue.length>0||game.enemies.some(enemy=>!enemy.remove)',world),'失守时仍有未交战完的敌人');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('城堡失守')&&drawn.includes('从第 1 波重来')&&drawn.includes('本波'+(failedLanes.north?'北路':'南路')+'漏怪更多 · 下次试着加强该路')&&drawn.some(label=>String(label).includes('北路')&&String(label).includes('南路')),'失败结算显示实际两路漏怪和重试建议');
assert.ok(!drawn.some(label=>String(label).includes('→')),'未打完的波次不和上一波作前后对照');
tutorialButton('retry');
assert.ok(vm.runInContext("game.i===4&&game.phase==='build'&&game.wave===0&&!game.towers.length&&!overlay",world),'重试回到本关第一波布防');
vm.runInContext("game.blueprints.push('ballista')",world); // 验证已有弩炮图纸时的路线预览。
const [failedRoute]=Object.keys(failedLanes).filter(route=>failedLanes[route]>0);
const failedName=failedRoute==='north'?'北路':'南路';
assert.equal(vm.runInContext('game.coins',world),world.fixture.levels[4].initialCoins);
assert.equal(vm.runInContext('kingdomWaveLeaks()',world),'','上一局战报独立于本局漏怪');
assert.equal(vm.runInContext("layout().buttons.filter(button=>button.route).length",world),1,'重试仅显示漏过怪的一路');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(`上局${failedName}漏1`)&&drawn.includes('补防 ›'),'重试卡片标明数据来源并提示可补防');
button(`repair-route:${failedRoute}`);
const [retrySlot]=vm.runInContext('repairSlots',world);
assert.ok(Number.isInteger(retrySlot),'重试卡片使用现有预算筛选地基');
mapTap(...royalSlots[retrySlot]);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(failedRoute==='north'?'北路 8 敌 · 重甲 1':'南路 8 敌')&&control('build:ballista').coversRepair,
 '重试沿用上局路线定位，建造菜单读取本局第一波敌情');
button('build:ballista',450);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(`射程覆盖${failedName} · 见亮线`),'重试仍可预览目标路线覆盖');
button('build:ballista');
assert.ok(vm.runInContext('game.towers.length===1&&kingdomRepairedRoutes().size===1&&!kingdomWaveLeaks()',world),'重试布防也可确认已补防，旧漏怪不进入本局记录');
button('start');
assert.ok(vm.runInContext("game.wave===1&&!game.retryLaneLeaks&&!repairSlots.length&&!game.laneRepairBaselines.length&&scoutedRoute===null",world),
 '开波收起上局战报及标记，本局重新统计');
vm.runInContext('reset(4);camera.fit=true;configureCamera();game.wave=5',world);
mapTap(...royalSlots[3]);button('build:cannon');
mapTap(...royalSlots[3]);drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('45 → 55')&&vm.runInContext("hudView().buildingInfo.metric.icon==='blast'",world),'王城火炮一级升二级用爆炸图标显示范围变化');
button('upgrade');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('轻兵 2→1 炮'),'王城火炮二级升三级可一炮清满血轻兵');

// Formal campaign uses the legacy slow preview at either selected battle speed.
for(const speed of [1,2]){
 vm.runInContext('reset(3);game.wave=2',world);
 if(speed===2)button('speed');
 button('start');button('gate');
 assert.ok(vm.runInContext('gatePreview&&!fordDecision',world),'正式战役触控打开旧预览');
 let simulated=0;
 const original=world.reportEvent;
 world.reportEvent=event=>{if(event.kind==='step-start')simulated+=event.dt;original(event);};
 try{vm.runInContext('last=100;for(let t=150;t<=600;t+=50)frame(t)',world);}
 finally{world.reportEvent=original;}
 assert.ok(Math.abs(simulated-.25)<1e-8,`${speed}× 下旧预览以 0.5× 推进`);
 button('gate');
 assert.ok(vm.runInContext('!gatePreview&&!game.routeGate.used',world),'取消不消耗改道机会');
 button('gate');
 const expected=vm.runInContext('kingdomGateView().movable',world);
 button('gate-confirm');
 assert.equal(vm.runInContext('gateResult.count',world),expected,'画布确认使用当前真实人数');
 assert.ok(vm.runInContext("game.routeGate.used&&game.routeGate.route==='south'&&!gatePreview",world),'确认后主力改走目标桥');
 assert.equal(vm.runInContext('game.speed',world),speed,'结束预览保留原战斗速度');
}

vm.runInContext('reset(3);game.wave=2',world);
button('start');button('gate');
while(vm.runInContext("kingdomGateView().timing!=='late'&&defenseGateAvailable(game)",world))runTrialSteps(1);
const campaignLate=drawTrialGateFeedback();
assert.ok(campaignLate.labels.has('后队已有敌过线')&&!campaignLate.signals.includes('gate-confirm'),'后队开始过线时及时撤下推荐高亮');
const lastConfirm=control('gate-confirm');
const heldConfirm={pointerId:1,isPrimary:true,clientX:lastConfirm.x+lastConfirm.w/2,clientY:lastConfirm.y+lastConfirm.h/2};
events.pointerdown(heldConfirm);
vm.runInContext(`for(let i=0;i<400&&defenseGateAvailable(game);i++)
 advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)`,world);
vm.runInContext('last=100;frame(150)',world);
events.pointerup(heldConfirm);
assert.ok(vm.runInContext("!gatePreview&&!game.routeGate.used&&game.routeGate.route==='north'",world),'正式第三波错过窗口后，松开原确认位置也不会改道');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('主力已过岔口'),'正式第三波错过窗口有画布提示');

vm.runInContext('reset(3);game.wave=4',world);
button('start');runTrialSteps(45);
assert.equal(vm.runInContext('kingdomGateView().timing',world),'wait');
vm.runInContext(`for(const enemy of game.enemies.filter(enemy=>enemy.gateControlled&&enemy.a.sprite==='brute')){
 const hit=resolveCombatHit(game,enemy,{damage:999,attack:'single'},60);
 reportEvent({kind:'hit',target:enemy,hit});
}`,world);
const defeatedFront=drawTrialGateFeedback();
assert.ok(defeatedFront.labels.has('后队可改')&&defeatedFront.signals.includes('gate'),'重甲在过线前被击败时，后队仍可改道');
assert.ok(vm.runInContext("kingdomGateView().fixed.south>0&&!game.paused&&!game.routeGate.used",world),'此提示不暂停战斗或动固定侧袭');

world.originalLoot=rollLoot;
const beforeFlameFlashes=flameFlashes;
const feedbackReplay=vm.runInContext(`(()=>{
 const replay=(enabled,classic=false)=>{
  battleFeedback=enabled;
  classicAttackFeedback=classic;
  reset(3);game.wave=2;
  const towers=[[1,'ballista'],[4,'flame'],[2,'cannon']];
  game.coins=towers.reduce((coins,[,type])=>coins+content.towers[type].cost,2*content.barracks.cost);
  for(const slot of [0,3])buildBarracks(game,slot,content.barracks);
  for(const [slot,type] of towers)buildTower(game,slot,type,content.towers);
  const north=game.barracks[0];
  setBarracksRally(game,north,{x:520,y:150},north.spec);
  const marks=new Set(),hits=[],routes={};
  performHud('start');
  let spark=false,flameContacts=false,actualPierceEnd=false;
  for(let tick=0;tick<2000&&game.phase==='wave';tick++){
   if(tick===235){performHud('gate');performHud('gate-confirm');}
   advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},event=>{
    if(event.kind==='hit'&&event.hit&&event.target.a)hits.push([tick,event.towerType,event.target.a.sprite]);
    if(event.kind==='goal-contact')routes[event.contact.route]=(routes[event.contact.route]??0)+1;
    reportEvent(event);
   });
   for(const effect of effects)if(effect.kind==='battle-mark')marks.add(effect.text);
   if(effects.some(effect=>effect.kind==='armor-spark'))spark=true;
   if(!flameContacts&&effects.some(effect=>effect.kind==='flame-contact')){draw();flameContacts=true;}
   if(effects.some(effect=>effect.kind==='pierce'&&effect.contact&&
    Math.hypot(effect.contact.x-effect.x,effect.contact.y-effect.y)<effect.range-1))actualPierceEnd=true;
  }
  const loot=lootAnimations.map(({type,amount})=>({type,amount}));
  return {marks:[...marks],spark,flameContacts,actualPierceEnd,gameplay:{hits,routes,loot,coins:game.coins,lives:game.lives,reward:lastWaveReward,gateResult}};
 };
 const noLoot=rollKingdomLoot;
 rollKingdomLoot=originalLoot;
 try{return {on:replay(true),classic:replay(true,true),off:replay(false)};}
 finally{battleFeedback=true;classicAttackFeedback=false;rollKingdomLoot=noLoot;}
})()`,world);
assert.deepEqual(feedbackReplay.on.gameplay,feedbackReplay.off.gameplay,'同场开关战场标记保留命中、路线、收入和余命');
assert.ok(feedbackReplay.on.marks.includes('火炮塔 · 一炮 2 杀'));
assert.ok(feedbackReplay.on.marks.includes('弩炮塔 · 贯穿 2 杀'));
assert.equal(feedbackReplay.on.gameplay.loot[0]?.type,'gold','回放对照触发真实的金币袋收取动画');
assert.deepEqual([...new Set(feedbackReplay.on.gameplay.hits.map(([,tower])=>tower))].sort(),['ballista','cannon','flame']);
assert.ok(feedbackReplay.on.spark&&!feedbackReplay.off.spark&&feedbackReplay.off.marks.length===0);
assert.ok(feedbackReplay.on.flameContacts&&feedbackReplay.on.actualPierceEnd,'喷火火点和弩炮轨迹来自实际命中');
assert.ok(flameFlashes>beforeFlameFlashes,'无遮挡的火点在画布绘制');
assert.deepEqual(feedbackReplay.on.gameplay,feedbackReplay.classic.gameplay,'现版反馈与弹道增强在相同条件下战果一致');
assert.ok(!feedbackReplay.classic.flameContacts&&!feedbackReplay.classic.actualPierceEnd&&feedbackReplay.classic.spark,'对照保留原有火花和标记');
delete world.originalLoot;

vm.runInContext(`reset(0);camera.fit=true;configureCamera();
 reportEvent({kind:'multi-kill',towerType:'cannon',sourceSlot:3,count:2,impact:{x:0,y:0}})`,world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(!drawn.includes('火炮塔 · 一炮 2 杀'),'多杀到达延迟前不会绘制');
const mark=vm.runInContext('effects.find(effect=>effect.kind===\'battle-mark\')',world);
assert.deepEqual([mark.x,mark.y],world.fixture.levels[0].slots[3],'显示位置取发射塔的地基');
vm.runInContext("reportEvent({kind:'step-start',dt:.15})",world);
assert.ok(Math.abs(mark.life-1.3)<1e-9,'多杀在命中后 .15 战斗秒进入 1.3 战斗秒显示期');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('火炮塔 · 一炮 2 杀'),'延迟后在画布显示多杀');

world.rollKingdomLoot=rollLoot;
const run=source=>vm.runInContext(source,world);
function setDropRolls(...values){
 world.dropRolls=values;
 run('Math.random=()=>dropRolls.shift()??.5');
}
function defeatEnemies(count){
 for(let i=0;i<count;i++){
  run(`(()=>{const enemy=spawnDefenseEnemy(game,content.enemies.goblin,game.routeGate?.route);
   enemy.d=220;
   const hit=resolveCombatHit(game,enemy,{damage:999,attack:'single'},60);
   reportEvent({kind:'hit',target:enemy,hit});
  })()`);
 }
}
function startLootWave(...rolls){
 setDropRolls(...rolls);
 button('start');
}
function assertLootAnimation(type){
 const animation=run(`lootAnimations.find(animation=>animation.type==='${type}')`);
 assert.ok(animation,`${type} 掉落启动动画`);
 const start=animation.elapsed;
 try{
  animation.elapsed=.2;drawn.length=0;run('draw()');
  assert.ok(drawn.includes(animation.label),`${type} 揭晓时绘制名称`);
  animation.elapsed=.8;strokes=[];run('draw()');
  assert.ok(strokes.some(([color,width])=>color===animation.color&&width===7),`${type} 飞行时绘制彩色轨迹`);
  animation.elapsed=1.2;strokes=[];run('draw()');
  assert.ok(strokes.some(([color,width])=>color===animation.color&&width===2.5),`${type} 到达时绘制高亮`);
 }finally{animation.elapsed=start;strokes=undefined;}
}
run('reset(0);camera.fit=true;configureCamera()');
const baseCoins=run('game.coins'),killCoins=run('enemyKillReward(content.enemies.goblin,game.levelConfig)');
startLootWave(.99,.15,.99);
assert.equal(run('game.loot.killsUntilDrop'),9,'触发击杀数可取上限 9');
defeatEnemies(8);
assert.equal(run('game.coins'),baseCoins+8*killCoins,'触发前只有基础击杀收益');
defeatEnemies(1);
assert.equal(run('game.coins'),baseCoins+9*killCoins+14,'金币袋自动到账，基础收益照常结算');
assert.ok(run("lootAnimations.some(animation=>animation.type==='gold'&&animation.label==='+14 金币袋')"),'金币袋在击杀处出现');
assertLootAnimation('gold');
defeatEnemies(2);
assert.equal(run('lootAnimations.length'),1,'同一波只掉一次');
run('game.speed=2;last=100;frame(150)');
assert.ok(Math.abs(run('lootAnimations[0].elapsed')-.05)<1e-8,'二倍速时奖励动画仍按界面时间播放');
button('pause');run('frame(200);frame(250)');
assert.ok(Math.abs(run('lootAnimations[0].elapsed')-.05)<1e-8,'暂停时保留奖励动画进度');
tutorialButton('resume');
run('frame(300);for(let t=350;t<=1850;t+=50)frame(t)');
assert.equal(run('lootAnimations.length'),0,'完整播放后清理动画');

run('reset(0);camera.fit=true;configureCamera()');
startLootWave(0,.7);
defeatEnemies(6);
assert.equal(run('game.loot.held'),'order','战令进单道具槽');
assertLootAnimation('order');
run('game.queue=[];game.enemies=[]');
run(combatStep);
assert.equal(run('game.countdown'),5,'掉落保留且倒计时照常推进');
button('loot');
assert.equal(run('game.loot.orderTime'),6,'点按道具激活战令');
run(combatStep);
assert.equal(run('game.loot.orderTime'),6,'布防阶段不消耗生效时间');
startLootWave(0,.7);
run(combatStep);
assert.equal(run('game.towerAttackRate'),1.35,'战令在实战中提升攻击频率');
button('pause');
run(combatStep);
assert.ok(Math.abs(run('game.loot.orderTime')-5.95)<1e-8,'暂停不消耗战令');
tutorialButton('resume');
for(let i=0;i<120;i++)run(combatStep);
assert.equal(run('game.loot.orderTime'),0,'六战斗秒后结束');
assert.equal(run('game.towerAttackRate'),1);

run("reset('ford-trial','south')");
startLootWave(0,.96);
defeatEnemies(6);
assert.equal(run('game.loot.held'),'ballista','稀有掉落获得援军弩车');
assertLootAnimation('ballista');
await settleAssets();
const beforeDeploy=run('game.coins');
button('loot');
assert.equal(run('game.loot.placing'),true);
button('gate');
assert.ok(run("fordDecision&&!game.loot.placing&&game.loot.held==='ballista'"),'打开决策取消部署预览但保留奖励');
tutorialButton('ford-decision-back');button('loot');
mapTap(...trial.slots[4]);
assert.ok(run("game.loot.placing&&game.loot.held==='ballista'"),'占用地基不消耗弩车');
button('loot');button('loot');
mapTap(...trial.slots[1]);
assert.ok(run("!game.loot.held&&game.loot.reinforcement.slot===1&&game.towers.includes(game.loot.reinforcement)"),'空地基部署实际攻击塔');
assert.equal(run('game.coins'),beforeDeploy,'援军部署免费');
mapTap(...trial.slots[1]);
assert.equal(run("layout().options.some(button=>button.id==='upgrade')"),false,'临时援军没有升级按钮');
run('game.enemies=[]');
run("spawnDefenseEnemy(game,{...content.enemies.brute,hp:5000,speed:0},'north').d=650");
run(combatStep);
assert.ok(run('game.loot.reinforcement.attackTime>0'),'援军会使用弩炮攻击');
for(let i=0;i<240&&run('game.loot.reinforcement');i++)run(combatStep);
assert.ok(run('!game.loot.reinforcement&&game.towers.every(tower=>tower.slot!==1)'),'有效期结束后归还地基');
run("reset('ford-trial','south')");
assert.ok(run('!game.loot.held&&!game.loot.placing&&!game.loot.reinforcement&&!game.loot.orderTime'),'重试清空战利品和效果');

run('reset(0);game.loot.held="order"');
startLootWave(0,.98,0);
defeatEnemies(6);
assert.equal(run('game.coins'),baseCoins+6*killCoins+8,'道具槽满时掉落金币袋');
assert.equal(run('game.loot.held'),'order','原有道具保留');
run("reset(0);game.coins=600;for(let slot=0;slot<game.l.slots.length;slot++)buildTower(game,slot,'archer',content.towers)");
startLootWave(0,.98,0);
defeatEnemies(6);
assert.ok(run("!game.loot.held&&lootAnimations.some(animation=>animation.label==='+8 金币袋')"),'无空地时援军掉落换成金币袋');

run('reset(0);game.wave=game.l.waves-1');
startLootWave(0,.7);
run('game.queue=[]');
defeatEnemies(6);
run(combatStep);
drawn.length=0;run('draw()');
assert.ok(drawn.includes('战令 · 本局未使用'),'末次击杀掉落主动道具后立即显示结算落点');
assert.ok(run("overlay.type==='win'&&overlay.nextIn===7&&layout().resultLoot.type==='order'"),'首关预告与未使用战令同时出现在结算');
tutorialButton('next');await settleAssets();
assert.ok(run('!game.loot.held&&!layout().resultLoot&&!lootAnimations.length'),'进入下一关清除本关掉落和结算反馈');

function loseFordChallengeAtCastle(routes=[null,'north'],redirect=false){
 run('game.lives=2;game.towers=[];game.barracks=[]');
 button('start');
 if(redirect){button('gate');tutorialButton('ford-decision-confirm');}
 run(`game.queue=[];for(const route of ${JSON.stringify(routes)}){
  const enemy=spawnDefenseEnemy(game,content.enemies.raider,route??undefined);
  const path=game.l.paths[enemy.route];
  enemy.d=path.slice(1,-1).reduce((total,[x,y],i)=>total+Math.hypot(x-path[i][0],y-path[i][1]),0)+game.levelConfig.goalContact.x-path.at(-2)[0]-game.levelConfig.goalContact.radius-1;
 }`);
 run(combatStep);
}
run("reset('ford-trial','north','flank')");
loseFordChallengeAtCastle();
drawn.length=0;run('draw()');
assert.ok(['城堡失守','北桥漏 2 · 南桥零漏','补防北桥','兵营原位 · 1 波'].every(label=>drawn.includes(label)),
 '普通末波失守也直接展示两桥漏怪和重试范围');
tutorialButton('retry');
assert.ok(run("game.trialVersion==='flank'&&game.phase==='build'&&game.l.waves===1&&game.coins===150&&game.countdown===null"),'单波重试从同一预置布防和手动开战重新开始');
assert.ok(run("game.trialBridge==='north'&&repairSlots.length>0&&hint==='可拨闸引主力去南桥 · 金边可补防'"),
 '普通末波的北桥混合漏怪建议把主力分去南桥');
loseFordChallengeAtCastle();
assert.equal(run('repairSlots.length'),0,'开打后清除上局的补防地基标记');
assert.equal(run('overlay.retryComparison'),null,'提前失守时仍显示本局漏怪，省去与打完一波的对照');
tutorialButton('trial-report-details');
drawn.length=0;run('draw()');
assert.ok(drawn.includes('城堡失守')&&drawn.includes('漏怪最多 · 第 1 波北桥漏 2')&&drawn.includes('其中固定侧袭 1 名'),'失守按实际接敌区分同桥主力与固定侧袭，包含最后一次接敌');
assert.ok(drawn.includes('北桥漏 2')&&drawn.includes('南桥零漏'),'末波失守也统计最后一次接敌');
tutorialButton('ford-variant');
assert.ok(run("overlay.type==='ford-opening'&&overlay.version==='base'"),'侧袭换桥结算可直接返回基础试守');
tutorialButton('ford-south');
assert.ok(run("game.levelConfig.waves[2].spawns.filter(spawn=>spawn.route==='south').length===4"),'从结算切回基础试守可恢复南桥侧袭');
run("reset('ford-trial','north','flank')");
loseFordChallengeAtCastle(['north','north']);
tutorialButton('retry');
assert.equal(run('hint'),'侧袭固定走北桥 · 金边可补防','只漏固定侧袭时提示原地补防');
assert.equal(run('kingdomGateView().repairTarget'),null,'固定侧袭不提供无效改道建议');
run("reset('ford-trial','south','armor')");
loseFordChallengeAtCastle([null,null],true);
assert.equal(JSON.parse(saved.get('kingdom-defense-ford-armor-result-v1')).repairRedirectTo,'north','实战改道记录可随补防保存');
tutorialButton('retry');
assert.equal(run('hint'),'主力漏过北桥 · 金边可补防','主力漏过北桥、固定侧袭走南桥时提示补主力路线');
const repairGate=drawTrialGateFeedback();
assert.ok(repairGate.labels.has('点按预览北桥')&&repairGate.signals.includes('gate'),'原有闸门按钮高亮上局主力路线');
mapTap(...trial.slots[2]);
drawn.length=0;run('draw()');
assert.ok(drawn.includes('长按塔卡看北桥覆盖'),'补防地基提示长按检查目标桥');
button('build:flame',450);
drawn.length=0;run('draw()');
assert.ok(drawn.includes('射程够不到北桥 · 可换地基'),'同一地基的喷火射程够不到北桥');
button('build:cannon',450);
drawn.length=0;run('draw()');
assert.ok(drawn.includes('射程覆盖北桥 · 见亮线'),'同一地基的火炮射程能覆盖北桥');
assert.equal(run('game.coins'),150,'预览两种塔均不扣金币');
const repairMenuClose=run('layout().closeSelection');
tap(repairMenuClose.x+repairMenuClose.w/2,repairMenuClose.y+repairMenuClose.h/2);
buildTrial(0,'cannon');
buildTrial(2,'archer');
assert.equal(run('game.coins'),0,'原预算可建桥头火炮和中央箭塔');
button('gate');
assert.ok(run("fordDecision&&game.wave===0&&!game.routeGate.used"),'布防时只预览');
tutorialButton('ford-decision-back');
assert.equal(run('hint'),'主力漏过北桥 · 金边可补防','返回后恢复原补防提示');
button('start');button('gate');tutorialButton('ford-decision-confirm');
assert.ok(run("game.routeGate.route==='north'&&game.routeGate.used&&game.trialReport.redirected===17&&game.queue.filter(spawn=>spawn.route==='south').length===4"),'确认后主力改道、侧袭不变');
finishCurrentWave();
assert.ok(run("overlay.type==='win'&&game.lives===10&&overlay.retryComparison.after===0"),
 '南桥兵营沿用原位，补防并重演北桥分流也可零漏通关');

const fordDraftKey='kingdom-defense-ford-draft-v1';
run("reset('ford-trial','north','flank',0)");
mapTap(...trial.slots[1]);button('upgrade');
const upgradeClose=run('layout().closeSelection');
tap(upgradeClose.x+upgradeClose.w/2,upgradeClose.y+upgradeClose.h/2);
buildTrial(2,'archer');
mapTap(...trial.slots[2]);button('remove');tutorialButton('confirm-accept');
mapTap(...trial.slots[0]);button('rally');mapTap(450,150);
const draft=JSON.parse(saved.get(fordDraftKey));
assert.equal(draft.coins,10,'拆除后按支出保留金币');
assert.deepEqual(draft.buildings.find(building=>building.type==='barracks').rally,{x:450,y:150});
await vm.runInContext("openKingdomLevel(0,{tutorial:'welcome'})",world);
tutorialButton('welcome-challenge');await settleAssets();
assert.ok(run("game.trialVersion==='flank'&&game.trialBridge==='north'&&game.coins===10&&game.wave===0&&game.countdown===null"),
 '普通末波冷启动恢复原桥和金币，仍等待手动开波');
assert.ok(run("game.towers.find(tower=>tower.type==='ballista').level===1&&!game.towers.some(tower=>tower.slot===2)&&game.barracks[0].rally.x===450"),
 '升级、拆除和集结点从草稿恢复');
const repairBeforeReset=run('JSON.stringify(game.repairAttempt)');
button('speed');button('pause');tutorialButton('ford-reset');tutorialButton('confirm-cancel');
assert.ok(run('game.paused&&game.coins===10'),'取消重置保留布防并返回暂停菜单');
assert.equal(saved.get(fordDraftKey),JSON.stringify(draft));
tutorialButton('ford-reset');tutorialButton('confirm-accept');
assert.ok(run("game.trialVersion==='flank'&&game.trialBridge==='north'&&game.coins===150&&!game.paused&&game.wave===0&&game.countdown===null&&game.speed===2"),
 '确认后同桥重置到手动开战的起始预算，并保留战斗倍速');
assert.ok(run("game.towers.length===2&&game.towers.every(tower=>tower.level===0)&&game.barracks.length===1&&game.barracks[0].rally.x!==450"),
 '重置恢复预置出战建筑、等级和集结点');
assert.equal(run('JSON.stringify(game.repairAttempt)'),repairBeforeReset,'重置保留同一补防目标');
assert.equal(JSON.parse(saved.get(fordDraftKey)),null,'重置取代旧布防草稿');
buildTrial(2,'archer');
const rebuiltDraft=saved.get(fordDraftKey);
button('continue-campaign');tutorialButton('confirm-cancel');
assert.equal(saved.get(fordDraftKey),rebuiltDraft,'取消离开时保留草稿');
button('continue-campaign');tutorialButton('confirm-accept');await settleAssets();
assert.equal(JSON.parse(saved.get(fordDraftKey)),null,'明确结束试守后清除本次草稿');
saved.set(fordDraftKey,JSON.stringify({...draft,buildings:[...draft.buildings,draft.buildings[0]]}));
await vm.runInContext("openKingdomLevel(0,{tutorial:'welcome'})",world);
assert.equal(run('overlay.draft'),null,'重复地基的损坏草稿回退为默认开局');
saved.delete(fordDraftKey);
run("reset('ford-trial','south','armor',0);game.loot.held='order';saveFordDraft()");
button('pause');tutorialButton('ford-reset');tutorialButton('confirm-accept');
assert.ok(run("game.loot.held==='order'&&game.wave===0&&game.coins===150"),'重置保留已获得的战令');
assert.equal(JSON.parse(saved.get(fordDraftKey)).order,'held','战令继续随新布防保存');
saved.delete(fordDraftKey);
console.log('击杀掉落通过随机触发、自动到账、攻速、临时援军、满槽替换和触控回归');
// Flag defeat feedback is tied to a real kill and does not claim overlapping protection is gone.
const bannerFeedback=vm.runInContext(`(()=>{
 reset(0);battleFeedback=true;
 const flag=spawnDefenseEnemy(game,content.enemies.banner),other=spawnDefenseEnemy(game,content.enemies.banner),ally=spawnDefenseEnemy(game,content.enemies.goblin);
 flag.d=100;other.d=105;ally.d=110;
 const hit=resolveCombatHit(game,flag,{damage:10000},60);
 reportEvent({kind:'hit',target:flag,hit});
 const mark=effects.find(effect=>effect.kind==='battle-mark'&&effect.text.includes('旗手倒下'));
 const protection=defenseProtectionSnapshot(game,[ally],enemy=>positionAlongPath(game.l.path,enemy.d)).get(ally);
 const ordinary=spawnDefenseEnemy(game,content.enemies.goblin);ordinary.d=110;
 reportEvent({kind:'hit',target:ordinary,hit:resolveCombatHit(game,ordinary,{damage:10000},60)});
 const count=effects.filter(effect=>effect.kind==='battle-mark'&&effect.text.includes('旗手倒下')).length;
 reportEvent({kind:'soldier-hit',target:other,hit:resolveCombatHit(game,other,{damage:10000},60),soldier:{}});
 const soldierCount=effects.filter(effect=>effect.kind==='battle-mark'&&effect.text.includes('旗手倒下')).length;
 battleFeedback=false;
 const mutedFlag=spawnDefenseEnemy(game,content.enemies.banner);mutedFlag.d=115;
 reportEvent({kind:'hit',target:mutedFlag,hit:resolveCombatHit(game,mutedFlag,{damage:10000},60)});
 const mutedCount=effects.filter(effect=>effect.kind==='battle-mark'&&effect.text.includes('旗手倒下')).length;
 battleFeedback=true;
 return {text:mark?.text,compact:mark?.compact,protection,count,soldierCount,mutedCount};
})()`,world);
assert.equal(bannerFeedback.text,'旗手倒下 · 该旗保护解除');
assert.equal(bannerFeedback.compact,'旗手倒下');
assert.ok(bannerFeedback.protection>0,'另一旗手仍可保护同伴');
assert.equal(bannerFeedback.count,1,'普通敌人击杀不会产生旗手提示');
assert.equal(bannerFeedback.soldierCount,2,'士兵击败旗手也会产生提示');
assert.equal(bannerFeedback.mutedCount,2,'关闭战斗高光时不增加旗手提示');

function finishStonePass(){
 run("finishDefenseGame(game,true);reportEvent({kind:'finished',win:true});draw()");
}
// Start each invitation from a first win, leaving the existing version-2 save format intact.
function firstStonePassWin(){
 saved.set('kingdom-defense-progress-v1',JSON.stringify({version:2,level:2,unlocked:2,cleared:[0,1],bestLives:{0:10,1:8}}));
 run('campaignProgress=undefined;reset(2)');
 finishStonePass();
}
function assertFordsOpening(){
 assert.deepEqual([run('game.i'),run('game.wave'),run('game.coins'),run('game.countdown')],[3,0,210,8]);
}
firstStonePassWin();
tutorialButton('trial-invite');await settleAssets();
assert.equal(run('game.i'),'ford-trial');
const invitedProgress=saved.get('kingdom-defense-progress-v1');
tutorialButton('ford-south');button('start');
button('continue-campaign');tutorialButton('confirm-cancel');
assert.ok(run("game.i==='ford-trial'&&game.wave===1&&overlay===null"),'取消继续战役后接着试守');
assert.equal(saved.get('kingdom-defense-progress-v1'),invitedProgress,'试守不保存新的战役进度');
button('continue-campaign');tutorialButton('confirm-accept');await settleAssets();
assertFordsOpening();
run('reset(2)');finishStonePass();
assert.ok(!run("layout().overlayButtons.some(button=>button.id==='trial-invite')"),'已有通关记录不会重复邀约');
tutorialButton('next');await settleAssets();assertFordsOpening();

firstStonePassWin();
tutorialButton('trial-invite');await settleAssets();
tutorialButton('continue-campaign');await settleAssets();assertFordsOpening();

firstStonePassWin();
tutorialButton('trial-invite');await settleAssets();
tutorialButton('ford-north');
run("finishDefenseGame(game,true);reportEvent({kind:'finished',win:true})");
tutorialButton('continue-campaign');await settleAssets();assertFordsOpening();
// A failed progress write must block play, retain the result, and offer a usable retry.
const originalSave=localStorage.setItem;
localStorage.setItem=()=>{throw Error('storage full')};
vm.runInContext("overlay={type:'win',nextName:'下一关',nextIn:4};last=1000;saveLevel(0)",world);
assert.equal(vm.runInContext('kingdomActiveOverlay().message',world),'保存进度失败，请重试');
assert.deepEqual(Array.from(vm.runInContext('layout().overlayButtons.map(button=>button.id)',world)),['load-retry']);
vm.runInContext('frame(2000)',world);
assert.equal(vm.runInContext('overlay.nextIn',world),4,'failed save freezes next level countdown');
localStorage.setItem=originalSave;tutorialButton('load-retry');
assert.equal(vm.runInContext('kingdomActiveOverlay().type',world),'win','successful retry restores result');
assert.equal(JSON.parse(saved.get('kingdom-defense-progress-v1')).level,0);
// A recovery action is explicit and keeps the damaged original before writing.
const damaged=JSON.stringify({version:2,level:4,unlocked:4,cleared:[0,1,99],bestLives:{0:10,1:6}});
saved.set('kingdom-defense-progress-v1',damaged);
vm.runInContext("campaignProgress=undefined;const recovery=findKingdomRecovery();overlay={type:'error',message:'可恢复的成绩可能不完整',recover:()=>recoverKingdomProgress(recovery),retry:()=>{}}",world);
assert.ok(vm.runInContext("layout().overlayButtons.some(button=>button.id==='load-recover')",world));
tutorialButton('load-recover');
assert.equal(saved.get('kingdom-defense-progress-before-recovery-0'),damaged);
assert.ok(JSON.parse(saved.get('kingdom-defense-progress-v1')).bestLives[1]>=6,'保留当前可确认成绩及旧备份中更好的成绩');
// The barricade action confirms cost, repairs only between waves, and survives pause.
vm.runInContext("overlay=null;progressWriteError=null;reset(0);game.barricade=createDefenseBarricade({distance:100,maxHp:120,initialHp:0,repairCost:40,normalDamage:10});game.coins=60",world);
button('barricade-repair');assert.equal(vm.runInContext('overlay.type',world),'confirm');assert.equal(vm.runInContext('game.coins',world),60);
tutorialButton('confirm-cancel');assert.equal(vm.runInContext('game.barricade.hp',world),0);
button('barricade-repair');tutorialButton('confirm-accept');assert.equal(vm.runInContext('game.barricade.hp',world),120);assert.equal(vm.runInContext('game.coins',world),20);
vm.runInContext('game.barricade.hp=20',world);button('barricade-repair');assert.equal(vm.runInContext('hint',world),'金币不足');assert.equal(vm.runInContext('game.barricade.hp',world),20);
button('pause');assert.equal(vm.runInContext('game.barricade.hp',world),20);tutorialButton('resume');
// The compact controls retain their real actions and cancellation behavior.
viewport.width=480;viewport.height=240;
vm.runInContext("reset(0);screen.width=480;screen.height=240;screen.insets={left:24,right:24,bottom:12};game.barricade=createDefenseBarricade({distance:100,maxHp:120,initialHp:0,repairCost:40,normalDamage:10});game.supportCharges=2;game.coins=200;game.loot.held='order';camera.x=500;camera.y=275;selected=0;game.l.slots[0]=[500,275]",world);
assert.ok(control('barricade-repair')?.compact,'紧凑布局提供修障入口');
button('barricade-repair');assert.equal(vm.runInContext('overlay.type',world),'confirm');
tutorialButton('confirm-cancel');assert.equal(vm.runInContext('game.coins',world),200,'取消紧凑修障不扣钱');
button('barricade-repair');tutorialButton('confirm-accept');assert.equal(vm.runInContext('game.barricade.hp',world),120);
viewport.height=220;
vm.runInContext("screen.height=220;overlay=null;game.phase='wave';game.support=null;game.supportCharges=2;game.loot.held='order';selected=0",world);
assert.ok(control('support')?.compact,'战斗中紧凑布局提供支援入口');
button('support');assert.equal(vm.runInContext('game.supportCharges',world),1,'紧凑支援直接派遣');
viewport.width=390;viewport.height=844;vm.runInContext('screen.width=390;screen.height=844;screen.insets={};resize(true)',world);
viewport.width=844;viewport.height=390;vm.runInContext('screen.width=844;screen.height=390;resize(true)',world);
// The full campaign remains reachable by pages after unlocking level six.
const campaign=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));world.fixture=campaign;
vm.runInContext('content=fixture',world);
for(const [index,level] of campaign.levels.entries()){
 assert.deepEqual([level.countdown.enabled,level.countdown.firstWaveSeconds,level.countdown.betweenWavesSeconds],[true,8,5],`第 ${index+1} 关默认自动开波`);
 vm.runInContext(`reset(${index});game.wave=2;game.countdown=5;reportEvent({kind:'wave-ended',reward:50})`,world);
 if(vm.runInContext("overlay?.type==='treasure'",world))tutorialButton('treasure:0');
 assert.equal(vm.runInContext('overlay?.type',world),'blueprint',`第 ${index+1} 关第二波自动获得新塔`);
 const award=vm.runInContext('overlay.item.id',world);
 assert.ok(vm.runInContext(`kingdomTowerUsable('${award}')`,world),`第 ${index+1} 关立即获得新塔`);
 finishBlueprint();
 assert.equal(vm.runInContext('game.countdown',world),5,'展示结束恢复倒计时');
}
for(const index of [7,14]){
 vm.runInContext(`reset(${index});selectKingdomSite(0)`,world);
 assert.deepEqual(Array.from(vm.runInContext("hudItems(null).map(item=>item.id)",world)),['build:archer','build:cannon','build:barracks'],'样板开局只提供基础塔与兵营');
 const before=vm.runInContext('game.coins',world);
 vm.runInContext("performHud('build:mage')",world);
 assert.equal(vm.runInContext('game.coins',world),before,'未获得图纸的塔无法绕过菜单建造');
 for(let i=0;i<40;i++){
  const choices=Array.from(vm.runInContext('kingdomBlueprintOptions(game)',world));
  assert.equal(new Set(choices.map(item=>item.id)).size,2,'图纸候选不重复');
  assert.ok(choices.some(item=>item.id!=='marker'&&item.id!=='coins'),'至少一张攻击塔图纸');
  assert.ok(choices.every(item=>!['archer','cannon'].includes(item.id)),'不重复提供已有塔');
 }
 vm.runInContext(`reset(${index});game.wave=2;game.countdown=5;reportEvent({kind:'wave-ended',reward:50})`,world);
 tutorialButton('treasure:0');
 const normalViewport={...viewport};Object.assign(viewport,{width:480,height:270});window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext('resize(true)',world);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('获得新防御塔！')&&drawn.includes(vm.runInContext('overlay.item.label',world)),'中奖展示获得的塔');
 assert.equal(vm.runInContext('layout().overlayButtons.length',world),0,'展示无需点击');
 delete window.kingdomInsets;Object.assign(viewport,normalViewport);vm.runInContext('resize(true)',world);
 const chosen=vm.runInContext('overlay.item.id',world);
 assert.ok(vm.runInContext(`game.blueprints.includes('${chosen}')`,world),'展示时即已获得防御塔');
 vm.runInContext('last=100;frame(1100)',world);
 assert.equal(vm.runInContext('overlay.type',world),'blueprint','中奖展示未到时间时保留');
 assert.equal(vm.runInContext('game.countdown',world),null,'展示期间开波计时暂停');
 finishBlueprint();
 assert.ok(vm.runInContext(`game.blueprints.includes('${chosen}')`,world),'随机获得的塔加入本局塔池');
 assert.equal(vm.runInContext('game.countdown',world),5,'选择后继续波间计时');
 vm.runInContext(`reset(${index})`,world);
 assert.deepEqual(Array.from(vm.runInContext('game.blueprints',world)),['archer','cannon'],'重试重置本局图纸');
}
vm.runInContext(`(()=>{
 reset(7);game.wave=2;game.countdown=5;reportEvent({kind:'wave-ended',reward:50});
 performHud('treasure:0');const id=overlay.item.id;finishKingdomBlueprint();
 const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=100;
 reportEvent({kind:'hit',towerType:id,target:enemy,hit:{kind:'enemy-defeated',reward:0}});
 finishDefenseGame(game,true);reportEvent({kind:'finished',win:true});
 if(!overlay.battleFacts.includes(content.towers[id].name+'击败 1 人'))throw Error('中奖塔实际击败应进入战报');
 reset(7);if(game.rewardedTowerKills)throw Error('重试不应保留中奖塔统计');
})()`,world);
vm.runInContext("content=fixture;campaignProgress={version:3,level:4,unlocked:5,cleared:[0,1,2,3,4],bestLives:{}};overlay=null;progressWriteError=null;reset(4)",world);
button('levels');tutorialButton('levels-next');assert.ok(vm.runInContext("layout().overlayButtons.some(b=>b.id==='campaign:5'&&!b.locked)",world));
tutorialButton('campaign:5');if(vm.runInContext("overlay?.type==='confirm'",world))tutorialButton('confirm-accept');await settleAssets();assert.equal(vm.runInContext('game.i',world),5,'已通关第五关可进入第六关');
// Mechanic introductions are visible before play and may be dismissed without spending.
for(const [index,title,phrase] of [[5,'旗手初现','保护附近同伴'],[6,'标记协同','标记塔不直接攻击'],[8,'工兵逼近','工兵破坏路障更快']]){
 await vm.runInContext(`openKingdomLevel(${index})`,world);drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes(title)&&drawn.some(text=>text.includes(phrase)),`第 ${index+1} 关展示机制说明`);
 assert.equal(vm.runInContext('kingdomLiveBattle()',world),false,'说明期间战斗暂停');
 const coins=vm.runInContext('game.coins',world);tutorialButton('lesson-close');
 assert.equal(vm.runInContext('overlay',world),null);assert.equal(vm.runInContext('game.coins',world),coins,'关闭说明不花费金币');
}
await vm.runInContext('openKingdomLevel(7)',world);
assert.equal(vm.runInContext('overlay',world),null,'第八关直接进入布防，不展示路障教学');
assert.equal(vm.runInContext('kingdomLiveBattle()',world),true,'没有教学弹窗阻挡自动开波');
assert.equal(vm.runInContext('game.barricade.hp',world),0,'仍保留可选的路障机制');
const eighthCoins=vm.runInContext('game.coins',world);
button('barricade-repair');drawn.length=0;vm.runInContext('draw()',world);assert.ok(drawn.includes('确认修复'));
tutorialButton('confirm-cancel');assert.equal(vm.runInContext('game.coins',world),eighthCoins,'取消修复不花费金币');
vm.runInContext('last=100;frame(8100)',world);
assert.equal(vm.runInContext('game.phase',world),'wave','第八关进入后八秒自动开始实战首波');
assert.equal(vm.runInContext('game.queue.length+game.enemies.length',world),16,'自动开始的首波为十六名敌人');
await vm.runInContext('openKingdomLevel(5)',world);vm.runInContext("overlay={type:'welcome',resumeCampaign:true}",world);tutorialButton('welcome-campaign');assert.equal(vm.runInContext('overlay.type',world),'lesson','恢复战役后仍展示新机制');tutorialButton('lesson-close');
vm.runInContext(`(()=>{
 reset(6);battleFeedback=true;game.phase='wave';game.queue=[];
 if(!buildTower(game,0,'marker',content.towers).ok)throw Error('标记塔建造失败');
 const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=200;
 for(let i=0;i<50&&!effects.some(effect=>effect.markerHint);i++)advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent);
 if(!enemy.markTime)throw Error('真实标记未生效');
})()`,world);
assert.equal(vm.runInContext("effects.filter(effect=>effect.text==='已标记 · 配合攻击').length",world),1,'真实标记产生一次协同提示');
vm.runInContext("reportEvent({kind:'marked',marked:game.enemies[0]})",world);
assert.equal(vm.runInContext("effects.filter(effect=>effect.text==='已标记 · 配合攻击').length",world),1,'重复标记不反复刷屏');
vm.runInContext(`(()=>{
 const mark=effects.find(effect=>effect.markerHint),enemy=game.enemies[0];
 drawKingdomBattleMarks({zones:[],bounds:{left:10000,top:10000,right:10100,bottom:10100}},[],[],[mark]);
 if(game.markerHintShown)throw Error('镜头外提示不能标记为已显示');
 effects=effects.filter(effect=>effect!==mark);reportEvent({kind:'marked',marked:enemy});
 const retry=effects.find(effect=>effect.markerHint);if(!retry)throw Error('未显示的提示应允许再次触发');
 drawKingdomBattleMarks({zones:[],bounds:{left:-1000,top:-1000,right:2000,bottom:2000}},[],[],[retry]);
 if(!game.markerHintShown)throw Error('绘制后应标记已显示');
})()`,world);
vm.runInContext("effects=[];reportEvent({kind:'marked',marked:game.enemies[0]})",world);
assert.ok(!vm.runInContext('effects.some(effect=>effect.markerHint)',world),'已显示后不重复提示');
vm.runInContext("(()=>{reset(6);battleFeedback=false;const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=200;reportEvent({kind:'marked',marked:enemy})})()",world);
assert.equal(vm.runInContext('game.markerHintShown',world),undefined,'关闭高光时不显示或消耗首次提示');
vm.runInContext("battleFeedback=true;reportEvent({kind:'marked',marked:game.enemies[0]})",world);
assert.ok(vm.runInContext('effects.some(effect=>effect.markerHint)',world),'重新开启高光后仍可显示提示');
vm.runInContext(`(()=>{
 reset(6);battleFeedback=true;const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=200;
 enemy.markTime=1;enemy.markMultiplier=1.3;
 const hit=resolveCombatHit(game,enemy,{damage:5,sourceSlot:0},60);
 reportEvent({kind:'hit',target:enemy,hit});reportEvent({kind:'hit',target:enemy,hit});
})()`,world);
assert.equal(vm.runInContext("effects.filter(effect=>effect.markerBonus).length",world),1,'真实增伤只产生一个待显示提示');
vm.runInContext(`(()=>{const mark=effects.find(effect=>effect.markerBonus);
 drawKingdomBattleMarks({zones:[],bounds:{left:10000,top:10000,right:10100,bottom:10100}},[],[],[mark]);
 if(game.markerBonusSeen)throw Error('镜头外不能消耗提示');
 effects=[];const enemy=game.enemies[0];const hit=resolveCombatHit(game,enemy,{damage:5,sourceSlot:0},60);
 reportEvent({kind:'hit',target:enemy,hit});
 drawKingdomBattleMarks({zones:[],bounds:{left:-1000,top:-1000,right:2000,bottom:2000}},[],[],effects.filter(effect=>effect.markerBonus));
 if(!game.markerBonusSeen)throw Error('可见提示应记录已显示');effects=[];reportEvent({kind:'hit',target:enemy,hit});
})()`,world);
assert.equal(vm.runInContext('effects.filter(effect=>effect.markerBonus).length',world),0,'显示后不重复提示');
vm.runInContext(`(()=>{
 reset(6);game.wave=2;const enemy=spawnDefenseEnemy(game,content.enemies.goblin);
 enemy.markTime=1;enemy.markMultiplier=1.3;
 resolveCombatHit(game,enemy,{damage:5,sourceSlot:0},60);
 finishDefenseGame(game,false);reportEvent({kind:'finished',win:false});
})()`,world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('标记增伤 1 次 · 漏怪 0 人'),'失守战报展示真实标记增伤命中');
vm.runInContext('reset(6)',world);assert.equal(vm.runInContext('game.markerHits',world),undefined,'重试清除标记增伤统计');
for(const [index,wave,label,absent] of [[5,1,'旗手护同伴','工兵破障'],[8,0,'工兵破障','旗手护同伴']]){
 vm.runInContext(`reset(${index});game.wave=${wave};game.phase='build'`,world);button('scout');drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.some(value=>String(value).includes(label))&&!drawn.some(value=>String(value).includes(absent)),'敌情仅为本波实际出现的特殊敌人标出作用');
 const route=vm.runInContext('layout().overlayButtons.find(item=>item.id.startsWith("scout-route:"))',world);
 tap(route.x+route.w/2,route.y+route.h/2);assert.equal(vm.runInContext('overlay',world),null,'威胁提示不妨碍定位入口');
}
vm.runInContext("campaignProgress.unlocked=14;openKingdomLevel(14)",world);await settleAssets();button('levels');
assert.ok(vm.runInContext("layout().overlayButtons.some(b=>b.id==='campaign:14'&&!b.locked)",world),'终关出现在第三页');
// Boss waves announce their actual routes before a player resumes preparation.
for(const [index,boss,route,warning] of [[9,'攻城督军','主路','督军与工兵将攻击路障'],[14,'王城统帅','北路','另一条路也有敌军']]){
 await vm.runInContext(`openKingdomLevel(${index})`,world);
 vm.runInContext("game.wave=game.l.waves-1;game.phase='build';game.countdown=1;reportEvent({kind:'wave-ended',reward:50})",world);
 if(vm.runInContext("overlay?.type==='blueprint'",world))finishBlueprint();
 drawn.length=0;vm.runInContext('draw()',world);
 assert.equal(vm.runInContext('overlay.type',world),'scout','首领波开始前自动展示敌情');
 assert.ok(drawn.includes(`${boss} · ${route}`)&&drawn.includes(warning),'预告首领路线与战术威胁');
 assert.equal(vm.runInContext('kingdomLiveBattle()',world),false,'阅读敌情期间倒计时暂停');
 assert.ok(vm.runInContext('game.countdown',world)>=8,'关闭后保留调整时间');
 tutorialButton('scout-back');assert.equal(vm.runInContext('overlay',world),null);
}
for(const [index,id,route,label,hintText] of [[9,'siege_boss',null,'攻城督军 · 重伤','攻城督军已受重伤'],[14,'final_boss','north','王城统帅 · 加速','王城统帅加速推进']]){
 await vm.runInContext(`openKingdomLevel(${index})`,world);
 world.bossFixture={id,route};
 vm.runInContext("(()=>{game.phase='wave';game.enemies=[];const unit=spawnDefenseEnemy(game,content.enemies[bossFixture.id],bossFixture.route??undefined);unit.hp=unit.max*.49;unit.markTime=1;advanceDefenseEnemies(game,.01,60,reportEvent)})()",world);
 assert.equal(vm.runInContext('hint',world),hintText,'半血提示与首领行为一致');
 drawn.length=0;combatLabels=[];vm.runInContext('drawKingdomCombatants(50)',world);
 assert.ok(drawn.includes(label),'首领半血状态在单位身边持续可见');
 const bossLabel=combatLabels.find(item=>item.value===label),markLabel=combatLabels.find(item=>item.value==='标');
 assert.ok(markLabel&&Math.abs(markLabel.y-bossLabel.y)>=16,'标记与首领状态文字分开显示');combatLabels=undefined;
}
// The last campaign victory closes the fifteen-level story and preserves its best score on replay.
await vm.runInContext('openKingdomLevel(14)',world);
vm.runInContext('game.wave=game.l.waves;game.lives=8;finishDefenseGame(game,true);reportEvent({kind:"finished",win:true})',world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(`${world.fixture.title} · 战役完成`),'终关结算明确展示游戏名和十五关战役完成');
assert.equal(vm.runInContext('overlay.complete',world),true);assert.equal(vm.runInContext('overlay.nextName',world),undefined);
let finalSave=JSON.parse(saved.get('kingdom-defense-progress-v1'));
assert.ok(finalSave.cleared.includes(14));assert.equal(finalSave.bestLives[14],8);assert.equal(finalSave.level,14);
tutorialButton('retry');
vm.runInContext('game.wave=2;game.lives=0;finishDefenseGame(game,false);reportEvent({kind:"finished",win:false})',world);
assert.equal(JSON.parse(saved.get('kingdom-defense-progress-v1')).bestLives[14],8,'终关失败不覆盖历史最好成绩');
tutorialButton('retry');assert.equal(vm.runInContext('game.i',world),14);assert.equal(vm.runInContext('game.lives',world),10,'失败后可重新挑战');
assert.equal(JSON.parse(saved.get('kingdom-defense-progress-v1')).bestLives[14],8,'重试保留历史最好成绩');
vm.runInContext('game.wave=game.l.waves;game.lives=8;finishDefenseGame(game,true);reportEvent({kind:"finished",win:true})',world);
tutorialButton('retry');assert.equal(vm.runInContext('game.i',world),14);assert.equal(vm.runInContext('game.wave',world),0);
vm.runInContext('game.wave=game.l.waves;game.lives=4;finishDefenseGame(game,true);reportEvent({kind:"finished",win:true})',world);
finalSave=JSON.parse(saved.get('kingdom-defense-progress-v1'));assert.equal(finalSave.bestLives[14],8,'低分重玩不降低成绩');
tutorialButton('levels');assert.ok(vm.runInContext("layout().overlayButtons.some(item=>item.id==='campaign:14'&&item.cleared)",world),'终关完成可返回选关查看成绩');
vm.runInContext('campaignProgress=undefined',world);assert.equal(vm.runInContext('kingdomProgress().bestLives[14]',world),8,'冷读取保留终关最佳成绩');
// A returning player sees a dismissible explanation upon the first supported battle.
saved.delete('kingdom-defense-support-guide-v1');
await vm.runInContext('openKingdomLevel(2)',world);
vm.runInContext('overlay=null;beginDefenseWave(game);reportEvent({kind:"wave-started"})',world);
assert.equal(vm.runInContext('overlay?.type',world),'lesson','首次进入支援战斗自动说明操作');
assert.equal(vm.runInContext('kingdomLiveBattle()',world),false,'说明展示期间战斗暂停');
drawn.length=0;vm.runInContext('draw()',world);assert.ok(drawn.includes('继续战斗'),'战斗中的说明显示正确返回操作');
assert.equal(vm.runInContext('game.supportCharges',world),2,'查看说明不消耗次数');
tutorialButton('lesson-close');assert.equal(vm.runInContext('overlay',world),null);
assert.equal(saved.get('kingdom-defense-support-guide-v1'),'done','关闭说明后下次不重复');
button('support');assert.equal(vm.runInContext('game.supportCharges',world),1,'关闭说明后直接出兵');
vm.runInContext("reset(8);beginDefenseWave(game);reportEvent({kind:'wave-started'})",world);
assert.equal(vm.runInContext('overlay',world),null,'更换关卡后不重复已读说明');
saved.delete('kingdom-defense-support-guide-v1');
vm.runInContext("reset(8);game.countdown=0;advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)",world);
assert.equal(vm.runInContext('overlay?.supportGuide',world),true,'老玩家直接进入后续关卡时自动开波也展示说明');
assert.equal(vm.runInContext('kingdomLiveBattle()',world),false,'自动开波的说明期间停止战斗');
assert.equal(vm.runInContext('game.enemies.length',world),0,'引导弹出后本帧不生成敌人');
assert.equal(vm.runInContext('game.clock',world),0,'引导弹出后本帧不推进波次时钟');
tutorialButton('lesson-close');
assert.equal(vm.runInContext('game.paused',world),false,'关闭引导后继续战斗');
saved.delete('kingdom-defense-support-guide-v1');
vm.runInContext("reset(8);game.countdown=0;advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)",world);
document.hidden=true;documentEvents.visibilitychange();
document.hidden=false;documentEvents.visibilitychange();
drawn.length=0;vm.runInContext('draw()',world);assert.ok(drawn.includes('关闭说明'),'后台返回后正确提示需先关闭说明');
tutorialButton('lesson-close');assert.equal(vm.runInContext('game.paused',world),true,'后台返回后仍需玩家恢复战斗');
tutorialButton('resume');assert.equal(vm.runInContext('game.paused',world),false);
for(const [width,height] of [[568,320],[480,270],[390,844]]){
 for(let index=2;index<15;index++){
  vm.runInContext(`reset(${index});screen.width=${width};screen.height=${height};beginDefenseWave(game);reportEvent({kind:'wave-started'})`,world);
  const buttons=vm.runInContext('layout().buttons',world),support=buttons.find(item=>item.id==='support');
  assert.ok(support,`${index+1} 关 ${width}×${height} 能看到支援按钮`);
  for(const item of buttons.filter(item=>item!==support))assert.ok(
   support.x+support.w<=item.x||item.x+item.w<=support.x||support.y+support.h<=item.y||item.y+item.h<=support.y,
   `${index+1} 关支援按钮不遮挡 ${item.id}`);
 }
}
vm.runInContext('screen.width=390;screen.height=844;resize(true)',world);
for(const version of ['base','flank','armor']){
 vm.runInContext(`reset('ford-trial','south','${version}');beginDefenseWave(game);reportEvent({kind:'wave-started'})`,world);
 assert.equal(vm.runInContext('game.supportCharges',world),undefined,`${version} 试守不继承正式关卡支援`);
 assert.equal(vm.runInContext("layout().buttons.some(item=>item.id==='support')",world),false,`${version} 试守不显示支援按钮`);
}
// In battle the barricade control explains why repairs are unavailable.
await vm.runInContext('openKingdomLevel(7)',world);
vm.runInContext('game.coins=100;game.barricade.hp=30;beginDefenseWave(game);reportEvent({kind:"wave-started"})',world);
assert.ok(vm.runInContext("layout().buttons.some(button=>button.id==='barricade-repair')",world),'战斗中仍可查看路障状态');
button('barricade-repair');assert.equal(vm.runInContext('hint',world),'战斗中无法修复路障');
assert.equal(vm.runInContext('game.coins',world),100);assert.equal(vm.runInContext('game.barricade.hp',world),30);assert.equal(vm.runInContext('overlay',world),null);
vm.runInContext(`(()=>{
 game.barricade.hp=5;game.barricade.treasureGuard=true;
 const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=game.barricade.distance;
 advanceDefenseEnemies(game,.05,60,reportEvent);
})()`,world);
assert.equal(vm.runInContext('game.barricade.hp',world),1,'工具箱在真实致命攻击时保留路障');
assert.equal(vm.runInContext('hint',world),'工具箱保住路障 · 剩余 1 耐久');
assert.equal(vm.runInContext('game.treasureGuardSaves',world),1,'真实保护事件被记录');
assert.ok(vm.runInContext("effects.some(effect=>effect.kind==='battle-mark'&&effect.text==='工具箱保住路障')",world),'保住路障时产生战斗高光');
vm.runInContext(`(()=>{
 game.enemies=[];game.barricade.hp=120;
 const engineer=spawnDefenseEnemy(game,content.enemies.engineer);engineer.d=game.barricade.distance;
 advanceDefenseEnemies(game,.05,60,reportEvent);
})()`,world);
assert.equal(vm.runInContext('hint',world),'工兵破障 · 耐久 −25','工兵实际攻击时显示耐久损失');
assert.equal(vm.runInContext('game.barricade.hp',world),95,'提示与真实耐久一致');
assert.equal(vm.runInContext('game.barricade.engineerAlert',world),2,'工兵破障时状态按钮保留两秒警示');
assert.ok(vm.runInContext("effects.some(effect=>effect.kind==='battle-mark'&&effect.text==='工兵破障 · −25')",world),'工兵破障使用独立战斗高光');
assert.ok(vm.runInContext('!!layout().hint',world),'当前测试视口保留工兵破障的 HUD 提示，战斗高光无空位时仍可查看');
assert.ok(vm.runInContext("layout().buttons.some(button=>button.id==='barricade-repair')",world),'当前测试视口保留路障状态入口');
vm.runInContext(`(()=>{
 const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=game.barricade.distance;
 advanceDefenseEnemies(game,.05,60,reportEvent);
})()`,world);
assert.ok(vm.runInContext("effects.some(effect=>effect.kind==='battle-mark'&&effect.text==='工兵破障 · −25')",world),'普通敌人后续攻击不会抹去工兵高光');
assert.ok(vm.runInContext('game.barricade.engineerAlert>0',world),'其他敌人攻击不抹去工兵警示');
vm.runInContext('reportEvent({kind:"step-start",dt:2.1})',world);
assert.equal(vm.runInContext('game.barricade.engineerAlert',world),0,'警示随战斗时间过期');
vm.runInContext(`(()=>{
 game.enemies=[];game.barricade.hp=5;game.barricade.treasureGuard=true;
 const engineer=spawnDefenseEnemy(game,content.enemies.engineer);engineer.d=game.barricade.distance;
 advanceDefenseEnemies(game,.05,60,reportEvent);
})()`,world);
assert.equal(vm.runInContext('hint',world),'工具箱保住路障 · 剩余 1 耐久','宝物生效时优先显示实际保护');
vm.runInContext('game.enemies=[];game.barricade.hp=30',world);
vm.runInContext("game.loot.held='ballista'",world);button('loot');
assert.equal(vm.runInContext('game.loot.placing',world),true);
button('support');
assert.equal(vm.runInContext('game.loot.placing',world),false,'出兵取消弩车选点');
assert.equal(vm.runInContext('game.supportCharges',world),1,'点击直接消耗一次支援');
assert.equal(vm.runInContext('game.support.soldiers.length',world),2);
assert.equal(vm.runInContext('game.supportSelecting',world),false,'无需选点');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('沿路迎敌'),'支援按钮显示行军状态');
button('support');assert.equal(vm.runInContext('hint',world),'援军仍在场，撤离后可再次召唤');
vm.runInContext("game.phase='build'",world);drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('在场 · 波间暂停'),'波间援军停止移动');
drawn.length=0;vm.runInContext("game.phase='wave';game.supportCharges=0;draw()",world);
assert.ok(!vm.runInContext("layout().buttons.some(item=>item.id==='support')",world),'次数为零时即使援军在场也隐藏按钮');
vm.runInContext("reset(7);overlay=null;hint='金币不足';hintToastText='';last=100;frame(150)",world);
assert.equal(vm.runInContext('kingdomVisibleHint()',world),'金币不足','操作反馈先显示');
vm.runInContext('frame(4000)',world);
assert.equal(vm.runInContext('kingdomVisibleHint()',world),'','普通反馈超时后隐藏');
vm.runInContext("game.loot.placing=true;game.countdown=null;hint='点击亮起的空地基部署援军';frame(4050);frame(9000)",world);
assert.equal(vm.runInContext('kingdomVisibleHint()',world),'点击亮起的空地基部署援军','操作尚未完成时保留选点提示');
for(const ending of ['arrived','soldiers']){
 vm.runInContext(`(()=>{
  reset(7);beginDefenseWave(game);
  deployDefenseSupport(game,content.barracks);
  performHud('support');
  if('${ending}'==='arrived')for(const soldier of game.support.soldiers)soldier.distance=0;
  else game.support.soldiers=[];
  advanceDefenseSupport(game,.05,enemy=>positionAlongPath(game.l.path,enemy.d),reportEvent);
 })()`,world);
 assert.equal(vm.runInContext('game.support',world),null,`${ending} 后援军撤离`);
 assert.equal(vm.runInContext('hint',world),ending==='arrived'?'援军抵达道路尽头':'援军全部阵亡',`${ending} 后解释撤离原因`);
 assert.ok(vm.runInContext(`effects.some(effect=>effect.kind==='battle-mark'&&effect.text==='${ending==='arrived'?'援军抵达道路尽头':'援军全部阵亡'}')`,world),'撤离原因产生独立高光');
 vm.runInContext("game.phase='build';reportEvent({kind:'wave-ended',reward:50})",world);
 assert.match(vm.runInContext('hint',world),ending==='arrived'?/援军撤离/:/援军阵亡/,'波末补给不会抹掉同波撤离原因');
}
vm.runInContext("reset(7);game.wave=2;game.phase='wave';reportEvent({kind:'support-ended',reason:'defeated'});game.phase='build';reportEvent({kind:'wave-ended',reward:50});draw()",world);
assert.ok(drawn.includes('援军阵亡 · 宝物仅本关生效'),'宝物弹窗保留同波援军撤离原因');
vm.runInContext("reset(4);game.wave=1;game.phase='wave';waveLeaks={north:2,south:1};reportEvent({kind:'support-ended',reason:'defeated'});game.phase='build';reportEvent({kind:'wave-ended',reward:50})",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(vm.runInContext('layout().supportNotice',world),'双路漏怪战报不隐藏援军撤离');
assert.ok(drawn.includes('援军阵亡'),'双路漏怪时实际绘制撤离原因');
vm.runInContext(`(()=>{
 reset(7);beginDefenseWave(game);
 const point=positionAlongPath(game.l.path,300);
 if(!deployDefenseSupport(game,content.barracks).ok)throw Error('援军部署失败');
 const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=300;
 for(let tick=0;tick<300&&!game.supportBlocks;tick++)advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent);
 if(!enemy.blockedBy)throw Error('援军未实际拦截');
 finishDefenseGame(game,false);reportEvent({kind:'finished',win:false});
})()`,world);
assert.equal(vm.runInContext('game.supportBlocks',world),1,'真实援军拦截只记一名敌人');
assert.ok(vm.runInContext("overlay.battleFacts.includes('援军拦截 1 人')",world),'真实拦截进入失守战报');
drawn.length=0;vm.runInContext('reset(7);drawKingdomRouteFlags(game.l.paths)',world);
assert.ok(drawn.includes('敌军入口'),'第八关首波布防时直接标出主路入口');
drawn.length=0;vm.runInContext("game.phase='wave';drawKingdomRouteFlags(game.l.paths)",world);
assert.ok(!drawn.includes('敌军入口'),'战斗开始后收起开局入口标识');
vm.runInContext("reset(7);game.wave=1;game.phase='build';overlay=nextKingdomWaveScout();draw()",world);
assert.equal(vm.runInContext('overlay.pacing',world),'敌军密集出场 · 掠夺者较快','第八关第二波敌情说明实际敌群节奏与速度');
assert.ok(drawn.includes('敌军密集出场 · 掠夺者较快'),'敌情界面呈现节奏提示');
drawn.length=0;vm.runInContext("waveLeaks.main=6;overlay=nextKingdomWaveScout();draw()",world);
assert.ok(drawn.includes('上波漏6 · 查看入口 ›'),'单路漏怪按钮如实说明其定位入口的作用');
assert.ok(!drawn.includes('上波漏6 · 去补防 ›'),'单路入口不冒充自动补防');
vm.runInContext('reset(7);game.wave=2',world);
assert.equal(vm.runInContext('nextKingdomWaveScout().pacing',world),null,'提示不误用于其他波次');
vm.runInContext('reset(7)',world);assert.equal(vm.runInContext('game.supportCharges',world),2,'重试恢复援军次数');
// The key-wave reward does not consume or overwrite the existing item slot.
const rewardSteps=vm.runInContext(`(()=>{
 reset(7);game.wave=2;game.phase='wave';game.waveReward=50;game.waveStartLives=game.lives;game.queue=[];game.enemies=[];
 let steps=0;
 advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},event=>{
  if(event.kind==='step-start')steps++;
  return reportEvent(event);
 });
 return steps;
})()`,world);
assert.equal(vm.runInContext('overlay.type',world),'treasure','正常结算第二波后展示宝物');
assert.equal(rewardSteps,1,'宝物弹出后同一帧内不再推进战斗子步');
vm.runInContext('reset(7)',world);
vm.runInContext("game.wave=2;game.phase='build';game.loot.held='order';reportEvent({kind:'wave-ended',reward:50})",world);
assert.equal(vm.runInContext('overlay.type',world),'treasure','第二波后选择宝物');
assert.equal(vm.runInContext('game.loot.held',world),'order','宝物不占用原道具槽');
assert.equal(vm.runInContext('layout().overlayButtons.length',world),3,'提供三个选项');
const treasureId=vm.runInContext("overlay.options.findIndex(item=>item.id==='coins')",world);
assert.ok(treasureId>=0,'至少包含金币保底');
const beforeTreasure=vm.runInContext('game.coins',world);
tutorialButton(`treasure:${treasureId}`);
assert.equal(vm.runInContext('overlay.type',world),'blueprint','宝物后进入图纸选择');
finishBlueprint();
assert.equal(vm.runInContext('overlay',world),null);
assert.equal(vm.runInContext('game.coins',world),beforeTreasure+40,'选择金币保底到账');
assert.equal(vm.runInContext('game.loot.held',world),'order');
vm.runInContext("reset(4);game.wave=2;game.phase='build';waveLeaks={north:2,south:1};reportEvent({kind:'wave-ended',reward:50});draw()",world);
assert.ok(drawn.includes('建攻击塔装备')&&drawn.includes('3击追加半伤'),'双路漏怪时宝物选项说明黄金枪条件和效果');
const fifthSpear=vm.runInContext("overlay.options.findIndex(item=>item.id==='spear')",world);
tutorialButton(`treasure:${fifthSpear}`);
finishBlueprint();
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(vm.runInContext('layout().spearHint',world),'双路漏怪卡出现时黄金枪提示有独立位置');
assert.ok(drawn.includes('先建攻击塔，再装备黄金枪'),'选择后实际绘制黄金枪提示');
vm.runInContext("selectKingdomSite(0);performHud('build:archer')",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('点穿刺图标装备黄金枪'),'双路漏怪卡出现时建塔后提示仍可见');
vm.runInContext('selectKingdomSite(0)',world);drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('点穿刺图标装备黄金枪'),'选中新塔后仍显示装备操作提示');
assert.equal(vm.runInContext("KINGDOM_TREASURES.find(item=>item.id==='banner').description",world),'标记后 · 穿刺+25%','旗帜明确依赖既有标记及增伤');
assert.equal(vm.runInContext("KINGDOM_TREASURES.find(item=>item.id==='kit').description",world),'修障减10金 · 致破留1点（1次）','工具箱说明首次致命伤后的耐久');
vm.runInContext("reset(7);game.wave=2;game.phase='build';game.coins=100;reportEvent({kind:'wave-ended',reward:50});overlay.options=[KINGDOM_TREASURES.find(item=>item.id==='kit')]",world);
tutorialButton('treasure:0');
assert.equal(vm.runInContext('game.barricade.repairCost',world),30,'工具箱降低实际修复价格');
finishBlueprint();
button('barricade-repair');tutorialButton('confirm-cancel');
assert.equal(vm.runInContext('game.treasureRepairSavings',world),undefined,'取消修复不计节省');
button('barricade-repair');tutorialButton('confirm-accept');
assert.equal(vm.runInContext('game.treasureRepairSavings',world),10,'成功修复按原价和实付差额计节省');
vm.runInContext('game.barricade.hp=20;game.coins=0',world);button('barricade-repair');
assert.equal(vm.runInContext('game.treasureRepairSavings',world),10,'金币不足不计节省');
vm.runInContext('game.coins=100',world);button('barricade-repair');tutorialButton('confirm-accept');
assert.equal(vm.runInContext('game.treasureRepairSavings',world),20,'多次成功修复累计真实节省');
vm.runInContext('game.wave=4;finishDefenseGame(game,false);reportEvent({kind:"finished",win:false})',world);
assert.ok(vm.runInContext("overlay.battleFacts.includes('修障节省 20 金')",world),'失守结算保留真实节省');
vm.runInContext('reset(7);game.treasure="kit";game.treasureRepairSavings=20;game.wave=4;finishDefenseGame(game,true);reportEvent({kind:"finished",win:true})',world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('修障节省 20 金 · 漏怪 0 人'),'胜利结算展示修障节省');
vm.runInContext('reset(7)',world);assert.equal(vm.runInContext('game.treasureRepairSavings',world),undefined,'重试清除本局节省');
vm.runInContext("reset(7);game.wave=2;game.phase='build';reportEvent({kind:'wave-ended',reward:50});overlay.options=[KINGDOM_TREASURES.find(item=>item.id==='spear')]",world);
tutorialButton('treasure:0');
assert.equal(vm.runInContext('hint',world),'先建攻击塔，再装备黄金枪','无攻击塔时提示先建塔');
finishBlueprint();
vm.runInContext("game.countdown=1;selectKingdomSite(0);last=1000;frame(2000)",world);
assert.equal(vm.runInContext('game.countdown',world),1,'待装备时打开空地菜单保留倒计时');
vm.runInContext("performHud('build:archer');frame(3000)",world);
assert.equal(vm.runInContext('selected',world),0,'新建攻击塔保持选中');
assert.equal(vm.runInContext('game.countdown',world),1,'建塔后仍保留装备时间');
assert.equal(vm.runInContext('hint',world),'点穿刺图标装备黄金枪','建成攻击塔后提示下一步');
assert.ok(vm.runInContext("hudItems(selectedKingdomBuilding()).some(item=>item.id==='equip-spear')",world),'新塔可以装备黄金枪');
const spearViewport={...viewport},spearPortrait=portraitViewport.matches;
Object.assign(viewport,{width:568,height:320,left:0,top:0});portraitViewport.matches=false;
vm.runInContext("resize(true);reset(7);game.treasure='spear';game.countdown=1;camera.fit=true;configureCamera()",world);
let spearSite=vm.runInContext('game.l.slots[0]',world);mapTap(...spearSite);
assert.equal(vm.runInContext('kingdomSpearCountdownHeld()',world),true,'短横屏点空地打开菜单后暂缓开波');
button('build:archer');
assert.equal(vm.runInContext('selected',world),0,'触控建塔后保持选中');
assert.equal(vm.runInContext('kingdomSpearCountdownHeld()',world),true,'触控建塔后仍暂缓开波');
button('equip-spear');tutorialButton('confirm-accept');
assert.equal(vm.runInContext('game.spearTower.slot',world),0,'短横屏可触控确认装备');
vm.runInContext("reset(7);game.treasure='spear';game.countdown=1;camera.fit=true;configureCamera()",world);
spearSite=vm.runInContext('game.l.slots[0]',world);mapTap(...spearSite);button('start');
assert.equal(vm.runInContext('game.phase',world),'wave','空地菜单暂停期间仍可触控主动开波');
Object.assign(viewport,spearViewport);portraitViewport.matches=spearPortrait;vm.runInContext('resize(true)',world);
vm.runInContext("reset(7);game.coins=1000;buildTower(game,0,'marker',content.towers);buildBarracks(game,1,content.barracks);game.wave=2;game.phase='build';reportEvent({kind:'wave-ended',reward:50});overlay.options=[KINGDOM_TREASURES.find(item=>item.id==='spear')]",world);
tutorialButton('treasure:0');
assert.equal(vm.runInContext('hint',world),'先建攻击塔，再装备黄金枪','仅有标记塔和兵营时提示先建攻击塔');
vm.runInContext("selectKingdomSite(2);performHud('build:marker')",world);
assert.notEqual(vm.runInContext('hint',world),'点穿刺图标装备黄金枪','建造标记塔不误导为可装备目标');
vm.runInContext('reset(7)',world);assert.equal(vm.runInContext('game.treasure',world),null,'重试清空宝物');
vm.runInContext("buildTower(game,0,'archer',content.towers);game.wave=2;game.phase='build';reportEvent({kind:'wave-ended',reward:50})",world);
vm.runInContext("overlay.options=[...KINGDOM_TREASURES.filter(item=>item.id==='spear'),...overlay.options]",world);
const spearChoice=vm.runInContext("overlay.options.findIndex(item=>item.id==='spear')",world);
tutorialButton(`treasure:${spearChoice}`);
finishBlueprint();
vm.runInContext('game.countdown=1;selectKingdomSite(0);last=1000;frame(1500);frame(2000)',world);
assert.equal(vm.runInContext('game.countdown',world),1,'选中可装备塔时保留自动开波剩余时间');
assert.equal(vm.runInContext('hudView().repairCountdownHeld',world),true,'开波按钮显示倒计时暂停');
assert.match(vm.runInContext('hint',world),/装备黄金枪/);button('equip-spear');tutorialButton('confirm-accept');
assert.equal(vm.runInContext('kingdomSpearCountdownHeld()',world),false,'装备后恢复计时');
assert.equal(vm.runInContext('game.spearTower.slot',world),0,'黄金枪由玩家选塔装备');
assert.match(vm.runInContext('kingdomBuildingInfo(selectedKingdomBuilding()).title',world),/黄金枪/,'选中装备塔可查看黄金枪状态');
const spearMarkers=()=>vm.runInContext(`(()=>{
 const glyph=drawKingdomGlyph,marks=[];
 try{drawKingdomGlyph=(ctx,id,x,y,size,color)=>{if(id==='pierce'&&color===KINGDOM_UI.gold)marks.push({x,y});return glyph(ctx,id,x,y,size,color)};draw();}
 finally{drawKingdomGlyph=glyph;}
 return marks;
})()`,world);
assert.equal(spearMarkers().length,1,'战场为装备塔显示唯一黄金枪标识');
vm.runInContext('game.coins=500',world);button('upgrade');
assert.equal(vm.runInContext('game.spearTower.level',world),1,'升级保留黄金枪');
assert.match(vm.runInContext('kingdomBuildingInfo(selectedKingdomBuilding()).title',world),/黄金枪/,'升级后仍显示装备状态');
assert.equal(spearMarkers().length,1,'升级后战场标识保留');
button('remove');tutorialButton('confirm-accept');
assert.equal(vm.runInContext('game.spearTower',world),null,'出售后可重新装备');
assert.equal(vm.runInContext('game.treasure',world),'spear');
assert.equal(spearMarkers().length,0,'出售后战场不再显示旧塔标识');
vm.runInContext("buildTower(game,1,'archer',content.towers);selectKingdomSite(1)",world);
assert.equal(vm.runInContext('kingdomSpearCountdownHeld()',world),true,'重新指定时同样暂缓计时');
vm.runInContext("performHud('close-selection')",world);assert.equal(vm.runInContext('kingdomSpearCountdownHeld()',world),false,'关闭菜单恢复计时');
vm.runInContext('selectKingdomSite(1)',world);
button('equip-spear');tutorialButton('confirm-accept');
assert.equal(vm.runInContext('game.spearTower.slot',world),1,'出售后可指定另一座塔');
assert.equal(spearMarkers().length,1,'重新装备后只显示新塔标识');
button('upgrade');button('upgrade');
vm.runInContext('repairSlots=[1]',world);
const markerSpacing=vm.runInContext(`(()=>{
 const glyph=drawKingdomGlyph,marks=[];
 try{drawKingdomGlyph=(ctx,id,x,y,size,color)=>{if(color===KINGDOM_UI.gold&&['pierce','rank','upgrade'].includes(id))marks.push({id,x,y,size});return glyph(ctx,id,x,y,size,color)};draw();}
 finally{drawKingdomGlyph=glyph;}
 const spear=marks.find(mark=>mark.id==='pierce');
 return marks.filter(mark=>mark.id!=='pierce').map(mark=>Math.hypot(spear.x-mark.x,spear.y-mark.y)*camera.scale);
})()`,world);
assert.ok(markerSpacing.length>=3&&markerSpacing.every(distance=>distance>15),'黄金枪标识避开三级塔等级点与补防标记');
vm.runInContext('repairSlots=[]',world);
vm.runInContext("reset(7);buildTower(game,0,'archer',content.towers);game.treasure='spear';game.countdown=1;selectKingdomSite(0);last=1000;frame(2000);performHud('close-selection');frame(10000)",world);
assert.equal(vm.runInContext('game.countdown',world),1,'关闭菜单后的首帧不会消耗暂停期间的时间');
vm.runInContext('frame(10500)',world);
assert.ok(vm.runInContext('game.countdown<1&&game.phase==="build"',world),'关闭菜单后倒计时继续');
vm.runInContext("selectKingdomSite(0);performHud('start')",world);
assert.equal(vm.runInContext('game.phase',world),'wave','暂停倒计时时仍可主动开波');
vm.runInContext(`(()=>{
 reset(7);game.coins=1000;game.treasure='spear';game.countdown=2;camera.fit=true;configureCamera();
 buildBarracks(game,0,content.barracks);buildTower(game,1,'marker',content.towers);
 const temporary=buildTower(game,2,'ballista',content.towers).tower;temporary.reinforcementTime=12;
})()`,world);
for(const slot of [0,1,2]){
 vm.runInContext(`selectKingdomSite(${slot})`,world);
 assert.equal(vm.runInContext('kingdomSpearCountdownHeld()',world),false,'兵营、标记塔和临时弩车不能装备黄金枪，也不暂停计时');
}
vm.runInContext("buildTower(game,3,'archer',content.towers);selectKingdomSite(3);game.countdown=null",world);
assert.equal(vm.runInContext('kingdomSpearCountdownHeld()',world),false,'手动开波模式不显示倒计时暂停');
vm.runInContext('reset(7)',world);
assert.equal(vm.runInContext('kingdomTreasureOptions({barricade:null}).length',world),3,'候选不足也提供三项可选奖励');
assert.deepEqual(Array.from(vm.runInContext('content.levels.map(level=>level.treasureWave??0)',world)),[0,0,0,0,2,2,2,2,2,2,2,2,2,2,2],'宝物从第五关起逐步开放');
for(const index of [4,5]){
 vm.runInContext(`reset(${index});game.wave=2;game.phase='build';reportEvent({kind:'wave-ended',reward:50})`,world);
 assert.equal(vm.runInContext("overlay.options.some(item=>item.id==='banner')",world),false,`${index+1} 关没有无法生效的穿甲旗帜`);
 assert.equal(vm.runInContext('overlay.options.length',world),3,'候选不足时金币补足三个选项');
}
vm.runInContext("reset(6);game.wave=2;game.phase='build';reportEvent({kind:'wave-ended',reward:50})",world);
assert.ok(vm.runInContext("overlay.options.some(item=>item.id==='banner')",world),'已解锁但尚未建造标记塔时可选择旗帜');
await vm.runInContext('openKingdomLevel(4)',world);
vm.runInContext("game.wave=2;game.phase='build';game.countdown=5;reportEvent({kind:'wave-ended',reward:50})",world);
assert.equal(vm.runInContext('overlay?.type',world),'treasure','第五关奖励按候选波次出现');
assert.equal(vm.runInContext('game.countdown',world),null,'奖励选择期间倒计时暂停');
const campaignCoins=vm.runInContext("overlay.options.findIndex(item=>item.id==='coins')",world);
tutorialButton(`treasure:${campaignCoins}`);
finishBlueprint();
assert.equal(vm.runInContext('game.countdown',world),5,'领取后恢复既有倒计时');
// Returning from the background must retain the pending choice and stay paused after selecting it.
vm.runInContext("reset(4);game.wave=2;game.phase='build';game.countdown=5;reportEvent({kind:'wave-ended',reward:50})",world);
const backgroundOptions=Array.from(vm.runInContext('overlay.options.map(item=>item.id)',world));
const backgroundCoins=vm.runInContext('game.coins',world);
document.hidden=true;documentEvents.visibilitychange();
vm.runInContext("performHud('treasure:0');frame(12000);frame(16000)",world);
assert.equal(vm.runInContext('game.coins',world),backgroundCoins,'后台不能领取宝物');
assert.equal(vm.runInContext('game.countdown',world),null,'后台不推进自动开波');
document.hidden=false;documentEvents.visibilitychange();
assert.deepEqual(Array.from(vm.runInContext('overlay.options.map(item=>item.id)',world)),backgroundOptions,'回到前台保留原来的宝物候选');
const resumedCoins=vm.runInContext("overlay.options.findIndex(item=>item.id==='coins')",world);
tutorialButton(`treasure:${resumedCoins}`);
assert.equal(vm.runInContext('game.coins',world),backgroundCoins+40,'回到前台可领取原来的奖励');
finishBlueprint();
assert.equal(vm.runInContext('game.paused',world),true,'领取后仍需玩家主动继续');
assert.equal(vm.runInContext('game.countdown',world),5,'暂停时保留波间倒计时');
vm.runInContext('frame(20000);frame(22000)',world);
assert.equal(vm.runInContext('game.countdown',world),5,'主动继续之前倒计时不减少');
tutorialButton('resume');
assert.equal(vm.runInContext('game.paused',world),false);
vm.runInContext("game.wave=game.l.waves;finishDefenseGame(game,true);reportEvent({kind:'finished',win:true});draw()",world);
assert.equal(vm.runInContext('overlay.barricadeChallenge',world),undefined,'没有路障的关卡不展示路障挑战');
assert.ok(vm.runInContext('overlay.battleFacts.length>=2',world),'无特殊事件时至少展示两项实际战绩');
vm.runInContext("reset(4);game.wave=2;game.lives=0;finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
assert.ok(vm.runInContext('overlay.battleFacts.length>=2',world),'失败且无特殊事件仍展示两项实际战绩');
vm.runInContext("reset(7);game.wave=2;reportEvent({kind:'goal-contact'});reportEvent({kind:'goal-contact'});game.wave=3;reportEvent({kind:'goal-contact'});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
assert.equal(vm.runInContext('overlay.battleFacts[0]',world),'第2波漏怪 2 人','战报指出漏怪最多的实际波次');
assert.ok(vm.runInContext("overlay.battleFacts.includes('漏怪 3 人')",world),'战报继续保留全局漏怪数');
vm.runInContext('reset(7)',world);
assert.equal(vm.runInContext('game.leaksByWave',world),undefined,'重试清除上一局每波漏怪');
vm.runInContext("reset(8);game.wave=4;game.barricade.hp=120;finishDefenseGame(game,true);reportEvent({kind:'finished',win:true})",world);
assert.equal(vm.runInContext('overlay.barricadeChallenge',world),undefined,'未配置挑战的路障关卡不出现挑战结果');
vm.runInContext('reset(7)',world);button('pause');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('挑战：胜利时路障仍有耐久'),'关闭关卡说明后可在暂停界面再次查看挑战目标');
const challengeViewport={...viewport},challengeOrientation=portraitViewport.matches;
Object.assign(viewport,{width:480,height:270,left:0,top:0});portraitViewport.matches=false;window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext('resize(true)',world);
combatLabels=[];vm.runInContext('draw()',world);
assert.ok(combatLabels.find(item=>item.value==='挑战：胜利时路障仍有耐久').y+8<vm.runInContext('layout().overlayButtons[0].y',world),'短屏挑战目标不遮挡暂停操作');combatLabels=null;
delete window.kingdomInsets;Object.assign(viewport,challengeViewport);portraitViewport.matches=challengeOrientation;vm.runInContext('resize(true)',world);tutorialButton('resume');
vm.runInContext("game.phase='wave';game.barricade.hp=0",world);button('pause');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('挑战：胜利时路障仍有耐久'),'战斗中路障破损后仍可查看挑战目标');tutorialButton('resume');
vm.runInContext('reset(8)',world);button('pause');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(!drawn.includes('挑战：胜利时路障仍有耐久'),'没有配置挑战的关卡不展示目标');tutorialButton('resume');
await vm.runInContext('openKingdomLevel(9)',world);
vm.runInContext("game.levelConfig={...game.levelConfig,treasureWave:4};game.wave=4;game.phase='build';game.countdown=null;reportEvent({kind:'wave-ended',reward:50})",world);
assert.equal(vm.runInContext('overlay?.type',world),'treasure','宝物与首领预告同波时先选择奖励');
const beforeBossChoice=vm.runInContext("overlay.options.findIndex(item=>item.id==='coins')",world);
tutorialButton(`treasure:${beforeBossChoice}`);
finishBlueprint();
assert.equal(vm.runInContext('overlay?.type',world),'scout','奖励后保留首领预告');
assert.ok(vm.runInContext('overlay.bossNotice',world));
for(const [index,id,portrait] of [[9,'siege_boss','siegeunique'],[14,'final_boss','royalunique']]){
 vm.runInContext(`reset(${index});game.wave=4`,world);
 assert.equal(vm.runInContext(`nextKingdomWaveScout().routes.flatMap(route=>route.units).find(unit=>unit.id==='${id}').sprite`,world),portrait,'首领敌情使用对应候选头像');
}
// The result reports observed events and a challenge which does not affect victory.
vm.runInContext("reset(7);game.wave=2;game.phase='build';game.countdown=5;reportEvent({kind:'wave-ended',reward:50})",world);
assert.equal(vm.runInContext('game.countdown',world),null,'选择宝物期间暂停自动开波');
assert.equal(vm.runInContext('overlay.countdown',world),5,'宝物弹窗保存波间倒计时');
const offeredLabels=Array.from(vm.runInContext('overlay.options.map(item=>item.label)',world));
const resultChoice=vm.runInContext("overlay.options.findIndex(item=>item.id==='coins')",world);
tutorialButton(`treasure:${resultChoice}`);
assert.equal(vm.runInContext('overlay.type',world),'blueprint','宝物后选择塔图纸');
assert.equal(vm.runInContext('game.countdown',world),null,'选择图纸期间倒计时仍暂停');
finishBlueprint();
assert.equal(vm.runInContext('game.countdown',world),5,'选完图纸后恢复倒计时');
vm.runInContext("game.barricade.hp=30;game.wave=4;reportEvent({kind:'support-block'});if(game.supportBlocks)throw Error('无敌人事件不能计数');const intercepted={};reportEvent({kind:'support-block',enemy:intercepted});reportEvent({kind:'support-block',enemy:intercepted});reportEvent({kind:'goal-contact',contact:{}});game.spearStats={damage:23,kills:1};battleFeedback=false;for(const count of [2,4,3])reportEvent({kind:'multi-kill',count,towerType:'cannon',sourceSlot:0});battleFeedback=true;finishDefenseGame(game,true);reportEvent({kind:'finished',win:true});draw()",world);
assert.ok(drawn.includes('援军拦截 1 人 · 黄金枪伤害 23'),'结算优先展示真实战斗亮点');
assert.ok(drawn.includes('挑战完成 · 路障仍有耐久'),'胜利时路障尚有耐久即可完成挑战');
assert.ok(vm.runInContext('layout().overlayButtons.some(b=>b.id==="battle-details")',world),'可查看详细战绩');
assert.ok(vm.runInContext('layout().overlayButtons.some(b=>b.id==="levels")',world),'胜利后仍可返回选关');
tutorialButton('battle-details');assert.equal(vm.runInContext('overlay.battleDetails',world),true);
assert.equal(vm.runInContext('overlay.nextIn',world),null,'打开详情后不自动切关');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('黄金枪伤害 23 · 单次多杀 4 人'),'详情显示最大单次多杀而非累加');
assert.ok(drawn.includes('漏怪 1 人 · 路障 30/120'),'详情保留全局漏怪和路障耐久');
 tutorialButton('battle-details-page');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('黄金枪击杀 1 人'),'新增波次记录后额外战绩仍可翻页查看');
 tutorialButton('battle-details-page');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(`宝物：${offeredLabels.join('、')} · 选金币补给`),'战报保留真实的候选顺序和选择');
vm.runInContext("overlay.battleFacts=['援军拦截 1 人','标记增伤 2 次','黄金枪伤害 23','单次多杀 4 人','漏怪 1 人','路障 30/120'];game.spearStats={damage:23,kills:1}",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('漏怪 1 人 · 路障 30/120')&&!drawn.includes('黄金枪击杀 1 人'),'大量战绩每行最多两项');
tutorialButton('battle-details-page');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('黄金枪击杀 1 人'),'额外战绩可通过翻页查看');
const pagedViewport={...viewport},pagedOrientation=portraitViewport.matches;
Object.assign(viewport,{width:480,height:270,left:0,top:0});portraitViewport.matches=false;window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext("game.supportLastEnd={wave:1,reason:'expired'};resize(true)",world);
const pageButtons=vm.runInContext('layout().overlayButtons',world);
assert.equal(pageButtons.length,3,'短屏详情同时提供返回、翻页和援军记录');
for(let i=0;i<pageButtons.length;i++){assert.ok(pageButtons[i].w>=44&&pageButtons[i].h>=44,'短屏按钮可触摸');if(i)assert.ok(pageButtons[i-1].x+pageButtons[i-1].w<=pageButtons[i].x,'短屏按钮互不重叠');}
tutorialButton('support-details');tutorialButton('support-details-back');assert.equal(vm.runInContext('overlay.battleDetailsPage',world),1,'查看援军记录返回后保持当前页');
delete window.kingdomInsets;Object.assign(viewport,pagedViewport);portraitViewport.matches=pagedOrientation;vm.runInContext('resize(true)',world);
tutorialButton('battle-details-page');
vm.runInContext("delete game.supportLastEnd;overlay.battleFacts=['援军拦截 1 人','黄金枪伤害 23','单次多杀 4 人','漏怪 1 人','路障 30/120']",world);
assert.ok(!vm.runInContext("layout().overlayButtons.some(item=>item.id==='support-details')",world),'没有撤离事件时不展示援军记录入口');
const previousViewport={...viewport},previousOrientation=portraitViewport.matches;
Object.assign(viewport,{width:480,height:270,left:0,top:0});portraitViewport.matches=false;
vm.runInContext('resize(true)',world);combatLabels=[];vm.runInContext('draw()',world);
const treasureReport=combatLabels.find(item=>item.value.startsWith('宝物：'));combatLabels=null;
assert.ok(treasureReport&&treasureReport.y+7<vm.runInContext('layout().overlayButtons[0].y',world),'短横屏宝物记录不遮挡返回按钮');
window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext('resize(true)',world);
combatLabels=[];vm.runInContext('draw()',world);
const safeTreasureReport=combatLabels.find(item=>item.value.startsWith('宝物：'));combatLabels=null;
assert.ok(safeTreasureReport&&safeTreasureReport.y+7<vm.runInContext('layout().overlayButtons[0].y',world),'安全区缩小战报时宝物记录不遮挡返回按钮');
delete window.kingdomInsets;
Object.assign(viewport,previousViewport);portraitViewport.matches=previousOrientation;vm.runInContext('resize(true)',world);
tutorialButton('battle-details-back');
vm.runInContext("reset(7);game.wave=2;reportEvent({kind:'support-ended',reason:'defeated'});game.wave=4;finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
tutorialButton('battle-details');tutorialButton('support-details');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('第 2 波 · 援军全部阵亡'),'失败后可回看真实撤离原因和波次');
tutorialButton('support-details-back');assert.equal(vm.runInContext('overlay.battleDetails&&!overlay.supportDetails',world),true,'可返回完整战绩');
vm.runInContext("reset(7);game.wave=3;reportEvent({kind:'support-ended',reason:'expired'});game.wave=4;finishDefenseGame(game,true);reportEvent({kind:'finished',win:true})",world);
tutorialButton('battle-details');
const reportViewport={...viewport},reportOrientation=portraitViewport.matches;
Object.assign(viewport,{width:480,height:270,left:0,top:0});portraitViewport.matches=false;window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext('resize(true)',world);
const detailButtons=vm.runInContext('layout().overlayButtons',world);
assert.equal(detailButtons.length,2,'短屏战绩页有两个独立入口');
assert.ok(detailButtons[0].x+detailButtons[0].w<=detailButtons[1].x,'两个入口互不重叠');
tutorialButton('support-details');drawn.length=0;combatLabels=[];vm.runInContext('draw()',world);
assert.ok(drawn.includes('第 3 波 · 援军时间结束'),'胜利后可回看自然撤离');
assert.ok(combatLabels.find(item=>item.value==='第 3 波 · 援军时间结束').y+8<vm.runInContext('layout().overlayButtons[0].y',world),'短屏安全区内记录不遮挡返回按钮');combatLabels=null;
tutorialButton('support-details-back');assert.equal(vm.runInContext('overlay.supportDetails',world),false,'短屏可点返回战绩');
delete window.kingdomInsets;Object.assign(viewport,reportViewport);portraitViewport.matches=reportOrientation;vm.runInContext('resize(true)',world);
vm.runInContext("reset(7);game.wave=2;game.phase='build';reportEvent({kind:'wave-ended',reward:50})",world);
const lossOptions=Array.from(vm.runInContext('overlay.options.map(item=>item.label)',world));
tutorialButton(`treasure:${vm.runInContext("overlay.options.findIndex(item=>item.id==='coins')",world)}`);
vm.runInContext("game.wave=3;reportEvent({kind:'multi-kill',count:3,towerType:'cannon',sourceSlot:0});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
tutorialButton('battle-details');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(`宝物：${lossOptions.join('、')} · 选金币补给`),'失守后仍可复盘本局宝物');
assert.ok(drawn.includes('单次多杀 3 人 · 漏怪 0 人'),'失守后仍展示真实多杀');
vm.runInContext(`(()=>{
 reset(7);game.markPiercingBonus=.25;game.wave=3;
 const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.markTime=2;enemy.markMultiplier=1.2;
 const hit=resolveCombatHit(game,enemy,{damage:1,attribute:'piercing',sourceSlot:0},60);
 reportEvent({kind:'hit',target:enemy,hit});
 reportEvent({kind:'hit',target:enemy,hit});
 if(effects.filter(effect=>effect.kind==='battle-mark'&&effect.text==='穿甲旗帜 · 生效').length!==1)throw Error('旗帜高光应只出现一次');
 const mark=effects.find(effect=>effect.bannerFeedback);
 drawKingdomBattleMarks({zones:[],bounds:{left:10000,top:10000,right:10100,bottom:10100}},[],[],[mark]);
 if(game.bannerFeedbackSeen)throw Error('镜头外未画出的提示不能标记为已显示');
 drawKingdomBattleMarks({zones:[],bounds:{left:-1000,top:-1000,right:2000,bottom:2000}},[],[],[mark]);
 if(!game.bannerFeedbackSeen)throw Error('实际绘制后应标记提示已显示');
 finishDefenseGame(game,false);reportEvent({kind:'finished',win:false});
})()`,world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('标记增伤 1 次 · 旗帜生效 1 次'),'失守结算展示真实标记和穿甲旗帜触发');
vm.runInContext("reset(7);game.barricade.hp=0;game.wave=4;finishDefenseGame(game,true);reportEvent({kind:'finished',win:true});draw()",world);
assert.equal(vm.runInContext('game.treasureChoice',world),undefined,'重试不会沿用上局宝物记录');
assert.equal(vm.runInContext('game.treasureGuardSaves',world),undefined,'重试不会沿用工具箱保护记录');
assert.equal(vm.runInContext('game.bestMultiKill',world),undefined,'重试不会沿用上局多杀');
assert.equal(vm.runInContext('game.bannerHits',world),undefined,'重试不会沿用旗帜统计');
assert.equal(vm.runInContext('overlay.barricadeChallenge',world),false,'胜利时路障损坏不完成挑战');
vm.runInContext("reset(7);game.barricade.hp=120;game.wave=4;finishDefenseGame(game,false);reportEvent({kind:'finished',win:false});draw()",world);
assert.equal(vm.runInContext('overlay.barricadeChallenge',world),false,'失败时不完成挑战');
assert.ok(!vm.runInContext("overlay.battleFacts.some(fact=>fact.includes('工具箱保障'))",world),'没有保护事件时不虚构工具箱战绩');
vm.runInContext("reset(7);game.wave=4;game.barricade.hp=0;reportEvent({kind:'goal-contact',contact:{}});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('路障已损坏 · 下次试着波间修复、用援军拦截'),'路障损坏且漏怪后显示调整建议');
vm.runInContext("reset(7);game.wave=4;game.barricade.hp=120;reportEvent({kind:'goal-contact',contact:{}});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
assert.equal(vm.runInContext('overlay.retryAdvice',world),undefined,'路障完好时不误称损坏');
for(const [north,south,expected] of [[2,1,'本波北路漏怪更多 · 下次试着加强该路'],[0,1,'本波南路漏怪更多 · 下次试着加强该路'],[1,1,'下次试着调整双路防线，或加强合流处']]){
 vm.runInContext(`reset(14);game.wave=5;for(let i=0;i<${north};i++)reportEvent({kind:'goal-contact',contact:{route:'north'}});for(let i=0;i<${south};i++)reportEvent({kind:'goal-contact',contact:{route:'south'}});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})`,world);
 assert.equal(vm.runInContext('overlay.retryAdvice',world),expected,'建议依据失守波真实漏怪路线');
 drawn.length=0;vm.runInContext('draw()',world);assert.ok(drawn.includes(expected),'失败建议呈现在结算中');
}
for(const [north,south,expected] of [[2,1,'本波北路漏怪更多 · 下次试着加强该路'],[0,1,'本波南路漏怪更多 · 下次试着加强该路'],[1,1,'下次试着调整双路防线，或加强合流处']]){
 vm.runInContext(`reset(4);game.wave=5;for(let i=0;i<${north};i++)reportEvent({kind:'goal-contact',contact:{route:'north'}});for(let i=0;i<${south};i++)reportEvent({kind:'goal-contact',contact:{route:'south'}});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})`,world);
 assert.equal(vm.runInContext('overlay.retryAdvice',world),expected,'第五关失败建议来自本波实际漏怪');
 const savedViewport={...viewport},savedPortrait=portraitViewport.matches;
 Object.assign(viewport,{width:480,height:270});portraitViewport.matches=false;window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext('resize(true)',world);
 combatLabels=[];drawn.length=0;vm.runInContext('draw()',world);
 const facts=combatLabels.find(item=>String(item.value).includes('漏怪')&&item.value!==expected&&item.value.includes('人'));
 const lanes=combatLabels.find(item=>String(item.value).includes('北路')&&String(item.value).includes('南路'));
 assert.ok(facts&&lanes&&lanes.y-facts.y>=16&&lanes.y+7<=vm.runInContext('layout().overlayButtons[0].y',world),'短屏路线信息不遮挡战绩和按钮');
 combatLabels=null;delete window.kingdomInsets;Object.assign(viewport,savedViewport);portraitViewport.matches=savedPortrait;vm.runInContext('resize(true)',world);
}
vm.runInContext('reset(14);game.wave=2',world);
assert.equal(vm.runInContext("nextKingdomWaveScout().routes.find(route=>route.id==='south').units.find(unit=>unit.id==='raider').count",world),3,'第十五关敌情预告南路第三波增援');
vm.runInContext('game.wave=3',world);
assert.equal(vm.runInContext("nextKingdomWaveScout().routes.find(route=>route.id==='south').units.find(unit=>unit.id==='goblin').count",world),3,'第十五关敌情预告南路第四波增援');
for(const win of [true,false]){
 vm.runInContext(`(()=>{
  reset(7);game.wave=2;game.phase='wave';game.barricade.hp=5;game.barricade.treasureGuard=true;
  const enemy=spawnDefenseEnemy(game,content.enemies.goblin);enemy.d=game.barricade.distance;
  advanceDefenseEnemies(game,.05,60,reportEvent);
  finishDefenseGame(game,${win});reportEvent({kind:'finished',win:${win}});
 })()`,world);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('工具箱保障 1 次 · 漏怪 0 人'),'胜败结算展示真实的工具箱保护');
}
// Early campaign results keep their existing navigation while showing the best multi-kill.
for(const index of [0,1,2,3])for(const win of [true,false]){
 vm.runInContext(`(()=>{
  campaignProgress={version:3,level:${index},unlocked:4,cleared:[],bestLives:{}};
  reset(${index});game.wave=game.l.waves;
  reportEvent({kind:'multi-kill',count:3,towerType:'cannon',sourceSlot:0});
  finishDefenseGame(game,${win});reportEvent({kind:'finished',win:${win}});
 })()`,world);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.some(text=>String(text).includes('多杀 3 人')),`${index+1} 关${win?'胜利':'失败'}显示多杀`);
 assert.ok(drawn.includes('单次多杀 3 人 · 漏怪 0 人'),'前期战报首页展示两项真实事实');
 assert.equal(vm.runInContext('overlay.battleFacts',world),undefined,'前期沿用现有结算');
 if(win){
  assert.ok(vm.runInContext("layout().overlayButtons.some(button=>button.id==='next')",world),'仍可进入下一关');
  assert.ok(vm.runInContext('Number.isFinite(overlay.nextIn)',world),'自动进入下一关的计时保留');
  if(index===2)assert.ok(vm.runInContext("layout().overlayButtons.some(button=>button.id==='trial-invite')",world),'首次通关仍可进入双渡口试守');
 }
}
vm.runInContext("reset(1);waveLeaks={north:2,south:1};reportEvent({kind:'multi-kill',count:3,towerType:'cannon',sourceSlot:0});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('单次多杀 3 人 · 漏怪 0 人')&&drawn.some(text=>String(text).includes('北路漏2')&&String(text).includes('南路漏1')),'多杀不覆盖双路失守线索');
vm.runInContext("reset(0);finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(!drawn.some(text=>String(text).includes('多杀')),'没有多杀不虚构战绩');
for(const index of [0,1])for(const win of [true,false]){
 vm.runInContext(`reset(${index});game.wave=2;reportEvent({kind:'multi-kill',count:4,towerType:'cannon',sourceSlot:0});reportEvent({kind:'goal-contact',contact:{route:'north'}});finishDefenseGame(game,${win});reportEvent({kind:'finished',win:${win}})`,world);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('单次多杀 4 人 · 漏怪 1 人'),'首两关胜败首页展示实际战绩');
 tutorialButton('early-support-details');drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('单次多杀 4 人 · 漏怪 1 人'),'首两关可查看战绩详情');
 assert.equal(vm.runInContext('overlay.nextIn',world),null,'打开详情后暂停自动进入下一关');
 tutorialButton('support-details-back');
 assert.equal(vm.runInContext('overlay.supportDetails',world),false,'首两关可返回原结算');
}
const firstResultsViewport={...viewport},firstResultsOrientation=portraitViewport.matches;
Object.assign(viewport,{width:480,height:270,left:0,top:0});portraitViewport.matches=false;window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext('resize(true)',world);
vm.runInContext("reset(1);game.wave=2;waveLeaks={north:2,south:1};game.totalLeaks=3;finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
drawn.length=0;combatLabels=[];vm.runInContext('draw()',world);
const firstFacts=combatLabels.find(item=>item.value==='漏怪 3 人 · 剩余生命 10');
const laneFacts=combatLabels.find(item=>item.value==='北路漏2 · 南路漏1');
assert.ok(firstFacts&&laneFacts&&laneFacts.y-firstFacts.y>=16&&laneFacts.y+8<vm.runInContext('layout().overlayButtons[0].y',world),'第二关短屏分路线索与战绩及按钮分开');combatLabels=null;
delete window.kingdomInsets;Object.assign(viewport,firstResultsViewport);portraitViewport.matches=firstResultsOrientation;vm.runInContext('resize(true)',world);
for(const index of [2,3])for(const win of [true,false]){
 vm.runInContext(`(()=>{
  campaignProgress={version:3,level:${index},unlocked:4,cleared:[],bestLives:{}};
  reset(${index});game.wave=1;const enemy={};reportEvent({kind:'support-block',enemy});reportEvent({kind:'support-block',enemy});reportEvent({kind:'support-ended',reason:'defeated'});
  game.wave=2;finishDefenseGame(game,${win});reportEvent({kind:'finished',win:${win}});
 })()`,world);
 if(win&&index===2)assert.ok(vm.runInContext("layout().overlayButtons.some(item=>item.id==='trial-invite')",world),'第三关邀约保留');
 if(win)assert.ok(vm.runInContext('overlay.rating>0',world),'胜利结算包含评级');
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('援军拦截 1 人 · 漏怪 0 人'),'胜败首页展示拦截和漏怪');
 vm.runInContext("overlay.failedWaveLeaks={north:2,south:0};overlay.unusedLoot={type:'order',label:'战令',glyph:'check',color:'#fff'}",world);
 tutorialButton('early-support-details');drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('第 1 波 · 援军全部阵亡'),'前期胜败可回看真实撤离');
 assert.ok(drawn.some(value=>String(value).includes('援军拦截 1 人')),'前期战绩详情显示去重后的实际拦截');
 assert.ok(!drawn.some(text=>String(text).includes('★')||String(text).includes('北路漏')||String(text).includes('本局未使用')),'记录页不绘制结算评级、漏怪或战利品');
 assert.equal(vm.runInContext('layout().resultLoot',world),null,'记录页不占用战利品布局');
 assert.ok(!vm.runInContext("layout().overlayButtons.some(item=>item.id==='trial-invite')",world),'记录页只显示返回');
 tutorialButton('support-details-back');assert.equal(vm.runInContext('overlay.supportDetails',world),false,'返回原结算');
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.some(text=>String(text).includes('北路漏'))&&drawn.some(text=>String(text).includes('本局未使用')),'返回后恢复结算内容');
 if(win)assert.ok(drawn.some(text=>String(text).includes('★')),'返回后恢复评级');
 if(win&&index===2)assert.ok(vm.runInContext("layout().overlayButtons.some(item=>item.id==='trial-invite')",world),'返回后邀约仍可用');
}
vm.runInContext("reset(2);game.wave=1;reportEvent({kind:'support-block',enemy:{}});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
assert.ok(vm.runInContext("layout().overlayButtons.some(item=>item.id==='early-support-details')",world),'援军仍在场时也可查看拦截记录');
const earlyViewport={...viewport},earlyOrientation=portraitViewport.matches;
Object.assign(viewport,{width:480,height:270,left:0,top:0});portraitViewport.matches=false;window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext('resize(true)',world);
tutorialButton('early-support-details');drawn.length=0;combatLabels=[];vm.runInContext('draw()',world);
assert.ok(drawn.some(value=>String(value).includes('援军拦截 1 人'))&&!drawn.some(value=>String(value).includes('援军全部阵亡')||String(value).includes('援军时间结束')),'没有撤离事件时只展示实际拦截');
assert.ok(combatLabels.find(item=>String(item.value).includes('援军拦截 1 人')).y+8<vm.runInContext('layout().overlayButtons[0].y',world),'短屏安全区内拦截记录不遮挡返回');combatLabels=null;
vm.runInContext("game.supportLastEnd={wave:1,reason:'expired'}",world);combatLabels=[];vm.runInContext('draw()',world);
assert.ok(combatLabels.find(item=>item.value==='第 1 波 · 援军时间结束').y+8<vm.runInContext('layout().overlayButtons[0].y',world),'短屏安全区内撤离及拦截不遮挡返回');combatLabels=null;
delete window.kingdomInsets;Object.assign(viewport,earlyViewport);portraitViewport.matches=earlyOrientation;vm.runInContext('resize(true)',world);
vm.runInContext("reset(2);finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
assert.ok(vm.runInContext("layout().overlayButtons.some(item=>item.id==='early-support-details')",world),'没有援军事件也可查看完整战绩');
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('漏怪 0 人 · 剩余生命 10'),'无特殊事件时以实际漏怪和生命补足');
vm.runInContext("reset(3);game.wave=2;waveLeaks={north:2,south:1};game.totalLeaks=3;finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.some(value=>String(value).includes('漏怪 3 人'))&&drawn.includes('北路漏2 · 南路漏1'),'失败战报分行保留分路漏怪线索');
// A final boss may be the last enemy: retain the result internally while the
// visible death animation completes, then show the result without losing input.
for(const [index,sprite] of [[9,'siegeunique'],[14,'royalunique']]){
 vm.runInContext(`reset(${index});game.wave=game.l.waves;game.deaths=[{kind:'brute',visualSprite:'${sprite}',x:400,y:300,facing:1,time:0}];finishDefenseGame(game,true);reportEvent({kind:'finished',win:true});overlay.nextIn=7;last=100`,world);
 assert.equal(vm.runInContext('kingdomActiveOverlay().type',world),'win','结算已经生成并锁定交互');
 assert.equal(vm.runInContext('hudView().overlay',world),null,'首领死亡时暂不绘制结算弹窗');
 assert.equal(vm.runInContext('kingdomHudTarget(layout(),100,100)',world),null,'死亡播放期间屏蔽结算和战场输入');
 vm.runInContext('frame(150)',world);
 assert.equal(vm.runInContext('overlay.nextIn',world),7,'死亡播放期间不扣结算倒计时');
 for(let time=200;time<=950;time+=50)vm.runInContext(`frame(${time})`,world);
 assert.equal(vm.runInContext('hudView().overlay.type',world),'win','死亡结束后显示真实结算');
 assert.ok(vm.runInContext('layout().overlayButtons.length>0',world),'结算按钮可用');
}
vm.runInContext("reset(9);game.deaths=[{kind:'brute',visualSprite:'siegeunique',x:400,y:300,time:0}];finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
assert.equal(vm.runInContext('hudView().overlay.type',world),'lose','失败结算不延迟');
vm.runInContext("reset(3);game.wave=2;reportEvent({kind:'support-block',enemy:{}});reportEvent({kind:'multi-kill',count:3,towerType:'cannon',sourceSlot:0});reportEvent({kind:'support-ended',reason:'expired'});finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
Object.assign(viewport,{width:480,height:270,left:0,top:0});portraitViewport.matches=false;window.kingdomInsets=()=>({top:24,bottom:24});vm.runInContext('resize(true)',world);
tutorialButton('early-support-details');drawn.length=0;combatLabels=[];vm.runInContext('draw()',world);
assert.ok(drawn.includes('援军拦截 1 人 · 单次多杀 3 人')&&drawn.includes('漏怪 0 人'),'详情可查看首页之外的第三项');
assert.ok(combatLabels.find(item=>item.value==='第 2 波 · 援军时间结束').y+8<vm.runInContext('layout().overlayButtons[0].y',world),'三项战绩与撤离在短屏安全区内不遮挡按钮');combatLabels=null;
delete window.kingdomInsets;Object.assign(viewport,earlyViewport);portraitViewport.matches=earlyOrientation;vm.runInContext('resize(true)',world);
// Fresh campaign starts locked; victories unlock and automatically load the next level.
saved.delete('kingdom-defense-progress-v1');
vm.runInContext('campaignProgress=undefined;content=fixture',world);
assert.equal(vm.runInContext('kingdomProgress().level',world),0,'新存档从第一关开始');
assert.equal(vm.runInContext('kingdomProgress().unlocked',world),0,'新存档仅解锁第一关');
for(let index=0;index<14;index++){
 vm.runInContext(`reset(${index});game.wave=game.l.waves;game.lives=5;finishDefenseGame(game,true);reportEvent({kind:'finished',win:true})`,world);
 assert.equal(vm.runInContext('kingdomProgress().unlocked',world),index+1,'逐关解锁下一关');
 assert.ok(vm.runInContext('Number.isFinite(overlay.nextIn)',world),'所有有下一关的战役胜利自动转场');
 vm.runInContext('last=100;frame(10100)',world);await settleAssets();
 assert.equal(vm.runInContext('game.i',world),index+1,'无需点击自动进入下一关');
}
vm.runInContext('reset(14);game.wave=game.l.waves;finishDefenseGame(game,true);reportEvent({kind:"finished",win:true})',world);
assert.equal(vm.runInContext('overlay.complete',world),true,'终关完成显示战役结算');
assert.ok(!vm.runInContext('Number.isFinite(overlay.nextIn)',world),'终关不跳转到不存在的关卡');
for(const index of [4,9]){
 vm.runInContext(`reset(${index});game.wave=1;game.coins=500;buildTower(game,0,'cannon',content.towers);game.wave=2;game.countdown=5;game.treasureOffered=true;game.blueprints=Object.keys(content.towers);reportEvent({kind:'wave-ended',reward:50})`,world);
 assert.equal(vm.runInContext('hint',world),'金币充足 · 点塔升级或补塔','金币与可升级塔均满足时提示波间决策');
 vm.runInContext(`reset(${index});game.wave=2;game.coins=500;buildTower(game,0,'cannon',content.towers);game.countdown=5;reportEvent({kind:'wave-ended',reward:50})`,world);
 if(vm.runInContext("overlay?.type==='treasure'",world))tutorialButton('treasure:0');
 if(vm.runInContext("overlay?.type==='blueprint'",world))finishBlueprint();
 // A spear needs equipping before other advice can be useful.
 if(vm.runInContext("game.treasure==='spear'",world))vm.runInContext("game.spearTower=game.towers[0];hint='';finishKingdomBlueprint()",world);
 assert.ok(vm.runInContext('kingdomUpgradeOpportunity()',world),'存在可负担升级时识别机会');
 vm.runInContext("game.coins=10",world);assert.equal(vm.runInContext('kingdomUpgradeOpportunity()',world),false,'金币不足时不误导升级');
}
