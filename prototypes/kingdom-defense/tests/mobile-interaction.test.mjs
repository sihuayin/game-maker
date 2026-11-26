import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const events={},documentEvents={},frameQueue=new Map();
let nextFrameId=0;
const drawn=[];
let textStyles,flameFlashes=0;
const context=new Proxy({
 fillText:value=>{drawn.push(value);textStyles?.set(value,{font:context.font,color:context.fillStyle});},createPattern:()=>({}),
 fill:()=>{if(context.fillStyle==='#ffbd77')flameFlashes++;},
 ellipse:(...args)=>assert.ok(args.length>=7,'画布椭圆包含旋转角、起始角和结束角')
},{get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>{target[key]=value;return true;}});
const viewport={left:0,top:0,width:390,height:844};
const canvas={width:0,height:0,getContext:()=>context,getBoundingClientRect:()=>viewport,addEventListener:(name,fn)=>{events[name]=fn;},setPointerCapture:()=>{}};
const document={getElementById:()=>canvas,addEventListener:(name,fn)=>{documentEvents[name]=fn;},hidden:false};
const portraitViewport={matches:false};
const window={devicePixelRatio:2,matchMedia:()=>portraitViewport,addEventListener:()=>{}};
const saved=new Map(),localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
class ImageStub{set src(value){this.name=value;queueMicrotask(()=>this.onload());}}
const settleAssets=()=>new Promise(resolve=>setImmediate(resolve));
const world=vm.createContext({document,window,localStorage,console,fetch:()=>new Promise(()=>{}),
 Image:ImageStub,
 requestAnimationFrame(callback){frameQueue.set(++nextFrameId,callback);return nextFrameId;},
 cancelAnimationFrame(id){frameQueue.delete(id);}
});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js','canvas-hud.js'])vm.runInContext(await readFile(new URL('../../homestead/'+file,import.meta.url),'utf8'),world);
for(const file of ['touch-controls.js','scene-details.js','kingdom-ui-skin.js','kingdom-hud.js','kingdom-loot-motion.js','kingdom-assets.js','game.js'])vm.runInContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),world);
world.fixture=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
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
tutorialButton('tutorial-next');assert.equal(vm.runInContext('overlay.step',world),1);
drawn.length=0;paintFrame(1120);
assert.ok(drawn.includes('选择防御塔'),'触摸可以唤醒静止画布');
assert.equal(frameQueue.size,0,'引导按钮反馈完成后重新休眠');
tutorialButton('tutorial-next');assert.equal(vm.runInContext('overlay.step',world),2);
tutorialButton('tutorial-next');assert.equal(vm.runInContext('overlay.step',world),3);
tutorialButton('tutorial-next');assert.equal(vm.runInContext('overlay',world),null);assert.equal(vm.runInContext('tutorialComplete()',world),true);
vm.runInContext("overlay={type:'tutorial',step:0}",world);tutorialButton('tutorial-skip');assert.equal(vm.runInContext('overlay',world),null,'引导可跳过');
document.hidden=true;documentEvents.visibilitychange();assert.equal(vm.runInContext('game.paused',world),true,'切后台时暂停战斗');
assert.equal(frameQueue.size,0,'切后台取消未执行的绘制');
drawn.length=0;vm.runInContext('frame(4000)',world);
assert.deepEqual(drawn,[],'后台收到迟到的回调也不会重绘');
document.hidden=false;documentEvents.visibilitychange();paintFrame(5000);assert.ok(drawn.includes('已暂停'),'恢复前台时重画暂停画面');
assert.equal(frameQueue.size,0,'暂停画面绘制一次后休眠');
tutorialButton('resume');assert.equal(vm.runInContext('game.paused',world),false,'玩家可继续战斗');
button('pause');tutorialButton('wave-mode');tutorialButton('resume');
assert.equal(vm.runInContext('game.countdown',world),null,'暂停菜单可切换手动开波');
assert.equal(saved.get('kingdom-defense-auto-start-v1'),'off');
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
  powerSaving=saving;reset('ford-trial','north');performHud('start');performHud('gate');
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
assert.ok(frameRates.saving.preview&&frameRates.standard.preview&&frameRates.saving.clock<1.01,'两种呈现频率均保留闸门的 0.5 倍预览');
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
assert.ok(drawn.includes('拆除兵营？')&&drawn.includes('拆除后不返还金币'),'拆除图标打开带有建筑名称与后果的确认');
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
assert.equal(vm.runInContext('loadLevel()',world),0,'损坏存档不会阻止游戏启动');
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
 }
 const finale=levelIndex===world.fixture.levels.length-1;
 const fords=levelIndex===3;
 const finalOrder=[5,6,4,0,9,2,8,7,3,1];
 const fordsOrders=[[[3,'barracks'],[4,'flame']],[[0,'barracks'],[1,'ballista']],[[2,'cannon']]];
 let buildIndex=0;
 if(!finale&&!fords){const [bx,by]=level.slots[2];mapTap(bx,by);button('build:barracks');}
 for(let wave=0;wave<level.waves.length;wave++){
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
   mapTap(...level.slots[slot]);button(`build:${type}`);
   assert.ok(vm.runInContext(`game.${type==='barracks'?'barracks':'towers'}.some(building=>building.slot===${slot})`,world));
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
   for(let i=0;i<235;i++)vm.runInContext(advance,world);
   assert.equal(vm.runInContext('kingdomGateView().timing',world),'ready');
   button('speed');
   assert.equal(vm.runInContext('game.speed',world),2);
   button('gate');
   const beforePreviewFrame=vm.runInContext('game.clock',world);
   vm.runInContext('last=100;frame(150)',world);
   assert.ok(Math.abs(beforePreviewFrame-vm.runInContext('game.clock',world)-.025)<1e-6,'2× 下打开预览以 0.5× 推进');
   button('gate');
   assert.ok(!vm.runInContext('gatePreview||game.routeGate.used',world),'取消并未消耗改道');
   button('gate');
   drawn.length=0;vm.runInContext('draw()',world);
   assert.ok(drawn.includes('北桥 · 锁定 2')&&drawn.includes('南桥 · 改道 9'));
   assert.ok(drawn.includes('侧袭×2 · 固定'));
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
  assert.ok(drawn.includes(`4 秒后进入 · ${world.fixture.levels[levelIndex+1].name}`),'过关时显示下一关倒计时');
  vm.runInContext('last=100;frame(3100)',world);
  assert.equal(vm.runInContext('game.i',world),levelIndex,'倒计时未结束时留在结算');
  if(levelIndex===0){
   document.hidden=true;documentEvents.visibilitychange();vm.runInContext('frame(4200);frame(6200)',world);
   assert.equal(vm.runInContext('overlay.nextIn',world),1,'切后台不跳过结算');
   document.hidden=false;documentEvents.visibilitychange();vm.runInContext('frame(7100)',world);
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
assert.ok(drawn.some(text=>text.startsWith('本波 · 北路漏')),'失败面板显示失守路线');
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

Object.assign(viewport,{width:812,height:375});
window.kingdomInsets=()=>({left:44,right:44,bottom:21,capsule:{left:714,right:804,top:8,bottom:40}});
vm.runInContext("resize(true);reset(0);overlay={type:'tutorial',step:0}",world);
const beforeTrial=saved.get('kingdom-defense-progress-v1');
tutorialButton('tutorial-trial');await settleAssets();
assert.equal(vm.runInContext('game.i',world),'ford-trial','首次进入战役也有试玩入口');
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
assert.ok(drawn.includes('预览南桥')&&drawn.some(text=>text.startsWith('南桥 · 主力×')),'开波前显示改道路线与受影响的主力');
assert.equal(vm.runInContext('game.routeGate.used',world),false,'布防预览不消耗改道');
button('speed');button('start');
vm.runInContext('last=100;frame(150)',world);
const slowClock=vm.runInContext('game.clock',world);
vm.runInContext('frame(200)',world);
assert.ok(Math.abs(slowClock-vm.runInContext('game.clock',world)-.025)<1e-9,'闸门预览以 0.5 倍速推进战斗');
button('gate');
const restoredClock=vm.runInContext('game.clock',world);
vm.runInContext('frame(250)',world);
assert.ok(Math.abs(restoredClock-vm.runInContext('game.clock',world)-.1)<1e-9,'取消预览后实际恢复之前的 2 倍速');
assert.equal(vm.runInContext('game.routeGate.used',world),false,'取消预览后仍能继续改道');

function buildTrial(slot,type){mapTap(...trial.slots[slot]);button(`build:${type}`);}
function buildTrialBridge(bridge){
 for(const {slot,type} of world.fixture.fordTrial.openings[bridge])buildTrial(slot,type);
}
const combatStep='advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)';
function runTrialSteps(count){for(let i=0;i<count;i++)vm.runInContext(combatStep,world);}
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
 button('gate-confirm');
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
 assert.ok(waiting.labels.has('先预览，再等过线'),'重甲仍在岔口前时提示提前慢速预览');
 assert.deepEqual(waiting.signals,[],'等待阶段不高亮确认时机');
 button('gate');
 assert.ok(drawTrialGateFeedback().labels.has('等两名重甲过线'),'打开预览后提示要等哪一队');
 button('gate');
 waitForTrialGateWindow();
 const ready=drawTrialGateFeedback();
 assert.deepEqual(ready.signals,['gate'],'完整分流窗口高亮预览入口');
 assert.ok(ready.labels.has('后队可改')&&ready.labels.has('点按预览'),'由实战位置开启时机提示');
 assert.equal(vm.runInContext('kingdomGateView().movable',world),11,'时机窗口包含已出场和待出场的全部轻兵');
 button('gate');
 const confirm=drawTrialGateFeedback();
 assert.deepEqual(confirm.signals,['gate-confirm'],'打开预览后仅高亮确认按钮');
 assert.ok(confirm.labels.has('确认改走南桥'),'确认前可见目标桥');
 assert.match(confirm.labels.get('11 敌').font,/20px/,'确认按钮用大字显示可改道人数');
 assert.ok(drawn.includes('过线锁定')&&drawn.includes('北桥 · 锁定 2')&&drawn.includes('南桥 · 改道 11'),'实战预览显示岔口分界及两桥人数');
 button('gate');
 assert.deepEqual(drawTrialGateFeedback().signals,['gate'],'取消预览后高亮回到闸门');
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
  assert.ok(drawn.includes('南桥 · 改道 17')&&drawn.includes('侧袭×4 · 固定'),'改道预览单独列出同一桥的主力和侧袭');
  confirmTrialGate(true);
 }
 assert.equal(vm.runInContext('game.routeGate.route',world),bridge,'北桥打法留主力原路，南桥打法主动改道');
 assert.ok(vm.runInContext("game.enemies.some(enemy=>!enemy.gateControlled&&enemy.route==='south')",world),'已经出场的侧袭保持原桥');
 assert.ok(vm.runInContext("game.queue.some(enemy=>enemy.route==='south')",world),'待出场侧袭保持原桥');
 finishCurrentWave();
 assert.equal(vm.runInContext('overlay.type',world),'win','每种开局均能完赛');
 assert.equal(vm.runInContext('game.lives',world),10,'两种补防策略都能满命完赛');
 assert.equal(vm.runInContext('overlay.otherBridge',world),other,'结算推荐另一桥');
 const expectedRedirected=bridge==='north'?19:36;
 assert.equal(vm.runInContext('overlay.report.redirected',world),expectedRedirected,'只统计成功改道的可移动主力');
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(['第 2 波 · 2 名重甲留北桥','11 名轻兵改派南桥','北桥零漏','南桥零漏'].every(text=>drawn.includes(text)),'通关时突出第二波实战分流和两桥漏怪');
 const finalDecision=bridge==='north'?'主力沿原路走北桥':'17 名主力改走南桥';
 assert.ok(drawn.includes(`末波 · ${finalDecision} · 侧袭走南桥`),'基础试守按实际拨闸记录末波走向');
 assert.ok(!drawn.some(label=>label.startsWith('漏怪最多')),'两桥零漏时省去漏怪重点');
 if(bridge==='north'){
  assert.ok(drawn.includes('侧袭换桥'),'基础试守结算推荐侧袭变体');
  tutorialButton('ford-variant');
  assert.ok(vm.runInContext("overlay.type==='ford-opening'&&overlay.version==='flank'&&game.wave===0",world),'从结算显式选择侧袭换桥并重新选防守桥');
  drawn.length=0;vm.runInContext('draw()',world);
  assert.ok(drawn.includes('末波侧袭改走北桥 · 选一座桥布防'),'再次选桥时可看到新敌情');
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
 ['north',true,[[2,'mage'],[6,'cannon']]],
 ['north',false,[[2,'cannon'],[6,'mage']]],
 ['south',true,[[2,'cannon']]]
];
for(const [index,[bridge,turn,pads]] of variantStrategies.entries()){
 if(index>0)vm.runInContext("reset('ford-trial',undefined,'flank')",world);
 vm.runInContext('Math.random=()=>.72',world);
 tutorialButton(`ford-${bridge}`);
 button('start');vm.runInContext('game.loot.killsUntilDrop=0',world);
 confirmTrialGate();finishCurrentWave();
 buildTrialBridge(bridge==='north'?'south':'north');
 button('start');vm.runInContext('game.loot.killsUntilDrop=0',world);
 waitForTrialGateWindow();confirmTrialGate();finishCurrentWave();
 assert.equal(vm.runInContext('game.coins',world),200,'换桥版本用常规收益进入末波');
 for(const [slot,type] of pads)buildTrial(slot,type);
 if(bridge==='south'){
  mapTap(...trial.slots[4]);button('upgrade');
  const close=vm.runInContext('layout().closeSelection',world);
  tap(close.x+close.w/2,close.y+close.h/2);
 }
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes('北桥 · 主力×17')&&drawn.includes('侧袭×4 · 固定'),'变体开波前区分同桥主力和固定侧袭');
 button('start');runTrialSteps(42);
 if(turn)confirmTrialGate();
 assert.equal(vm.runInContext('game.routeGate.route',world),turn?'south':'north');
 assert.ok(vm.runInContext("game.enemies.some(enemy=>!enemy.gateControlled&&enemy.route==='north')&&game.queue.some(spawn=>spawn.route==='north')",world),'已入场和待入场的固定侧袭始终走北桥');
 finishCurrentWave();
 assert.equal(vm.runInContext('game.lives',world),10,'常规资源下变体的不同打法均可零漏');
 drawn.length=0;vm.runInContext('draw()',world);
 const finalDecision=turn?'17 名主力改走南桥':'主力沿原路走北桥';
 assert.ok(drawn.includes(`末波 · ${finalDecision} · 侧袭走北桥`),'侧袭换桥战报独立记录主力决策与侧袭路线');
 assert.ok(drawn.includes('战令 · 本局未使用'),'结算显示此前获得且保留的道具');
 tutorialButton(turn?'retry':'ford-swap');
 assert.ok(vm.runInContext("game.trialVersion==='flank'&&!game.loot.held&&game.wave===0&&!game.trialReport.turns.length",world),'重试和换桥均保留敌情版本，清空道具和拨闸记录');
}
vm.runInContext("reset('ford-trial');Math.random=()=>.5",world);
world.rollKingdomLoot=()=>{};

