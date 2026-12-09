import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

const dir=await mkdtemp(path.join(tmpdir(),'kingdom-citadel-'));
const key='kingdom-defense-citadel-v1',storage=new Map([['kingdom-defense-siege-progress-v1','keep-old']]);
try {
  execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env:{...process.env,KINGDOM_GAME_MODE:'citadel',KINGDOM_WECHAT_OUTPUT:dir},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  let refuse=false;
  async function launch(width=667,height=375,packageFail=false,isolated=false) {
    const selectedKey=isolated?key+'-playtest':key;
    let frames=[],draws=[],time=0,errors=[],images=[];const handlers={};
    const ctx=new Proxy({clearRect(){draws=[];},fillText(t,x,y){draws.push({t:String(t),x,y});},measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),
      roundRect(x,y,w,h){if(![x,y,w,h].every(Number.isFinite)||w<0||h<0)errors.push([x,y,w,h]);}}, {get:(t,k)=>t[k]??(()=>{})});
    const canvas={width:width*2,height:height*2,getContext:()=>ctx};
    const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:2,safeArea:{left:0,right:width,top:0,bottom:height-4}}),
      getMenuButtonBoundingClientRect:()=>({left:width-94,right:width-10,top:4,bottom:32}),
      getStorageSync:k=>storage.get(k)??'',setStorageSync(k,v){if(refuse)throw new Error('full');storage.set(k,v);},
      loadSubpackage({success,fail}){queueMicrotask(()=>packageFail?fail():success());},
      createImage(){const i={width:128,height:128};Object.defineProperty(i,'src',{set(v){images.push(v);queueMicrotask(()=>i.onload?.());}});return i;},
      getLaunchOptionsSync:()=>({query:isolated?{playtest:'1'}:{}}),showShareMenu(){},onShareAppMessage(){},
      createInnerAudioContext:()=>({onError(){},stop(){},play(){},pause(){},destroy(){}}),setInnerAudioOption(){}};
    for(const event of ['TouchStart','TouchEnd','TouchMove','TouchCancel','Hide','Show','WindowResize'])wx['on'+event]=fn=>handlers[event]=fn;
    const scope=vm.createContext({wx,console,queueMicrotask,setTimeout,clearTimeout,requestAnimationFrame:fn=>frames.push(fn)});
    vm.runInContext(bundle,scope);await new Promise(resolve=>setImmediate(resolve));
    function step(ms=20){time+=ms;frames.shift()?.(time);}
    function tapAt(x,y){const e={changedTouches:[{identifier:1,clientX:x,clientY:y}]};handlers.TouchStart(e);handlers.TouchEnd(e);}
    function tap(label){const found=draws.findLast(d=>d.t===label);assert.ok(found,`displayed ${label}`);assert.ok(found.x>=0&&found.x<=width&&found.y>=0&&found.y<=height,`${label} in viewport`);tapAt(found.x,found.y);}
    return {tap,tapAt,step,handlers,labels:()=>draws.map(d=>d.t),value:()=>JSON.parse(storage.get(selectedKey)),errors,images,setPackageFail:v=>packageFail=v};
  }
  let game=await launch();assert.ok(game.labels().includes('迎击第1波'));
  for(const file of game.images)await stat(path.join(dir,file));
  game.tap('提升攻击');assert.equal(game.value().attack,1);
  game=await launch();assert.equal(game.value().attack,1);assert.ok(game.labels().includes('迎击第1波'));
  game.tap('迎击第1波');for(let i=0;i<80;i++)game.step();game.tap('北路');
  game.tap('暂停');const paused=storage.get(key);for(let i=0;i<20;i++)game.step(1000);assert.equal(storage.get(key),paused);
  game.tap('继续战斗');game.handlers.Hide();const hidden=storage.get(key);game.handlers.Show();
  for(let i=0;i<20;i++)game.step(1000);assert.equal(storage.get(key),hidden);assert.ok(game.labels().includes('继续战斗'));
  game=await launch();assert.ok(game.labels().includes('继续战斗'));game.tap('继续战斗');game.tap('自动');
  const clears=[],seenVehicles=new Map(),vehicleTypes=new Set();let movingVehicles=false,n=0;
  while(n++<90000) {
    const p=game.value(),s=p.active;
    assert.equal(s.version,5);
    assert.ok(s.bullets.every(b=>Math.hypot(b.x-s.home.x,b.y-s.home.y)<=280+1e-7),'native projectiles stay inside fixed range');
    for(const m of s.machines){const id=`${s.runId}:${m.id}`;vehicleTypes.add(m.type);if(seenVehicles.has(id)&&m.d>seenVehicles.get(id))movingVehicles=true;seenVehicles.set(id,m.d);}
    if(s.phase==='won') {
      clears.push({level:s.level+1,heads:p.heads,attack:p.attack,speed:p.speed,materials:p.materials,lives:s.lives,explosions:s.stats.explosions,vehicles:s.stats.machines,vehicleLeaks:s.stats.vehicleLeaks,crossfires:s.stats.crossfires,salvos:s.stats.salvos});
      if(s.level===14)break;
      game.tap(`工坊 · 前往第${s.level+2}关`);
      assert.equal(game.value().attack,p.attack,'next level carries attack');assert.equal(game.value().core,p.core,'next level carries arrow type');
      assert.equal(game.value().heads,p.heads,'next level carries permanent head count');
    } else if(s.phase==='lost')throw new Error(`native reference path lost at ${s.level+1}`);
    if(game.labels().some(t=>/^迎击第\d波$/.test(t))) {
      game.tap('扩建弩头');
      for(let i=0;i<2;i++){const current=game.value();game.tap(current.attack<=current.speed?'提升攻击':'提升攻速');}
      let current=game.value();
      if(current.unlocks.includes('split')) {while(game.value().core!=='split')game.tap('切换箭型');}
      if(current.unlocks.includes('bomb')) {while(game.value().item!=='bomb')game.tap('切换道具');}
      game.tap(game.labels().find(t=>/^迎击第\d波$/.test(t)));
    }
    game.step();
  }
  assert.equal(clears.length,15,'all fifteen native maps cleared');
  assert.ok(clears.at(-1).heads>=3);assert.ok(clears.some(c=>c.crossfires>0));assert.ok(clears.some(c=>c.salvos>0));
  assert.ok(game.value().arsenal.totals.waves>=15);assert.ok(game.value().unlocks.includes('breaker'),'challenge or drops unlock iron equipment through actual native play');
  assert.ok(movingVehicles,'saved native vehicles advance along roads');assert.equal(vehicleTypes.size,3);
  assert.ok(clears[1].explosions>0,'native death-bomb equipment actually triggered');
  assert.equal(storage.get('kingdom-defense-siege-progress-v1'),'keep-old');assert.equal(game.errors.length,0);
  const fullSave=storage.get(key);
  game.tap('选择关卡');assert.ok(game.labels().includes('15 最后堡垒'),'map opens on the current chapter');
  game.tap('2 边境反攻');assert.ok(game.labels().includes('6 疾风隘口'));assert.ok(game.labels().includes('10 投石高地'));
  game.tap('3 王城决战');game.tap('15 最后堡垒');assert.equal(game.value().active.level,14);
  game=await launch();game.tap('选择关卡');assert.ok(game.labels().includes('15 最后堡垒'),'chapter persists through selected level on reload');
  game.tap('1 边境立足');game.tap('2 十字哨堡');assert.equal(game.value().active.level,1);
  game.tap('军械与挑战');assert.ok(game.labels().some(t=>t.includes('破盾工匠')));game.tap('返回工坊');
  while(game.value().item!=='breaker')game.tap('切换道具');assert.equal(game.value().active.loadout.item,'breaker');
  assert.equal(game.value().heads,clears.at(-1).heads);game.tap('迎击第1波');game.tap('东路');game.tap('暂停');
  assert.equal(game.value().active.priority,'east');
  const saved=game.value().active;game=await launch();assert.deepEqual(game.value().active,saved);assert.ok(game.labels().includes('继续战斗'));
  game.tap('继续战斗');refuse=true;game.tap('暂停');assert.ok(game.labels().includes('重试保存'));refuse=false;game.tap('重试保存');
  assert.ok(game.labels().includes('继续战斗'));
  storage.delete(key);
  for(const [w,h]of [[568,320],[667,375],[390,844]]){
    game=await launch(w,h);game.tap('迎击第1波');game.tap('西路');game.tap('暂停');game.tap('返回地图');game.tap('5 王城合围');assert.equal(game.value().active.level,0);
    game.tap('2 边境反攻');game.tap('6 疾风隘口');assert.equal(game.value().active.level,0);
    game.tap('3 王城决战');game.tap('15 最后堡垒');assert.equal(game.value().active.level,0);assert.equal(game.errors.length,0);storage.delete(key);
  }
  game=await launch(667,375,true);assert.ok(game.labels().includes('资源加载失败，点击重试'));game.setPackageFail(false);game.tapAt(200,100);await new Promise(resolve=>setImmediate(resolve));assert.ok(game.labels().includes('迎击第1波'));
  storage.set(key,fullSave);
  game=await launch(568,320,false,true);assert.equal(game.value().attack,0);assert.equal(game.value().materials,40);
  game.tap('提升攻击');game.tap('迎击第1波');for(let i=0;i<1000;i++)game.step();
  game.handlers.Hide();game.handlers.Show();assert.equal(storage.get(key),fullSave,'isolated touch play cannot mutate the main game');
  const diagnostic=JSON.parse(storage.get('kingdom-defense-playtest-report-v1'));assert.ok(diagnostic.first.firstShot>=0);assert.ok(diagnostic.performance.frame.count>0);
  assert.ok(game.labels().includes('继续战斗')||game.labels().includes('迎击第2波'));
  if(game.labels().includes('继续战斗'))game.tap('继续战斗');
  game.tap(game.labels().includes('选择关卡')?'选择关卡':'关卡');game.tap('试玩记录');assert.ok(game.labels().includes('本机试玩记录'));game.tap('返回地图');
  game.tap('试玩记录');game.tap('重新从零试玩');assert.ok(game.labels().includes('确认重开试玩'));game.tap('返回记录');assert.equal(game.value().attack,1);
  game.tap('重新从零试玩');game.tap('确认重开试玩');assert.equal(game.value().attack,0);assert.equal(game.value().materials,40);assert.equal(storage.get(key),fullSave);
  await writeFile(new URL('../evidence/citadel-wechat-2026-12-09.json',import.meta.url),JSON.stringify({date:'2026-12-09',method:'actual generated native bundle driven with touch through simulated wx APIs; not a physical device',attackRange:280,movingVehicles,vehicleTypes:[...vehicleTypes],clears},null,2)+'\n');
  console.log('Citadel native bundle: fifteen maps, persistent upgrade purchases, item explosions, lane control, background/reload, disk failure, locked levels and package retry passed.');
}finally{await rm(dir,{recursive:true,force:true});}
