import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const world=vm.createContext({});
vm.runInContext(await readFile(new URL('../../homestead/canvas-hud.js',import.meta.url),'utf8'),world);
vm.runInContext(await readFile(new URL('../kingdom-ui-skin.js',import.meta.url),'utf8'),world);
vm.runInContext(await readFile(new URL('../kingdom-hud.js',import.meta.url),'utf8'),world);
vm.runInContext(await readFile(new URL('../kingdom-loot-motion.js',import.meta.url),'utf8'),world);
const nextLevel={type:'win',nextName:'暮影山道',nextIn:4};
for(const [width,height,insets] of [[320,180,{left:12,right:12,top:24,bottom:24}],[320,180,{left:24,right:24}],[480,166,{}],[480,176,{}],[480,270,{left:24,right:24}],[320,568,{}]]){
 const treasure={type:'treasure',options:[{id:'spear'},{id:'banner'},{id:'coins'}]};
 const layout=world.kingdomHudLayout(width,height,{overlay:treasure,insets});
 assert.equal(layout.overlayButtons.length,3);
 const messageY=layout.dialog.y+(layout.dialog.h<170?34:81);
 assert.ok(messageY+8<=layout.overlayButtons[0].y,'说明文字与宝物卡片分开');
 for(const [index,card] of layout.overlayButtons.entries()){
  assert.ok(card.w>=68&&card.h>=44,'宝物卡片保留触控面积和说明宽度');
  assert.ok(card.x>=(insets.left??0)&&card.x+card.w<=width-(insets.right??0),'宝物卡片位于安全区内');
  assert.ok(card.y>=(insets.top??0)&&card.y+card.h<=height-(insets.bottom??0),'宝物卡片位于上下安全区内');
  assert.equal(world.canvasHudHit([card],card.x+card.w/2,card.y+card.h/2).id,card.id,'宝物卡片可独立点击');
  for(const next of layout.overlayButtons.slice(index+1))assert.ok(!world.kingdomRectOverlap(card,next),'宝物卡片互不遮挡');
 }
}
for(const [width,height] of [[320,568],[390,844],[844,390]]){
 const view={items:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],anchor:{x:width/2,y:height/2},overlay:null,levelIndex:0};
 const layout=world.kingdomHudLayout(width,height,view);
 assert.equal(layout.top,0,'战场延伸到屏幕顶部');
 assert.equal(layout.bottom,height,'战场延伸到屏幕底部');
 for(const rect of [...layout.buttons,...layout.options]){
  assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.w<=width&&rect.y+rect.h<=height,`${rect.id} 在屏幕内`);
  assert.ok(rect.w>=44&&rect.h>=44,`${rect.id} 有适合手指的触摸区域`);
  assert.equal(world.canvasHudHit([rect],rect.x+rect.w/2,rect.y+rect.h/2).id,rect.id);
 }
 for(const rect of layout.buttons)assert.ok(rect.x>=12&&rect.y>=12&&rect.x+rect.w<=width-12&&rect.y+rect.h<=height-12,`${rect.id} 与屏幕边缘留有间距`);
 for(let i=0;i<layout.options.length;i++)for(let j=i+1;j<layout.options.length;j++){
  const a=layout.options[i],b=layout.options[j];
  assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'建造按钮不重叠');
 }
 if(layout.tray){
  const {x,y,w,h}=layout.tray,{x:ax,y:ay}=view.anchor;
  const gap=Math.hypot(Math.max(x-ax,ax-x-w,0),Math.max(y-ay,ay-y-h,0));
  assert.ok(gap>0&&gap<24,'横屏操作面板紧邻地基，选中地基仍可见');
 }else assert.ok(layout.options.every(item=>Math.abs(item.x+item.w/2-view.anchor.x)<110),'操作浮现在选中位置附近');
 const win=world.kingdomHudLayout(width,height,{...view,overlay:nextLevel});
 assert.equal(win.overlayButtons.length,3,'战役过关后可以选关、重试或立即进入下一关');
 assert.ok(win.overlayButtons.every(r=>r.x>=0&&r.x+r.w<=width&&r.y+r.h<=height));
 const campaign=world.kingdomHudLayout(width,height,{...view,overlay:{type:'levels',levels:Array.from({length:5},(_,index)=>({name:String(index),locked:index>0}))}});
 assert.equal(campaign.overlayButtons.length,6,'五关与返回按钮都在画布内');
 assert.ok(campaign.overlayButtons.every(r=>r.h>=44&&r.x>=0&&r.x+r.w<=width&&r.y>=0&&r.y+r.h<=height));
}
for(const [width,height] of [[320,568],[390,844]]){
 const layout=world.kingdomHudLayout(width,height,{
  navigation:true,topInset:76,anchor:{x:16,y:height-70},
  items:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}]
 });
 assert.ok(layout.map&&layout.map.h>=44,'竖屏地图可触摸');
 assert.ok(layout.options.every(option=>option.y+option.h<=layout.map.y),'建造菜单留出地图区域');
}
const insetLayout=world.kingdomHudLayout(390,844,{topInset:76,items:[],levelIndex:0});
assert.ok(insetLayout.buttons.filter(item=>['pause','speed','sound'].includes(item.id)).every(item=>item.y>=76),'顶部控制避开微信胶囊区域');
for(const x of [100,422,790]){
 const landscape=world.kingdomHudLayout(844,390,{topInset:76,items:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],anchor:{x,y:195}});
 for(const rect of landscape.options)assert.ok(rect.y>=12&&rect.y+rect.h<=378&&rect.x>=0&&rect.x+rect.w<=844,'微信横屏菜单不越界');
 for(let i=0;i<landscape.options.length;i++)for(const b of [...landscape.options.slice(i+1),...landscape.buttons]){
  const a=landscape.options[i];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'微信横屏菜单不遮挡其他按钮');
 }
}
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
for(const [width,height,insets] of [[480,270,{left:24,right:24,bottom:18}],[568,320,{left:20,right:20,bottom:18}]])for(const loot of [null,{ready:true}]){
 const view={state:{phase:'build',wave:1,done:false,l:{waves:4},levelConfig:{name:'标记协同'}},hint:'补给+50 · 可补塔',navigation:true,insets,loot};
 const layout=world.kingdomHudLayout(width,height,view);
 assert.ok(layout.hint,'第七关补塔提示在小屏安全区内可见');
 assert.ok(layout.hint.w>=120,'补塔提示有足够宽度展示补给和操作建议');
 assert.ok(layout.hint.x>=insets.left&&layout.hint.x+layout.hint.w<=width-insets.right&&layout.hint.y+layout.hint.h<=height-insets.bottom,'提示不越过安全区');
 assert.ok(layout.buttons.every(button=>!overlaps(layout.hint,button)),'提示不遮挡按钮');
 if(layout.map)assert.ok(!overlaps(layout.hint,layout.map),'提示不遮挡战术地图');
}
for(const anchor of [{x:70,y:120},{x:120,y:150}]){
 const view={state:{phase:'build',wave:1,done:false,l:{waves:4},levelConfig:{name:'标记协同'}},hint:'补给+50 · 可补塔',navigation:true,insets:{left:24,right:24,bottom:18},loot:{ready:true},anchor,items:[{id:'upgrade'},{id:'remove'}]};
 const layout=world.kingdomHudLayout(480,270,view);
 assert.ok(layout.tray,'选中建筑时有菜单');
 assert.equal(layout.hint,null,'补塔提示让开已打开的塔菜单');
}
for(const [width,height,insets] of [[480,270,{left:24,bottom:18}],[568,320,{left:20,right:20,bottom:18}]]){
 for(const mode of ['battle','lesson','waiting','build']){
  const layout=world.kingdomHudLayout(width,height,{insets,overlay:{type:'ford-decision',mode},state:{phase:mode==='build'?'build':'wave'}});
  const buttons=layout.overlayButtons;
  assert.ok(layout.dialog&&buttons.length>=1,'分流决策页有可操作按钮');
  assert.ok(buttons.every(button=>button.w>=44&&button.h>=44&&button.x>=insets.left&&button.x+button.w<=width-(insets.right??0)&&button.y+button.h<=height-insets.bottom),'决策按钮符合触控与安全区');
  assert.ok(buttons.every((button,i)=>buttons.slice(i+1).every(other=>!overlaps(button,other))),'决策按钮互不重叠');
  assert.equal(buttons.some(button=>button.id==='ford-decision-confirm'),mode==='battle'||mode==='lesson','波间与等待重甲不可确认');
 }
}
assert.equal(Array.from(world.fordGateSummary({locked:{north:2,south:1},fixed:{north:0,south:4},movable:0,next:'south'})).join('|'),
 '已过线：北桥 2 / 南桥 1|可改道：无|固定侧袭：南桥 4','零可改与两桥队伍均按实际状态表达');