for(const timing of ['early','late','none']){
 vm.runInContext("reset('ford-trial','south')",world);
 button('start');confirmTrialGate();finishCurrentWave();
 buildTrialBridge('north');
 button('start');
 if(timing==='early')confirmTrialGate();
 if(timing==='late'){
  waitForTrialGateWindow();
  button('gate');
  assert.equal(vm.runInContext('kingdomGateView().movable',world),11,'开始预览仍有十一名轻兵可以改道');
  for(let i=0;i<160&&vm.runInContext('kingdomGateView().movable',world)>2;i++)runTrialSteps(1);
  assert.equal(vm.runInContext('kingdomGateView().timing',world),'late','后队有敌人越过岔口时显示部分错过');
  const remaining=vm.runInContext('kingdomGateView().movable',world);
  const locked=vm.runInContext('kingdomGateView().locked.north',world);
  assert.ok(remaining>0&&remaining<11&&locked>2,'轻兵过线后，改道人数减少且锁定人数增加');
  assert.equal(remaining+locked,vm.runInContext('game.queue.length+game.enemies.length',world),'两牌人数和仍在波次中的主力一致');
  const late=drawTrialGateFeedback();
  assert.deepEqual(late.signals,[],'有轻兵过线后撤下时机高亮');
  assert.ok(late.labels.has('后队已有敌过线'),'提示部分轻兵已锁定路线');
  assert.ok(drawn.includes(`北桥 · 锁定 ${locked}`)&&drawn.includes(`南桥 · 改道 ${remaining}`)&&late.labels.has(`${remaining} 敌`),'战场路牌与确认按钮同步更新');
  confirmTrialGate(true);
  assert.equal(vm.runInContext('gateResult.count',world),remaining,'实际改道数量与确认时的预览相同');
  assert.ok(drawTrialGateFeedback().labels.has(`${remaining} 敌改道`),'晚拨的结果使用实际改道人数');
 }
 if(timing==='none'){
  waitForTrialGateWindow();
  button('gate');
  const confirm=vm.runInContext("layout().buttons.find(({id})=>id==='gate-confirm')",world);
  const touch={pointerId:1,isPrimary:true,clientX:confirm.x+confirm.w/2,clientY:confirm.y+confirm.h/2};
  events.pointerdown(touch);
  for(let i=0;i<160&&vm.runInContext('defenseGateAvailable(game)',world);i++)runTrialSteps(1);
  assert.equal(vm.runInContext('defenseGateAvailable(game)',world),false,'全部主力过线后窗口关闭');
  vm.runInContext('last=100;frame(150)',world);
  events.pointerup(touch);
  assert.ok(vm.runInContext("!gatePreview&&!gateResult&&game.routeGate.route==='north'",world),'窗口关闭后松手不会误拨');
  assert.deepEqual(drawTrialGateFeedback().signals,[],'窗口关闭后卸下时机高亮');
 }
 finishCurrentWave();
 assert.ok(vm.runInContext('game.lives>0&&game.lives<10',world),`${timing} 比准时改道多漏怪，仍可以继续第三波`);
 console.log(`试守第二波 ${timing} · 剩余 ${vm.runInContext('game.lives',world)} 命`);
}

