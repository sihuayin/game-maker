import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
const dir=await mkdtemp(path.join(tmpdir(),'citadel-rewarded-')),key='kingdom-defense-citadel-v1';
try{
  const config=path.join(dir,'ad.json'),output=path.join(dir,'build');
  await writeFile(config,JSON.stringify({enabled:true,rewardedVideoAdUnitId:'adunit-testonly'}));
  const env={...process.env,KINGDOM_CITADEL_AD_CONFIG:config,KINGDOM_WECHAT_OUTPUT:output};
  execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env,stdio:'pipe'});
  const bundle=await readFile(path.join(output,'game.js'),'utf8'),scope=vm.createContext({});
  for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
  const fixture=vm.runInContext(`(()=>{const p=CitadelProgress.empty();p.serial=1;p.active=CitadelModel.create(0,p,'ad-run');p.active.phase='won';p.active.wave=3;p.cleared=[0];p.bestLives={0:30};p.unlocked=1;return p;})()`,scope);
  const memory=new Map([[key,JSON.stringify(fixture)]]);
  let mode='skipped',refuse=false,created=0,loaded=0,shown=0,frames=[],draws=[],time=0;const handlers={},listeners={};
  const ctx=new Proxy({clearRect(){draws=[];},fillText(t,x,y){draws.push({t:String(t),x,y});},measureText:t=>({width:String(t).length*7}),createPattern:()=>({})},{get:(t,k)=>t[k]??(()=>{})});
  const canvas={getContext:()=>ctx},ad={onClose:f=>listeners.close=f,offClose(){},onError:f=>listeners.error=f,offError(){},load(){loaded++;return Promise.resolve();},show(){shown++;queueMicrotask(()=>mode==='unavailable'?listeners.error():listeners.close({isEnded:mode==='completed'}));return Promise.resolve();}};
  const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:667,windowHeight:375,pixelRatio:2,safeArea:{left:0,right:667,top:0,bottom:375}}),getMenuButtonBoundingClientRect:()=>({left:573,right:657,top:4,bottom:32}),getStorageSync:k=>memory.get(k)??'',setStorageSync(k,v){if(refuse)throw new Error('full');memory.set(k,v);},loadSubpackage:({success})=>queueMicrotask(success),createImage(){const i={width:128,height:128};Object.defineProperty(i,'src',{set(){queueMicrotask(()=>i.onload());}});return i;},getLaunchOptionsSync:()=>({query:{}}),createRewardedVideoAd(){created++;return ad;}};
  for(const e of ['TouchStart','TouchEnd','TouchMove','TouchCancel','Hide','Show','WindowResize'])wx['on'+e]=f=>handlers[e]=f;
  const context=vm.createContext({wx,console,queueMicrotask,setTimeout,clearTimeout,requestAnimationFrame:fn=>frames.push(fn)});
  vm.runInContext(bundle,context);await new Promise(r=>setImmediate(r));
  const value=()=>JSON.parse(memory.get(key)),labels=()=>draws.map(d=>d.t),C=vm.runInContext('CitadelConfig',scope);
  const worth=p=>p.materials+['attack','speed'].reduce((sum,k)=>sum+Array.from({length:p[k]},(_,i)=>C.cost(i)).reduce((a,b)=>a+b,0),0)+Array.from({length:p.heads-1},(_,i)=>C.headCost(i+1)).reduce((a,b)=>a+b,0);
  async function tap(label){const b=draws.findLast(d=>d.t===label);assert.ok(b,`visible ${label}`);const e={changedTouches:[{identifier:1,clientX:b.x,clientY:b.y}]};handlers.TouchStart(e);handlers.TouchEnd(e);await new Promise(r=>setImmediate(r));}
  assert.equal(created,0,'no ad object before user requests a bonus');const cash=value().materials,budget=worth(value());
  await tap('看视频 · 额外60工料');assert.equal(value().materials,cash);assert.ok(labels().some(s=>s.includes('未看完')));
  mode='unavailable';await tap('看视频 · 额外60工料');assert.equal(value().materials,cash);assert.ok(labels().some(s=>s.includes('暂不可用')));
  // Reject only the reward write, after the pre-ad checkpoint has succeeded.
  mode='completed';ad.show=()=>{shown++;queueMicrotask(()=>{refuse=true;listeners.close({isEnded:true});});return Promise.resolve();};
  await tap('看视频 · 额外60工料');assert.equal(value().materials,cash);assert.ok(labels().includes('重试保存'));
  refuse=false;await tap('重试保存');assert.equal(worth(value()),budget+60,'reward may automatically fund growth but never lose value');assert.ok(!labels().includes('看视频 · 额外60工料'));
  assert.equal(created,1);assert.equal(loaded,3);assert.equal(shown,3);
  const capped=vm.runInContext(`(()=>{const p=CitadelProgress.empty();p.attack=p.speed=12;p.heads=4;p.serial=2;p.active=CitadelModel.create(0,p,'capped');p.active.phase='won';p.active.wave=3;p.cleared=[0];p.bestLives={0:30};p.unlocked=1;return p;})()`,scope);
  memory.set(key,JSON.stringify(capped));frames=[];draws=[];
  vm.runInContext(bundle,vm.createContext({wx,console,queueMicrotask,setTimeout,clearTimeout,requestAnimationFrame:fn=>frames.push(fn)}));await new Promise(r=>setImmediate(r));
  assert.ok(!labels().includes('看视频 · 额外60工料'),'maxed attributes have no growth-currency ad offer');assert.equal(created,1,'capped results never request an ad');
  // Default build and explicitly disabled config do not create rewarded ads.
  await writeFile(config,JSON.stringify({enabled:false}));execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env,stdio:'pipe'});
  const disabled=await readFile(path.join(output,'game.js'),'utf8');assert.match(disabled,/"adsEnabled":false/);
  await writeFile(config,JSON.stringify({enabled:true}));assert.throws(()=>execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env,stdio:'pipe'}),/Command failed/);
  await writeFile(new URL('../evidence/citadel-rewarded-2026-12-09.json',import.meta.url),JSON.stringify({date:'2026-12-09',method:'generated native bundle, wx rewarded-video mock; synthetic won-screen fixture only for ad-flow assertions; not real ad fill/revenue',checks:['explicit build config required','lazy ad creation only after tap','skip grants nothing','load/show error grants nothing','completed video grants 60 once','failed reward save retries without rewatch','bonus button disappears after grant','invalid enabled config fails build','disabled config ships no ad']},null,2)+'\n');
  console.log('Citadel rewarded flow: opt-in build, cancellation/error, completion, duplicate prevention and disk-error retry passed.');
}finally{await rm(dir,{recursive:true,force:true});}
