import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';

const dir=await mkdtemp(path.join(tmpdir(),'army-wechat-'));
const env={...process.env,KINGDOM_GAME_MODE:'army',KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_ARMY_APPID:'touristappid'};
delete env.KINGDOM_ARMY_AD_CONFIG;
async function build(){
  execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env});
  return readFile(path.join(dir,'game.js'),'utf8');
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function launch(source,width,height,withAd){
  const events={},frames=[],images=[],audio=[],store=new Map(),texts=[];
  let time=0,attempt=0,video=0,close,holdLoad=false,finishLoad,ratio=1,x0=0,y0=0;
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createRadialGradient:gradient,createLinearGradient:gradient,
    setTransform(a,b,c,d,x,y){ratio=a/2;x0=x/2;y0=y/2;},
    measureText:t=>({width:String(t).length*9}),
    fillText(t,x,y){texts.push({t:String(t),x:x0+x*ratio,y:y0+y*ratio});}
  },{get:(o,k)=>o[k]??(()=>{})});
  const wx={
    getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:3,safeArea:{left:8,right:width-8,top:0,bottom:height-6}}),
    getMenuButtonBoundingClientRect:()=>({left:width-90,right:width-5,top:4,bottom:32}),
    getStorageSync:k=>store.get(k),setStorageSync:(k,v)=>store.set(k,v),
    createCanvas:()=>({getContext:()=>ctx}),
    createImage(){return {width:128,height:128,set src(v){images.push(v);queueMicrotask(()=>this.onload());}};},
    loadSubpackage({name,success,fail}){assert.equal(name,'battle-assets');attempt++?success():fail();},
    createInnerAudioContext:()=>({onError(){},destroy(){},stop(){},play(){audio.push(this.src);}}),
    createRewardedVideoAd({adUnitId}){
      assert.equal(adUnitId,'adunit-test123');
      return {onClose(f){close=f;},offClose(){},onError(){},offError(){},
        load(){if(holdLoad)return new Promise(resolve=>{finishLoad=resolve;});},show(){video++;}};
    }
  };
  for(const event of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize'])wx['on'+event]=f=>events[event]=f;
  runInNewContext(source,{wx,console,clearTimeout,setTimeout,requestAnimationFrame:f=>frames.push(f)});
  function tap(x,y){
    const event={changedTouches:[{identifier:0,clientX:x,clientY:y}]};
    texts.length=0;events.TouchStart(event);events.TouchEnd(event);
  }
  const find=pattern=>texts.findLast(v=>pattern.test(v.t));
  const press=pattern=>{
    const v=find(pattern);assert.ok(v,'missing '+pattern+' in '+texts.map(v=>v.t).join(','));
    assert.ok(v.x>8&&v.x<width-8&&v.y>32&&v.y<height-6);
    tap(v.x,v.y);
  };
  assert.ok(find(/加载失败/));tap(210,160);await flush();
  assert.equal(images.length,19);
  for(const file of images)assert.ok((await stat(path.join(dir,file))).size>0);
  press(/^王国领地$/);press(/^兵营$/);
  assert.ok(find(/通过第 6 关自动建成兵营/));
  press(/^兵营军衔$/);assert.ok(find(/自动晋升/));
  press(/^传奇核心$/);press(/^巨龙之卵$/);
  assert.ok(find(/追寻 0\/4 · 第15关/));
  press(/^王国领地$/);
  press(/^战斗荣誉$/);assert.ok(find(/边境守卫/));press(/^返回$/);
  press(/^开战$/);
  events.Hide();assert.ok(find(/试守暂停/));events.Show();press(/^继续$/);
  for(let i=0;i<400&&!find(/城堡进化/);i++){texts.length=0;time+=100;frames.shift()(time);}
  assert.ok(find(/城堡进化/));assert.ok(audio.length);
  assert.equal(!!find(/观看视频/),withAd);
  if(withAd){
    holdLoad=true;
    press(/观看视频/);await flush();
    assert.ok(find(/取消等待/));
    press(/取消等待/);await flush();
    holdLoad=false;finishLoad();await flush();
    assert.equal(video,0,'cancel prevents late playback');
    assert.ok(find(/冰霜弩矢/),'free card selection returns');
    press(/观看视频/);await flush();close({isEnded:false});await flush();
    assert.ok(find(/视频未看完/));
    press(/视频未看完/);await flush();close({isEnded:true});await flush();
    assert.equal(video,2);assert.ok(find(/附赠/));assert.ok(!find(/观看视频/));
    press(/^查看原能力$/);assert.ok(find(/^查看新能力$/));
    press(/^查看新能力$/);assert.equal(video,2);
  }
  press(/^冰霜弩矢$/);
  assert.ok(find(/2\/3 波/));
}
try{
  await launch(await build(),568,320,false);
  env.KINGDOM_ARMY_AD_CONFIG=path.join(dir,'test.json');
  await writeFile(env.KINGDOM_ARMY_AD_CONFIG,JSON.stringify({enabled:true,rewardedVideoAdUnitId:'adunit-test123'}));
  await launch(await build(),844,390,true);
  console.log('WeChat army bundle passed: asset retry, safe viewport, touch, background, native sound and rewarded video callbacks.');
}finally{await rm(dir,{recursive:true,force:true});}
