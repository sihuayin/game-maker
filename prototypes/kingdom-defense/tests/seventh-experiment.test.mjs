import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const script=await readFile(new URL('../seventh-experiment.js',import.meta.url),'utf8');
const html=await readFile(new URL('../seventh-experiment.html',import.meta.url),'utf8');
const fixture=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
assert.ok(html.indexOf('seventh-experiment.js')<html.indexOf('game.js'),'隔离脚本先加载');
const loader=html.match(/<script>\s*(if \(window\.seventhExperimentReady === true\)[\s\S]*?)<\/script>/)?.[1];
assert.ok(loader,'游戏启动受隔离状态控制');
for(const ready of [false,true]){
 const added=[],status={},button={};
 const context=vm.createContext({window:{seventhExperimentReady:ready},document:{createElement:()=>({}),body:{appendChild:item=>added.push(item)},getElementById:()=>status,querySelector:()=>button}});
 vm.runInContext(loader,context);
 assert.equal(added.length,ready?1:0,'隔离失败不能加载游戏');
 if(!ready){assert.equal(button.disabled,true);assert.match(status.textContent,/隔离未能启动/);}
}
for(const [mode,expected] of [['base',1],['candidate',1.5]]){
 const realStorage=new Map([['kingdom-defense-progress-v1','original']]);
 const world=vm.createContext({URLSearchParams,location:{search:`?mode=${mode}`},window:{localStorage:{getItem:key=>realStorage.get(key),setItem:(key,value)=>realStorage.set(key,value)},fetch:async()=>({ok:true,json:async()=>structuredClone(fixture)})}});
 vm.runInContext(script,world);
 assert.equal(vm.runInContext("JSON.parse(localStorage.getItem('kingdom-defense-progress-v1')).level",world),6);
 vm.runInContext("localStorage.setItem('kingdom-defense-progress-v1','temporary')",world);
 assert.equal(realStorage.get('kingdom-defense-progress-v1'),'original','正式存档不受影响');
 const actual=await vm.runInContext("fetch('config/game.json').then(response=>response.json())",world);
 assert.equal(actual.levels[6].hpMultiplier,expected);
 assert.deepEqual(actual.levels.filter((_,i)=>i!==6),fixture.levels.filter((_,i)=>i!==6),'其他关卡配置不变');
 assert.equal(actual.levels[6].name,mode==='candidate'?'候选 · 标记协同':'基线 · 标记协同');
}
console.log('第七关对照入口隔离与候选配置通过');
// Exercise the real startup sequence using the isolated config and storage.
for(const mode of ['base','candidate']){
 const drawn=[],handlers={},documentHandlers={},ctx=new Proxy({createPattern:()=>({}),fillText:value=>drawn.push(value)},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:568,height:320}),addEventListener:(name,fn)=>{handlers[name]=fn;},setPointerCapture:()=>{}};
 const realStorage=new Map([['kingdom-defense-progress-v1','original']]);
 const win={devicePixelRatio:1,location:{search:`?mode=${mode}`},matchMedia:()=>({matches:false}),addEventListener:()=>{},localStorage:{getItem:k=>realStorage.get(k),setItem:(k,v)=>realStorage.set(k,v)},fetch:async()=>({ok:true,json:async()=>structuredClone(fixture)})};
 const document={getElementById:()=>canvas,addEventListener:(name,handler)=>{documentHandlers[name]=handler;},hidden:false};
 const world=vm.createContext({URLSearchParams,location:win.location,window:win,document,console,Image:class{set src(v){queueMicrotask(()=>this.onload?.());}},requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}});
 vm.runInContext(script,world);
 for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js','canvas-hud.js'])vm.runInContext(await readFile(new URL('../../homestead/'+file,import.meta.url),'utf8'),world);
 for(const file of ['touch-controls.js','scene-details.js','kingdom-ui-skin.js','kingdom-hud.js','kingdom-loot-motion.js','kingdom-assets.js','ford-decision-rules.js','audio-cues.js','game.js'])vm.runInContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),world);
 for(let i=0;i<10;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(vm.runInContext('game?.i',world),6,'真实启动进入第七关');
 assert.equal(vm.runInContext('game.levelConfig.hpMultiplier',world),mode==='candidate'?1.5:1);
 assert.equal(realStorage.get('kingdom-defense-progress-v1'),'original','启动仍不写入正式存档');
 const tap=(x,y)=>{const event={pointerId:1,isPrimary:true,clientX:x,clientY:y,timeStamp:100};handlers.pointerdown(event);handlers.pointerup({...event,timeStamp:101});};
 const button=(id,overlay=false)=>{
  const rect=vm.runInContext(`layout().${overlay?'overlayButtons':'buttons'}.concat(layout().options??[]).find(item=>item.id===${JSON.stringify(id)})`,world);
  assert.ok(rect,`${id} 触控区域存在`);tap(rect.x+rect.w/2,rect.y+rect.h/2);
 };
 button('lesson-close',true);
 const point=vm.runInContext('(()=>{const offset=cameraOffset(),[x,y]=game.l.slots[0];return {x:offset.x+x*camera.scale,y:offset.y+y*camera.scale}})()',world);
 tap(point.x,point.y);button('build:archer');
 assert.equal(vm.runInContext('game.towers.length',world),1,'画布操作能够建塔');
 button('start');
 assert.equal(vm.runInContext('game.phase',world),'wave','画布操作开始波次');
 if(vm.runInContext("overlay?.supportGuide===true",world))button('lesson-close',true);
 vm.runInContext('advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)',world);
 assert.equal(vm.runInContext('game.enemies[0].max',world),fixture.enemies.goblin.hp*(mode==='candidate'?1.5:1),'实际生成敌人使用对应倍率');
 vm.runInContext("game.lives=0;finishDefenseGame(game,false);reportEvent({kind:'finished',win:false})",world);
 button('retry',true);
 assert.equal(vm.runInContext('game.i',world),6,'重试留在第七关');
 assert.equal(vm.runInContext('game.levelConfig.hpMultiplier',world),mode==='candidate'?1.5:1,'重试保留选择的倍率');
 assert.equal(realStorage.get('kingdom-defense-progress-v1'),'original','建塔与重试仍不写入正式存档');
 vm.runInContext("buildTower(game,0,'archer',content.towers);performHud('start');if(overlay?.supportGuide)performHud('lesson-close')",world);
 tap(point.x,point.y);
 assert.ok(vm.runInContext('layout().tray',world),'战中选塔后菜单打开');
 if(mode==='candidate')vm.runInContext("game.supportLastEnd={wave:1,reason:'defeated'}",world);
 vm.runInContext("for(let i=0;i<20000&&game.phase==='wave'&&!game.done;i++)advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)",world);
 assert.equal(vm.runInContext('game.phase',world),'build','首波自然结束后进入布防');
 const expectedHint=`补给+${fixture.levels[6].waves[0].reward} · 可补塔${mode==='candidate'?' · 援军阵亡':''}`;
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(!drawn.includes(expectedHint),'塔菜单打开时提示让位');
 const close=vm.runInContext('layout().closeSelection',world);
 tap(close.x+close.w/2,close.y+close.h/2);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes(expectedHint),'关闭菜单后画布恢复补给、补塔及援军提示');
 const empty=vm.runInContext('(()=>{const o=cameraOffset(),[x,y]=game.l.slots[1];return {x:o.x+x*camera.scale,y:o.y+y*camera.scale}})()',world);
 tap(empty.x,empty.y);
 assert.ok(vm.runInContext('layout().tray',world),'选择空地打开建造菜单');
 const closeEmpty=vm.runInContext('layout().closeSelection',world);
 tap(closeEmpty.x+closeEmpty.w/2,closeEmpty.y+closeEmpty.h/2);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes(expectedHint),'取消选择空地后恢复波间提示');
 document.hidden=true;documentHandlers.visibilitychange();document.hidden=false;documentHandlers.visibilitychange();
 assert.equal(vm.runInContext('game.paused',world),true,'后台返回仍暂停');
 button('resume',true);
 drawn.length=0;vm.runInContext('draw()',world);
 assert.ok(drawn.includes(expectedHint),'后台恢复后仍可看到波间建议');
 vm.runInContext("while(game.towers.length+game.barracks.length<game.l.slots.length-1){const slot=game.l.slots.findIndex((_,i)=>!game.towers.some(t=>t.slot===i)&&!game.barracks.some(b=>b.slot===i));buildTower(game,slot,'archer',{archer:{...content.towers.archer,cost:0}})};game.loot.held='ballista';game.loot.placing=true;deployKingdomReinforcement(game.l.slots.findIndex((_,i)=>!game.towers.some(t=>t.slot===i)&&!game.barracks.some(b=>b.slot===i)))",world);
 assert.equal(vm.runInContext('game.seventhReinforceHint',world),undefined,'援军占用最后空地后清除补塔建议');
 document.hidden=true;documentHandlers.visibilitychange();document.hidden=false;documentHandlers.visibilitychange();button('resume',true);
 assert.ok(!vm.runInContext("hint.includes('可补塔')",world),'后台恢复不显示过期的补塔建议');
 vm.runInContext("removeTower(game,game.loot.reinforcement);game.loot.reinforcement=null;game.towers=game.towers.filter(t=>t.slot===0);game.seventhReinforceHint=hint="+JSON.stringify(expectedHint),world);
 tap(empty.x,empty.y);button('build:archer');
 assert.equal(vm.runInContext('game.seventhReinforceHint',world),undefined,'成功补塔后不再恢复旧建议');
 vm.runInContext("performHud('start')",world);
 assert.equal(vm.runInContext('game.seventhReinforceHint',world),undefined,'下一波不沿用旧建议');
 vm.runInContext('reset(6)',world);
 // Play the full level using normal resources, then check the victory write and next level.
 vm.runInContext("overlay=null;Math.random=()=>.5",world);
 for(let wave=0;wave<fixture.levels[6].waves.length;wave++){
  vm.runInContext("for(let slot=0;slot<game.l.slots.length;slot++)if(!game.towers.some(t=>t.slot===slot))buildTower(game,slot,'archer',content.towers)",world);
  vm.runInContext("performHud('start');if(overlay?.supportGuide)performHud('lesson-close')",world);
  vm.runInContext("for(let i=0;i<20000&&game.phase==='wave'&&!game.done;i++)advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent)",world);
  assert.notEqual(vm.runInContext('game.phase',world),'wave','波次能正常结束');
  if(vm.runInContext("overlay?.type==='treasure'",world))vm.runInContext("performHud('treasure:0')",world);
  if(vm.runInContext("overlay?.type==='scout'",world))vm.runInContext("performHud('scout-back')",world);
 }
 assert.ok(vm.runInContext("game.done&&game.lives>0&&overlay?.type==='win'",world),'正常资源完成第七关');
 assert.ok(vm.runInContext("JSON.parse(localStorage.getItem('kingdom-defense-progress-v1')).cleared.includes(6)",world),'胜利写入临时成绩');
 assert.equal(realStorage.get('kingdom-defense-progress-v1'),'original','胜利不写入正式存档');
 vm.runInContext("performHud('next')",world);
 for(let i=0;i<10;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(vm.runInContext('game.i',world),7,'可从结果进入下一关');
 assert.equal(realStorage.get('kingdom-defense-progress-v1'),'original','切关不写入正式存档');
}
