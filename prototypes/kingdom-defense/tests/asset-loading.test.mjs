import assert from 'node:assert/strict';
import { access,readFile } from 'node:fs/promises';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const config=JSON.parse(await readFile(new URL('config/game.json',root),'utf8'));
const page=await readFile(new URL('index.html',root),'utf8');
const events={},requests=[],errors=[];
const ctx=new Proxy({createPattern:()=>({})},{get:(target,key)=>target[key]??(()=>{})});
const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:360,height:640}),addEventListener:(name,fn)=>{events[name]=fn;}};
const storage=new Map();
storage.set('kingdom-defense-progress-v1',JSON.stringify({version:2,level:0,unlocked:4,cleared:[0]}));
let fetchWorks=false,hold=null;
class ImageStub {
 set src(value){
  requests.push(value);
  if(hold&&value===(hold.asset??'assets/ground-highlands.png')){hold.image=this;return;}
  queueMicrotask(()=>this.onload());
 }
}
const world=vm.createContext({
 document:{getElementById:()=>canvas,addEventListener(){}},window:{addEventListener(){},devicePixelRatio:1},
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
tap('load-retry');await settle();
assert.equal(run('game.i'),0);
assert.equal(run('overlay.type'),'tutorial');
assert.ok(requests.includes('assets/ground-valley.png')&&requests.includes('assets/bridge-crossing.png'));
assert.ok(!requests.includes('assets/ground-highlands.png'),'进入首关只请求本关地形');
assert.ok(!requests.some(name=>name.includes('/highland-')),'首关不加载第二关样板素材');
assert.ok(!requests.some(name=>/stone-gate|twin-fords|royal-keep/.test(name)),'首关不读取后三关专属地形');
assert.ok(!requests.some(name=>/ballista-tower|flame-tower/.test(name)),'首关不读取未解锁塔的素材');
const startupCount=requests.length;
const fullManifest=run('[...new Set([...kingdomSharedAssetNames(content),...content.levels.flatMap(kingdomSceneAssetNames),...kingdomSpecialistAssets(content,4)])]');
await Promise.all(fullManifest.map(name=>access(new URL(`assets/${name}.png`,root))));
tap('tutorial-skip');

hold={};
chooseLevel(1);
assert.equal(run('overlay.type'),'loading');
assert.equal(run('game.i'),0,'新地形就绪前保留当前战斗');
events.keydown({key:'Enter',preventDefault(){}});
assert.equal(run('game.wave'),0,'切关加载时不会误开波');
hold.image.onerror();await settle();
assert.equal(run('overlay.type'),'error');
tap('load-cancel');
assert.equal(run('game.i'),0);
assert.equal(run('overlay'),null);
assert.equal(run('game.countdown'),8,'切关失败后保留原有开波倒计时');
assert.equal(JSON.parse(storage.get('kingdom-defense-progress-v1')).level,0,'失败的切关不覆盖存档');

chooseLevel(1);
hold.image.onerror();await settle();
tap('load-retry');
hold.image.onload();hold=null;await settle();
assert.equal(run('game.i'),1);
assert.equal(JSON.parse(storage.get('kingdom-defense-progress-v1')).level,1);
const terrain='assets/ground-highlands.png';
const sceneNames=Array.from(run('kingdomSceneAssetNames(content.levels[1])'),name=>`assets/${name}.png`);
assert.deepEqual(requests.slice(startupCount),[...sceneNames,terrain,terrain],'只重试失败的场景图片');
const switchedCount=requests.length;
chooseLevel(0);chooseLevel(1);
assert.equal(requests.length,switchedCount,'反复切关复用已载入的图片');
for(const [offset,asset] of ['stone-gate','twin-fords','royal-keep'].entries()){
 const index=offset+2,previousCount=requests.length;
 chooseLevel(index);await settle();
 assert.equal(run('game.i'),index);
 const added=index===3?[asset,'ford-signal','ford-bridge']:[asset];
 const unlock=index===2?'ballista':index===3?'flame':null;
 if(unlock)added.push(...Array.from(run(`kingdomTowerAssetNames(content.towers.${unlock})`)));
 assert.deepEqual(requests.slice(previousCount),added.map(name=>`assets/${name}.png`),'切关只下载该关尚未加载的资源');
}
assert.equal(errors.length,3);
hold={};
run("reset(0);delete images['ground-highlands'];game.done=true;game.wave=game.l.waves;reportEvent({kind:'finished',win:true});last=100;frame(4100)");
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
const beforeTrial=storage.get('kingdom-defense-progress-v1');
world.window.location={search:'?trial=fords'};
await run('startKingdomGame()');
assert.equal(run('game.i'),'ford-trial','浏览器试玩链接直接进入双渡口');
assert.equal(run('overlay.type'),'ford-opening','独立试玩直达两桥开局选择');
assert.equal(storage.get('kingdom-defense-progress-v1'),beforeTrial,'试玩不会改写战役存档');
console.log(`分关加载检查通过：首关 ${startupCount} 个请求，完整资源清单 ${fullManifest.length} 张图片`);
