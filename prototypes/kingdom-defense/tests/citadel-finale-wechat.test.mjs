import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {commandController,applyOrder} from './helpers/citadel-command.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),key=P.key,checkpoints={},memory=new Map(),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2);let p=store.load();
for(let level=0;level<16;level++){
 p=store.launch(level);let s=p.active;const controller=commandController(M);
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){
   const preset=C.loadouts.control;for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot])){p=store.equip(s,slot,preset[slot]).profile;s=p.active;}
   if(level===15){p=store.equip(s,'item','breaker').profile;s=p.active;}
   if(C.artilleryCount(p)){p=store.formation(s,'mixed').profile;s=p.active;}
   if(level===13&&s.wave===0)checkpoints.lesson=JSON.stringify(p);if(level===14&&s.wave===2)checkpoints.finale=JSON.stringify(p);if(level===15&&s.wave===0)checkpoints.fracture=JSON.stringify(p);M.begin(s,p);
  }
  applyOrder(M,s,controller(s));const phase=s.phase;M.advance(s,.02);if(s.phase!==phase){p=store.save(s);s=p.active;if(level===14&&s.phase==='won')checkpoints.reward=JSON.stringify(p);}
 }
 assert.equal(s.phase,'won',`native earned map${level+1}`);
}
const dir=await mkdtemp(path.join(tmpdir(),'citadel-finale-native-')),storage=new Map();let fail=false;
try{
 execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_GAME_MODE:'citadel'},stdio:'pipe'});const bundle=await readFile(path.join(dir,'game.js'),'utf8');
 async function launch(width,height){
  let frames=[],draws=[],time=0,errors=[];const handlers={},ctx=new Proxy({clearRect(){draws=[];},fillText(t,x,y){draws.push({t:String(t),x,y});},measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),roundRect(x,y,w,h){if(![x,y,w,h].every(Number.isFinite)||w<0||h<0)errors.push([x,y,w,h]);}},{get:(t,k)=>t[k]??(()=>{})}),canvas={width:width*2,height:height*2,getContext:()=>ctx};
  const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:2,safeArea:{left:0,right:width,top:0,bottom:height-4}}),getMenuButtonBoundingClientRect:()=>({left:width-94,right:width-10,top:4,bottom:32}),getStorageSync:k=>storage.get(k)??'',setStorageSync(k,v){if(fail)throw Error('full');storage.set(k,v);},loadSubpackage({success}){queueMicrotask(success);},createImage(){const im={width:128,height:128};Object.defineProperty(im,'src',{set(){queueMicrotask(()=>im.onload?.());}});return im;},getLaunchOptionsSync:()=>({query:{}}),showShareMenu(){},onShareAppMessage(){},createInnerAudioContext:()=>({onError(){},stop(){},play(){},pause(){},destroy(){}}),setInnerAudioOption(){}};
  for(const e of ['TouchStart','TouchEnd','TouchMove','TouchCancel','Hide','Show','WindowResize'])wx['on'+e]=fn=>handlers[e]=fn;
  vm.runInContext(bundle,vm.createContext({wx,console,Date,queueMicrotask,setTimeout,clearTimeout,requestAnimationFrame:fn=>frames.push(fn)}));await new Promise(resolve=>setImmediate(resolve));
  function step(){time+=20;frames.shift()?.(time);}
  function tap(label){if(!draws.some(t=>t.t===label)&&['北路','东路','南路','西路'].includes(label)){if(draws.some(t=>t.t==='集火'))tap('集火');else tap('道路');}const t=draws.findLast(t=>t.t===label);assert.ok(t,`displayed ${label}: ${draws.map(t=>t.t).join('/')}`);assert.ok(t.x>=0&&t.x<=width&&t.y>=0&&t.y<=height);const e={changedTouches:[{identifier:1,clientX:t.x,clientY:t.y}]};handlers.TouchStart(e);handlers.TouchEnd(e);}
  return {tap,step,handlers,errors,labels:()=>draws.map(t=>t.t),value:()=>JSON.parse(storage.get(key))};
 }
 const rows=[];
 for(const [w,h]of [[568,320],[667,375]]){
  storage.set(key,checkpoints.lesson);let game=await launch(w,h);game.tap('工坊');game.tap('军械配装');assert.ok(game.labels().some(t=>t.includes('首通奖励')&&t.includes('破城铁矢Ⅱ')));assert.equal(game.value().arsenal.ranks?.breaker,undefined);game.tap('返回');
  storage.set(key,checkpoints.finale);game=await launch(w,h);if(game.labels().includes('战地改装'))game.tap('保持原装');assert.ok(game.labels().includes('本波2次集火'));game.tap('迎击第3波');let nextProbe=0,result;
  for(let i=0;i<3300&&!result;i++){
   game.step();if(game.labels().some(t=>/集火.*(废炮|整车停工)/.test(t))){game.tap('暂停');result=M.commandResult(game.value().active);break;}
   if(i>=nextProbe&&game.labels().includes('集火')&&game.value().active.command?.charges>0&&!game.value().active.command.remaining){nextProbe=i+25;game.tap('暂停');if(!game.labels().includes('继续战斗'))break;const s=game.value().active,target=M.activeParts(s).find(({p})=>p.kind==='cannon'&&M.withinRange(s,p));game.tap('继续战斗');if(target){for(let j=0;j<3&&game.value().active.focus!=='cannon';j++)game.tap({hull:'拆车架',horn:'断援军',cannon:'废投石'}[game.value().active.focus]);game.tap(C.directions[target.m.lane].name);}}
  }
  assert.ok(result,'real dual-gun command result');const charges=game.value().active.command.charges;game.handlers.Hide();game=await launch(w,h);assert.equal(game.value().active.command.charges,charges);
  storage.set(key,checkpoints.reward);game=await launch(w,h);assert.ok(game.labels().includes('王城守住，守卫篇完成！'));assert.ok(game.labels().some(t=>t.includes('永久获得破城铁矢Ⅱ')));assert.ok(game.labels().includes('远征开放 · 成长上限18阶'));assert.ok(game.labels().includes('装备破城铁矢Ⅱ'));
  const before=storage.get(key);fail=true;game.tap('装备破城铁矢Ⅱ');assert.ok(game.labels().includes('重试保存'));assert.equal(storage.get(key),before);fail=false;game.tap('重试保存');assert.equal(game.value().item,'breaker');assert.equal(game.value().arsenal.ranks.breaker,2);game.handlers.Hide();game=await launch(w,h);assert.equal(game.value().item,'breaker');game.tap('工坊 · 前往第16关');assert.equal(game.value().active.level,15);assert.equal(game.value().showcases['breaker-2'],'pending');game.tap('迎击第1波');let fracture=false;
  for(let i=0;i<2400&&!fracture;i++){game.step();if(game.labels().includes('铁矢Ⅱ · 车架裂损')){game.tap('暂停');fracture=game.value().active.stats.fractures>0;}}
  assert.ok(fracture,'equipped earned ironII pays off in generated native first expedition');assert.equal(game.errors.length,0);rows.push({width:w,preview:true,result:result.text,coldCharges:charges,rewardAtomic:true,growthLimit:18,fracture:true});
 }
 const out=new URL('../evidence/citadel-finale-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('native-touch.json',out),JSON.stringify({method:'Actual generated wx bundle, naturally earned 14/15/16 checkpoints, simulated touches 568/667, atomic reward equip and cold resume. No gifted rank, phone or human claim.',rows},null,2)+'\n');console.log('Citadel finale native: earned preview, actual cannon command, atomic reward equip, chapter transition and real fracture passed.');
}finally{await rm(dir,{recursive:true,force:true});}
