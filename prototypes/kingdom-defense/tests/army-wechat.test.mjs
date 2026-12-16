import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {A,Campaign} from './helpers/army-simulation.mjs';

const dir=await mkdtemp(path.join(tmpdir(),'army-wechat-'));
const env={...process.env,KINGDOM_GAME_MODE:'army',KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_ARMY_APPID:'touristappid'};
delete env.KINGDOM_ARMY_AD_CONFIG;
async function build(){
  execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env});
  return readFile(path.join(dir,'game.js'),'utf8');
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function launch(source,width,height,withAd,scenario){
  const events={},frames=[],images=[],audio=[],store=new Map(scenario?.storage),texts=[];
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
    getStorageSync:k=>store.get(k),setStorageSync(k,v){
      if(scenario?.failWrite?.(k))throw Error('storage unavailable');
      store.set(k,v);
    },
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
  if(scenario){
    const frame=()=>{texts.length=0;frames.shift()(time+=120);};
    await scenario.check({find,press,store,frame});
    return;
  }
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
  const source=await build();
  await launch(source,568,320,false);
  const key='kingdom.army.campaign.1';
  let unavailable=true;
  await launch(source,568,320,false,{
    storage:[[key+'.backup',JSON.stringify({stars:Array(18).fill(2)})]],
    failWrite:k=>unavailable&&k===key,
    check({find,press,store}){
      assert.ok(find(/从上次备份恢复/));
      press(/^有声$/);
      assert.ok(find(/进度暂未保存/));
      assert.ok(!store.has(key));
      unavailable=false;
      press(/^重试保存$/);
      assert.equal(JSON.parse(store.get(key)).stars.length,18);
      assert.equal(JSON.parse(store.get(key)).sound,false);
      press(/^决战备战$/);
      assert.ok(find(/第 10 关冲锋前击败巨兽/));
      press(/^征服号角$/);
      press(/^前往第 10 关/);
      assert.ok(find(/^第 10 关 ·/));
      press(/^开战$/);
      assert.equal(JSON.parse(store.get(key)).run.state.preparingFor,19);
    }
  });
  const preparing=Campaign.read(JSON.stringify({stars:Array(18).fill(2),cores:{target:'horn'}}));
  const lastWave=A.start('campaign',264527,10,18,preparing);
  Object.assign(lastWave,{mode:'play',wave:3,queue:[],units:[],earlyBoss:true,preparingFor:19});
  await launch(source,568,320,false,{
    storage:[[key,JSON.stringify({...preparing,run:{version:1,state:lastWave}})]],
    check({find,press,store,frame}){
      assert.ok(find(/继续远征 · 第 10 关第 3 波/));
      press(/^继续本波$/);
      frame();frame();
      assert.equal(JSON.parse(store.get(key)).cores.equipped,'horn');
      press(/^返回第 19 关$/);
      assert.ok(find(/^第 19 关 ·/));
      assert.ok(find(/已生效 · 征服号角/));
    }
  });
  await launch(source,667,375,false,{
    storage:[[key,JSON.stringify({stars:Array(20).fill(2),finale:{broken:5,joined:3,pushWins:2,doctrine:'conquest'}})]],
    check({find,press}){
      assert.ok(find(/军团远征 · 20\/20/));
      press(/^远征战史$/);
      assert.ok(find(/最近终关.*拆件 5.*收编 3.*反攻破阵 2/));
      press(/^王国挑战$/);
      assert.ok(find(/^每日挑战$/));
      press(/^返回$/);
      assert.ok(find(/军团远征 · 20\/20/));
    }
  });
  env.KINGDOM_ARMY_AD_CONFIG=path.join(dir,'test.json');
  await writeFile(env.KINGDOM_ARMY_AD_CONFIG,JSON.stringify({enabled:true,rewardedVideoAdUnitId:'adunit-test123'}));
  await launch(await build(),844,390,true);
  console.log('WeChat army bundle passed: asset retry, safe viewport, touch, background, native sound and rewarded video callbacks.');
}finally{await rm(dir,{recursive:true,force:true});}