for(const [width,height] of [[320,568],[480,270],[844,390]]){
 const levels=Array.from({length:15},(_,index)=>({name:`关卡${index+1}`,locked:index>6}));
 for(let page=0;page<3;page++){
  const layout=world.kingdomHudLayout(width,height,{levelIndex:6,trial:{},overlay:{type:'levels',levels,page}});
  const cards=layout.overlayButtons.filter(button=>button.id.startsWith('campaign:'));
  assert.deepEqual(cards.map(button=>button.id).join(','),Array.from({length:5},(_,i)=>`campaign:${page*5+i}`).join(','));
  assert.equal(layout.overlayButtons.some(button=>button.id==='levels-trial'),page===0);
  assert.equal(layout.overlayButtons.some(button=>button.id==='levels-prev'),page>0);
  assert.equal(layout.overlayButtons.some(button=>button.id==='levels-next'),page<2);
  for(const [index,button] of layout.overlayButtons.entries()){
   assert.ok(button.x>=0&&button.y>=0&&button.x+button.w<=width&&button.y+button.h<=height,`${button.id} 在画面内`);
   assert.ok(layout.overlayButtons.slice(index+1).every(other=>!overlaps(button,other)),`${button.id} 不遮挡其他按钮`);
  }
 }
}
const sixCards=Array.from({length:6},(_,index)=>({id:`build:${index}`}));
for(const [width,height,rows] of [[568,320,2],[844,390,2],[568,235,1]]){
 const view={items:sixCards,anchor:{x:width/2,y:height/2},state:{phase:'wave'},
  gate:{available:true,preview:true,anchor:{x:width/2-100,y:height/2}},insets:{left:20,bottom:18}};
 const layout=world.kingdomHudLayout(width,height,view);
 assert.equal(new Set(layout.options.map(card=>card.y)).size,rows,'有限空间下回退到单排');
 for(const option of layout.options){
  assert.ok(option.w>=44&&option.h>=44&&option.y+option.h<=height-18);
  for(const control of [...layout.buttons,layout.gateMarker].filter(Boolean))assert.ok(!overlaps(option,control));
 }
}
const towerView={items:[{id:'upgrade',glyph:'upgrade'},{id:'tower-details',glyph:'tower-details'},{id:'remove',glyph:'remove'}],anchor:{x:422,y:120}};
const closedTray=world.kingdomHudLayout(844,390,towerView).tray;
const expandedTray=world.kingdomHudLayout(844,390,{...towerView,buildingInfo:{detailLines:['伤害','射程']}}).tray;
assert.ok(closedTray.side&&closedTray.side===expandedTray.side,'留得下详情时保持面板在原侧');
const deviceSizes=[[480,270,24,0,18],[540,300,24,0,18],[568,320,0,0,0],[667,375,0,0,0],[812,375,44,44,21],[844,390,47,47,21],[740,360,34,0,18],[740,320,42,0,25,22],[923,412,24,0,18],[1133,744,0,0,20],[1194,834,0,0,20],[1440,900,0,0,0]];
for(const [width,height,left,right,bottom,top=0] of deviceSizes){
 for(const choosing of [false,true]){
  const gate={training:true,choosing,preview:true,available:true,anchor:{x:width/2,y:height/2}};
  const layout=world.kingdomHudLayout(width,height,{gate,navigation:true,insets:{left,right,bottom,top},state:{phase:'wave'}});
  const panel=layout.gateSummary;
  assert.ok(panel,`${width}×${height} 显示分流清单`);
  assert.ok(panel.x>=left&&panel.x+panel.w<=width-right&&panel.y>=top&&panel.y+panel.h<=height-bottom,'清单位于安全区');
  assert.ok([...layout.buttons,layout.map,layout.routeChoice,layout.gateMarker].filter(Boolean).every(rect=>!overlaps(panel,rect)),'清单避开触控和教学提示');
  assert.ok(layout.chrome.includes(panel),'战场提示避开清单');
 }
}
for(const anchor of [{x:150,y:100},{x:390,y:130}]){
 const gate={training:true,choosing:true,preview:true,available:true,anchor:{x:284,y:160}};
 const view={gate,navigation:true,state:{phase:'wave'},anchor,items:Array.from({length:6},(_,i)=>({id:`build:${i}`}))};
 const layout=world.kingdomHudLayout(568,320,view);
 assert.ok(layout.gateSummary,'选点时清单仍然可见');
 assert.ok(!overlaps(layout.gateSummary,layout.tray),'清单避开建造菜单');
}
{
 const gate={training:true,choosing:true,preview:true,available:true,anchor:{x:284,y:160}};
 const view={gate,navigation:true,insets:{left:20,right:20,bottom:18},state:{phase:'wave'},anchor:{x:160,y:210},items:Array.from({length:6},(_,i)=>({id:`build:${i}`}))};
 const layout=world.kingdomHudLayout(568,320,view);
 assert.ok(layout.gateSummary,'带安全区选点时清单仍可见');
 for(const rect of [...layout.buttons,...layout.options,layout.tray,layout.map,layout.routeChoice].filter(Boolean))
  assert.ok(!overlaps(layout.gateSummary,rect),'清单避开建造菜单和选路控件');
 assert.ok(!overlaps(layout.tray,layout.routeChoice),'建造菜单避开暂停说明');
}
{
 const gate={training:true,choosing:true,preview:true,available:true,anchor:{x:240,y:135}};
 const view={gate,navigation:true,insets:{left:24,bottom:18},state:{phase:'wave'},anchor:{x:154,y:110},items:['upgrade','details','remove'].map(id=>({id,glyph:id}))};
 const layout=world.kingdomHudLayout(480,270,view);
 assert.ok(layout.gateSummary&&!overlaps(layout.tray,layout.routeChoice),'短横屏建造管理与选路说明共存');
 assert.ok(layout.options.every(option=>!overlaps(option,layout.routeChoice)),'管理按钮不被暂停说明遮挡');
}
{
 const gate={training:true,choosing:true,preview:true,available:true,anchor:{x:240,y:135}};
 const view={gate,navigation:true,insets:{left:24,bottom:18},state:{phase:'wave'},anchor:{x:154,y:110},items:Array.from({length:6},(_,i)=>({id:`build:${i}`}))};
 const layout=world.kingdomHudLayout(480,270,view);
 assert.ok(layout.gateSummary&&!overlaps(layout.tray,layout.routeChoice),'短屏六塔菜单与分流预览共存');
 for(const option of layout.options){
  assert.ok(option.w>=44&&option.h>=44,'建造操作保留触控大小');
  assert.ok([...layout.buttons,layout.routeChoice].every(rect=>!overlaps(option,rect)),'建造操作不被选路遮挡');
 }
}
{
 const gate={training:true,preview:true,available:true,anchor:{x:284,y:160}};
 const view={gate,state:{phase:'wave'},gateEnemies:[{x:364,y:130,w:196,h:66}]};
 const layout=world.kingdomHudLayout(568,320,view);
 assert.ok(layout.gateSummary&&!overlaps(layout.gateSummary,view.gateEnemies[0]),'有空间时清单避开敌人');
}
for(const [width,height,left,right,bottom] of [[320,568,0,0,0],...deviceSizes]){
 const gate={choosing:true,preview:true,available:true};
 const layout=world.kingdomHudLayout(width,height,{gate,navigation:true,insets:{left,right,bottom},state:{phase:'wave'}});
 const {routeChoice,buttons,map}=layout;
 const confirm=buttons.find(button=>button.id==='gate-confirm'),keep=buttons.find(button=>button.id==='gate-keep');
 assert.ok(routeChoice.x>=left&&routeChoice.x+routeChoice.w<=width-right&&routeChoice.y>=0,'暂停说明位于安全区');
 assert.ok(confirm.h>=60&&keep.h>=60&&confirm.w>keep.w,'两条路线有足够的文字和触控空间');
 assert.ok(!overlaps(confirm,keep)&&buttons.every(button=>!overlaps(routeChoice,button)),'暂停说明与两条路线各有独立位置');
 assert.equal(confirm.y+confirm.h,keep.y+keep.h,'保留和改道并排');
 if(map)assert.ok(![routeChoice,confirm,keep].some(rect=>overlaps(rect,map)),'选择区避开小地图');
}
for(const [width,height] of [[480,270],[568,320],[740,320],[844,390]]){
 const gate={choosing:true,preview:true,available:true,anchor:{x:200,y:120}};
 const state={phase:'wave',done:false,supportCharges:2,barricade:{hp:0,max:120,repairCost:40},levelConfig:{},l:{waves:4}};
 const layout=world.kingdomHudLayout(width,height,{gate,state,navigation:true,insets:{left:24,bottom:18},loot:{ready:true}});
 for(const button of layout.buttons.filter(item=>['support','barricade-repair'].includes(item.id)))
  assert.equal(world.kingdomRectOverlap(button,layout.routeChoice),0,'支援和路障按钮避开暂停选路说明');
}
for(const [width,height,left,right,bottom,top=0] of deviceSizes){
 const capsule={left:width-94,right:width-8,top:top+7,bottom:top+40};
 const insets={left,right,top,bottom,capsule};
 const capsuleBox={x:capsule.left,y:capsule.top,w:capsule.right-capsule.left,h:capsule.bottom-capsule.top};
 const view={insets,fit:false,navigation:true,state:{phase:'build'},items:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}]};
 for(const anchor of [{x:left+14,y:85},{x:left+14,y:height*.78},{x:width/2,y:height/2},{x:width-48,y:height-56}]){
  const layout=world.kingdomHudLayout(width,height,{...view,anchor});
  assert.ok(layout.closeSelection&&layout.tray,'横屏操作面板提供关闭按钮');
  const controls=[...layout.buttons,...layout.options,layout.closeSelection,...layout.map?[layout.map]:[]];
  for(const [index,button] of controls.entries()){
   assert.ok(button.w>=44&&button.h>=44&&button.x>=left&&button.x+button.w<=width-right&&button.y>=top&&button.y+button.h<=height-bottom,`横屏 ${width} 的 ${button.id??'地图'} 在安全区内`);
   assert.ok(!overlaps(button,capsuleBox),'游戏控件避开微信胶囊');
   assert.ok(controls.slice(index+1).every(other=>!overlaps(button,other)),'建造与导航控件的触摸区互不重叠');
  }
 }
 const campaign={type:'levels',levels:Array.from({length:5},(_,index)=>({name:String(index),locked:index>0}))};
 const detailLayout=world.kingdomHudLayout(width,height,{...view,anchor:{x:width/2,y:height/2},
  items:[{id:'upgrade',glyph:'upgrade',disabled:true},{id:'tower-details',glyph:'tower-details'},{id:'remove',glyph:'remove'}],
  buildingInfo:{detailLines:['伤害','攻击间隔','攻击形状','满血目标']}});
 assert.ok(detailLayout.tray,'展开详情后仍使用游戏内面板');
 const detailControls=[...detailLayout.options,detailLayout.closeSelection];
 for(const [index,button] of detailControls.entries()){
  assert.ok(button.w>=44&&button.h>=44&&button.x>=left&&button.x+button.w<=width-right&&button.y>=top&&button.y+button.h<=height-bottom-8);
  assert.ok([...detailControls.slice(index+1),...detailLayout.buttons,...[detailLayout.map].filter(Boolean),capsuleBox]
   .every(other=>!overlaps(button,other)),`${width} 详情触控区避开其它按钮和胶囊`);
 }
 for(const anchor of [{x:left+24,y:height*.6},{x:width/2,y:height*.6},{x:width-right-24,y:height*.6}]){
  const removal=world.kingdomHudLayout(width,height,{...view,anchor,items:towerView.items,
   overlay:{type:'confirm',action:{type:'remove'}}});
  const removeCard=removal.options.find(item=>item.id==='remove');
  const accept=removal.overlayButtons.find(button=>button.id==='confirm-accept');
  assert.ok(accept.w>=44&&accept.h>=44);
  assert.ok(!overlaps(removeCard,accept),'确认拆除避开原拆除卡，连点不会直接拆塔');
 }
 const prepState={phase:'build',wave:0,trialVersion:'armor',paused:true};
 const paused=world.kingdomHudLayout(width,height,{...view,state:prepState,overlay:{type:'pause'}});
 const resetButton=paused.overlayButtons.find(button=>button.id==='ford-reset');
 const resetConfirmation=world.kingdomHudLayout(width,height,{...view,state:prepState,overlay:{type:'confirm',action:{type:'ford-reset'}}});
 const acceptReset=resetConfirmation.overlayButtons.find(button=>button.id==='confirm-accept');
 assert.ok(resetButton&&resetButton.w>=44&&resetButton.h>=44&&!overlaps(resetButton,acceptReset),'重置与确认的触摸区分开');
 assert.ok([...paused.overlayButtons,...resetConfirmation.overlayButtons].every(button=>
  button.x>=left&&button.x+button.w<=width-right&&button.y>=top&&button.y+button.h<=height-bottom&&!overlaps(button,capsuleBox)),
 '暂停和重置确认避开短横屏安全区');
 const pausedWave=world.kingdomHudLayout(width,height,{...view,state:{...prepState,phase:'wave',wave:1},overlay:{type:'pause'}});
 assert.ok(!pausedWave.overlayButtons.some(button=>button.id==='ford-reset'),'交战时不展示布防重置');
 const modal=world.kingdomHudLayout(width,height,{...view,overlay:campaign});
 assert.ok(modal.overlayButtons.every(button=>button.x>=left&&button.x+button.w<=width-right&&button.y>=0&&button.y+button.h<=height-bottom),'五关选关卡片位于设备安全区');
 assert.ok(modal.overlayButtons.every((button,index)=>!overlaps(button,capsuleBox)&&modal.overlayButtons.slice(index+1).every(other=>!overlaps(button,other))),'选关、返回、微信胶囊互不遮挡');
 const report={redirected:28,leaks:{north:0,south:2},peakLeak:{wave:3,route:'south',count:2}};
 const finalWave={wave:3,route:'north',raidRoute:'south',leaks:{north:0,south:1}};
 const unusedLoot={type:'order',label:'战令',glyph:'rally',color:'#c8ecb6'};
 for(const unused of [undefined,unusedLoot]){
  const invite=world.kingdomHudLayout(width,height,{...view,overlay:{...nextLevel,trialInvite:true,unusedLoot:unused}});
  assert.ok(invite.overlayButtons.some(button=>button.id==='trial-invite'&&button.h>=44));
  for(const [index,button] of invite.overlayButtons.entries()){
   assert.ok(button.x>=left&&button.x+button.w<=width-right&&button.y>=top&&button.y+button.h<=height-bottom);
   assert.ok([capsuleBox,invite.resultLoot,...invite.overlayButtons.slice(index+1)].filter(Boolean)
    .every(other=>!overlaps(button,other)),`${width} 首胜邀约、下一关和未使用战利品保持独立`);
  }
 }
 const trialResult={trial:true,otherBridge:'north',nextTrialVersion:'flank',nextRaidRoute:'north'};
 const armorRaid={route:'south',heavy:2,bridge:'north',clears:0};
 const armorResult={...trialResult,type:'win',trialVersion:'armor',nextTrialVersion:'base',report:{...report,peakLeak:null,finalWave}};
 for(const overlay of [{...nextLevel,nextHint:'两路来敌，守住合流口',unusedLoot},{type:'welcome'},
  {type:'welcome',challengeBridge:'south',nextRaidRoute:'north',lastChallengeResult:{north:1,south:0}},{type:'ford-opening'},
  {type:'welcome',challengeBridge:'south',nextRaidRoute:'north',lastChallengeResult:{north:1,south:0},armorRaid},
  {...trialResult,type:'win',report:{...report,finalWave},unusedLoot},
  {...trialResult,type:'lose',report},
  {...trialResult,type:'win',report:{...report,peakLeak:null},unusedLoot},
  {...trialResult,type:'win',nextTrialVersion:'base',nextRaidRoute:'south',report:{...report,finalWave},armorRaid},
  {...trialResult,type:'win',nextTrialVersion:'base',report:{...report,peakLeak:null,finalWave},armorRaid},
  {...armorResult,armorClears:1},{...armorResult,armorClears:2},
  {...armorResult,armorClears:2,report:{...report,finalWave}},
  {...trialResult,type:'win',report:{...report,finalWave},reportOpen:true,unusedLoot}]){
  const {overlayButtons,resultLoot}=world.kingdomHudLayout(width,height,{...view,overlay});
  const extraOffer=overlay.trial&&!overlay.reportOpen&&overlay.nextTrialVersion==='flank'&&overlay.report.peakLeak;
  const entryCount=overlay.type==='welcome'?(overlay.challengeBridge?4:2):extraOffer?4:3;
  assert.equal(overlayButtons.length,entryCount+(overlay.armorRaid?1:0),'重甲侧袭保留原有入口及独立触控范围');
  if(overlay.report&&!overlay.reportOpen){
   const primary=overlay.type!=='win'?'retry':overlay.nextTrialVersion==='flank'?'ford-variant'
    :overlay.report.peakLeak?'retry':overlay.armorRaid?'ford-armor':overlay.armorClears===2?'levels':'ford-swap';
   assert.equal(overlayButtons.find(button=>button.primary)?.id,primary,'主动作跟随战果和敌情');
   assert.equal(overlayButtons.some(button=>button.id==='ford-variant'),overlay.nextTrialVersion==='flank','基础试守一直可直接选侧袭变体');
  }
  assert.ok(overlayButtons.every((button,index)=>button.w>=44&&button.h>=44&&button.x>=left&&button.x+button.w<=width-right&&button.y>=top&&button.y+button.h<=height-bottom&&!overlaps(button,capsuleBox)&&overlayButtons.slice(index+1).every(other=>!overlaps(button,other))),'试玩与转场按钮适配横屏安全区');
  if(overlay.unusedLoot){
   if(overlay.trial&&!overlay.reportOpen)assert.equal(resultLoot,null,'精简结算把未用道具留在详情');
   else assert.ok(resultLoot&&overlayButtons.every(button=>!overlaps(button,resultLoot)),'结算道具落点避开结算按钮');
  }
 }
 const completed=world.kingdomHudLayout(width,height,{...view,overlay:{...armorResult,armorClears:2},canContinueCampaign:true});
 assert.equal(completed.overlayButtons.find(button=>button.primary)?.id,'continue-campaign','双布防零漏后优先回战役');
 assert.ok(completed.overlayButtons.some(button=>button.id==='ford-swap'&&!button.primary),'可主动选择换桥复玩');
 const rally=world.kingdomHudLayout(width,height,{...view,settingRally:true,items:[]});
 const cancel=rally.buttons.find(button=>button.id==='rally');
 assert.ok(!rally.tray&&cancel&&rally.buttons.every(button=>button===cancel||!overlaps(button,cancel)),'集结时保持道路可见及独立取消按钮');
 const specialistMenu=world.kingdomHudLayout(width,height,{
  ...view,items:[...view.items,{id:'ballista'},{id:'flame'}],buildingInfo:{details:'穿刺 34'},anchor:{x:width/2,y:height/2}
 });
 assert.equal(specialistMenu.options.length,6);
 for(const [index,option] of specialistMenu.options.entries()){
  assert.ok(option.w>=44&&option.h>=44&&option.x>=left&&option.x+option.w<=width-right,'完整塔菜单在安全区内且可触摸');
  assert.ok([...specialistMenu.options.slice(index+1),...specialistMenu.buttons,specialistMenu.closeSelection].every(other=>!overlaps(other,option)),'六张塔卡各自独立');
 }
 const fordReport=world.kingdomHudLayout(width,height,{
  ...view,gate:{preparing:true,anchor:{x:width/2,y:height/2}},fordReport:true,
  repairRoutes:[{id:'north',count:2},{id:'south',count:0}]
 });
 const fordCards=fordReport.buttons.filter(button=>button.route);
 assert.equal(fordCards.length,2,'同时显示漏怪和零漏路线');
 assert.equal(fordCards[0].y,fordCards[1].y,'两桥结果并排便于比较');
 for(const card of fordCards){
  assert.ok(card.w>=44&&card.h>=44&&card.x>=left&&card.x+card.w<=width-right&&card.y>=top&&card.y+card.h<=height-bottom,'双渡口战报保留触控尺寸和安全区间距');
  const neighbors=fordReport.buttons.filter(button=>button!==card);
  if(fordReport.map)neighbors.push(fordReport.map);
  assert.ok(neighbors.every(other=>!overlaps(other,card)),'战报避开闸门、开波和小地图');
 }
 const loot={label:'援军弩车',detail:'点按部署',glyph:'pierce',color:'#9fe6f5',ready:true};
 for(const variant of [
  {...view,anchor:{x:width-70,y:height-74}},
  {...view,settingRally:true,items:[]},
  {...view,gate:{preview:true,available:true,anchor:{x:width/2,y:height/2}}},
  {...view,gate:{preparing:true,anchor:{x:width/2,y:height/2}},fordReport:true,repairRoutes:[{id:'north',count:2},{id:'south',count:0}]}
 ]){
  const layout=world.kingdomHudLayout(width,height,{...variant,loot});
  const slot=layout.buttons.find(button=>button.id==='loot');
  assert.ok(slot&&slot.w>=44&&slot.h>=44&&slot.x>=left&&slot.x+slot.w<=width-right&&slot.y>=top&&slot.y+slot.h<=height-bottom,'道具槽保留触摸区和设备安全边距');
  const others=[...layout.buttons.filter(button=>button!==slot),...layout.options,...[layout.map,layout.gateMarker,layout.closeSelection,capsuleBox].filter(Boolean)];
  assert.ok(others.every(other=>!overlaps(other,slot)),`${width} 道具槽避开拨闸、补防、地图和建造控件`);
 }
}
const combatHint=world.kingdomHudLayout(844,390,{state:{phase:'wave'},hint:'点击防御塔升级'});
assert.ok(combatHint.chrome.includes(combatHint.hint),'怪物血条和战斗文字也避让可见的底部提示');
for(const [width,height,left,right,bottom,top=0] of deviceSizes){
 const insets={left,right,bottom,top,capsule:{left:width-96,right:width-8,top:top+8,bottom:top+40}};
 const laneBreaches=[{route:'north',count:2},{route:'south',count:1}];
 const state={phase:'wave',levelConfig:{tacticalUpgrades:true}};
 const battle=world.kingdomHudLayout(width,height,{state,insets,navigation:true,laneBreaches,loot:{ready:true}});
 const feedback=battle.buttons.filter(button=>button.breach);
 assert.equal(feedback.length,2);
 for(const button of feedback){
  assert.ok(button.w>=44&&button.h>=44&&button.x>=left&&button.x+button.w<=width-right&&button.y+button.h<=height-bottom);
  assert.ok(battle.chrome.includes(button));
  assert.ok([...battle.buttons,battle.map].filter(rect=>rect&&rect!==button).every(rect=>!overlaps(rect,button)),`${width} 漏怪定位避开控件`);
 }
 const remaining=world.kingdomHudLayout(width,height,{state,insets,navigation:true,laneBreaches:laneBreaches.slice(1),loot:{ready:true}});
 assert.deepEqual(remaining.buttons.find(button=>button.breach),feedback[1],'一路提示消失时，另一条路的按钮留在原位');
 assert.deepEqual(battle.loot,world.kingdomHudLayout(width,height,{state,insets,navigation:true,loot:{ready:true}}).loot,'受击提示出现时不移动道具入口');
 const returning=world.kingdomHudLayout(width,height,{state,insets,navigation:true,laneBreaches,loot:{ready:true},breachReturn:true});
 const {id,...returnBox}=returning.buttons.find(button=>button.id==='breach-return');
 const {id:startId,...statusBox}=battle.buttons.find(button=>button.id==='start');
 assert.deepEqual(returnBox,statusBox,'返回视角复用战斗状态控件的位置和尺寸');
 assert.deepEqual(returning.buttons.filter(button=>button.breach),feedback,'返回视角出现时不挤占漏怪入口');
 assert.deepEqual(returning.loot,battle.loot,'返回视角出现时不移动道具入口');
}
const baseTray=world.kingdomHudLayout(844,390,{state:{phase:'build'},anchor:{x:422,y:223},items:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}]});
const roadMarks=Array.from({length:11},(_,i)=>({x:260+i*32,y:baseTray.tray.y+27}));
const clearTray=world.kingdomHudLayout(844,390,{state:{phase:'build'},anchor:{x:422,y:223},items:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],roadMarks});
assert.notEqual(clearTray.tray.y,baseTray.tray.y,'建造面板有空间时避开主路');
// The in-game UI uses each of the actual skin assets, including the result panel.
const calls=[],labels=[],circles=[],textWidths=[],textPositions=[];
const ctx=new Proxy({drawImage:(img,...args)=>calls.push([img.id,args]),fillText:(value,x,y,maxWidth)=>{labels.push(value);textWidths.push({value,maxWidth});textPositions.push({value,x,y});},arc:(x,y,r)=>circles.push({x,y,r})},
 {get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>{target[key]=value;return true;}});
