import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const dir=await mkdtemp(path.join(tmpdir(),'kingdom-chapters-'));
try{
 execFileSync(process.execPath,[new URL('wechat/build-classic.mjs',root).pathname],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir}});
 const manifest=JSON.parse(await readFile(path.join(dir,'game.json'),'utf8'));
 assert.deepEqual(manifest.subpackages.map(p=>p.name),['battle-assets','chapter-1','chapter-2','chapter-3']);
 const config=JSON.parse(await readFile(new URL('config/game.json',root),'utf8'));
 const registry=vm.createContext({});
 vm.runInContext(await readFile(new URL('kingdom-assets.js',root),'utf8'),registry);
 const paths=new Map();
 for(const pack of manifest.subpackages){
  for(const file of await readdir(path.join(dir,pack.root,'assets'),{recursive:true}).catch(()=>[])){
   if(!file.endsWith('.png'))continue;
   const name=file.slice(0,-4);
   assert.ok(!paths.has(name),`${name} 不能重复打包`);
   paths.set(name,pack.name);
  }
 }
 for(const name of registry.kingdomSharedAssetNames(config))assert.equal(paths.get(name),'battle-assets',`${name} 是共享资源`);
 for(const name of ['canyon-rock-v1','royal-wall-v1'])assert.equal(paths.get(name),'chapter-3',`${name} 随第三章加载`);
 for(const [index,level] of config.levels.entries())for(const name of [...registry.kingdomSceneAssetNames(level),...registry.kingdomLevelEnemyAssetNames(config,level),...registry.kingdomSpecialistAssets(config,index)]){
  assert.ok(['battle-assets',`chapter-${Math.floor(index/5)+1}`].includes(paths.get(name)),`${name} 必须由共享或对应章节提供`);
 }
 assert.equal(paths.get('royal-keep'),'chapter-1');
 assert.equal(paths.get('ground-valley'),'battle-assets');
 assert.equal(paths.get('fortress-ruin-v1'),'chapter-2','新要塞物件仅随第二章加载');
 for(const [name,pack] of [['ground-fortress','chapter-2'],['ground-canyon','chapter-3'],['ground-wall','chapter-3']])assert.equal(paths.get(name),pack,`${name} 随对应章节加载`);
 for(const [role,pack] of [['siegeunique','chapter-2'],['royalunique','chapter-3']]){
  assert.equal(paths.get(`portrait-${role}`),pack,`${role} 敌情头像随首领关卡章节加载`);
  for(const frame of ['idle',...['walk','attack','hit','death'].flatMap(action=>[1,2,3,4].map(i=>`${action}-${i}`))])
   assert.equal(paths.get(`animation/${role}-${frame}`),pack,`${role} ${frame} 随首领关卡章节加载`);
 }
 // Exercise the actual generated WeChat package loader with synthetic chapter assets.
 const bundle=await readFile(path.join(dir,'game.js'),'utf8');
 const start=bundle.indexOf('const assetPaths=');
 const end=bundle.indexOf('function showLoading(',start);
 assert.ok(start>=0&&end>start);
 const requests=[];
 const platform={window:{}};
 const runtime=vm.createContext({platform,wx:{loadSubpackage:options=>requests.push(options)},Promise,Map,Set,Error});
 vm.runInContext(bundle.slice(start,end)+";globalThis.loadPackage=loadPackage;",runtime);
 const first=runtime.loadPackage('chapter-2'),same=runtime.loadPackage('chapter-2');
 assert.equal(first,same,'同章并发请求共享下载');assert.equal(requests.length,1);assert.equal(requests[0].name,'chapter-2');
 requests[0].fail(new Error('offline'));await assert.rejects(first);await assert.rejects(same);
 const retry=runtime.loadPackage('chapter-2');assert.equal(requests.length,2,'失败后可以重新请求');requests[1].success();await retry;
 await runtime.loadPackage('chapter-2');assert.equal(requests.length,2,'已完成的分包不重复请求');
 const third=runtime.loadPackage('chapter-3');assert.equal(requests[2].name,'chapter-3');requests[2].success();await third;
 assert.equal(platform.window.kingdomAssetPath('royal-keep'),'chapter-1/assets/royal-keep.png');
 await assert.rejects(platform.window.kingdomLoadAssetPackage('missing-asset'));
 console.log('微信资源按共享和章节唯一分包');
}finally{await rm(dir,{recursive:true,force:true});}