// In an undefended run, allow the first group to pass the fork to check split reports.
vm.runInContext("reset('ford-trial','south');game.towers=[];game.barracks=[]",world);
button('start');runTrialSteps(162);
assert.ok(vm.runInContext("game.enemies.some(e=>e.d>=game.routeGate.forkDistance)&&game.enemies.some(e=>e.d<game.routeGate.forkDistance)",world),'同屏存在已过和未过岔口的敌人');
button('gate');button('gate-confirm');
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
drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes(`北桥漏 ${finalReport.leaks.north}`)&&drawn.includes(`南桥漏 ${finalReport.leaks.south}`),'失败结算也会显示两桥漏怪');
const lastNorth=finalReport.leaks.north-firstLeaks.north;
const peakCount=Math.max(firstLeaks.north,firstLeaks.south,lastNorth);
assert.equal(finalReport.peakLeak.count,peakCount,'比较首波和失守波次中的实际漏怪');
assert.equal(finalReport.peakLeak.wave,lastNorth>Math.max(firstLeaks.north,firstLeaks.south)?2:1,'并列时保留较早达到此漏怪数的波次');
const peakBridge=finalReport.peakLeak.route==='north'?'北桥':'南桥';
assert.ok(drawn.includes(`漏怪最多 · 第 ${finalReport.peakLeak.wave} 波${peakBridge}漏 ${peakCount}`),'标出漏怪最多的波次和桥');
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
 let purchased=0;
 for(let wave=0;wave<level.waves.length;wave++){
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
vm.runInContext("reset(3);game.wave=2",world);
mapTap(...fordSlots[2]);button('build:ballista');
mapTap(...fordSlots[2]);drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('重甲 7→5 次首目标命中'),'两路覆盖均支持时，弩炮门槛按首目标的实际破甲伤害计算');
button('tower-details');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.some(label=>label.includes('后续 45%')&&label.includes('破甲 65%')));
const royalSlots=world.fixture.levels[4].slots;
vm.runInContext('reset(4);camera.fit=true;configureCamera();game.wave=5',world);
mapTap(...royalSlots[3]);button('build:cannon');
mapTap(...royalSlots[3]);drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('爆炸半径 45→55'),'王城火炮一级升二级仍需两次命中');
button('upgrade');drawn.length=0;vm.runInContext('draw()',world);
assert.ok(drawn.includes('轻兵 2→1 炮'),'王城火炮二级升三级可一炮清满血轻兵');

