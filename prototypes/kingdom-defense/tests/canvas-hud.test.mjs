import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const world=vm.createContext({});
vm.runInContext(await readFile(new URL('../../homestead/canvas-hud.js',import.meta.url),'utf8'),world);
vm.runInContext(await readFile(new URL('../kingdom-ui-skin.js',import.meta.url),'utf8'),world);
vm.runInContext(await readFile(new URL('../kingdom-hud.js',import.meta.url),'utf8'),world);
vm.runInContext(await readFile(new URL('../kingdom-loot-motion.js',import.meta.url),'utf8'),world);
const nextLevel={type:'win',nextName:'暮影山道',nextIn:4};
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
 for(const overlay of [{...nextLevel,unusedLoot},{type:'ford-opening'},{type:'win',trial:true,otherBridge:'north',nextTrialVersion:'flank',report:{...report,finalWave},unusedLoot},{type:'lose',otherBridge:'south',nextTrialVersion:'base',report}]){
  const {overlayButtons,resultLoot}=world.kingdomHudLayout(width,height,{...view,overlay});
  assert.equal(overlayButtons.length,overlay.report?4:3,'开局只提供两座桥和返回，结算可切换敌情');
  if(overlay.report)assert.equal(overlayButtons.find(button=>button.primary)?.id,overlay.type==='win'?'ford-variant':'retry','结算主按钮在通关后推荐新敌情，失守后推荐重试');
  assert.ok(overlayButtons.every((button,index)=>button.w>=44&&button.h>=44&&button.x>=left&&button.x+button.w<=width-right&&button.y>=top&&button.y+button.h<=height-bottom&&!overlaps(button,capsuleBox)&&overlayButtons.slice(index+1).every(other=>!overlaps(button,other))),'试玩与转场按钮适配横屏安全区');
  if(overlay.unusedLoot)assert.ok(resultLoot&&overlayButtons.every(button=>!overlaps(button,resultLoot)),'结算道具落点避开结算按钮');
 }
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
const baseTray=world.kingdomHudLayout(844,390,{state:{phase:'build'},anchor:{x:422,y:223},items:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}]});
const roadMarks=Array.from({length:11},(_,i)=>({x:260+i*32,y:baseTray.tray.y+27}));
const clearTray=world.kingdomHudLayout(844,390,{state:{phase:'build'},anchor:{x:422,y:223},items:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],roadMarks});
assert.notEqual(clearTray.tray.y,baseTray.tray.y,'建造面板有空间时避开主路');
// The in-game UI uses each of the actual skin assets, including the result panel.
const calls=[],labels=[],circles=[];
const ctx=new Proxy({drawImage:(img,...args)=>calls.push([img.id,args]),fillText:value=>labels.push(value),arc:(x,y,r)=>circles.push({x,y,r})},
 {get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>{target[key]=value;return true;}});
const images=Object.fromEntries(['ui-frame','ui-plaque','ui-parchment'].map(id=>[id,{id,complete:true,naturalWidth:512,naturalHeight:512}]));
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

const order={type:'order',label:'战令',glyph:'rally',color:'#c8ecb6',ready:true};
const resultReport={redirected:0,leaks:{north:4,south:1},turns:[],finalWave:{wave:3,route:'north',raidRoute:'south',leaks:{north:0,south:1}}};
const result={type:'win',trial:true,otherBridge:'north',nextTrialVersion:'flank',report:resultReport,unusedLoot:order};
const resultState={...state,done:true,phase:'done',wave:3};
labels.length=0;
world.drawKingdomHud(ctx,667,375,{state:resultState,overlay:result},images);
assert.ok(labels.includes('末波 · 主力沿原路走北桥 · 侧袭走南桥'),'末波未拨闸时区分主力原路线和固定侧袭');
assert.ok(['北桥零漏','南桥漏 1','全局 · 北桥漏 4 · 南桥漏 1'].every(label=>labels.includes(label)),'末波的两桥漏怪与整局累计分别显示');
resultReport.turns.push({wave:3,from:'north',to:'south',count:17,retained:{},redirected:{goblin:12,raider:4,brute:1}});
labels.length=0;
const resultLayout=world.drawKingdomHud(ctx,667,375,{state:resultState,overlay:result},images);
assert.ok(labels.includes('末波 · 17 名主力改走南桥 · 侧袭走南桥'),'末波按实际人数显示整队改道，也能说明两队同桥');
assert.ok(!labels.some(label=>label.startsWith('第 3 波')),'末波决定只显示一次');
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
const actionItems=[{id:'rally',glyph:'rally'},{id:'upgrade',glyph:'upgrade',price:80},{id:'remove',glyph:'remove'}];
const beforeManagement=labels.length;
for(const [width,height] of [[390,844],[480,270],[844,390]]){
 glyphs.length=0;
 const layout=world.drawKingdomHud(ctx,width,height,{state,items:actionItems,anchor:{x:width/2,y:height/2},buildingInfo:{title:'兵营 · 1级',stats:'兵员生命 120→160 · 伤害 +5'}},images);
 for(const item of layout.options){
  assert.ok(item.w>=44&&item.h>=44,'图标按钮保留足够触控面积');
  const glyph=glyphs.find(icon=>icon.id===item.glyph&&icon.x===item.x+item.w/2);
  assert.ok(glyph&&glyph.size>=26,'管理操作使用清晰的大图标');
  assert.equal(world.canvasHudHit(layout.options,glyph.x,glyph.y).id,item.id,'图标与实际操作位置一致');
 }
 const remove=glyphs.find(icon=>icon.id==='remove'),close=glyphs.find(icon=>icon.id==='close-selection');
 if(close){
  assert.notEqual(remove.color,close.color,'拆除和关闭的叉号样式不同');
  assert.ok(remove.size>close.size);
 }
}
assert.ok(labels.slice(beforeManagement).includes('80'),'升级的金币价格继续显示');
assert.ok(!labels.slice(beforeManagement).some(label=>/升级兵营|移除兵营|集结位置|选择建筑操作/.test(label)),'图标取代重复的操作文案');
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
for(const label of ['敌情','第2波敌情','北路','南路','重甲兽人','返回布防'])assert.ok(labels.includes(label),`${label} 在画布内绘制`);
assert.ok(calls.some(([id])=>id==='portrait-brute'),'敌情面板绘制实际兵种近像');
const map={x:12,y:704,w:188,h:78};
const navigation={paths:[],enemies:[],castle:{x:930,y:155},camera:{left:0,top:0,right:600,bottom:550}};
circles.length=0;
world.drawKingdomTacticalMap(ctx,images,map,navigation);
assert.equal(circles.filter(circle=>circle.r===7).length,0,'城堡平时无受击环');
world.drawKingdomTacticalMap(ctx,images,map,{...navigation,castleHit:true});
const [hit]=circles.filter(circle=>circle.r===7);
assert.ok(hit&&hit.x>map.x+map.w*.8,'近景看不到城堡时小地图仍能显示门口受击');
console.log('画布内控制在手机横竖屏可见且可触摸');