const images=Object.fromEntries(['ui-frame','ui-plaque','ui-parchment'].map(id=>[id,{id,complete:true,naturalWidth:512,naturalHeight:512}]));
{
 labels.length=0;
 const snapshot={route:'north',next:'south',movable:11,locked:{north:2,south:0},fixed:{north:0,south:4}};
 const view={insets:{left:24,top:24,bottom:18},overlay:{type:'ford-decision',mode:'lesson',snapshot,frontDefeated:true}};
 world.drawKingdomHud(ctx,480,270,view,images);
 assert.ok(['已过线：北桥 2','可改道：南桥 11','固定侧袭：南桥 4','重甲已败 · 可改含待出场'].every(label=>labels.includes(label)),'决策页绘制真实数据及重甲提示');
 textPositions.length=0;
 const compactView={...view,insets:{left:24,top:80,bottom:18}};
 const compactLayout=world.drawKingdomHud(ctx,480,270,compactView,images);
 const fixed=textPositions.find(item=>item.value==='固定侧袭：南桥 4');
 const note=textPositions.find(item=>item.value==='重甲已败 · 可改含待出场');
 const bridge=textPositions.find(item=>item.value==='入口→北桥/南桥→城堡 · 北桥拟改南桥');
 const first=textPositions.find(item=>item.value==='已过线：北桥 2');
 assert.ok(first.y-bridge.y>=12,'双桥示意不遮挡首行数据');
 assert.ok(note.y-fixed.y>=12&&note.y+6<=compactLayout.overlayButtons[0].y,'大顶部安全区内数据、说明及按钮分开');
 labels.length=0;
 world.drawKingdomHud(ctx,480,270,{...view,overlay:{...view.overlay,mode:'waiting'}},images);
 assert.ok(labels.includes('重甲未过线 · 可改含待出场'),'等待重甲时仍解释待出场');
 textPositions.length=0;
 const tinyLayout=world.drawKingdomHud(ctx,480,270,{...view,insets:{left:24,top:100,bottom:18}},images);
 const tinyFixed=textPositions.find(item=>item.value==='固定侧袭：南桥 4');
 const tinyNote=textPositions.find(item=>item.value==='重甲已败 · 可改含待出场');
 const tinyBridge=textPositions.find(item=>item.value==='入口→北桥/南桥→城堡 · 北桥拟改南桥');
 const tinyFirst=textPositions.find(item=>item.value==='已过线：北桥 2');
 const tinyTitle=textPositions.find(item=>item.value==='战斗暂停 · 分流决策');
 assert.ok(tinyBridge.y-tinyTitle.y>=11,'极小安全区标题与桥线分开');
 assert.ok(tinyFirst.y-tinyBridge.y>=10,'极小安全区桥线与数据分开');
 assert.ok(tinyNote.y-tinyFixed.y>=9&&tinyNote.y+5<=tinyLayout.overlayButtons[0].y,'极小安全区说明不遮挡数据及按钮');
}
for(const id of Object.keys(images))assert.ok((await readFile(new URL(`../assets/${id}.png`,import.meta.url))).length>0,`${id} 素材可加载`);
const state={lives:10,coins:150,wave:1,l:{waves:3},levelConfig:{name:'绿谷边境'},phase:'build'};
const lootLayout=world.kingdomHudLayout(667,375,{state,loot:{ready:true},insets:{left:22,right:22}});
const poses=[],arrivals=[];
const renderPose=world.drawKingdomLootPose;
world.drawKingdomLootPose=(ctx,type,x,y,size,color,pose)=>{
 poses.push({type,pose});renderPose(ctx,type,x,y,size,color,pose);
};
const renderArrival=world.drawKingdomLootArrival;
world.drawKingdomLootArrival=(ctx,effect,target)=>{
 arrivals.push({type:effect.type,target});renderArrival(ctx,effect,target);
};
for(const [type,label,glyph] of [['gold','+12 金币袋','coin'],['order','战令','rally'],['ballista','援军弩车','pierce']]){
 const effect={type,label,glyph,color:'#ffe291',amount:12,x:25,y:65,elapsed:0};
 for(const elapsed of [.04,.27,.74,1.13]){
  effect.elapsed=elapsed;
  world.drawKingdomLootMotion(ctx,667,375,lootLayout,[effect],{x:0,y:0},.7);
 }
 const [first,open]=poses.filter(pose=>pose.type===type);
 assert.notDeepEqual(first.pose,open.pose,`${label} 展开时有不同造型帧`);
 assert.ok(labels.includes(label),`${label} 在击杀位置显示奖励名称`);
 assert.deepEqual(arrivals.at(-1).target,type==='gold'?world.kingdomStatusCell(lootLayout.status,1):lootLayout.loot,'落点使用实际 HUD 位置');
}
world.drawKingdomLootPose=renderPose;
world.drawKingdomLootArrival=renderArrival;

