import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';
import {model} from './helpers/citadel-simulation.mjs';
import {commandController,applyOrder} from './helpers/citadel-command.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x)),key=P.key,checkpoints={},memory=new Map(),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2);let p=store.load();
for(let level=0;level<20;level++){
 p=store.launch(level);let s=p.active;const controller=commandController(M);
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){
   const preset=C.loadouts[level===17?'swarm':'control'];for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot])){p=store.equip(s,slot,preset[slot]).profile;s=p.active;}
   if(C.artilleryCount(p)){p=store.formation(s,'mixed').profile;s=p.active;}
   if(level===18&&s.wave===2)checkpoints.pursuit=JSON.stringify(p);
   M.begin(s,p);
  }
  if(!(level===19&&s.wave===3))applyOrder(M,s,controller(s));const phase=s.phase;M.advance(s,.02);
  if(s.phase!==phase){p=store.save(s);s=p.active;if(level===16&&s.phase==='won')checkpoints.reward17=JSON.stringify(p);if(level===18&&s.phase==='won'){p=store.equip(s,'item','bomb').profile;s=p.active;checkpoints.reward19=JSON.stringify(p);}}
 }
 if(level===19){assert.equal(s.phase,'lost');checkpoints.loss=JSON.stringify(p);}else assert.equal(s.phase,'won',`native earned map${level+1}`);
}
const dir=await mkdtemp(path.join(tmpdir(),'citadel-expedition-finish-native-')),storage=new Map();let fail=false;
try{
 execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_GAME_MODE:'citadel'},stdio:'pipe'});const bundle=await readFile(path.join(dir,'game.js'),'utf8');
 const launch=(w,h)=>launchExpedition(bundle,storage,key,w,h,()=>fail);
 const rows=[];
 for(const [w,h]of [[568,320],[667,375]]){
  const rewards=[];
  for(const [id,name,item,next,match]of [['reward17','殉爆印记Ⅱ','bomb',18,/殉爆Ⅱ.*接力击败[1-9]/],['reward19','寒霜箭囊Ⅱ','frost',20,/寒霜Ⅱ.*敌车冻结/]]){
   storage.set(key,checkpoints[id]);let game=await launch(w,h);assert.ok(game.labels().some(t=>t.includes('永久获得'+name)));assert.ok(game.labels().includes('装备'+name));const raw=storage.get(key);
   fail=true;game.tap('装备'+name);assert.ok(game.labels().includes('重试保存'));assert.equal(storage.get(key),raw);fail=false;game.tap('重试保存');assert.equal(game.value().item,item);assert.equal(game.value().arsenal.ranks[item],2);game.handlers.Hide();game=await launch(w,h);assert.equal(game.value().item,item);game.tap('工坊 · 前往第'+next+'关');if(item==='bomb'){game.tap('工坊');game.tap('军械配装');game.tap('快捷配装');game.tap('装备连爆清群');game.tap('返回工坊');game.tap('返回');}game.tap('迎击第1波');let realised=false;
   for(let i=0;i<3000&&!realised;i++){game.step();if(game.labels().some(t=>match.test(t))){game.tap('暂停');const s=game.value().active;realised=item==='bomb'?s.events.some(e=>e.kind==='relay-burst'&&e.kills>0):s.events.some(e=>e.kind==='unit-frozen'&&e.vehicle);}}
   assert.ok(realised,'actual earned '+name+' feedback '+JSON.stringify({stats:game.value().active.stats,showcase:game.value().active.showcase,labels:game.labels()}));assert.equal(game.errors.length,0);rewards.push({item,rank:2,atomic:true,realised});
  }
  storage.set(key,checkpoints.pursuit);let game=await launch(w,h);game.tap('工坊');game.tap('军械配装');assert.ok(game.labels().some(t=>t.includes('首通奖励')&&t.includes('寒霜箭囊Ⅱ')));game.tap('返回');game.tap('迎击第3波');let cut=false;
  for(let i=0;i<3000&&!cut;i++){game.step();if(game.labels().some(t=>t.includes('断援')&&t.includes('停止出兵'))){game.tap('暂停');cut=game.value().active.stats.hornBreaks>0;break;}if(i===100)game.tap('拆车架');}
  assert.ok(cut,'real convoy horn disabled');
  storage.set(key,checkpoints.loss);game=await launch(w,h);assert.ok(game.labels().includes('城堡失守，兵器成长保留'));const old=game.value(),worth={attack:old.attack,speed:old.speed,heads:old.heads,ammo:old.rockets.ammo,seed:old.active.seed};
  game.tap('调整配装');assert.ok(game.labels().some(t=>t.includes('投石')&&t.includes('免费换装')));game.tap('装备穿盾拆车');game.tap('返回工坊');game.tap('返回');game.tap('重守本关');game.handlers.Hide();game=await launch(w,h);const now=game.value();assert.deepEqual({attack:now.attack,speed:now.speed,heads:now.heads,ammo:now.rockets.ammo,seed:now.active.seed},worth);assert.equal(now.active.wave,1);assert.equal(now.active.phase,'approach');assert.equal(now.item,'breaker');assert.equal(game.errors.length,0);
  rows.push({width:w,rewards,convoy:cut,retry:{freeEquipment:true,sameSeed:true,growthAndAmmo:true}});
 }
 const out=new URL('../evidence/citadel-expedition-finish-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('native-touch.json',out),JSON.stringify({method:'Actual generated wx bundle at568/667, earned17/19 reward equip with failed-save retries and cold resumes, actual relay/freeze, convoy preview/dismantle, real20loss free loadout and same-seed retry. No gifted rank, formal player storage or physical-phone claim.',rows},null,2)+'\n');console.log('Citadel expedition finish native: earned rewards, relay/freeze, convoy and actual loss/free retry passed.');
}finally{await rm(dir,{recursive:true,force:true});}