vm.runInContext('reset(3);game.wave=2',world);
button('start');button('gate');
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
run('reset(0);camera.fit=true;configureCamera()');
const baseCoins=run('game.coins'),killCoins=run('enemyKillReward(content.enemies.goblin,game.levelConfig)');
startLootWave(.99,.15,.99);
assert.equal(run('game.loot.killsUntilDrop'),9,'触发击杀数可取上限 9');
defeatEnemies(8);
assert.equal(run('game.coins'),baseCoins+8*killCoins,'触发前只有基础击杀收益');
defeatEnemies(1);
assert.equal(run('game.coins'),baseCoins+9*killCoins+14,'金币袋自动到账，基础收益照常结算');
assert.ok(run("lootAnimations.some(animation=>animation.type==='gold'&&animation.label==='+14 金币袋')"),'金币袋在击杀处出现');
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
const beforeDeploy=run('game.coins');
button('loot');
assert.equal(run('game.loot.placing'),true);
button('gate');
assert.ok(run("gatePreview&&!game.loot.placing&&game.loot.held==='ballista'"),'拨闸取消部署预览但保留奖励');
button('loot');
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
assert.ok(run("overlay.type==='win'&&overlay.nextIn===4&&layout().resultLoot.type==='order'"),'结算飞行有真实目标，切关倒计时仍为 4 秒');
tutorialButton('next');await settleAssets();
assert.ok(run('!game.loot.held&&!layout().resultLoot&&!lootAnimations.length'),'进入下一关清除本关掉落和结算反馈');

