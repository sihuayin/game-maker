import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

const dir=await mkdtemp(path.join(tmpdir(),'army-dual-'));
const config=path.join(dir,'ads.json');
const output=path.join(dir,'build');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
try{
  await writeFile(config,JSON.stringify({enabled:true,rewardedVideoAdUnitId:'adunit-localtest'}));
  execFileSync(process.execPath,[fileURLToPath(new URL('../wechat/build.mjs',import.meta.url))],{
    env:{...process.env,KINGDOM_GAME_MODE:'dual',KINGDOM_WECHAT_OUTPUT:output,KINGDOM_ARMY_AD_CONFIG:config}
  });
  const source=await readFile(path.join(output,'game.js'),'utf8');
  const manifest=JSON.parse(await readFile(path.join(output,'game.json'),'utf8'));
  assert.equal(manifest.deviceOrientation,'landscape');
  assert.equal(manifest.subpackages.filter(p=>p.name==='battle-assets').length,1);
  const files=(await readdir(output,{recursive:true})).filter(f=>f.endsWith('.png'));
  for(const pack of manifest.subpackages.filter(pack=>pack.name.startsWith('classic-shared-'))){
    const images=files.filter(f=>f.startsWith(pack.root));
    const sizes=await Promise.all(images.map(async f=>(await readFile(path.join(output,f))).byteLength));
    assert.ok(sizes.reduce((a,b)=>a+b,0)<=3*1024*1024);
  }
  assert.equal(files.filter(f=>f.endsWith('/ground-highlands.png')).length,1);
  const hashes=await Promise.all(files.map(async f=>createHash('sha256').update(await readFile(path.join(output,f))).digest('hex')));
  const highland=files.findIndex(f=>f.endsWith('/ground-highlands.png'));
  assert.equal(hashes.filter(h=>h===hashes[highland]).length,1);

  const width=667,height=375,handlers={},texts=[],packages=[],frames=[],errors=[];
  const armyKey='kingdom.army.campaign.1',classicKey='kingdom-defense-progress-v1';
  const old=JSON.stringify({version:3,level:0,unlocked:0,cleared:[],bestLives:{}});
  const storage=new Map([[classicKey,old],['kingdom-defense-tutorial-v1','done'],[armyKey,JSON.stringify({stars:[3,2,3]})]]);
  let made=0,time=0,adCalls=0;
  function context(capture){
    let a=1,dx=0,dy=0;
    const gradient=()=>({addColorStop(){}});
    return new Proxy({
      setTransform(scale,b,c,d,x,y){a=scale;dx=x;dy=y;},
      measureText:t=>({width:String(t).length*9}),
      fillText(t,x,y){if(capture)texts.push({t:String(t),x:dx+x*a,y:dy+y*a});},
      createRadialGradient:gradient,createLinearGradient:gradient,createPattern:()=>({})
    },{get:(o,k)=>o[k]??(()=>{})});
  }
  const wx={
    getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:1,safeArea:{left:8,top:0,right:659,bottom:369}}),
    getMenuButtonBoundingClientRect:()=>({left:580,right:660,top:4,bottom:32}),
    createCanvas(){const ctx=context(!made++);return {getContext:()=>ctx};},
    getStorageSync:key=>storage.get(key),setStorageSync:(key,value)=>storage.set(key,value),
    loadSubpackage({name,success,fail}){packages.push(name);queueMicrotask(packages.length===1?fail:success);},
    createImage(){return {width:192,height:192,set src(f){assert.ok(files.includes(f),f);queueMicrotask(()=>this.onload());}};},
    createRewardedVideoAd(){adCalls++;}
  };
  for(const name of ['onTouchStart','onTouchMove','onTouchEnd','onTouchCancel','onWindowResize','onHide','onShow','onMemoryWarning']){
    wx[name]=fn=>{assert.equal(handlers[name],undefined,'one handler for '+name);handlers[name]=fn;};
  }
  runInNewContext(source,{wx,setTimeout,clearTimeout,console:{warn(){},error:e=>errors.push(e)},requestAnimationFrame:f=>frames.push(f)});
  const find=pattern=>texts.findLast(v=>pattern.test(v.t));
  async function advance(){
    await flush();
    for(const frame of frames.splice(0))frame(time+=16);
    await flush();
  }
  async function press(re){
    const item=find(re);
    assert.ok(item,'missing '+re+' in '+texts.slice(-50).map(v=>v.t).join(', '));
    assert.ok(item.x>=8&&item.x<=659&&item.y>=32&&item.y<=369);
    await tap(item.x,item.y);
  }
  async function tap(x,y){
    const e={changedTouches:[{identifier:0,clientX:x,clientY:y}]};
    texts.length=0;handlers.onTouchStart(e);handlers.onTouchEnd(e);
    await advance();
  }
  assert.ok(find(/^经典守卫$/)&&find(/^军团远征$/)&&find(/^第 4 关$/));
  await press(/^开始游戏$/);
  assert.ok(find(/加载失败/));
  await press(/加载失败/);
  await advance();
  assert.equal(storage.get(classicKey),old);
  await tap(548,40);
  await press(/^选择模式$/);
  assert.ok(find(/^军团远征$/));
  await press(/^军团远征$/);
  await press(/^开始游戏$/);
  assert.ok(find(/^第 4 关 ·/));
  await press(/^开战$/);
  handlers.onHide();handlers.onShow();
  assert.ok(find(/试守暂停/));
  assert.equal(JSON.parse(storage.get(armyKey)).run.state.level,4);
  await press(/^选择模式$/);
  assert.ok(find(/^经典守卫$/));
  assert.ok(find(/^继续 · 第 4 关 · 第 1 波$/));
  await press(/^开始游戏$/);
  assert.ok(find(/^继续战斗$/),'classic resumes on its pause screen');
  assert.equal(storage.get(classicKey),old);
  await press(/^选择模式$/);
  await press(/^军团远征$/);
  await press(/^开始游戏$/);
  await press(/^继续$/);
  for(let i=0;i<2000&&!find(/城门失守/);i++){
    if(find(/城堡进化/))await press(/冰霜弩矢|皇家破甲/);
    texts.length=0;
    for(const frame of frames.splice(0))frame(time+=120);
  }
  assert.ok(find(/城门失守/),'uncommanded army reaches the loss summary');
  assert.equal(JSON.parse(storage.get(armyKey)).run,null);
  await press(/^选择模式$/);
  assert.ok(find(/^军团远征$/));
  assert.equal(storage.get(classicKey),old);
  assert.equal(adCalls,0);
  assert.equal(packages.filter(name=>name==='battle-assets').length,2,'failed load retried once, subsequent games reuse the package');
  assert.deepEqual(errors,[]);
  console.log('Dual WeChat build passed: shared assets, load retry, mode switching, single touch bridge and isolated saves.');
}finally{await rm(dir,{recursive:true,force:true});}