// A reward from a dying boss must remain visible without covering its sprite.
const protectedBoss={x:286,y:135,w:94,h:102};
const bossDrop={type:'gold',label:'+8 金币袋',glyph:'coin',color:'#ffe291',amount:8,x:333,y:225,elapsed:.25};
const bossPlacements=world.kingdomLootMotionPlacements(667,375,lootLayout,[bossDrop],{x:0,y:0},1,[protectedBoss]);
assert.ok(!overlaps(protectedBoss,world.kingdomLootMotionBounds(bossPlacements[0])),'首领死亡期间奖励展示优先避开身体');
let bossMasks=[],bossRegions=[];
const bossClipContext=new Proxy({beginPath(){bossRegions=[];},rect(...rect){bossRegions.push(rect);},clip(){bossMasks.push(bossRegions);}},
 {get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
world.drawKingdomLootMotion(bossClipContext,667,375,lootLayout,[bossDrop],{x:0,y:0},1,bossPlacements,[protectedBoss]);
assert.ok(bossMasks.some(mask=>mask.every(([x,y,w,h])=>!overlaps(protectedBoss,{x,y,w,h}))), '位置不足时裁剪掉覆盖首领的奖励像素');

const order={type:'order',label:'战令',glyph:'rally',color:'#c8ecb6',ready:true};
const resultReport={redirected:0,leaks:{north:4,south:1},turns:[],finalWave:{wave:3,route:'north',raidRoute:'south',leaks:{north:0,south:1}}};
const result={type:'win',trial:true,otherBridge:'north',nextTrialVersion:'flank',reportOpen:true,report:resultReport,unusedLoot:order};
const resultState={...state,done:true,phase:'done',wave:3};
labels.length=0;
world.drawKingdomHud(ctx,667,375,{state:resultState,overlay:result},images);
assert.ok(labels.includes('末波 · 主力沿原路走北桥 · 侧袭走南桥'),'末波未拨闸时区分主力原路线和固定侧袭');
assert.ok(['北桥零漏','南桥漏 1','全局 · 北桥漏 4 · 南桥漏 1'].every(label=>labels.includes(label)),'末波的两桥漏怪与整局累计分别显示');
assert.ok(labels.includes('双渡口战报')&&!labels.some(label=>typeof label==='string'&&label.includes('剩余 10 点生命')),'详情用图标数字代替生命与波次说明');
resultReport.turns.push({wave:3,from:'north',to:'south',count:17,retained:{},redirected:{goblin:12,raider:4,brute:1}});
labels.length=0;
const resultLayout=world.drawKingdomHud(ctx,667,375,{state:resultState,overlay:result},images);
assert.ok(labels.includes('末波 · 17 名主力改走南桥 · 侧袭走南桥'),'末波按实际人数显示整队改道，也能说明两队同桥');
assert.ok(!labels.some(label=>label.startsWith('第 3 波')),'末波决定只显示一次');
labels.length=0;
world.drawKingdomHud(ctx,667,375,{state:resultState,overlay:{...result,report:{...resultReport,leaks:resultReport.finalWave.leaks}}},images);
assert.ok(!labels.some(label=>typeof label==='string'&&label.startsWith('全局 ·')),'累计和末波漏怪相同时只显示一次');
let receiptTarget;
world.drawKingdomLootArrival=(_ctx,_effect,target)=>{receiptTarget=target;};
world.drawKingdomLootMotion(ctx,667,375,resultLayout,[{...order,x:300,y:330,elapsed:1.13}],{x:0,y:0},.7);
assert.ok(receiptTarget&&receiptTarget.x>=resultLayout.resultLoot.x&&receiptTarget.x+receiptTarget.w<=resultLayout.resultLoot.x+resultLayout.resultLoot.w,'末杀奖励飞入结算的道具图标');
world.drawKingdomLootArrival=renderArrival;

const stacked=world.kingdomHudLayout(480,270,{
 state,loot:order,insets:{left:44,right:44,bottom:18},gate:{preview:true,available:true,anchor:{x:200,y:133}}
});
assert.ok(stacked.loot.y<stacked.buttons.find(button=>button.id==='gate-confirm').y,'超短屏覆盖堆叠道具布局');
let regions=[];
const masks=[];
const lootContext=new Proxy({beginPath(){regions=[];},rect(...rect){regions.push(rect);},clip(){masks.push(regions);}},
 {get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
world.drawKingdomLootMotion(lootContext,480,270,stacked,[{...order,x:300,y:330,elapsed:1.45}],{x:0,y:0},.7);
for(const control of [stacked.gateMarker,...stacked.buttons.filter(button=>['gate','gate-confirm'].includes(button.id))]){
 assert.ok(control&&masks.some(mask=>mask.every(([x,y,w,h])=>!overlaps(control,{x,y,w,h}))), '动效裁剪保护战场闸门、取消和确认触摸区');
}
world.drawKingdomHud(ctx,390,844,{state,levelIndex:0,levelCount:5,hint:'选择防御建筑',items:[{id:'build:archer',label:'箭塔',price:60}],anchor:{x:195,y:400},overlay:nextLevel},images);
for(const id of Object.keys(images))assert.ok(calls.some(([asset,args])=>asset===id&&args.length===8),`${id} 通过九宫格绘制`);
for(const label of ['绿谷边境','选择防御建筑','箭塔','守卫成功','立即进入','4 秒后进入 · 暮影山道'])assert.ok(labels.includes(label),`${label} 在画布内绘制`);
const glyphs=[];
const drawGlyph=world.drawKingdomGlyph;
world.drawKingdomGlyph=(context,id,x,y,size,color)=>{
 glyphs.push({id,x,y,size,color});drawGlyph(context,id,x,y,size,color);
};
for(const [width,height,insets] of [[320,568,{}],[480,270,{left:24,bottom:18}],[844,390,{left:47,right:47,bottom:21}]]){
 glyphs.length=0;
 const layout=world.drawKingdomHud(ctx,width,height,{state,insets,trial:{name:'双渡口试守',waves:3},overlay:{type:'welcome'}},images);
 const [trial,campaign]=layout.overlayButtons;
 const icon=glyphs.find(icon=>icon.id==='route-fork');
 assert.ok(icon&&icon.size>=26,'试守入口在小屏保留清晰的岔路箭头');
 assert.equal(world.canvasHudHit(layout.overlayButtons,icon.x,icon.y).id,'tutorial-trial','试守图标位于入口的触控区内');
 assert.ok(icon.x-icon.size/2>=trial.x&&icon.x+icon.size/2<=trial.x+trial.w,'图标完整留在试守卡片内');
 assert.ok(!overlaps(trial,campaign)&&trial.y>=0&&campaign.y+campaign.h<=height-(insets.bottom??0),'窄屏入口卡各有独立空间');
 world.drawKingdomHud(ctx,width,height,{state:{...state,phase:'wave'},quietPanels:true,gate:{intro:true,available:true,training:true,guided:true,next:'south',anchor:{x:0,y:0}}},images);
 assert.equal(glyphs.filter(icon=>icon.id==='route-fork').length,2,'首波高亮闸门复用入口图标');
 labels.length=0;
 world.drawKingdomHud(ctx,width,height,{state,insets,trial:{waves:3},overlay:{type:'welcome',challengeBridge:'south',nextRaidRoute:'north',
  lastChallengeResult:{north:1,south:0}}},images);
 assert.ok(['上次末波 · 北桥漏 1 · 南桥零漏','兵营在南桥','改守北桥'].every(label=>labels.includes(label)),
  '回访首页明确上次战果和两种布防');
}
const actionItems=[{id:'rally',glyph:'rally'},{id:'upgrade',glyph:'upgrade',price:80},
 {id:'tower-details',glyph:'tower-details'},{id:'remove',glyph:'remove'}];
const beforeManagement=labels.length;
for(const [width,height] of [[390,844],[480,270],[844,390]]){
 glyphs.length=0;
 const layout=world.drawKingdomHud(ctx,width,height,{state,items:actionItems,anchor:{x:width/2,y:height/2},
  buildingInfo:{title:'兵营 · 1级',metric:{icon:'heart',value:'120 → 160'}}},images);
 for(const item of layout.options){
  assert.ok(item.w>=44&&item.h>=44,'图标按钮保留足够触控面积');
  const glyph=glyphs.find(icon=>icon.id===item.glyph&&icon.x===item.x+item.w/2);
  assert.ok(glyph&&glyph.size>=26,'管理操作使用清晰的大图标');
  assert.equal(world.canvasHudHit(layout.options,glyph.x,glyph.y).id,item.id,'图标与实际操作位置一致');
 }
 const remove=glyphs.find(icon=>icon.id==='remove'),close=glyphs.find(icon=>icon.id==='close-selection');
 if(close){
  const removeButton=layout.options.find(option=>option.id==='remove');
  assert.ok(!overlaps(removeButton,layout.closeSelection),'拆除锤与关闭叉拥有独立的触摸区');
  assert.equal(remove.y,removeButton.y+removeButton.h/2,'拆除锤居中绘制');
  assert.notEqual(remove.color,close.color,'拆除卡使用警示色');
 }
}
assert.ok(!labels.slice(beforeManagement).some(label=>label==='拆除'||label==='详情'),'兵营操作卡用锤子和卷宗表示');
assert.ok(labels.slice(beforeManagement).includes('120 → 160'),'兵营保留升级前后的生命数值');
assert.ok(labels.slice(beforeManagement).includes('80'),'升级的金币价格继续显示');
assert.ok(!labels.slice(beforeManagement).some(label=>/升级兵营|移除兵营|集结位置|选择建筑操作/.test(label)),'图标取代重复的操作文案');
glyphs.length=0;
const compactResult=world.drawKingdomHud(ctx,568,320,{state:resultState,overlay:{...result,reportOpen:false},fit:true},images);
const reportButton=compactResult.overlayButtons.find(button=>button.id==='trial-report-details');
assert.ok(glyphs.some(icon=>icon.id==='tower-details'&&world.canvasHudHit([reportButton],icon.x,icon.y)===reportButton),'结算卷宗图标可点开详细战报');
assert.equal(new Set(compactResult.overlayButtons.map(button=>button.y)).size,1,'精简结算的三项操作位于同一行');
labels.length=0;
const leakResult=world.drawKingdomHud(ctx,568,320,{state:resultState,canContinueCampaign:true,
 overlay:{...result,reportOpen:false,nextRaidRoute:'south',
  report:{...resultReport,peakLeak:{wave:2,route:'north',count:2}}}},images);
assert.ok(['第 2 波北桥漏 2','同桥再试','挑战末波','只打 1 波 · 侧袭走南桥','继续战役'].every(label=>labels.includes(label)),'同时保留真实漏怪、补救与末波预告');
assert.equal(leakResult.overlayButtons.find(button=>button.primary)?.id,'ford-variant');
assert.equal(new Set(leakResult.overlayButtons.map(button=>button.y)).size,2,'漏怪通关时末波挑战独占一行');
labels.length=0;
const flankResult=world.drawKingdomHud(ctx,480,270,{state:resultState,insets:{left:24,bottom:18},
 overlay:{...result,reportOpen:false,nextTrialVersion:'base',repair:{route:'north',totalLeaks:1},
  report:{...resultReport,finalWave:{...resultReport.finalWave,raidRoute:'north',leaks:{north:1,south:0}},peakLeak:{wave:1,route:'north',count:1}}}},images);
assert.ok(['北桥漏 1 · 南桥零漏','末波 · 17 名主力改走南桥 · 侧袭走北桥','补防北桥','兵营原位 · 1 波'].every(label=>labels.includes(label)),
 '末波主层显示两桥结果、实际分流和原布防重试范围');
assert.ok(flankResult.overlayButtons.every(button=>button.y>flankResult.dialog.y+88&&button.y+button.h<=252),
 '短横屏的末波结果留出单独一行，并避开底部安全区');
images['portrait-brute']={id:'portrait-brute',width:72,height:64};
const scout={type:'scout',wave:2,routes:[{id:'north',units:[{name:'重甲兽人',sprite:'brute',count:2}]},{id:'south',units:[{name:'重甲兽人',sprite:'brute',count:1}]}]};
for(const [width,height] of [[320,568],[390,844],[844,390]]){
 const layout=world.drawKingdomHud(ctx,width,height,{state:{wave:1,l:{waves:4},levelConfig:{name:'暮影山道'},phase:'build'},navigation:{paths:[],castle:{x:0,y:0},camera:{left:0,top:0,right:0,bottom:0},enemies:[]},overlay:scout},images);
 const entry=layout.buttons.find(button=>button.id==='scout');
 assert.ok(entry&&entry.h>=44,'布防期间敌情入口可触摸');
 if(layout.map)assert.ok(layout.map.x+layout.map.w<entry.x,'短竖屏的战场地图与敌情入口分开');
 if(width>height){const [north,south]=layout.overlayButtons;assert.ok(north.y===south.y&&north.x+north.w<south.x,'横屏并排显示两路敌情');}
 for(const rect of layout.overlayButtons)assert.ok(rect.h>=44&&rect.x>=0&&rect.x+rect.w<=width&&rect.y>=0&&rect.y+rect.h<=height,'敌情路线与返回操作在屏幕内');
}
for(const [width,height] of [[280,540],[320,568],[844,390]]){
 const repairRoutes=[{id:'north',count:4},{id:'south',count:3}];
 const layout=world.kingdomHudLayout(width,height,{state:{phase:'build'},navigation:true,repairRoutes});
 for(const button of layout.buttons.filter(button=>button.route)){
  assert.ok(button.w>=44&&button.h>=44,'小屏可点按漏怪路线');
  for(const other of [...layout.buttons.filter(item=>item!==button),...layout.map?[layout.map]:[]]){
   assert.ok(button.x+button.w<=other.x||other.x+other.w<=button.x||button.y+button.h<=other.y||other.y+other.h<=button.y,'漏怪入口不遮挡地图、开波和敌情');
  }
 }
}
for(const [width,height,insets] of [[568,320,{}],[480,270,{top:12,bottom:12}],[320,568,{}]]){
 const view={state:{phase:'build',treasure:'spear',supportCharges:1},hint:'先建攻击塔，再装备黄金枪',navigation:true,insets,repairRoutes:[{id:'north',count:2},{id:'south',count:1}]};
 const layout=world.kingdomHudLayout(width,height,view);
 assert.ok(layout.spearHint,`${width}×${height} 双路漏怪时仍显示黄金枪提示`);
 assert.ok([...layout.buttons,layout.map,layout.status,layout.title.w>=66?layout.title:null].filter(Boolean).every(rect=>!overlaps(rect,layout.spearHint)),'黄金枪提示避开路线卡和触控区');
 assert.ok(layout.chrome.includes(layout.spearHint),'战斗标记避开黄金枪提示');
}
for(const [width,height,insets] of [[320,180,{left:24,right:24}],[480,200,{top:12,bottom:18}]]){
 const view={state:{phase:'build',wave:2,done:false,supportCharges:1,supportLastEnd:{wave:2,reason:'defeated'},l:{waves:4},levelConfig:{name:'测试'}},navigation:true,insets,repairRoutes:[{id:'north',count:2},{id:'south',count:1}],anchor:{x:width/2,y:height/2},items:[{id:'upgrade',glyph:'upgrade'},{id:'remove',glyph:'remove'}]};
 const layout=world.kingdomHudLayout(width,height,view);
 assert.ok(layout.supportNotice||layout.supportNoticeFallback,'紧凑屏幕仍显示撤离状态');
 const before=labels.length;world.drawKingdomHud(ctx,width,height,view,images);
 assert.ok(labels.slice(before).some(label=>String(label).includes('援军阵亡')),'紧凑屏幕绘制撤离原因');
 assert.ok(layout.buttons.some(button=>button.id==='start'),'主动开波按钮保留');
}
{
 const view={state:{phase:'build',wave:2,done:false,supportCharges:1,supportLastEnd:{wave:2,reason:'defeated'},l:{waves:4},levelConfig:{name:'测试'}},navigation:true,insets:{left:24,right:24},repairRoutes:[{id:'north',count:2},{id:'south',count:1}],gate:{preview:true,available:true,preparing:true,route:'north',next:'south',anchor:{x:150,y:90}}};
 const layout=world.kingdomHudLayout(320,180,view);
 assert.ok(layout.buttons.some(button=>button.id==='gate-confirm'),'闸门预览保留确认按钮');
 const before=labels.length;world.drawKingdomHud(ctx,320,180,view,images);
 assert.ok(labels.slice(before).some(label=>String(label).includes('援军阵亡')),'闸门预览时仍显示撤离原因');
 const continuing={...view,canContinueCampaign:true};
 const continued=world.kingdomHudLayout(320,180,continuing);
 const start=labels.length;world.drawKingdomHud(ctx,320,180,continuing,images);
 assert.ok(continued.buttons.some(button=>button.id==='continue-campaign'),'保留继续战役按钮');
 assert.ok(labels.slice(start).includes('继续战役')&&labels.slice(start).includes('援军阵亡'),'继续战役入口保留含义及撤离提示');
}
for(const [width,height,insets] of [[568,320,{}],[480,270,{top:12,bottom:12}],[320,568,{}]]){
 const view={state:{phase:'build',wave:2,supportCharges:1,supportLastEnd:{wave:2,reason:'defeated'}},navigation:true,insets,repairRoutes:[{id:'north',count:2},{id:'south',count:1}]};
 const layout=world.kingdomHudLayout(width,height,view);
 assert.ok(layout.supportNotice,'双路漏怪时显示同波援军撤离');
 assert.ok([...layout.buttons,layout.map,layout.status,layout.title.w>=66?layout.title:null].filter(Boolean).every(rect=>!overlaps(rect,layout.supportNotice)),'援军提示避开路线卡和按钮');
 assert.ok(layout.chrome.includes(layout.supportNotice),'战斗标记避开援军提示');
 const next=world.kingdomHudLayout(width,height,{...view,state:{...view.state,wave:3}});
 assert.equal(next.supportNotice,null,'下一波不会显示旧撤离');
}
for(const [width,height,insets,anchor] of [[480,270,{}, {x:120,y:135}],[568,235,{top:12,bottom:24},{x:120,y:115}]]){
 const view={state:{phase:'build',treasure:'spear',supportCharges:1,l:{waves:4},levelConfig:{name:'测试'}},hint:'点穿刺图标装备黄金枪',navigation:true,insets,anchor,repairRoutes:[{id:'north',count:2},{id:'south',count:1}],items:[{id:'equip-spear',glyph:'pierce'},{id:'remove',glyph:'remove'},{id:'upgrade',glyph:'upgrade'}]};
 const layout=world.kingdomHudLayout(width,height,view);
 assert.ok(layout.hint||layout.spearHint||layout.spearTrayHint,'短横屏打开塔菜单时仍有装备指引');
 if(layout.spearTrayHint){
  const before=labels.length;world.drawKingdomHud(ctx,width,height,view,images);
  assert.ok(labels.slice(before).includes('点枪装备'),'紧凑菜单内绘制装备指引');
 }
}
for(const label of ['敌情','第2波敌情','北路','南路','重甲兽人','返回布防'])assert.ok(labels.includes(label),`${label} 在画布内绘制`);
assert.ok(calls.some(([id])=>id==='portrait-brute'),'敌情面板绘制实际兵种近像');
for(const [width,height,left,right,bottom] of deviceSizes){
 const insets={left,right,bottom};
 const results=[{route:'north',before:3,after:0},{route:'south',before:2,after:1}];
 const repairRoutes=results.map(comparison=>({id:comparison.route,count:comparison.after,comparison}));
 const resultView={...resultState,wave:6,l:{waves:6},lives:9,levelConfig:{name:'王城守卫',initialLives:10}};
 const resultOverlay={type:'win',complete:true,laneRepairResults:results,unusedLoot:{type:'order',label:'战令',glyph:'rally',color:'#c8ecb6'}};
 const battle=world.kingdomHudLayout(width,height,{state:{...resultView,phase:'build'},navigation:true,insets,repairRoutes,
  loot:{ready:true}});
 for(const button of battle.buttons.filter(button=>button.route)){
  assert.ok(button.w>=76&&button.h>=44&&button.x+button.w<=width-right,'双路对照保持可读宽度');
  assert.ok([...battle.buttons.filter(item=>item!==button),battle.map].filter(Boolean)
   .every(other=>!overlaps(button,other)),'战报避开小地图、道具和操作按钮');
 }
 labels.length=0;
 const result=world.drawKingdomHud(ctx,width,height,{state:resultView,insets,overlay:resultOverlay},images);
 assert.ok(['北路漏 3 → 0','南路漏 2 → 1','战令 · 本局未使用'].every(label=>labels.includes(label)));
 assert.ok(result.overlayButtons.every(button=>!overlaps(button,result.resultLoot)),'双路结算时道具提示和操作按钮保持独立');
 labels.length=0;
 const retry=world.drawKingdomHud(ctx,width,height,{state:{...resultView,wave:0,phase:'build'},insets,
  navigation:{paths:[],enemies:[],castle:{x:930,y:155},camera:{left:0,top:0,right:600,bottom:550}},
  repairRoutes:[{id:'north',count:2,retry:true},{id:'south',count:3,retry:true,marked:true,active:true}]},images);
 const retryCards=retry.buttons.filter(button=>button.route);
 assert.equal(retryCards.length,2);
 assert.ok(['上局北路漏2','上局南路漏3','补防 ›','已标记地块'].every(label=>labels.includes(label)));
 for(const card of retryCards){
  assert.ok(card.w>=76&&card.h>=44&&card.x>=left&&card.x+card.w<=width-right&&card.y+card.h<=height-bottom);
  assert.ok([...retry.buttons.filter(button=>button!==card),retry.map].filter(Boolean).every(other=>!overlaps(card,other)),
   '重试补防卡与开波、敌情及小地图各有独立位置');
 }
 const repairChoices=[{slot:8,price:60,active:true},{slot:4,price:50,upgrade:true}];
 const items=Array.from({length:6},(_,index)=>({id:`build:${index}`,label:'箭塔',price:60}));
 const capsule={left:width-94,right:width-8,top:8,bottom:42};
 const comparisonView={state:{...resultView,phase:'build'},insets:{...insets,capsule},navigation:true,
  anchor:{x:width*.6,y:height*.44},items,repairChoices,loot:{ready:true,label:'战令',detail:'点按使用',glyph:'rally'}};
 const layout=world.kingdomHudLayout(width,height,comparisonView);
 const choices=layout.buttons.filter(button=>button.choice);
 assert.equal(choices.length,2);
 assert.ok(layout.loot.w>=44&&!overlaps(layout.loot,layout.tray),'补防对照打开时道具入口保持可见');
 for(const card of choices){
  assert.ok(card.w>=44&&card.h>=44&&card.x>=left&&card.x+card.w<=width-right&&card.y+card.h<=height-bottom);
  const rest=[...layout.buttons.filter(button=>button!==card),...layout.options,layout.closeSelection,layout.map].filter(Boolean);
  assert.ok(rest.every(other=>!overlaps(card,other)),`${width} 补防对照按钮与其他触控区分开`);
 }
}
for(const [width,height,left,right,bottom,top=0] of deviceSizes){
 const insets={left,right,bottom,top};
 const state={...resultState,wave:5,l:{waves:6},lives:0,levelConfig:{name:'王城守卫',initialLives:10}};
 const overlay={type:'lose',failedWaveLeaks:{north:2,south:0}};
 for(const unusedLoot of [null,{type:'order',label:'战令',glyph:'rally',color:'#c8ecb6'}]){
  labels.length=0;
  const panels=[];
  const panel=world.drawKingdomBattlePanel;
  world.drawKingdomBattlePanel=(ctx,x,y,w,h,...style)=>{
   panels.push({x,y,w,h});panel(ctx,x,y,w,h,...style);
  };
  const result=world.drawKingdomHud(ctx,width,height,{state,insets,overlay:{...overlay,unusedLoot}},images);
  world.drawKingdomBattlePanel=panel;
  const routePanels=panels.filter(rect=>rect.h===26);
  const [retry]=result.overlayButtons;
  assert.ok(['第 5 波 · 失守前漏怪','北路漏 2','南路未漏','从第 1 波重来'].every(label=>labels.includes(label)));
  assert.ok(retry.h>=44&&retry.y>=top&&retry.y+retry.h<=height-bottom);
  assert.ok(retry.y+retry.h<=result.dialog.y+result.dialog.h-24,'重试按钮与卷轴内框留有间距');
  if(result.resultLoot)assert.ok(!overlaps(retry,result.resultLoot));
  assert.equal(routePanels.length,2);
  assert.ok(routePanels.every(rect=>rect.x>=left&&rect.x+rect.w<=width-right&&!overlaps(rect,retry)&&
   (!result.resultLoot||!overlaps(rect,result.resultLoot))),'失守战报与重试、未用道具各占一行');
  assert.ok(!overlaps(...routePanels),'两路战报并排不重叠');
 }
}
const map={x:12,y:704,w:188,h:78};
const navigation={paths:[],enemies:[],castle:{x:930,y:155},camera:{left:0,top:0,right:600,bottom:550}};
circles.length=0;
world.drawKingdomTacticalMap(ctx,images,map,navigation);
assert.equal(circles.filter(circle=>circle.r===7).length,0,'城堡平时无受击环');
world.drawKingdomTacticalMap(ctx,images,map,{...navigation,castleHit:true});
const [hit]=circles.filter(circle=>circle.r===7);
assert.ok(hit&&hit.x>map.x+map.w*.8,'近景看不到城堡时小地图仍能显示门口受击');
const branchStrokes=[];
let traced=[];
const mapCtx={save(){},restore(){},drawImage(){},fillRect(){},strokeRect(){},arc(){},
 beginPath(){traced=[];},moveTo(x,y){traced.push([x,y]);},lineTo(x,y){traced.push([x,y]);},
 stroke(){branchStrokes.push({color:this.strokeStyle,points:traced});}};
const north=[[0,100],[640,257]],south=[[0,400],[640,257]],castle=[930,155];
world.drawKingdomTacticalMap(mapCtx,images,map,{...navigation,paths:[[...north,castle],[...south,castle]],routeIds:['north','south'],
 breachedLanes:[{route:'south',path:south}]});
assert.equal(branchStrokes.some(({color})=>color==='#a7def0'),false,'未漏怪的一路没有额外描边');
const southHighlight=branchStrokes.find(({color})=>color==='#ffc282');
assert.equal(southHighlight.points.length,2);
const plot=world.kingdomMapPlot(map);
assert.equal(southHighlight.points.at(-1)[0],plot.x+.64*plot.w,'高亮在分路的合流点停止');
console.log('画布内控制在手机横竖屏可见且可触摸');
for(const [width,height] of [[320,568],[480,270],[568,320],[844,390]])for(const gate of [null,{available:false,choosing:false}])for(const loot of [null,{ready:true}]){
 const state={phase:'build',done:false,paused:false,barricade:{hp:0,max:120,repairCost:40},levelConfig:{},l:{waves:4},coins:200};
 const view={state,items:[],navigation:true,gate,loot};const layout=world.kingdomHudLayout(width,height,view);
 const repair=layout.buttons.find(button=>button.id==='barricade-repair');
 assert.ok(repair,`${width}×${height} 修障按钮可见`);
 assert.ok(layout.buttons.some(button=>button.id===(gate?'gate':'scout')),'保留原战术入口');
 assert.ok(repair.x>=0&&repair.y>=0&&repair.x+repair.w<=width&&repair.y+repair.h<=height);
 assert.ok([...layout.buttons.filter(button=>button!==repair),layout.map].filter(Boolean).every(other=>!overlaps(repair,other)),'修障触控区不覆盖其他按钮和地图');
}
{
 const view={state:{phase:'wave',done:false,supportCharges:2,barricade:{hp:0,max:120,repairCost:40},levelConfig:{},l:{waves:4}},
  insets:{left:24,right:0,bottom:18},items:Array.from({length:6},(_,i)=>({id:`tower:${i}`})),
  anchor:{x:240,y:135},loot:{ready:true},navigation:true};
 const layout=world.kingdomHudLayout(480,270,view),support=layout.buttons.find(button=>button.id==='support');
 assert.ok(support,'横屏打开建塔菜单时仍可召唤支援');
 assert.ok(support.w>=44&&support.h>=44&&support.x>=24&&support.x+support.w<=480&&support.y>=0&&support.y+support.h<=252);
 for(const other of [...layout.buttons.filter(button=>button!==support),...layout.options,layout.map,layout.tray,layout.closeSelection,layout.status].filter(Boolean))
  assert.equal(world.kingdomRectOverlap(support,other),0,'支援不覆盖菜单或其他触控区');
 assert.equal(world.canvasHudHit([support],support.x+support.w/2,support.y+support.h/2).id,'support');
 view.state.phase='build';
 const build=world.kingdomHudLayout(480,270,view),repair=build.buttons.find(button=>button.id==='barricade-repair');
 assert.ok(repair,'波间打开建塔菜单时仍可修复路障');
 assert.ok(repair.w>=44&&repair.h>=44&&repair.x>=24&&repair.x+repair.w<=480&&repair.y>=0&&repair.y+repair.h<=252);
 for(const other of [...build.buttons.filter(button=>button!==repair),...build.options,build.map,build.tray,build.closeSelection,build.status].filter(Boolean))
  assert.equal(world.kingdomRectOverlap(repair,other),0,'修障不覆盖菜单或其他触控区');
 assert.equal(world.canvasHudHit([repair],repair.x+repair.w/2,repair.y+repair.h/2).id,'barricade-repair');
}
{
 const view={state:{phase:'build',done:false,supportCharges:2,barricade:{hp:0,max:120,repairCost:40},levelConfig:{},l:{waves:4}},
  insets:{left:24,right:24,bottom:12},items:Array.from({length:6},(_,i)=>({id:`tower:${i}`})),
  anchor:{x:240,y:120},loot:{ready:true},navigation:true};
 const layout=world.kingdomHudLayout(480,240,view);
 for(const id of ['support','barricade-repair']){
  const button=layout.buttons.find(item=>item.id===id);
  assert.ok(button&&button.w>=44&&button.h>=44,`${id} 在狭窄空隙保留完整触控区`);
  assert.ok(button.x>=24&&button.x+button.w<=456&&button.y>=0&&button.y+button.h<=228);
  for(const other of [...layout.buttons.filter(item=>item!==button),...layout.options,layout.map,layout.tray,layout.closeSelection,layout.status].filter(Boolean))
   assert.equal(world.kingdomRectOverlap(button,other),0,`${id} 不遮挡其他控件`);
  assert.equal(world.canvasHudHit([button],button.x+button.w/2,button.y+button.h/2).id,id);
 }
 const before=labels.length;
 world.drawKingdomHud(ctx,480,240,{...view,levelIndex:7,levelCount:15},images);
 assert.ok(labels.slice(before).some(label=>label==='修障'||label==='修复路障')&&labels.slice(before).some(label=>label==='支援'||label==='王国支援'),'入口使用可辨认标签');
 view.state.phase='wave';view.state.barricade.hp=30;
 view.anchor.y=110;
 const waveLayout=world.kingdomHudLayout(480,220,view),waveRepair=waveLayout.buttons.find(item=>item.id==='barricade-repair');
 assert.ok(waveRepair?.compact,'窄屏战斗中仍可显示紧凑路障状态');
 const waveStart=labels.length;
 world.drawKingdomHud(ctx,480,220,{...view,levelIndex:7,levelCount:15},images);
 assert.ok(labels.slice(waveStart).includes('路障')&&labels.slice(waveStart).includes('30/120'),'紧凑战斗按钮显示实时耐久');
 view.state.barricade.engineerAlert=2;
 const alertStart=labels.length;
 world.drawKingdomHud(ctx,480,220,{...view,levelIndex:7,levelCount:15},images);
 assert.ok(labels.slice(alertStart).includes('工兵')&&labels.slice(alertStart).includes('30/120'),'紧凑状态按钮同时显示工兵警示和耐久');
}
const bossScout={type:'scout',wave:5,bossNotice:{title:'王城统帅 · 北路',detail:'另一条路也有敌军'},armor:25,routes:[
 {id:'north',units:[{name:'工兵',threat:'破障',sprite:'raider',count:1},{name:'王城统帅',sprite:'brute',count:1}]},
 {id:'south',units:[{name:'重甲兽人',sprite:'brute',count:1},{name:'旗手',threat:'护同伴',sprite:'raider',count:1},{name:'掠夺者',sprite:'raider',count:1}]}]};
for(const [width,height,left,right,bottom,top] of [[320,568,0,0,0,0],[390,844,0,0,0,0],[844,390,47,47,21,0],[667,320,0,0,0,0],[480,270,24,0,18,0],[740,320,42,0,25,22]]){
 const layout=world.drawKingdomHud(ctx,width,height,{state:{wave:4,l:{waves:5},levelConfig:{name:'王城外壁'},phase:'build'},insets:{left,right,bottom,top},navigation:{paths:[],castle:{x:0,y:0},camera:{left:0,top:0,right:0,bottom:0},enemies:[]},overlay:bossScout},images);
 for(const rect of layout.overlayButtons)assert.ok(rect.h>=44&&rect.x>=0&&rect.x+rect.w<=width&&rect.y>=0&&rect.y+rect.h<=height,'首领敌情和返回按钮不超出屏幕');
 assert.ok(layout.scoutPanel.y>=top&&layout.scoutPanel.y+layout.scoutPanel.h<=height-bottom,'首领敌情面板完整显示');
}
for(const label of ['第5波 · 工兵破障 · 旗手护同伴','王城统帅 · 北路','另一条路也有敌军','工兵 ×1','王城统帅 ×1','旗手 ×1'])assert.ok(labels.includes(label),`${label} 在敌情中可见`);
labels.length=0;
world.drawKingdomHud(ctx,480,270,{state:{wave:4,l:{waves:5},levelConfig:{name:'王城外壁'},phase:'build'},insets:{left:24,right:0,bottom:18,top:0},navigation:{paths:[],castle:{x:0,y:0},camera:{left:0,top:0,right:0,bottom:0},enemies:[]},overlay:bossScout},images);
assert.ok(labels.some(label=>label.includes('重甲抗箭 25%')),'矮屏首领敌情仍显示重甲抗性');
assert.ok(labels.some(label=>label.includes('另一条路也有敌军')),'矮屏保留另一条路提示');
assert.ok(textWidths.filter(item=>item.value==='第5波 · 工兵破障 · 旗手护同伴').every(item=>item.maxWidth>=220),'双威胁摘要使用整行宽度，避免挤入兵种窄列');
for(const [width,height,left,right,bottom,top=0] of [[320,568,0,0,0],[480,270,24,0,18],[740,320,42,0,25,22],[844,390,47,47,21]]){
 const view={state:{phase:'wave',barricade:{hp:30,max:120,repairCost:40}},hint:'战斗中无法修复路障',insets:{left,right,bottom,top},navigation:true};
 const layout=world.kingdomHudLayout(width,height,view),repair=layout.buttons.find(button=>button.id==='barricade-repair');
 assert.ok(repair,`${width}×${height} 战斗中可查看路障状态`);
 assert.ok(repair.w>=44&&repair.h>=44&&repair.x>=left&&repair.x+repair.w<=width-right&&repair.y>=top&&repair.y+repair.h<=height-bottom);
 for(const other of layout.buttons.filter(button=>button!==repair))assert.equal(world.kingdomRectOverlap(repair,other),0,'路障入口不遮挡其他控件');
 if(layout.hint)assert.equal(world.kingdomRectOverlap(repair,layout.hint),0,'路障入口不遮挡不可修复提示');
}