run("reset('ford-trial','north','flank');game.wave=2;game.lives=2;game.towers=[];game.barracks=[]");
button('start');
run(`game.queue=[];for(const route of [undefined,'north']){
 const enemy=spawnDefenseEnemy(game,content.enemies.raider,route);
 const path=game.l.paths.north;
 enemy.d=path.slice(1,-1).reduce((total,[x,y],i)=>total+Math.hypot(x-path[i][0],y-path[i][1]),0)+game.levelConfig.goalContact.x-path.at(-2)[0]-game.levelConfig.goalContact.radius-1;
}`);
run(combatStep);
drawn.length=0;run('draw()');
assert.ok(drawn.includes('城堡失守')&&drawn.includes('漏怪最多 · 第 3 波北桥漏 2')&&drawn.includes('其中固定侧袭 1 名'),'失守按实际接敌区分同桥主力与固定侧袭，包含最后一次接敌');
assert.ok(drawn.includes('北桥漏 2')&&drawn.includes('南桥零漏'),'末波失守也统计最后一次接敌');
tutorialButton('ford-variant');
assert.ok(run("overlay.type==='ford-opening'&&overlay.version==='base'"),'侧袭换桥结算可直接返回基础试守');
tutorialButton('ford-south');
assert.ok(run("game.levelConfig.waves[2].spawns.filter(spawn=>spawn.route==='south').length===4"),'从结算切回基础试守可恢复南桥侧袭');
console.log('击杀掉落通过随机触发、自动到账、攻速、临时援军、满槽替换和触控回归');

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
