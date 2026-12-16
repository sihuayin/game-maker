import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {earnCampaign} from './helpers/citadel-finish.mjs';
import {replayFight} from './helpers/citadel-replay-variety.mjs';
import {choiceFight} from './helpers/citadel-choice.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),key=P.key,checkpoints={},earned=earnCampaign(api,'control',2),memory=new Map([[P.key,JSON.stringify(earned.end)]]),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2);store.load();
for(const level of[14,19])for(const id of[0,1]){
 let p;for(let n=0;n<12;n++){p=store.launch(level);if(p.active.pattern.id===id)break;}assert.equal(p.active.pattern.id,id);checkpoints[level+':'+id]=JSON.stringify(p);
 if(level===14&&id===1){const one=replayFight(api,p,{policy:'cannon'}).profile;checkpoints.won15=JSON.stringify(one);}
}
checkpoints.won20=JSON.stringify(earned.end);
checkpoints.loss20=JSON.stringify(replayFight(api,earned.entries.find(e=>e.level===19&&e.profile.active.wave===0).profile,{policy:'idle'}).profile);
let finalProfile;for(let n=0;n<12;n++){finalProfile=store.launch(19);if(finalProfile.active.pattern.id===0)break;}
checkpoints.final20=JSON.stringify(choiceFight(api,finalProfile,{policy:'cannon',stopWave:3}).profile);
const shieldCampaign=earnCampaign(api,'control',1,{through:6});checkpoints.shield7=JSON.stringify(shieldCampaign.entries.find(e=>e.level===6&&e.profile.active.wave===1).profile);
const refitEntry=earned.entries.find(e=>e.level===14&&e.profile.active.wave===1).profile;checkpoints.refit=JSON.stringify(refitEntry);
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
  const patterns=[];
  for(const level of[14,19])for(const id of[0,1]){
   storage.set(key,checkpoints[level+':'+id]);let game=await launch(w,h);assert.ok(game.labels().some(t=>t.includes(C.patternName({id}))), 'pattern announced before battle');game.tap('迎击第1波');game.handlers.Hide();game=await launch(w,h);assert.equal(game.value().active.pattern.id,id);assert.ok(game.labels().includes('继续战斗'));patterns.push({level:level+1,id,preview:true,cold:true});
  }
  storage.set(key,checkpoints.refit);let game=await launch(w,h);assert.ok(game.labels().includes('战地改装'));assert.ok(game.labels().some(t=>/部件增伤|木盾仍挡箭|只增木盾/.test(t)));assert.ok(game.labels().some(t=>/首击补两兵|散射再补溅伤/.test(t)));assert.ok(game.labels().some(t=>/延长留敌|命中留敌/.test(t)));game.tap('保持原装');
  storage.set(key,checkpoints.final20);game=await launch(w,h);assert.ok(game.labels().some(t=>t.includes('号角夹击')));assert.equal(game.value().active.pattern.version,2);game.tap('迎击第3波');for(let n=0;n<700;n++)game.step();game.tap('集火');const beforeTarget=game.value().active.command.charges;game.tap('废投石');assert.equal(game.value().active.focus,'cannon');assert.equal(game.value().active.command.charges,beforeTarget);game.handlers.Hide();game=await launch(w,h);assert.equal(game.value().active.pattern.version,2);assert.ok(game.labels().includes('继续战斗'));
  storage.set(key,checkpoints.shield7);game=await launch(w,h);assert.ok(game.labels().includes('凿盾箭头'));assert.ok(game.labels().some(t=>t.includes('200%')));assert.ok(game.labels().some(t=>t.includes('破盾可止冲锋')));assert.ok(game.labels().some(t=>t.includes('车架')));game.tap('凿盾箭头');assert.equal(game.value().active.refit.version,3);assert.equal(game.value().active.refit.selected,'chisel');game.tap('迎击第2波');game.handlers.Hide();game=await launch(w,h);assert.equal(game.value().active.refit.version,3);assert.equal(game.value().active.refit.selected,'chisel');
  storage.set(key,checkpoints.loss20);game=await launch(w,h);const lost=game.value();assert.equal(lost.active.phase,'lost');game.tap('调整配装');assert.ok(game.labels().includes('快捷配装'));game.tap('装备穿盾拆车');const rawLoss=storage.get(key);fail=true;game.tap('换装后重守');assert.ok(game.labels().includes('重试保存'));assert.equal(storage.get(key),rawLoss);fail=false;game.tap('重试保存');assert.equal(game.value().active.seed,lost.active.seed);assert.equal(game.value().active.wave,0);assert.deepEqual(game.value().rockets,lost.rockets);
  const rematches=[];
  for(const name of['won15','won20']){
   storage.set(key,checkpoints[name]);game=await launch(w,h);const before=game.value(),record=copy(before.active.finishedBattle);assert.ok(record);assert.equal(before.active.phase,'won');game.tap(name==='won20'?'换装重守':'查看永久城防');game.tap('快捷配装');assert.ok(game.labels().some(t=>t.includes(C.items[record.loadout.item].name)));game.tap('装备穿盾拆车');game.tap('返回工坊');game.tap('返回');const raw=storage.get(key);fail=true;game.tap('重守本关');assert.ok(game.labels().includes('重试保存'));assert.equal(storage.get(key),raw);fail=false;game.tap('重试保存');game.handlers.Hide();game=await launch(w,h);const p=game.value();assert.equal(p.active.seed,before.active.seed);assert.deepEqual(p.active.pattern??null,before.active.pattern??null);assert.deepEqual(p.active.previousBattle,record);assert.equal(p.active.loadout.item,'breaker');assert.equal(p.active.previousBattle.loadout.item,record.loadout.item);assert.equal(p.arsenal.rng,before.arsenal.rng);assert.equal(p.active.wave,0);game.tap('迎击第1波');for(let n=0;n<20;n++)game.step();game.tap('暂停');assert.equal(game.errors.length,0);rematches.push({level:before.active.level+1,sameSeed:true,previousGear:record.loadout.item,gear:'breaker',atomic:true});
  }
  rows.push({width:w,patterns,refitFacts:true,final20v2:true,chiselV3:true,directTarget:true,directLoss:true,rematches});
 }
 const out=new URL('../evidence/citadel-replay-variety-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('native-touch.json',out),JSON.stringify({method:'Actual generated wx bundle568/667; naturally earned post-clear pattern previews, cold exact pattern, context refit cards, actual15/20wins free gear -> atomic same-seed rematch and frozen actual result gear. No production user storage, phone or human claim.',rows},null,2)+'\n');console.log('Citadel replay variety native: readable patterns/refits, free same-seed rematch, frozen gear and cold/atomic saves passed.');
}finally{await rm(dir,{recursive:true,force:true});}
