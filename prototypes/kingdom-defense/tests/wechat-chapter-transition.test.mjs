import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,mkdir,rm,readdir,symlink,cp,copyFile,writeFile,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const source=fileURLToPath(new URL('../',import.meta.url));
const fixture=await mkdtemp(path.join(tmpdir(),'kingdom-transition-'));
try{
 const project=path.join(fixture,'kingdom-defense'),output=path.join(fixture,'output');
 await mkdir(project);await symlink(path.resolve(source,'../homestead'),path.join(fixture,'homestead'));
 for(const file of await readdir(source))if(file.endsWith('.js'))await symlink(path.join(source,file),path.join(project,file));
 await cp(path.join(source,'wechat'),path.join(project,'wechat'),{recursive:true});
 await mkdir(path.join(project,'citadel'));await copyFile(path.join(source,'citadel/config.js'),path.join(project,'citadel/config.js'));
 await cp(path.join(source,'assets'),path.join(project,'assets'),{recursive:true});
 const config=JSON.parse(await readFile(path.join(source,'config/game.json'),'utf8'));
 for(const [index,theme] of [[5,'fixture-second'],[10,'fixture-third']]){
  config.levels[index].theme=theme;
  await copyFile(path.join(source,'assets/ground-valley.png'),path.join(project,'assets',`ground-${theme}.png`));
 }
 await mkdir(path.join(project,'config'));await writeFile(path.join(project,'config/game.json'),JSON.stringify(config));
 execFileSync(process.execPath,[path.join(project,'wechat/build-classic.mjs')],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:output},stdio:'pipe'});
 let bundle=await readFile(path.join(output,'game.js'),'utf8');
 const marker='\n}\nfunction load(){';assert.ok(bundle.includes(marker));
 bundle=bundle.replace(marker,"\nglobalThis.harness={open:openKingdomLevel,action:performHud,state:()=>({level:game?.i,overlay:overlay?.type,paused:game?.paused})};"+marker);
 const storage=new Map([['kingdom-defense-progress-v1',JSON.stringify({version:3,level:0,unlocked:14,cleared:Array.from({length:14},(_,i)=>i),bestLives:{}})],['kingdom-defense-tutorial-v1','done']]);
 const requests=[],images=[],handlers={},loaded=new Set();
 const ctx=new Proxy({createPattern:()=>({})},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
 const canvas={width:0,height:0,getContext:()=>ctx};
 const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:844,windowHeight:390,pixelRatio:1}),getStorageSync:key=>storage.get(key),setStorageSync:(key,value)=>storage.set(key,value),
  loadSubpackage:options=>{requests.push(options);if(options.name==='battle-assets'||options.name==='chapter-1')queueMicrotask(()=>{loaded.add(options.name);options.success();});},
  createImage:()=>{const image={width:192,height:192};Object.defineProperty(image,'src',{set(value){images.push(value);queueMicrotask(async()=>{const pack=value.split('/')[0];const name=pack==='resources'?'battle-assets':pack;try{assert.ok(loaded.has(name));await access(path.join(output,value));image.onload();}catch{image.onerror();}});}});return image;}};
 for(const name of ['onTouchStart','onTouchMove','onTouchEnd','onTouchCancel','onWindowResize','onHide','onShow','onMemoryWarning'])wx[name]=fn=>handlers[name]=fn;
 const errors=[];const world=vm.createContext({wx,console:{error:error=>errors.push(error.message)},queueMicrotask,requestAnimationFrame(){}});vm.runInContext(bundle,world);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 for(let i=0;i<100&&world.harness?.state().level!==0;i++)await settle();
 assert.equal(world.harness.state().level,0);
 const saved=storage.get('kingdom-defense-progress-v1');
 const second=world.harness.open(5);await settle();
 const failed=requests.find(item=>item.name==='chapter-2');assert.ok(failed,'第二章进入时请求专属包');failed.fail(new Error('offline'));await second;await settle();
 assert.equal(world.harness.state().overlay,'error');assert.deepEqual(errors,['offline']);assert.equal(world.harness.state().level,0);assert.equal(storage.get('kingdom-defense-progress-v1'),saved);
 world.harness.action('load-cancel');assert.equal(world.harness.state().level,0);
 const failureAgain=world.harness.open(5);await settle();const attempts=requests.filter(item=>item.name==='chapter-2');assert.equal(attempts.length,2);attempts[1].fail(new Error('offline'));await failureAgain;
 world.harness.action('load-retry');await settle();const retry=requests.filter(item=>item.name==='chapter-2');assert.equal(retry.length,3,'错误界面重试发起新分包请求');
 handlers.onHide();handlers.onShow();loaded.add('chapter-2');retry[2].success();for(let i=0;i<100&&world.harness.state().level!==5;i++)await settle();
 assert.equal(world.harness.state().level,5);assert.equal(world.harness.state().paused,true,'后台期间加载后暂停');assert.ok(images.includes('chapter-2/assets/ground-fixture-second.png'));
 // Stress an older callback after a newer programmatic transition; this is not a user cancellation gesture.
 const third=world.harness.open(10);await settle();const pending=requests.find(item=>item.name==='chapter-3');assert.ok(pending);
 await world.harness.open(5);loaded.add('chapter-3');pending.success();await third;await settle();
 assert.equal(world.harness.state().level,5,'迟到的第三章回调不覆盖新的选择');
 await world.harness.open(10);assert.equal(world.harness.state().level,10);assert.ok(images.includes('chapter-3/assets/ground-fixture-third.png'));
 assert.equal(requests.filter(item=>item.name==='chapter-3').length,1,'成功分包可复用');
 console.log('真实微信构建：章节失败返回、重试、后台暂停及迟到回调通过');
}finally{await rm(fixture,{recursive:true,force:true});}
