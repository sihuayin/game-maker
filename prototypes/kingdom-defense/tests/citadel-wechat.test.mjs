import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {commandController} from './helpers/citadel-command.mjs';

const dir=await mkdtemp(path.join(tmpdir(),'kingdom-citadel-'));
const key='kingdom-defense-citadel-v1',storage=new Map([['kingdom-defense-siege-progress-v1','keep-old']]);
try {
  execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env:{...process.env,KINGDOM_GAME_MODE:'citadel',KINGDOM_WECHAT_OUTPUT:dir},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  const routeScope=vm.createContext({});for(const name of ['config','model'])vm.runInContext(await readFile(new URL(`../citadel/${name}.js`,import.meta.url),'utf8'),routeScope);
  vm.runInContext(await readFile(new URL('../citadel/progress.js',import.meta.url),'utf8'),routeScope);
  const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',routeScope);
  let refuse=false;
  async function launch(width=667,height=375,packageFail=false,isolated=false,siegeGrowth=false) {
    const selectedKey=key+(siegeGrowth?'-siege-growth':isolated?'-playtest':'');
    let frames=[],draws=[],translations=[],scales=[],time=0,audioTime=0,errors=[],images=[],sounds=[],mapCastle=null;const handlers={};
    const ctx=new Proxy({clearRect(){draws=[];translations=[];scales=[];mapCastle=null;},translate(x,y){translations.push([x,y]);},scale(x,y){scales.push([x,y]);},fillText(t,x,y){draws.push({t:String(t),x,y});},fillRect(x,y,w,h){if(this.fillStyle==='#a8e5df'&&w===6&&h===6)mapCastle={x:x+3,y:y+3};},measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),
      roundRect(x,y,w,h){if(![x,y,w,h].every(Number.isFinite)||w<0||h<0)errors.push([x,y,w,h]);}}, {get:(t,k)=>t[k]??(()=>{})});
    const canvas={width:width*2,height:height*2,getContext:()=>ctx};
    const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:2,safeArea:{left:0,right:width,top:0,bottom:height-4}}),
      getMenuButtonBoundingClientRect:()=>({left:width-94,right:width-10,top:4,bottom:32}),
      getStorageSync:k=>storage.get(k)??'',setStorageSync(k,v){if(refuse)throw new Error('full');storage.set(k,v);},
      loadSubpackage({success,fail}){queueMicrotask(()=>packageFail?fail():success());},
      createImage(){const i={width:128,height:128};Object.defineProperty(i,'src',{set(v){images.push(v);queueMicrotask(()=>i.onload?.());}});return i;},
      getLaunchOptionsSync:()=>({query:siegeGrowth?{siegeGrowth:'1'}:isolated?{playtest:'1'}:{}}),showShareMenu(){},onShareAppMessage(){},
      createInnerAudioContext:()=>({onError(){},stop(){},play(){sounds.push(this.src);},pause(){},destroy(){}}),setInnerAudioOption(){}};
    for(const event of ['TouchStart','TouchEnd','TouchMove','TouchCancel','Hide','Show','WindowResize'])wx['on'+event]=fn=>handlers[event]=fn;
    const scope=vm.createContext({wx,console,Date:class extends Date{static now(){return 1765296000000+audioTime;}},queueMicrotask,setTimeout,clearTimeout,requestAnimationFrame:fn=>frames.push(fn)});
    vm.runInContext(bundle,scope);await new Promise(resolve=>setImmediate(resolve));
    function step(ms=20){time+=ms;frames.shift()?.(time);}
    function tapAt(x,y){const e={changedTouches:[{identifier:1,clientX:x,clientY:y}]};handlers.TouchStart(e);handlers.TouchEnd(e);}
    function tap(label){
      if(!draws.some(d=>d.t===label)&&draws.some(d=>d.t==='查看永久城防')&&['快捷配装','切换箭型','切换道具','军械与挑战','选择关卡'].includes(label))tap('查看永久城防');
      if(!draws.some(d=>d.t===label)&&draws.some(d=>d.t==='工坊')&&['快捷配装','切换箭型','切换道具','军械与挑战','选择关卡'].includes(label))tap('工坊');
      if(!draws.some(d=>d.t===label)&&draws.some(d=>d.t==='军械配装')&&['快捷配装','切换箭型','切换道具','军械与挑战','选择关卡'].includes(label))tap('军械配装');
      if(!draws.some(d=>d.t==='优先道路'||d.t.startsWith('集火4秒'))&&['自动','西路','北路','东路','南路'].includes(label)){if(draws.some(d=>d.t==='道路'))tap('道路');else if(draws.some(d=>d.t==='集火'))tap('集火');}
      const found=draws.findLast(d=>d.t===label);assert.ok(found,`displayed ${label}; current labels: ${draws.map(d=>d.t).join(' / ')}`);assert.ok(found.x>=0&&found.x<=width&&found.y>=0&&found.y<=height,`${label} in viewport`);tapAt(found.x,found.y);
    }
    function drag(x,y,dx,dy,cancel=false){const event=(a,b)=>({changedTouches:[{identifier:1,clientX:a,clientY:b}]});handlers.TouchStart(event(x,y));handlers.TouchMove(event(x+dx,y+dy));handlers[cancel?'TouchCancel':'TouchEnd'](event(x+dx,y+dy));}
    return {tap,tapAt,drag,step,listenStep(ms=20){audioTime+=ms;step(ms);},handlers,labels:()=>draws.map(d=>d.t),point:label=>draws.findLast(d=>d.t===label),mapCastle:()=>mapCastle,view:()=>({offset:translations[0],scale:scales[0]}),value:()=>JSON.parse(storage.get(selectedKey)),errors,images,sounds,setPackageFail:v=>packageFail=v};
  }
  let game=await launch();assert.ok(game.labels().includes('迎击第1波'));
  assert.ok(game.labels().some(t=>t.includes('箭力 28 → 40')),'initial growth is explained without a modal or purchase');
  assert.ok(game.labels().includes('攻击 Lv.1 → Lv.2'),'the first automatic upgrade states both actual levels');
  assert.ok(game.labels().includes('守城木弩 · Lv.2'),'earned weapon form and attack level stay visible on the castle');
  // Generated native UI uses the selected formation and one factual result
  // mark, including compact landscape. No synthetic history is a player claim.
  const initialSave=storage.get(key);
  let field=await launch(568,320,false,false,true);
  assert.ok(field.value().fieldRecords);
  field.tap('迎击第1波');
  for(let i=0;i<1800&&!field.labels().includes('装填提速');i++)field.step();
  assert.ok(field.labels().includes('装填提速'),'native canvas shows the in-wave promotion');
  assert.equal(field.value().active.phase,'wave');assert.equal(field.value().speed,1);
  field.handlers.Hide();
  field=await launch(568,320,false,false,true);
  assert.ok(field.labels().includes('继续战斗'));
  assert.equal(field.value().speed,1);
  assert.equal(storage.get(key),initialSave);
  // Build both early checkpoints from actual earned rewards, then exercise
  // the generated touch UI. These are not granted-capability fixtures.
  const earlyMem=new Map(),earlyStore=P.create({getItem:k=>earlyMem.get(k)??null,setItem:(k,v)=>earlyMem.set(k,v)},()=>2),earlyEntries=[];let earlyProfile=earlyStore.load();
  for(let level=0;level<3;level++){
    earlyProfile=earlyStore.launch(level);let s=earlyProfile.active;
    for(let i=0;i<15000&&!['won','lost'].includes(s.phase);i++){
      if(s.phase==='workshop'){
        if(level===1&&s.wave===0||level===2&&s.wave===1)earlyEntries.push(JSON.stringify(earlyProfile));
        if(level>0){earlyProfile=earlyStore.equipLoadout(s,'control').profile;s=earlyProfile.active;}M.begin(s,earlyProfile);
      }
      const before=s.phase;M.advance(s,.02);if(before!==s.phase){earlyProfile=earlyStore.save(s);s=earlyProfile.active;}
    }
    assert.equal(s.phase,'won');
  }
  const openingNative=[];
  for(const [w,h]of [[568,320],[667,375]]){
    storage.set(key,earlyEntries[0]);let trial=await launch(w,h),before=trial.value();
    assert.ok(trial.labels().includes('寒霜留敌'));assert.ok(trial.labels().includes('连爆清群'));assert.ok(trial.labels().includes('迎击第1波'));
    const castleX=trial.view().offset[0]+before.active.home.x*trial.view().scale[0];
    for(const title of ['寒霜留敌','连爆清群']){const at=trial.point(title);assert.ok(at.y>70&&at.y<h-70);assert.ok(Math.abs(at.x-castleX)>75*trial.view().scale[0],'choice controls leave castle weapons visible');}
    const button=trial.point('连爆清群'),dragSave=storage.get(key);trial.drag(button.x,button.y,12,0);assert.equal(storage.get(key),dragSave,'dragged choice never equips');
    refuse=true;trial.tap('连爆清群');assert.ok(trial.labels().includes('重试保存'));assert.deepEqual(trial.value(),before);refuse=false;trial.tap('重试保存');
    for(const slot of ['weapon','core','item'])assert.equal(trial.value()[slot],C.loadouts.swarm[slot]);for(const stat of ['attack','speed','heads','materials'])assert.equal(trial.value()[stat],before[stat]);
    trial=await launch(w,h);assert.equal(trial.value().item,'bomb');trial.tap('寒霜留敌');assert.equal(trial.value().core,'return');trial.tap('迎击第1波');assert.ok(!trial.labels().includes('寒霜留敌'),'choice tray dismisses at the normal begin action');
    storage.set(key,earlyEntries[1]);trial=await launch(w,h);assert.ok(trial.labels().includes('本波1次集火'));trial.tap('迎击第2波');
    for(let i=0;i<1800;i++){trial.step();const s=trial.value().active;if(M.activeParts(s).some(({p})=>p.kind==='horn'&&M.withinRange(s,p)))break;}
    let state=trial.value().active;const horn=M.activeParts(state).find(({p})=>p.kind==='horn'&&M.withinRange(state,p));assert.ok(horn);
    trial.tap('拆车架');assert.equal(trial.value().active.focus,'horn');trial.tap(C.directions[horn.m.lane].name);assert.equal(trial.value().active.command.charges,0);assert.equal(trial.value().active.command.remaining,4);
    trial.handlers.Hide();trial.handlers.Show();trial=await launch(w,h);assert.equal(trial.value().active.command.charges,0);trial.tap('继续战斗');let result;
    for(let i=0;i<260&&!result;i++){trial.step();if(trial.labels().some(t=>/集火.*(断援|整车停工)/.test(t))){trial.tap('暂停');result=M.commandResult(trial.value().active);}}
    assert.ok(result,'actual command payoff is visible between periodic saves');assert.match(result.text,/集火.*(断援|整车停工)/);assert.equal(trial.value().active.command.charges,0);assert.equal(trial.errors.length,0);
    openingNative.push({width:w,freeChoice:true,failedWrite:true,coldResume:true,firstOrder:result.text});
  }
  const openingOut=new URL('../evidence/citadel-opening-loop-validation-2026-12-11/',import.meta.url);await (await import('node:fs/promises')).mkdir(openingOut,{recursive:true});await writeFile(new URL('native-touch.json',openingOut),JSON.stringify({method:'Real generated wx bundle and earned opening checkpoints, simulated touch/storage/hide/show at 568 and 667 widths. Not physical-device or human testing.',openingNative},null,2)+'\n');
  for(const [w,h]of [[568,320],[667,375]]){
    const profile={...P.empty(),materials:0,attack:15,speed:14,heads:4,battery:'bows',weapon:'pierce',core:'return',item:'breaker',unlocked:19,cleared:Array.from({length:20},(_,i)=>i),bestLives:Object.fromEntries(Array.from({length:20},(_,i)=>[i,30])),unlocks:['base','none','pierce','return','breaker','bomb','frost'],arsenal:{...P.empty().arsenal,ranks:{breaker:2,bomb:2,frost:2}}};
    profile.active=M.create(15,profile,'native-growth');profile.active.growth={from:{attack:14,speed:14,heads:4},to:{attack:15,speed:14,heads:4}};
    storage.set(key,JSON.stringify(profile));let preview=await launch(w,h);
    assert.ok(preview.labels().includes('远征重弩成型'),preview.labels().join(' / '));assert.ok(!preview.labels().some(t=>t.includes('远征重炮')));
    const earned={...profile,active:M.create(0,profile,'native-best')};earned.active.phase='won';earned.active.wave=3;earned.active.lives=28;earned.active.resultMark={priorLives:24,perfect:false,basic:false,advanced:false};
    storage.set(key,JSON.stringify(earned));preview=await launch(w,h);assert.ok(preview.labels().some(t=>t.includes('城防最佳 24 → 28')));
    const badge=preview.point(preview.labels().find(t=>t.includes('城防最佳 24 → 28'))),next=preview.point('工坊 · 前往第2关');assert.ok(badge.y+12<next.y-20,'personal progress never overlaps the next-stage button');
    assert.ok(preview.labels().includes(C.levels[1].waves[0].title),'next button previews the real coming threat');assert.equal(preview.errors.length,0);
  }
  // Real generated package controls: pending choices interrupt only workshop,
  // failed writes stay paused, cold restore keeps the committed choice.
  const nativeRefits=[];
  for(const [w,h]of [[568,320],[667,375]]){
    const fixture={...P.empty(),materials:0,attack:7,speed:6,heads:4,unlocked:6,weapon:'pierce',core:'return',item:'frost',unlocks:['base','none','pierce','fan','return','split','frost','bomb','breaker']};
    fixture.active=M.create(5,fixture,'native-training',2);storage.set(key,JSON.stringify(fixture));const teaching=await launch(w,h);
    assert.ok(teaching.labels().some(t=>t.includes('本波试令')));teaching.tap('工坊');teaching.tap('军械配装');assert.ok(teaching.labels().some(t=>t.includes('本波试令')));assert.ok(!teaching.labels().some(t=>t.includes('双路投石')),'training forecast is derived from its real plan');
    fixture.active=M.create(6,fixture,'native-refit',2);fixture.active.wave=1;storage.set(key,JSON.stringify(fixture));
    let trial=await launch(w,h);assert.ok(trial.labels().includes('战地改装'));assert.ok(trial.labels().includes('下一波 · '+C.scout(6,2,2).headline),'refit headline remains whole above the cards');const offer=trial.value().active.refit.offer,chosen=offer.find(id=>C.refits[id].family===(w===568?'control':'crowd')),name=C.refits[chosen].name;
    for(const id of offer){const at=trial.point(C.refits[id].name);assert.ok(at.x>30&&at.x<w-30&&at.y>40&&at.y<h-60);}
    trial.tap('先看敌情');assert.equal(trial.value().active.refit.selected,null);trial.tap('迎击第2波');assert.ok(trial.labels().includes('战地改装'));
    const before=JSON.stringify(trial.value());refuse=true;trial.tap(name);assert.ok(trial.labels().includes('重试保存'));assert.equal(JSON.stringify(trial.value()),before);refuse=false;trial.tap('重试保存');
    assert.equal(trial.value().active.refit.selected,chosen);assert.equal(trial.value().active.refit.version,3);assert.ok(trial.labels().includes('迎击第2波'));
    const permanent=JSON.stringify(M.loadout(trial.value()));trial=await launch(w,h);assert.equal(trial.value().active.refit.selected,chosen);assert.ok(!trial.labels().includes('战地改装'));assert.equal(JSON.stringify(M.loadout(trial.value())),permanent);
    trial.tap('迎击第2波');const badge=trial.point(name+' · 本关改装'),castle=trial.view().offset[0]+trial.value().active.home.x*trial.view().scale[0];assert.ok(Math.abs(badge.x-castle)>80,'refit badge leaves the home weapons visible');for(let i=0;i<2500&&!trial.value().active.stats.refitHits;i++)trial.step();assert.ok(trial.value().active.stats.refitHits>0,'selected card modifies actual combat');assert.equal(trial.errors.length,0);nativeRefits.push({width:w,chosen,hits:trial.value().active.stats.refitHits});
  }
  const scoutingNative=[];
  for(const [w,h]of [[568,320],[667,375]])for(const index of [16,18,19]){
    const fixture={...P.empty(),materials:0,attack:13,speed:13,heads:4,unlocked:19,weapon:'pierce',core:'return',item:'breaker',unlocks:['base','none','pierce','fan','return','split','frost','bomb','breaker']};fixture.active=M.create(index,fixture,'native-scout',2);storage.set(key,JSON.stringify(fixture));const preview=await launch(w,h),headline=C.scout(index,1,2).headline;
    assert.ok(preview.labels().includes(headline+' · '+C.scout(index,1,2).details)||preview.labels().some(t=>t.startsWith(headline)),'the short factual headline stays intact before truncating counts');
    preview.tap('工坊');preview.tap('军械配装');assert.ok(preview.labels().some(t=>t.startsWith(headline)),'workshop repeats the actual key threat first');preview.tap('返回');preview.tap('迎击第1波');
    let saw=false;for(let i=0;i<1600&&!saw;i++){preview.step();saw=preview.labels().some(t=>t.startsWith('双角错峰')||t.startsWith('兵车合击')||t.startsWith('号角接援'));}
    assert.ok(saw,`${w}/${index+1}: actual contact shows the authored stage`);assert.equal(preview.errors.length,0);scoutingNative.push({width:w,level:index+1,headline});
  }
  for(const [w,h]of [[568,320],[667,375]])for(const index of [16,19]){
    const fixture={...P.empty(),materials:0,attack:13,speed:13,heads:4,unlocked:19,weapon:'pierce',core:'return',item:'breaker',unlocks:['base','none','pierce','fan','return','split','frost','bomb','breaker']};fixture.active=M.create(index,fixture,'native-final-scout',2);fixture.active.wave=2;storage.set(key,JSON.stringify(fixture));const preview=await launch(w,h);
    assert.ok(preview.labels().some(t=>t.startsWith(C.scout(index,3,2).headline)));assert.ok(preview.labels().includes('本波2次集火'),'preparation states the existing limited action');assert.ok(!preview.labels().includes('战地改装'));
  }
  storage.set(key,initialSave);game=await launch();
  for(const file of game.images)await stat(path.join(dir,file));
  const initialView=game.view(),home=game.value().active.home;
  game.tapAt(initialView.offset[0]+home.x*initialView.scale[0],initialView.offset[1]+(home.y-10)*initialView.scale[1]);
  assert.ok(!game.labels().some(t=>['提升攻击','提升攻速','扩建弩头'].includes(t)),'growth cards are read-only');
  const beforeAttributeTap=storage.get(key);game.tap('攻击');assert.equal(storage.get(key),beforeAttributeTap,'tapping an attribute cannot spend or upgrade');
  assert.ok(game.labels().includes('城防工坊'),'tapping the magnified castle shows automatic attributes');game.tap('收起');assert.ok(game.labels().includes('工坊'));
  game.tap('工坊');game.tap('军械配装');const beforeGrowthView=storage.get(key);
  game.tap('城防成长');assert.ok(game.labels().some(t=>t.includes('下次自动提升攻速')));assert.ok(game.labels().some(t=>t.includes('还需')&&t.includes('第2座弩头')));
  assert.equal(storage.get(key),beforeGrowthView,'growth preview never spends materials or awards progress');game.tap('返回工坊');game.tap('返回');
  game.tap('工坊');game.tap('军械配装');game.tap('守城阵容');
  const lockedFormation=storage.get(key);assert.ok(game.labels().some(t=>t.includes('攻击Lv.7')));game.tap('使用弩炮阵');assert.equal(storage.get(key),lockedFormation,'locked formation cannot spend or equip');game.tap('返回工坊');game.tap('返回');
  assert.equal(game.value().attack,1);assert.equal(game.value().materials,0,'initial growth is automatic');
  game=await launch();assert.equal(game.value().attack,1);assert.ok(game.labels().includes('迎击第1波'));
  game.tap('迎击第1波');for(let i=0;i<80;i++)game.step();
  const battle=game.value().active,curve=C.route(battle.home,'west'),oldRoad=C.route(battle.home,'west',1);
  const bend=curve.points.filter(p=>Math.hypot(p.x-home.x,p.y-home.y)>110&&Math.hypot(p.x-home.x,p.y-home.y)<330).sort((a,b)=>C.routeDistance(oldRoad,b).distance-C.routeDistance(oldRoad,a).distance)[0],bendView=game.view();
  assert.ok(C.routeDistance(oldRoad,bend).distance>35,'test touch lies visibly off the old straight road');
  game.tapAt(bendView.offset[0]+bend.x*bendView.scale[0],bendView.offset[1]+bend.y*bendView.scale[1]);
  assert.equal(game.value().active.priority,'west','native battlefield touch selects the curved centerline');
  const beforeView=game.view(),beforeDrag=storage.get(key);assert.ok(beforeView.scale[0]>=.9,'default view preserves legible units');
  game.drag(300,180,90,30);const afterView=game.view();assert.ok(afterView.offset[0]>beforeView.offset[0]+80,'dragging reveals the real offscreen approach');assert.ok(afterView.offset[1]>beforeView.offset[1]+20);
  assert.equal(storage.get(key),beforeDrag,'dragging does not choose a road or alter battle state');
  const pausePoint=game.point('暂停');game.drag(pausePoint.x,pausePoint.y,10,0);assert.ok(!game.labels().includes('继续战斗'),'dragged button cannot pause');
  game.tap('全图');assert.ok(game.view().scale[0]<beforeView.scale[0]);game.tap('放大');assert.deepEqual(game.view(),afterView,'return to magnification restores the same camera');
  game.tapAt(24,325);assert.notDeepEqual(game.view(),afterView,'minimap touch actually repositions the camera');assert.equal(storage.get(key),beforeDrag);
  game.drag(300,180,-60,-20,true);const cancelledView=game.view();game.handlers.TouchEnd({changedTouches:[{identifier:1,clientX:300,clientY:180}]});assert.deepEqual(game.view(),cancelledView);
  game.tap('北路');
  game.tap('暂停');const paused=storage.get(key);for(let i=0;i<20;i++)game.step(1000);assert.equal(storage.get(key),paused);
  game.tap('继续战斗');game.handlers.Hide();const hidden=storage.get(key);game.handlers.Show();
  for(let i=0;i<20;i++)game.step(1000);assert.equal(storage.get(key),hidden);assert.ok(game.labels().includes('继续战斗'));
  game=await launch();assert.ok(game.labels().includes('继续战斗'));assert.ok(game.labels().some(t=>t.includes(`第${game.value().active.level+1}关 · 第${game.value().active.wave}/3波`)),'cold return states actual map and wave');game.tap('继续战斗');game.tap('自动');
  const clears=[],defeats=[],seenVehicles=new Map(),vehicleTypes=new Set(),stages=new Set(),command=commandController(M),bridgeCheckpoints={},middleCheckpoints={},royalCheckpoints={};let movingVehicles=false,turningVehicles=false,sawHeadGrowth=false,sawUpgradeFeedback=false,sawArmorForecast=false,sawArmoredTroops=false,sawCannon=false,sawRocketAmmo=false,sawRocketFlight=false,sawRocketImpact=false,sawGrowthTrial=false,firstRocketSave,n=0;
  function captureBridge(){const p=game.value(),s=p.active;if(s.phase!=='workshop')return;if(!bridgeCheckpoints.loot&&s.level>=3&&s.lootReward?.duplicate)bridgeCheckpoints.loot=storage.get(key);if(!bridgeCheckpoints.cannon&&p.cannonLesson==='pending')bridgeCheckpoints.cannon=storage.get(key);if(!bridgeCheckpoints.training&&s.level===5&&s.wave===0)bridgeCheckpoints.training=storage.get(key);if(s.level===7&&s.wave===0)middleCheckpoints.growth??=storage.get(key);if(s.level===9&&s.wave===1)middleCheckpoints.exam??=storage.get(key);if(p.showcases?.['cannon-1']==='pending')middleCheckpoints.heavy??=storage.get(key);if([10,11,12].includes(s.level)&&s.wave===2)royalCheckpoints[s.level]??=storage.get(key);}
  while(n++<90000) {
    if(game.labels().includes('战地改装'))game.tap('保持原装');
    const p=game.value(),s=p.active;
    captureBridge();
    const order=command(s);if(order&&game.labels().includes('集火')){for(let i=0;i<3&&game.value().active.focus!==order.focus;i++)game.tap({hull:'拆车架',horn:'断援军',cannon:'废投石'}[game.value().active.focus]);game.tap(C.directions[order.lane].name);}
    if(s.showcase&&game.labels().some(t=>/试阵|分守已兑现|进化弹道已展开/.test(t)))sawGrowthTrial=true;
    if(game.labels().some(t=>/铁甲护卫|钢甲护卫|精钢护卫/.test(t)))sawArmorForecast=true;
    if(s.enemies.some(e=>e.armor>14))sawArmoredTroops=true;
    if(s.loadout.artillery===1&&(s.stats.cannonShots??0)>0&&(s.stats.cannonBursts??0)>0)sawCannon=true;
    if((s.rockets?.ammo??0)>0&&game.labels().some(t=>/^火箭 [123]\/3$/.test(t)))sawRocketAmmo=true;
    if(!firstRocketSave&&s.rockets?.ammo===3&&!(s.stats.rocketShots>0))firstRocketSave=storage.get(key);
    if(s.bullets.some(b=>b.rocket))sawRocketFlight=true;
    if((s.stats.rocketBursts??0)>0)sawRocketImpact=true;
    if(s.rockets){assert.ok(s.rockets.ammo>=0&&s.rockets.ammo<=3);assert.deepEqual(p.rockets,s.rockets,'saved ammo and drop stream match the real active battle');}
    if(s.growth&&s.phase==='workshop'&&game.labels().some(t=>t.includes(' → '))){
      sawUpgradeFeedback=true;
      if(!s.armoryReward?.length)for(const level of C.growthReward(s.growth,p)?.levels??[])assert.ok(game.labels().includes(level),`earned level delta stays complete: ${level}`);
    }
    assert.equal(s.version,5);
    assert.ok(s.bullets.every(b=>Math.hypot(b.x-s.home.x,b.y-s.home.y)<=280+1e-7),'native projectiles stay inside fixed range');
    assert.equal(s.routeVersion,C.routeVersion);
    if(s.assault?.current>=0)stages.add(s.assault.groups[s.assault.current].id);
    for(const m of s.machines){
      const id=`${s.runId}:${m.id}`,previous=seenVehicles.get(id);vehicleTypes.add(m.type);
      if(previous&&m.d>previous.d){movingVehicles=true;if(Math.abs(m.theta-previous.theta)>.01)turningVehicles=true;}
      for(const part of m.parts)assert.equal(part.angle,m.theta,'native vehicle collisions follow its turning parts');
      seenVehicles.set(id,{d:m.d,theta:m.theta});
    }
    if(s.phase==='won') {
      assert.ok(s.growthJourney?.to,'whole-run growth is frozen on actual native settlement');
      const journey=C.growthReward(s.growthJourney,p);if(journey&&!s.armoryReward?.length)assert.ok(game.labels().some(t=>t.startsWith('本次成长')),'native result shows whole-run growth at actual settlement');
      if(s.resultMark?.perfect)assert.ok(game.labels().some(t=>t.includes('首次完美守城')),'actual first perfect survives earned settlement and appears in results');
      assert.ok(game.labels().some(t=>t.startsWith('本关战斗 ')),'automatic growth never hides the real duration and reinforcement recap');
      clears.push({level:s.level+1,heads:p.heads,attack:p.attack,speed:p.speed,materials:p.materials,lives:s.lives,explosions:s.stats.explosions,vehicles:s.stats.machines,vehicleLeaks:s.stats.vehicleLeaks,crossfires:s.stats.crossfires,salvos:s.stats.salvos,peakEnemies:s.stats.peakEnemies,maxBlastKills:s.stats.maxBlastKills});
      if(s.level===14)break;
      game.tap(`工坊 · 前往第${s.level+2}关`);
      assert.equal(game.value().attack,p.attack,'next level carries attack');assert.equal(game.value().core,p.core,'next level carries arrow type');
      assert.equal(game.value().heads,p.heads,'next level carries permanent head count');
    } else if(s.phase==='lost'){
      assert.ok([6,9,11,14].includes(s.level),'authored command encounters may defeat unattended crowd gear');assert.ok(!defeats.some(r=>r.level===s.level+1),'an earned equipment change and bounded commands resolve each pilot encounter');
      defeats.push({level:s.level+1,seed:s.seed,loadout:s.loadout,lives:s.lives});
      assert.ok(game.labels().includes('调整配装'),'defeat offers a free loadout adjustment');
      game.tap('重新守城');assert.equal(game.value().active.wave,0);assert.equal(game.value().active.lives,30);
      assert.ok(game.labels().includes('迎击第1波'),'direct retry prepares the full defence without forcing an equipment menu');
      assert.deepEqual(game.value().unlocks,p.unlocks);assert.equal(game.value().materials,p.materials);
      game.tap('快捷配装');game.tap('装备穿盾拆车');game.tap('返回工坊');game.tap('迎击第1波');
      assert.ok(game.value().attack>=p.attack&&game.value().heads===p.heads,'retry preserves permanent growth');
    }
    if(game.labels().some(t=>/^迎击第\d波$/.test(t))) {
      if(game.labels().some(t=>t.includes('弩头')&&t.includes(' → ')))sawHeadGrowth=true;
      let current=game.value();
      if(!defeats.length&&current.unlocks.includes('split')) {while(game.value().core!=='split')game.tap('切换箭型');}
      if(!defeats.length&&current.unlocks.includes('bomb')) {while(game.value().item!=='bomb')game.tap('切换道具');}
      captureBridge();
      game.tap(game.labels().find(t=>/^迎击第\d波$/.test(t)));
    }
    game.step();
  }
  assert.equal(clears.length,15,'all fifteen native maps cleared');
  assert.ok(sawHeadGrowth,'earned extra heads are announced on the actual preparation screen');
  assert.ok(sawArmorForecast&&sawArmoredTroops,'native forecast and saved real armies both expose the new armour tiers');
  assert.ok(clears.at(-1).heads>=3);assert.ok(clears.some(c=>c.crossfires>0));assert.ok(clears.some(c=>c.salvos>0));
  assert.ok(game.value().arsenal.totals.waves>=15);assert.ok(game.value().unlocks.includes('breaker'),'challenge or drops unlock iron equipment through actual native play');
  assert.ok(movingVehicles,'saved native vehicles advance along roads');assert.equal(vehicleTypes.size,3);
  assert.ok(turningVehicles,'actual generated bundle turns moving vehicles along curves');
  assert.equal(stages.size,3);assert.ok(clears.some(c=>c.maxBlastKills>=3),'native group clearing earns real multiple kills');
  assert.ok(clears[1].explosions>0,'native death-bomb equipment actually triggered');
  assert.equal(storage.get('kingdom-defense-siege-progress-v1'),'keep-old');assert.equal(game.errors.length,0);
  const fullSave=storage.get(key);
  assert.ok(sawUpgradeFeedback,'real earned workshop growth displays its actual benefit');
  assert.ok(sawGrowthTrial,'earned growth has a real trial cue in the generated package');
  assert.ok(sawCannon,'earned cannon fires and explodes in the actual native bundle');
  assert.ok(sawRocketAmmo&&sawRocketFlight&&sawRocketImpact,'real native drops display ammo, launch homing rounds and apply impacts');
  assert.ok(firstRocketSave,'real earned first box is available for small-screen checks');
  const bridgeNative=[];
  for(const [w,h]of [[568,320],[667,375]]){
    assert.ok(bridgeCheckpoints.loot&&bridgeCheckpoints.cannon&&bridgeCheckpoints.training,`earned checkpoints: ${Object.keys(bridgeCheckpoints)}`);
    storage.set(key,bridgeCheckpoints.loot);let local=await launch(w,h),p=local.value(),loot=P.lootNotice(p.active,p),worth={materials:p.materials,attack:p.attack,speed:p.speed,heads:p.heads,rng:p.arsenal.rng};
    const growth=C.growthReward(p.active.growth,p),title=growth?.title??loot.title;assert.ok(local.labels().includes(title));assert.ok(local.labels().includes(loot.brief));if(!growth)assert.ok(local.labels().includes(loot.progress));
    const pos=local.point(title),castle=local.view().offset[0]+p.active.home.x*local.view().scale[0];assert.ok(Math.abs(pos.x-castle)>75*local.view().scale[0],'reward card leaves the weapon mounts visible');
    local=await launch(w,h);p=local.value();assert.deepEqual({materials:p.materials,attack:p.attack,speed:p.speed,heads:p.heads,rng:p.arsenal.rng},worth,'reloading a visible reward cannot pay or roll again');
    storage.set(key,bridgeCheckpoints.cannon);local=await launch(w,h);const firstCannon=local.value(),major=C.growthReward(firstCannon.active.growth,firstCannon);if(major?.major)assert.ok(local.labels().includes(major.title),'the major growth title takes priority over any loot');else assert.ok(local.labels().includes(`弩炮阵地 · Lv.${firstCannon.attack+1}`),'a cannon earned on a map ending stays visible on the next map');
    storage.set(key,bridgeCheckpoints.training);local=await launch(w,h);local.tap('迎击第1波');let interception,nextProbe=0;
    for(let i=0;i<2400&&!interception;i++){
      local.step();
      if(local.labels().some(t=>/击破金标疾跑兵/.test(t))){local.tap('暂停');interception=M.commandResult(local.value().active);break;}
      if(i>=nextProbe&&local.labels().some(t=>/^金标合击/.test(t))&&local.value().active.command?.charges>0&&!local.value().active.command?.remaining){
        nextProbe=i+30;
        local.tap('暂停');const active=local.value().active,runner=active.enemies.filter(e=>!e.dead&&e.elite&&M.withinRange(active,e)).sort((a,b)=>Math.hypot(a.x-active.home.x,a.y-active.home.y)-Math.hypot(b.x-active.home.x,b.y-active.home.y))[0];local.tap('继续战斗');if(runner)local.tap(C.directions[runner.lane].name);
      }
    }
    assert.ok(interception,JSON.stringify({width:w,command:local.value().active.command,phase:local.value().active.phase,commands:local.value().active.stats.commands,intercepts:local.value().active.events.filter(e=>e.kind==='command-intercepted')}));assert.match(interception.text,/集火 · 击破金标疾跑兵/);const remaining=local.value().active.command.charges;
    local.handlers.Hide();local=await launch(w,h);assert.equal(local.value().active.command.charges,remaining);assert.equal(local.errors.length,0);bridgeNative.push({width:w,reward:loot.brief,growthProgress:loot.progress,interception:interception.text,coldResume:true});
  }
  const bridgeOut=new URL('../evidence/citadel-bridge-validation-2026-12-11/',import.meta.url);await (await import('node:fs/promises')).mkdir(bridgeOut,{recursive:true});await writeFile(new URL('native-touch.json',bridgeOut),JSON.stringify({method:'Real generated wx bundle with actual earned campaign checkpoints, simulated touch/storage/background/cold resume at 568 and 667 widths. No physical phone or human claim.',bridgeNative},null,2)+'\n');
  const middleNative=[];
  for(const [w,h]of [[568,320],[667,375]]){
    assert.ok(middleCheckpoints.growth&&middleCheckpoints.exam&&middleCheckpoints.heavy,`earned middle checkpoints: ${Object.keys(middleCheckpoints)}`);
    storage.set(key,middleCheckpoints.growth);let local=await launch(w,h);local.tap('工坊');local.tap('军械配装');const before=storage.get(key),preview=C.growthOutlook(local.value()).milestone;local.tap('城防成长');
    assert.ok(local.labels().includes('预览 · 包铁重炮'));assert.ok(local.labels().includes(C.cannonForm(local.value()).name));assert.ok(local.labels().some(t=>t.includes(`还需${preview.remaining}工料`)));assert.equal(storage.get(key),before,'preview never equips or grants future growth');
    const form=local.point('预览 · 包铁重炮'),back=local.point('返回工坊');assert.ok(form.y<back.y-20&&form.y>100,'small landscape preview stays above its return control');local.tap('返回工坊');local.tap('返回');
    storage.set(key,middleCheckpoints.heavy);local=await launch(w,h);const wave=local.value().active.wave+1;local.tap(`迎击第${wave}波`);assert.equal(local.value().active.showcase.id,'cannon-1');assert.equal(local.value().showcases['cannon-1'],'done');local.handlers.Hide();local=await launch(w,h);assert.equal(local.value().active.showcase.id,'cannon-1');local.tap('继续战斗');let cannonPayoff=false;
    for(let i=0;i<2000&&!cannonPayoff;i++){local.step();if(local.labels().includes('重炮清群已兑现')){local.tap('暂停');assert.ok(M.showcaseNotice(local.value().active).fulfilled);cannonPayoff=true;}}
    assert.ok(cannonPayoff,'earned heavy cannon makes a real multikill in the native bundle');
    storage.set(key,middleCheckpoints.exam);local=await launch(w,h);if(local.labels().includes('战地改装'))local.tap('保持原装');assert.ok(local.labels().some(t=>t.startsWith('双路断援')));local.tap('迎击第2波');let actualResult,nextProbe=0;
    for(let i=0;i<3000&&!actualResult;i++){
      local.step();if(local.labels().some(t=>/集火.*(断援|整车停工)/.test(t))){local.tap('暂停');actualResult=M.commandResult(local.value().active);break;}
      if(i>=nextProbe&&local.value().active.command?.charges>0&&!local.value().active.command?.remaining&&local.labels().includes('集火')){nextProbe=i+50;local.tap('暂停');const active=local.value().active,horn=M.activeParts(active).find(({p})=>p.kind==='horn'&&M.withinRange(active,p));local.tap('继续战斗');if(horn){if(local.value().active.focus==='hull')local.tap('拆车架');local.tap(C.directions[horn.m.lane].name);}}
    }
    assert.ok(actualResult,'map ten uses a real saved target/order payoff');const charges=local.value().active.command.charges;local.handlers.Hide();local=await launch(w,h);assert.equal(local.value().active.command.charges,charges);assert.equal(local.errors.length,0);
    middleNative.push({width:w,preview:preview.title,remainingMaterials:preview.remaining,cannonPayoff,orderResult:actualResult.text,coldResume:true});
  }
  const middleOut=new URL('../evidence/citadel-middle-validation-2026-12-11/',import.meta.url);await (await import('node:fs/promises')).mkdir(middleOut,{recursive:true});await writeFile(new URL('native-touch.json',middleOut),JSON.stringify({method:'Real generated wx bundle, earned middle-campaign checkpoints, touch, actual cannon/command projectile results and cold resume at 568/667 widths. No gifted growth, phone or human claim.',middleNative},null,2)+'\n');
  // Earn a second real route for the shield result; the main native run
  // deliberately retains crowd gear, whose shield weakness is part of play.
  const royalMemory=new Map(),royalStore=P.create({getItem:k=>royalMemory.get(k)??null,setItem:(k,v)=>royalMemory.set(k,v)},()=>2);let royalProfile=royalStore.load();
  for(let level=0;level<13;level++){
    royalProfile=royalStore.launch(level);let active=royalProfile.active;const control=commandController(M);
    for(let i=0;i<22000&&!['won','lost'].includes(active.phase);i++){
      if(active.phase==='workshop'){
        const preset=C.loadouts[level===11?'siege':'control'];for(const slot of ['weapon','core','item'])if(royalProfile.unlocks.includes(preset[slot])){royalProfile=royalStore.equip(active,slot,preset[slot]).profile;active=royalProfile.active;}
        if(C.artilleryCount(royalProfile)){royalProfile=royalStore.formation(active,'mixed').profile;active=royalProfile.active;}
        if([10,11,12].includes(level)&&active.wave===2)royalCheckpoints[level]=JSON.stringify(royalProfile);M.begin(active,royalProfile);
      }
      const order=control(active);if(order){M.focus(active,order.focus);M.selectLane(active,order.lane);}const phase=active.phase;M.advance(active,.02);if(active.phase!==phase){royalProfile=royalStore.save(active);active=royalProfile.active;}
    }
    assert.equal(active.phase,'won',`earned native royal route ${level+1}`);
  }
  const royalNative=[];
  for(const [w,h]of [[568,320],[667,375]])for(const level of [10,11,12]){
    assert.ok(royalCheckpoints[level],`earned royal checkpoint ${level+1}`);storage.set(key,royalCheckpoints[level]);let local=await launch(w,h);
    assert.ok(local.labels().some(t=>t.includes('本波2次集火')));assert.ok(local.labels().includes('迎击第3波'));const prior=local.value();local.tap('迎击第3波');assert.equal(local.value().active.assault.royalVersion,1);assert.equal(local.value().active.command.charges,2);
    const control=commandController(M);let actualResult,nextProbe=0,firstCharges;
    for(let i=0;i<3300&&!actualResult;i++){
      local.step();if(local.labels().some(t=>level===10?/集火.*金标/.test(t):level===11?/集火.*(破盾|拆车|拆毁)/.test(t):/集火.*(断援|整车停工)/.test(t))){local.tap('暂停');actualResult=M.commandResult(local.value().active);break;}
      if(i>=nextProbe&&local.labels().includes('集火')&&local.value().active.command?.charges>0&&!local.value().active.command?.remaining){
        nextProbe=i+25;local.tap('暂停');if(!local.labels().includes('继续战斗'))break;const active=local.value().active,order=control(active);local.tap('继续战斗');
        if(order){for(let n=0;n<3&&local.value().active.focus!==order.focus;n++)local.tap({hull:'拆车架',horn:'断援军',cannon:'废投石'}[local.value().active.focus]);local.tap(C.directions[order.lane].name);firstCharges??=local.value().active.command.charges;}
      }
    }
    assert.ok(actualResult,`earned royal real projectile result ${level+1}/${w}: ${JSON.stringify({entry:{attack:prior.attack,speed:prior.speed,item:prior.item,focus:prior.active.focus},phase:local.value().active.phase,charges:local.value().active.command?.charges,events:local.value().active.events.filter(e=>['command-started','part-destroyed','vehicle-hit','rush-started','rush-windup'].includes(e.kind))})}`);assert.equal(actualResult.order>=1,true);assert.equal(local.errors.length,0);const state=local.value(),charges=state.active.command.charges;
    assert.equal(state.attack,prior.attack);assert.equal(state.speed,prior.speed);assert.equal(state.heads,prior.heads);local.handlers.Hide();local=await launch(w,h);assert.equal(local.value().active.command.charges,charges);assert.equal(local.value().active.seed,prior.active.seed);
    royalNative.push({width:w,level:level+1,earnedItem:prior.item,result:actualResult.text,firstCharges,remainingCharges:charges,coldResume:true});
  }
  const royalOut=new URL('../evidence/citadel-royal-validation-2026-12-11/',import.meta.url);await (await import('node:fs/promises')).mkdir(royalOut,{recursive:true});await writeFile(new URL('native-touch.json',royalOut),JSON.stringify({method:'Actual generated wx bundle and naturally earned map11/12/13 final-wave checkpoints at 568/667. Existing controls, real command projectiles, unchanged growth and cold saved charges. No phone or human claim.',royalNative},null,2)+'\n');
  for(const [w,h]of [[568,320],[667,375]]){
    storage.set(key,firstRocketSave);const small=await launch(w,h),ordinals=new Set();let exhausted=false,additive=false;
    small.tap('继续战斗');
    const actualBreak=small.value().active.events.findLast(e=>e.kind==='part-destroyed'&&['shield','horn','cannon'].includes(e.part)),resultText={shield:'盾已破，箭路打通',horn:'号角已毁，停止增援',cannon:'投石架已毁，停止炮击'}[actualBreak?.part];
    assert.ok(resultText&&small.labels().some(t=>t.includes(resultText)),`first earned rocket box preserves actual ${actualBreak?.part} break; labels: ${small.labels().join(' / ')}`);
    const ammoBadge=small.point('火箭 3/3'),dismantle=small.point(small.labels().find(t=>t.includes(resultText)));
    assert.ok(ammoBadge&&dismantle&&ammoBadge.y<dismantle.y-16,'ammo badge has a separate row from the dismantle fact');
    assert.ok(ammoBadge.x>=0&&ammoBadge.x<=w&&ammoBadge.y>=0&&ammoBadge.y<=h);
    for(let i=0;i<1200&&(!exhausted||ordinals.size<3);i++){
      small.step();const active=small.value().active;
      for(const t of small.labels())if(/^火箭追加 [123]\/3$/.test(t))ordinals.add(Number(t.match(/[123]/)[0]));
      if(small.labels().includes('火箭已用尽'))exhausted=true;
      if(active.bullets.some(b=>b.rocket)&&active.bullets.some(b=>b.shell&&b.head===0))additive=true;
    }
    assert.deepEqual([...ordinals].sort(),[1,2,3],`${w}: each actual launch is labeled`);
    assert.ok(exhausted,`${w}: empty ammunition shows normal fire continues`);assert.ok(additive,`${w}: ordinary shell remains beside bonus rocket`);
    assert.equal(small.value().active.rockets.ammo,0);assert.equal(small.errors.length,0);
    let result=false;for(let i=0;i<10000;i++){
      const state=small.value().active;
      if(['won','lost'].includes(state.phase)){result=true;assert.ok(small.labels().some(t=>/^火箭\d+发 · 击败/.test(t)),'results report real bonus rounds and kills');break;}
      if(small.labels().includes('战地改装'))small.tap('保持原装');
      const start=small.labels().find(t=>/^迎击第\d波$/.test(t));if(start)small.tap(start);small.step();
    }
    assert.ok(result,'small-screen trial reaches actual results');
  }
  // Real model fixture in the generated package: distinguish a chosen chassis
  // from the shield that physically intercepts it, then exercise native focus.
  const originalRocketProfile=JSON.parse(firstRocketSave);
  for(const [w,h]of [[568,320],[667,375]]){
    const profile=structuredClone(originalRocketProfile),state=M.create(3,profile,'native-occlusion',2);state.routeVersion=1;state.phase='wave';state.wave=1;state.queue=[{at:999,lane:'west',hp:1}];state.guardCooldown=999;state.cooldown=999;state.cannonReadyAt=999;
    const vehicle=M.makeMachine(state,{type:'supply',lane:'west',d:M.route(state,'west').length-220,hp:50000,shield:5000,horn:5000});vehicle.speed=0;
    for(let i=0;i<5;i++)M.advance(state,.02);profile.active=state;storage.set(key,JSON.stringify(profile));
    const local=await launch(w,h);local.tap('继续战斗');assert.ok(local.labels().some(t=>/瞄准车架 · 木盾挡路/.test(t)),'native UI distinguishes intent from real interception');
    local.tap('拆车架');for(let i=0;i<4;i++)local.step();assert.equal(local.value().active.focus,'horn');assert.ok(local.labels().some(t=>/号角/.test(t)));
    local.tap('断援军');assert.equal(local.value().active.focus,'hull');assert.equal(local.errors.length,0);
  }
  storage.set(key,fullSave);game=await launch();
  assert.deepEqual(game.value().replays,{},'first-time campaign clears do not invent replay records');
  assert.ok(game.labels().includes('王城守住，守卫篇完成！'),'old guard ending is retained');
  if(game.labels().includes('装备破城铁矢Ⅱ')){game.tap('装备破城铁矢Ⅱ');assert.equal(game.value().active.loadout.itemTier,2);}
  game.tap('查看永久城防');game.tap('选择关卡');const beforeCampaignView=storage.get(key);game.tap('远征战绩');assert.ok(game.labels().includes('城防远征'));
  assert.ok(game.labels().some(t=>t.startsWith('已守 15/20')));assert.equal(storage.get(key),beforeCampaignView,'viewing campaign completion never changes earned progress');
  const improve=game.labels().find(t=>/^继续第\d+关$/.test(t));assert.ok(improve,'guard ending offers the newly opened expedition');
  game.tap(improve);assert.equal(game.value().active.level,Number(improve.match(/\d+/)[0])-1);
  assert.deepEqual(game.value().bestLives,JSON.parse(fullSave).bestLives,'replay retains earned campaign results');
  const expeditionClears=[],expeditionControl=commandController(M);
  for(let level=15;level<20;level++){
    assert.equal(game.value().active.level,level);
    game.tap('快捷配装');
    const gear=level===17?'swarm':level===19?'control':'siege',equip=`装备${C.loadouts[gear].name}`;
    if(game.labels().includes(equip))game.tap(equip);
    game.tap('返回工坊');
    for(let i=0;i<12000&&!['won','lost'].includes(game.value().active.phase);i++){
      const start=game.labels().find(t=>/^迎击第\d波$/.test(t));if(start)game.tap(start);
      const order=expeditionControl(game.value().active);if(order&&game.labels().includes('集火')){for(let j=0;j<3&&game.value().active.focus!==order.focus;j++)game.tap({hull:'拆车架',horn:'断援军',cannon:'废投石'}[game.value().active.focus]);game.tap(C.directions[order.lane].name);}
      game.step();
    }
    const p=game.value(),s=p.active;assert.equal(s.phase,'won',`native expedition map ${level+1}`);
    assert.equal(s.loadout.item,C.loadouts[gear].item);assert.equal(s.loadout.itemTier,2);
    expeditionClears.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),loadout:s.loadout,fractures:s.stats.fractures??0,relays:s.stats.relays??0,freezes:s.stats.freezes??0,rewards:s.armoryReward??[]});
    if(level===15)assert.ok(s.stats.fractures>0,'earned iron II fractures actual native cars');
    if(level===16)assert.ok(s.armoryReward.some(r=>r.item==='bomb'),'17 grants bomb II once');
    if(level===17)assert.ok(s.stats.relays>0,'earned bomb II relays in its reward map');
    if(level===18)assert.ok(s.armoryReward.some(r=>r.item==='frost'),'19 grants frost II once');
    if(level===19)assert.ok(s.stats.freezes>0,'earned frost II freezes actual native enemies');
    if(level<19)game.tap(`工坊 · 前往第${level+2}关`);
  }
  assert.ok(game.labels().includes('远征反攻完成，冰弩破围！'));
  const expeditionSave=game.value();game=await launch();const afterExpeditionBoot=game.value();delete expeditionSave.revision;delete afterExpeditionBoot.revision;assert.deepEqual(afterExpeditionBoot,expeditionSave,'twenty-map completion survives a cold boot');
  game.tap('远征战绩');assert.ok(game.labels().includes('远征反攻完成'));assert.ok(game.labels().some(t=>t.startsWith('已守 20/20')));
  assert.ok(game.labels().some(t=>t.includes('守卫篇完成')),'guard achievement remains visible after expedition completion');
  game.tap('返回地图');game.tap('4 远征反攻');assert.ok(game.labels().includes('20 冰弩破围'));assert.equal(game.errors.length,0);
  storage.set(key,fullSave);game=await launch();
  game.tap('选择关卡');game.tap('守城挑战');
  assert.ok(game.labels().some(t=>t.includes('压制投石')));game.tap('下一项');
  assert.ok(game.labels().some(t=>t.includes('迅速拆车')));game.tap('重守第7关');
  assert.equal(game.value().active.objective.id,'convoy-time');
  assert.equal(game.value().active.objective.advancedLimit,C.replayGoal(6).advancedLimit);
  for(let i=0;i<12000&&game.value().active.phase!=='won';i++){
    if(game.labels().includes('战地改装'))game.tap('保持原装');
    if(game.labels().some(t=>/^迎击第\d波$/.test(t)))game.tap(game.labels().find(t=>/^迎击第\d波$/.test(t)));
    game.step();
  }
  assert.equal(game.value().active.phase,'won');assert.ok(game.value().replays['convoy-time']);
  assert.ok(game.value().replays['convoy-time'].advanced,'new native replay keeps a separate advanced record');
  const replayRecord=game.value().replays['convoy-time'];game=await launch();assert.deepEqual(game.value().replays['convoy-time'],replayRecord);
  game.tap('查看永久城防');game.tap('选择关卡');game.tap('守城挑战');assert.ok(game.labels().some(t=>t.startsWith('最佳 ')));assert.ok(game.labels().some(t=>t.startsWith(`进阶 ≤${C.replayGoal(6).advancedLimit}秒`)));game.tap('返回地图');
  game.tap('守城挑战');assert.ok(game.labels().some(t=>t.includes(replayRecord.last.value.toFixed(2)+'秒')),'displayed precision matches actual saved battle time');game.tap('返回地图');
  storage.set(key,fullSave);game=await launch();
  game.tap('选择关卡');game.tap('1 边境立足');game.tap('3 高地号角');
  const docked=game.view(),dockedState=storage.get(key),homeAtLeft=game.value().active.home;
  assert.ok(docked.offset[0]+homeAtLeft.x*docked.scale[0]<120,'actual native map with no west road puts its castle beside the left edge');
  const homeDot=game.mapCastle();assert.ok(homeDot);game.drag(400,180,0,40);assert.notDeepEqual(game.view(),docked);
  game.tapAt(homeDot.x,homeDot.y);assert.deepEqual(game.view(),docked,'actual cropped minimap castle uses the same inverse transform as the battlefield');
  assert.equal(storage.get(key),dockedState,'camera/minimap docking never relocates or changes saved combat');
  game.tap('全图');const fitView=game.view();assert.ok(fitView.scale[0]<=docked.scale[0]);
  game.tap('放大');assert.deepEqual(game.view(),docked,'full map returns to the same docked camera');
  storage.set(key,fullSave);game=await launch();
  // Use an earned campaign save to exercise the actual native focus button.
  game.tap('选择关卡');game.tap('2 边境反攻');game.tap('10 断援高地');game.tap('迎击第1波');
  assert.ok(game.labels().includes('切换：断援军'));assert.ok(!game.labels().includes('切换：废投石'));
  game.tap('拆车架');assert.equal(game.value().active.focus,'horn');
  assert.ok(game.labels().includes('切换：拆车架'));
  game.tap('断援军');assert.equal(game.value().active.focus,'hull');
  game.tap('拆车架');
  for(let i=0;i<1400&&game.labels().includes('断援军');i++)game.step();
  assert.ok(!game.labels().includes('断援军'),'destroyed horns leave the actual cycle when no further horn is queued');
  assert.ok(game.labels().includes('拆车架')||game.labels().includes('自动迎敌'));
  const afterDismantle=storage.get(key);
  game.tap(game.labels().includes('拆车架')?'拆车架':'自动迎敌');
  assert.equal(storage.get(key),afterDismantle,'the one-option control is disabled instead of cycling to a missing part');
  storage.set(key,fullSave);game=await launch();
  game.tap('选择关卡');assert.ok(game.labels().includes('15 最后堡垒'),'map opens on the current chapter');
  game.tap('2 边境反攻');assert.ok(game.labels().includes('6 疾风隘口'));assert.ok(game.labels().includes('10 断援高地'));
  game.tap('3 王城决战');game.tap('15 最后堡垒');assert.equal(game.value().active.level,14);
  game=await launch();game.tap('选择关卡');assert.ok(game.labels().includes('15 最后堡垒'),'chapter persists through selected level on reload');
  game.tap('1 边境立足');game.tap('2 十字哨堡');assert.equal(game.value().active.level,1);
  game.tap('军械与挑战');assert.ok(game.labels().some(t=>t.includes('破盾工匠')));game.tap('返回工坊');
  game.tap('快捷配装');game.tap('装备连爆清群');
  assert.equal(game.value().weapon,'fan');assert.equal(game.value().core,'split');assert.equal(game.value().item,'bomb');
  game.tap('装备穿盾拆车');assert.equal(game.value().weapon,'pierce');assert.equal(game.value().item,'breaker');
  game.tap('返回工坊');
  while(game.value().item!=='breaker')game.tap('切换道具');assert.equal(game.value().active.loadout.item,'breaker');
  assert.equal(game.value().heads,clears.at(-1).heads);game.tap('迎击第1波');
  for(let i=0;i<100;i++)game.step();game.tap('暂停');const normalClock=game.value().active.clock;
  const expected=M.restore(game.value().active);let budget=.96;
  while(budget+1e-9>=.02/M.marchRate(expected)){budget-=.02/M.marchRate(expected);M.advance(expected,.02);}
  game.tap('继续战斗');game.tap('1×');for(let i=0;i<25;i++)game.step();game.tap('暂停');
  const accelerated=game.value().active.clock-normalClock;assert.ok(Math.abs(game.value().active.clock-expected.clock)<.021&&accelerated>.93,'two-times control doubles presentation time budget, including safe march boundaries');
  game.tap('继续战斗');game.tap('2×');game.tap('东路');game.tap('暂停');
  assert.equal(game.value().active.priority,'east');
  const saved=game.value().active;game=await launch();assert.deepEqual(game.value().active,saved);assert.ok(game.labels().includes('继续战斗'));
  game.tap('继续战斗');refuse=true;game.tap('暂停');assert.ok(game.labels().includes('重试保存'));refuse=false;game.tap('重试保存');
  assert.ok(game.labels().includes('继续战斗'));
  storage.delete(key);
  for(const [w,h]of [[568,320],[667,375],[390,844]]){
    game=await launch(w,h);game.tap('迎击第1波');game.tap('西路');game.tap('暂停');game.tap('返回地图');game.tap('5 王城合围');assert.equal(game.value().active.level,0);
    game.tap('2 边境反攻');game.tap('6 疾风隘口');assert.equal(game.value().active.level,0);
    game.tap('3 王城决战');game.tap('15 最后堡垒');assert.equal(game.value().active.level,0);
    const beforeCampaign=storage.get(key);game.tap('远征战绩');assert.ok(game.labels().some(t=>t.startsWith('已守 0/20')));
    game.tap('继续第1关');assert.ok(game.labels().includes('重新出征？'),'campaign action confirms before replacing an active battle');
    assert.equal(storage.get(key),beforeCampaign);game.tap('返回');
    game.tap('守城挑战');const beforeLockedGoal=storage.get(key);game.tap('重守第7关');assert.equal(storage.get(key),beforeLockedGoal,'locked replay goals cannot launch or alter progression');
    assert.equal(game.errors.length,0);storage.delete(key);
  }
  game=await launch(667,375,true);assert.ok(game.labels().includes('资源加载失败，点击重试'));game.setPackageFail(false);game.tapAt(200,100);await new Promise(resolve=>setImmediate(resolve));assert.ok(game.labels().includes('迎击第1波'));
  storage.set(key,fullSave);
  for(const [w,h]of [[568,320],[667,375],[390,844]]){
    game=await launch(w,h);game.tap('查看永久城防');game.tap('快捷配装');
    const label=game.labels().includes('装备连爆清群')?'装备连爆清群':'已装备';
    const left=game.point(label),right=game.point('返回工坊');assert.ok(left&&right);assert.ok(left.y<right.y-35,'preset rows never overlap the return button on short screens');
    game.tap(label);game.tap('返回工坊');
    const current=game.value();
    assert.ok(game.labels().includes(`${C.batteryName(current.active.loadout)} · Lv.${current.attack+1}`),'full workshop names the earned weapon form and level on short screens');
    assert.ok(game.labels().includes(`Lv.${current.speed+1}`),'reload speed also has a visible earned level');
    const growth=game.point('城防成长'),loadouts=game.point('快捷配装');assert.ok(growth.y<loadouts.y-40,'growth and loadout controls remain separate on short screens');
    const beforePreview=storage.get(key);game.tap('城防成长');
    assert.ok(game.labels().some(t=>t.includes('城防已满级')||t.includes('下次自动提升')));
    assert.equal(storage.get(key),beforePreview);game.tap('返回工坊');assert.equal(game.errors.length,0);
    game.tap('守城阵容');const formationBefore=game.value(),free=x=>[x.attack,x.speed,x.heads,x.materials,x.weapon,x.core,x.item];
    game.tap('使用全弩阵');assert.equal(game.value().battery,'bows',game.labels().join(' / '));assert.equal(game.value().active.loadout.artillery,undefined);assert.deepEqual(free(game.value()),free(formationBefore));
    const bowsPoint=game.point('已使用'),cannonPoint=game.point('使用弩炮阵'),backPoint=game.point('返回工坊');assert.ok(bowsPoint.x+20<cannonPoint.x-20);assert.ok(cannonPoint.y<backPoint.y-44,'formation choices and return button are separate on short screens');
    game.tap('使用弩炮阵');assert.equal(game.value().active.loadout.artillery,1);assert.equal(game.value().active.loadout.batteryVersion,2);assert.deepEqual(free(game.value()),free(formationBefore));game.tap('返回工坊');
    game.tap('选择关卡');game.tap('远征战绩');
    const campaignBack=game.point('返回地图'),campaignNext=game.point(game.labels().find(t=>/^(重守|继续)第\d+关$/.test(t)));
    assert.ok(campaignBack.x+56<campaignNext.x-82,'campaign buttons are separate on small screens');
    assert.ok(game.labels().includes('城防远征'));game.tap('返回地图');game.tap('守城挑战');
    const forward=game.point('下一项'),start=game.point('重守第15关');assert.ok(forward.x+36<start.x-78,'objective navigation and start remain separate on small screens');
    assert.ok(forward.y>=0&&forward.y<=h);game.tap('返回地图');
  }
  storage.set(key,fullSave);
  game=await launch(568,320,false,true);assert.equal(game.value().attack,1);assert.equal(game.value().materials,0);
  game.tap('迎击第1波');for(let i=0;i<1000;i++)game.step();
  game.handlers.Hide();game.handlers.Show();assert.equal(storage.get(key),fullSave,'isolated touch play cannot mutate the main game');
  const diagnostic=JSON.parse(storage.get('kingdom-defense-playtest-report-v1'));assert.ok(diagnostic.first.firstShot>=0);assert.ok(diagnostic.performance.frame.count>0);
  assert.ok(diagnostic.first.upgrade>=0,'fresh automatic growth is recorded');assert.ok(diagnostic.funnel.start>=1,'actual starts are counted locally');
  assert.ok(game.labels().includes('继续战斗')||game.labels().includes('迎击第2波'));
  if(game.labels().includes('继续战斗'))game.tap('继续战斗');
  game.tap(game.labels().includes('选择关卡')?'选择关卡':'关卡');game.tap('试玩记录');assert.ok(game.labels().includes('本机试玩记录'));
  // Synthetic survey choices exercise native buttons; no human survey is claimed.
  game.tap('查看感受');assert.ok(game.labels().includes('尚未填写试玩感受'));game.tap('记录感受');
  assert.ok(game.labels().includes('试玩感受 1/3'));game.tap('弩头与进化');game.tap('还没想好');game.tap('暂未遇到问题');
  const survey=JSON.parse(storage.get('kingdom-defense-playtest-report-v1')).feedback;assert.equal(survey.length,1);assert.equal(survey[0].answers.replay,'unsure');
  assert.equal(storage.get(key),fullSave,'local feedback cannot alter the ordinary game save');
  game.tap('返回地图');
  for(const [w,h]of [[568,320],[390,844]]){
    game=await launch(w,h,false,true);if(game.labels().includes('继续战斗'))game.tap('返回地图');else game.tap('关卡');game.tap('试玩记录');
    const reset=game.point('重新从零试玩'),feedback=game.point('记录感受'),back=game.point('返回地图'),bw=(Math.min(660,w-26)-56)/3;
    assert.ok(reset.x+bw/2<feedback.x-bw/2&&feedback.x+bw/2<back.x-bw/2,'three report actions keep gaps on narrow screens');
    game.tap('记录感受');game.tap('成群消灭');game.tap('还没想好');
    const last=game.point('暂未遇到问题'),exit=game.point('返回记录');assert.ok(last.y+22<exit.y-22,'last feedback option does not cover its exit');
    game.tap('返回记录');game.tap('返回地图');
  }
  game.tap('试玩记录');game.tap('重新从零试玩');assert.ok(game.labels().includes('确认重开试玩'));game.tap('返回记录');assert.ok(game.value().attack>=1);
  game.tap('重新从零试玩');game.tap('确认重开试玩');assert.equal(game.value().attack,1);assert.equal(game.value().materials,0);assert.equal(storage.get(key),fullSave);
  storage.set(key+'-backup',fullSave);storage.set(key,'broken');game=await launch();
  assert.ok(game.labels().includes('恢复上次备份'));game.tap('恢复上次备份');assert.equal(game.value().active.level,14);
  assert.ok(!game.labels().includes('城防进度暂时无法保存'),'recovering a save also initializes its camera');
  game.tap('选择关卡');assert.ok(game.labels().includes('15 最后堡垒'));
  // The campaign above deliberately freezes Date.now() for stable encounter
  // seeds. Advance a separate clock here so native audio's 80ms limiter can
  // play repeated cues; it must not suppress every shot after the first.
  game=await launch(667,375,false,true);game.tap('迎击第1波');for(let i=0;i<1500&&!game.sounds.some(src=>src?.endsWith('/shoot-archer.wav'));i++)game.listenStep();
  assert.ok(game.sounds.some(src=>src?.endsWith('/shoot-archer.wav')),'early earned firepower uses the shared light bow cue');
  storage.set(key,fullSave);game=await launch();game.tap('选择关卡');game.tap('1 边境立足');game.tap('1 河畔老家');game.tap('迎击第1波');for(let i=0;i<1500&&!game.sounds.some(src=>src?.endsWith('/shoot-cannon.wav'));i++)game.listenStep();
  assert.ok(game.sounds.some(src=>src?.endsWith('/shoot-cannon.wav')),'grown firepower uses the shared heavy cue');
  // Real generated canvas/touch/save flows for both defeat exits. The fixture
  // provides an already earned profile; no human loss or phone is claimed.
  const retryNative=[];
  for(const [w,h]of [[568,320],[667,375]])for(const adjust of [false,true]){
    const failed=JSON.parse(fullSave);failed.active=M.create(14,failed,`native-failed-${w}-${adjust}`,9876);failed.active.phase='lost';failed.active.lives=0;
    failed.active.losses=Object.fromEntries(failed.active.lanes.map((lane,i)=>[lane,{infantry:i?0:3,vehicle:i?0:5,stone:i?0:22}]));
    if(failed.rockets)failed.active.rockets=failed.rockets={...failed.rockets,ammo:1,rest:12};
    storage.set(key,JSON.stringify(failed));let native=await launch(w,h);const lost=native.value();
    assert.ok(native.labels().some(t=>t.includes('投石损失22点')));assert.ok(native.labels().some(t=>t.includes('免费换装')));
    const a=native.point('调整配装'),b=native.point('重新守城'),c=native.point('选择关卡');assert.ok(a.x<b.x&&b.x<c.x&&a.y===b.y&&Math.abs(b.y-c.y)<8,'failure actions retain the shared row; only detailed labels sit above their captions');
    if(adjust){native.tap('调整配装');native.tap(native.labels().includes('装备寒霜留敌')?'装备寒霜留敌':'已装备');native.tap('返回工坊');native=await launch(w,h);native.tap('调整配装');refuse=true;native.tap('换装后重守');assert.ok(native.labels().includes('重试保存'));assert.equal(native.value().active.phase,'lost');refuse=false;native.tap('重试保存');native.tap('迎击第1波');}
    else{
      refuse=true;native.tap('重新守城');assert.ok(native.labels().includes('重试保存'));assert.equal(native.value().active.phase,'lost');refuse=false;native.tap('重试保存');
    }
    const retried=native.value();assert.equal(retried.active.seed,9876);assert.notEqual(retried.active.runId,lost.active.runId);assert.equal(retried.active.lives,30);assert.deepEqual(retried.rockets,lost.rockets);assert.deepEqual(retried.arsenal,lost.arsenal);
    if(!adjust)native.tap('迎击第1波');native.handlers.Hide();const hidden=JSON.stringify(native.value().active);native.step(60000);assert.equal(JSON.stringify(native.value().active),hidden);native.handlers.Show();native.tap('继续战斗');
    for(let i=0;i<100;i++)native.step();native.tap('暂停');const resumed=native.value();native=await launch(w,h);assert.deepEqual(native.value().active,resumed.active);assert.equal(native.errors.length,0);
    retryNative.push({width:w,adjust,seed:retried.active.seed,ammo:retried.rockets?.ammo??0});
  }
  storage.delete(key);game=await launch(568,320);game.tap('迎击第1波');let firstShotWall=null,sawFastMarch=false;
  for(let i=0;i<700;i++){game.listenStep();sawFastMarch||=game.labels().some(t=>t.includes('行军快进'));if(game.sounds.some(src=>src?.endsWith('/shoot-archer.wav'))){firstShotWall=(i+1)*.02;break;}}
  assert.ok(sawFastMarch);assert.ok(firstShotWall>7&&firstShotWall<11,`first actual bow shot arrives after safe march: ${firstShotWall}`);
  const commandTouch=[];
  for(const [w,h]of [[568,320],[667,375]])for(const level of [6,9,14,16,19]){
    const earned=JSON.parse(fullSave);earned.unlocked=Math.max(earned.unlocked,level);earned.active=M.create(level,earned,`native-command-${w}-${level}`,2);if([16,19].includes(level))earned.active.wave=2;M.begin(earned.active,earned);
    for(let i=0;i<2500&&!M.threats(earned.active).length;i++)M.advance(earned.active,.02);
    storage.set(key,JSON.stringify(earned));let native=await launch(w,h);native.tap('继续战斗');native.tap('集火');assert.ok(native.labels().includes('集火4秒 · 本波剩2次'));
    const state=native.value().active,lane=M.threats(state)[0].lane,point=native.point(C.directions[lane].name);assert.ok(point.y>45&&point.y<h-45);
    refuse=true;native.tap(C.directions[lane].name);assert.ok(native.labels().includes('重试保存'));refuse=false;native.tap('重试保存');
    const stock=native.value().rockets,active=native.value().active;assert.equal(active.command.charges,1);assert.equal(active.command.lane,lane);assert.equal(active.command.remaining,4);
    native.handlers.Hide();native.handlers.Show();native=await launch(w,h);assert.equal(native.value().active.command.remaining,4);native.tap('继续战斗');native.tap('集火');native.tap('恢复分守');assert.equal(native.value().active.command.remaining,0);assert.equal(native.value().active.command.charges,1);assert.deepEqual(native.value().rockets,stock);assert.equal(native.errors.length,0);
    commandTouch.push({width:w,level:level+1,lane,charges:1,coldResume:true,failedWriteRetry:true});
  }
  const intelTouch=[];
  for(const [w,h]of [[568,320],[667,375]]){
    const earned=JSON.parse(fullSave);earned.unlocked=19;earned.battery='bows';earned.weapon='pierce';earned.core='return';earned.item='frost';
    const s=M.create(19,earned,'native-intel-'+w,2);s.wave=2;M.begin(s,earned);s.phase='wave';s.queue=[{at:999,lane:'west',hp:1}];s.cooldown=999;s.guardCooldown=999;
    for(const [lane,time]of [['north',1.1],['south',2.2]]){const m=M.makeMachine(s,{type:'siege',lane,d:C.entryDistance(M.route(s,lane),200),hp:50000,shield:0,horn:0,fire:1.4,fireIn:time,stop:260,cannonHp:5000});m.d=m.stopD;m.speed=0;}
    for(const lane of ['west','east'])M.spawn(s,{lane,d:M.route(s,lane).length-210,hp:20000});
    earned.active=s;storage.set(key,JSON.stringify(earned));let native=await launch(w,h);native.tap('继续战斗');native.tap('集火');
    const facts=M.battleIntel(native.value().active);for(const lane of ['north','south'])assert.ok(native.labels().includes(facts.find(r=>r.lane===lane).brief),'both independent present timers are visible together');
    assert.ok(native.labels().includes('当前目标'));native.tap('废投石');assert.equal(native.value().active.focus,'cannon');assert.ok(native.labels().includes('当前目标'));assert.equal(native.value().active.command.charges,2,'target choice alone never spends an order');
    const at=native.point('北路');assert.ok(at.y>45&&at.y<h-45);native.drag(at.x,at.y,12,0);assert.equal(native.value().active.command.charges,2,'dragged route never spends an order');
    native.tap('北路');assert.equal(native.value().active.command.charges,1);native.tap('集火');const before=JSON.stringify(native.value().active);native.tap('南路');assert.equal(JSON.stringify(native.value().active),before,'another road is disabled during an existing order');
    assert.ok(native.labels().some(t=>/座留守/.test(t)));native.tap('恢复分守');assert.equal(native.value().active.command.charges,1);assert.equal(native.value().active.command.remaining,0);assert.equal(native.errors.length,0);
    // A result page reads a saved, actually commanded physical cannon break;
    // no estimated avoided damage or fabricated past attribution.
    const gone=JSON.parse(JSON.stringify(earned));gone.active=M.restore(JSON.parse(JSON.stringify(s)));gone.active.focus='cannon';for(const {p}of M.activeParts(gone.active).filter(({p})=>p.kind==='cannon'))M.damage(gone.active,p,1e9,{kind:'guard'});storage.set(key,JSON.stringify(gone));native=await launch(w,h);native.tap('继续战斗');native.tap('集火');assert.ok(native.labels().includes('当前目标'),'destroyed target falls back to the same displayed priority as the original button');assert.ok(!native.labels().some(t=>/^投石\d+秒/.test(t)));
    const result=JSON.parse(JSON.stringify(earned));result.active=M.restore(JSON.parse(JSON.stringify(s)));result.active.cooldown=0;result.active.command.remaining=0;result.active.command.lane=null;result.active.priority='auto';M.focus(result.active,'cannon');M.selectLane(result.active,'north');
    for(let i=0;i<800&&!result.active.review.cannons;i++)M.advance(result.active,.02);assert.ok(result.active.review.cannons>0);
    result.active.phase='won';result.active.wave=3;storage.set(key,JSON.stringify(result));native=await launch(w,h);const recap=M.battleReview(native.value().active);assert.ok(native.labels().includes(recap.fact));assert.ok(native.labels().includes(recap.advice));assert.ok(!/避免|挽救/.test(recap.fact));
    native=await launch(w,h);assert.equal(M.battleReview(native.value().active).fact,recap.fact,'recap survives a cold restore');
    const failed=JSON.parse(JSON.stringify(result));failed.active.phase='lost';failed.active.lives=0;delete failed.active.resultMark;failed.active.losses.north.stone=30;storage.set(key,JSON.stringify(failed));native=await launch(w,h);assert.ok(native.labels().includes('投石造成30点损失'));assert.ok(native.labels().some(t=>t.startsWith('下次可试：优先废投石')));
    const seed=native.value().active.seed;native.tap('重新守城');assert.equal(native.value().active.seed,seed);assert.equal(native.value().active.wave,0);assert.equal(native.value().active.review,undefined);
    intelTouch.push({width:w,timers:facts.filter(r=>['north','south'].includes(r.lane)).map(r=>({lane:r.lane,brief:r.brief})),recap:recap.fact,controls:true,coldRestore:true});
  }
  const intelReport=new URL('../evidence/citadel-battle-intel-validation-2026-12-11/',import.meta.url);await (await import('node:fs/promises')).mkdir(intelReport,{recursive:true});await writeFile(new URL('native-intel.json',intelReport),JSON.stringify({method:'Generated wx build; two real parked batteries, actual touch target/order/drag/cancel, real projectile break and saved result/loss review, simulated platform only.',intelTouch},null,2)+'\n');
  const payoffTouch=[];
  for(const [w,h]of [[568,320],[667,375]])for(const [level,part]of [[6,'shield'],[9,'horn'],[14,'cannon']]){
    const earned=JSON.parse(fullSave);earned.battery='bows';earned.item='none';earned.weapon='pierce';earned.core='none';earned.active=M.create(level,earned,`payoff-native-${w}-${level}`,2);const s=earned.active;M.begin(s,earned);s.phase='wave';s.queue=[{at:999,lane:s.lanes[0],hp:1}];s.cooldown=0;s.guardCooldown=999;
    const lane=s.lanes[0],q=C.encounter(level,1,2).queue.find(q=>q.kind==='vehicle'&&(part==='shield'?q.rush:part==='horn'?q.horn:q.fire));M.makeMachine(s,{...q,lane,d:C.entryDistance(M.route(s,lane),220),shield:part==='shield'?300:0,horn:part==='horn'?300:0,cannonHp:300});
    for(const other of s.lanes.filter(l=>l!==lane))M.spawn(s,{lane:other,d:M.route(s,other).length-210,hp:10000});
    storage.set(key,JSON.stringify(earned));const native=await launch(w,h);native.tap('继续战斗');
    for(let i=0;i<3&&native.value().active.focus!==(part==='shield'?'hull':part);i++)native.tap({hull:'拆车架',horn:'断援军',cannon:'废投石'}[native.value().active.focus]);
    native.tap(C.directions[lane].name);let result;
    let visibleResult;for(let i=0;i<300&&!visibleResult;i++){native.step();visibleResult=native.labels().find(t=>/集火 · (破盾|断援|废炮)|集火破盾|集火断援|集火废炮/.test(t));}
    assert.ok(visibleResult,'actual command result becomes visible');native.tap('暂停');result=M.commandResult(native.value().active);
    assert.ok(result,`${w}/${part}: actual commanded native projectile breaks the part`);assert.ok(visibleResult===result.text||/集火(破盾|断援|废炮)/.test(visibleResult));assert.equal(native.errors.length,0);
    const label=native.labels().find(t=>t===result.text);if(label){const at=native.point(label);assert.ok(at.x>=0&&at.x<=w&&at.y>=0&&at.y<=h);}
    payoffTouch.push({width:w,part,result:result.text});
  }
  const valueReport=new URL('../evidence/citadel-value-validation-2026-12-11/',import.meta.url);await (await import('node:fs/promises')).mkdir(valueReport,{recursive:true});await writeFile(new URL('native-payoff.json',valueReport),JSON.stringify({method:'Generated wx bundle, synthetic earned-capability checkpoints; actual touched orders and projectile results, saved v2 card choices. No physical phone/human claims.',nativeRefits,payoffTouch},null,2)+'\n');
  const expeditionReport=new URL('../evidence/citadel-expedition-pace-validation-2026-12-11/',import.meta.url);await (await import('node:fs/promises')).mkdir(expeditionReport,{recursive:true});await writeFile(new URL('native-scout.json',expeditionReport),JSON.stringify({method:'Generated wx bundle with simulated touch/canvas/clock. Key headline fully visible at 568/667; actual contact switches stage captions. No physical phone or human result.',scoutingNative},null,2)+'\n');
  const paceReport=new URL('../evidence/citadel-retry-pace-validation-2026-12-10/',import.meta.url);await (await import('node:fs/promises')).mkdir(paceReport,{recursive:true});await writeFile(new URL('native-flow.json',paceReport),JSON.stringify({method:'Generated wx bundle with synthetic saved losses, touch/storage/visibility stubs and actual frame loop. No physical device or human testimony.',retryNative,firstShotWall,sawFastMarch},null,2)+'\n');
  const commandReport=new URL('../evidence/citadel-command-validation-2026-12-10/',import.meta.url);await (await import('node:fs/promises')).mkdir(commandReport,{recursive:true});await writeFile(new URL('native-touch.json',commandReport),JSON.stringify({method:'Real generated wx bundle, synthetic earned-capability checkpoints, touch controls/storage failures/background/cold resume. Not a physical phone or human result.',commandTouch},null,2)+'\n');
  await writeFile(new URL('../evidence/citadel-replay-wechat-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'actual generated native bundle driven with touch through simulated wx APIs, fixed test clock; real-model campaign, optional final defeat/equipment retry and replay objectives; survey choices are synthetic, not human testimony; not a physical device',attackRange:280,movingVehicles,turningVehicles,curvedRoadTouch:true,assaultStages:[...stages],loadoutTouch:true,vehicleTypes:[...vehicleTypes],clears,expeditionClears,defeats,replayRecord,checks:['earned replay access and actual three-wave retry','20 maps and II-tier guarantees survive cold restore','earned iron fracture, bomb relay and frost freeze','guard ending and achievement retained','best/latest objective survives cold restore','locked targets and small-screen controls','voluntary synthetic feedback remains local','ordinary/playtest/published saves stay separate']},null,2)+'\n');
  console.log('Citadel native bundle: twenty maps, earned II-tier effects, chapter endings, automatic permanent growth, background/reload, disk failure, locked levels and package retry passed.');
}finally{await rm(dir,{recursive:true,force:true});}
