import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';
import {launchExpedition} from './helpers/citadel-expedition-wx.mjs';

const {C,M,P}=api,{storage,fight,copy,key}=fieldHarness(api);
const power=scene('power'),treasure=scene('treasure'),rally=scene('rally');
assert.equal(power.active.haul.held,'gem');
assert.equal(power.active.wave,1);
assert.equal(power.active.refit.selected,null);
assert.equal(treasure.active.field.crate,'relic');
assert.ok(treasure.active.effects.some(f=>f.kind==='treasure'));
assert.equal(C.relics(treasure).count,C.relics(power).count+1);
assert.equal(C.relics(power).pity,2);
assert.equal(C.relics(treasure).pity,0);
assert.equal(C.relics(scene('standards')).rank,2);
const db=storage(2,treasure);
db.store.save(treasure.active);db.store.save(treasure.active);
assert.deepEqual(db.reopen().load().arsenal.treasures,treasure.arsenal.treasures);
const invalid=copy(treasure);invalid.arsenal.treasures.push(invalid.arsenal.treasures[0]);
assert.ok(!P.valid(invalid));
for(const patch of [{pity:3},{held:'timber'},{used:'gem'},{until:999},{found:'timber'}]){
  const s=copy(treasure.active);Object.assign(s.haul,patch);assert.ok(!M.valid(s));
}
const first=storage(2).store.launch(0);
const won=fight(first,2,{autoplay:true});
assert.equal(won.s.haul.found,'timber');
const wood=won.workshops[2],woodDB=storage(2,wood);
assert.equal(wood.active.field.crate,'timber');
assert.equal(woodDB.store.save(wood.active).materials,wood.materials);
const repeat=fight(storage(2,won.p).store.rematch(won.s),2,{autoplay:true});
assert.equal(repeat.s.haul.found,undefined);
assert.deepEqual(repeat.p.arsenal.treasures,won.p.arsenal.treasures);
const classic=P.empty();
assert.equal(M.create(5,classic,'ordinary').refit,undefined);
assert.equal(M.create(6,classic,'ordinary').refit.version,3);
const old=copy(power);
delete old.active.refit;delete old.active.haul;delete old.active.field.crate;
delete old.active.field.combo;delete old.active.stats.bestCombo;delete old.arsenal.treasures;
assert.ok(P.valid(old));
assert.ok(M.begin(old.active,old)&&M.valid(old.active));
for(let i=1;i<=100;i++){
  assert.equal(C.cargoDraw(i,2,2),'relic');
  const cards=C.evolutionOffer(5,i);
  assert.deepEqual(cards.map(id=>C.evolutions[id].family),['crowd','control','siege']);
}

// Force only the seed. All six cards go through the real selection and save.
for(const id of Object.keys(C.evolutions)){
  let seed=1;
  while(!C.evolutionOffer(5,seed).includes(id))seed++;
  const store=storage(2,power).store;
  const p=store.launch(5),s=p.active;
  s.seed=seed;s.refit.offer=C.evolutionOffer(5,seed);
  assert.ok(M.begin(s,p));s.phase='workshop';
  store.save(s);
  const armed=store.chooseRefit(s,id).profile,state=armed.active;
  assert.equal(state.refit.selected,id);
  assert.ok(!store.chooseRefit(state,'stock').ok);
  assert.ok(M.begin(state,armed));state.phase='wave';state.queue=[];
  const lane=state.lanes[0],d=C.entryDistance(M.route(state,lane),155);
  for(let i=0;i<4;i++)M.spawn(state,{lane,d:d+i*8,hp:5000,armor:0});
  const hit=t=>{const before=t.hp;M.damage(state,t,100,{kind:'main',shot:246});return before-t.hp;};
  const [target,other]=state.enemies;
  hit(target);
  if(id==='bind')assert.equal(target.slowFactor,.45);
  if(id==='glacier')assert.equal(other.slow,1.6);
  if(id==='thunder'||id==='ember'){
    assert.equal(state.stats.refitDamage,id==='thunder'?70:135);
    hit(target);assert.equal(state.stats.refitSplashes,1);
  }
  M.makeMachine(state,{lane,d,hp:10000,horn:0,shield:1000});
  const [hull,shield]=state.machines[0].parts;
  assert.equal(hit(shield),id==='breach'?122:100);
  hull.hp=4000;
  assert.equal(hit(hull),id==='finish'?135:100);
  assert.ok(M.valid(state));
}
for(const id of C.pocket){
  const s=copy(first.active);
  while(C.cargoDraw(s.seed,1,0)!==id)s.seed++;
  assert.ok(M.begin(s,first));s.phase='wave';s.queue=[];
  const lane=s.lanes[0],d=C.entryDistance(M.route(s,lane),150);
  M.makeMachine(s,{lane,d,hp:100,horn:0,shield:0});
  M.damage(s,s.machines[0].parts[0],500);
  assert.equal(s.haul.held,id);
  M.spawn(s,{lane,d,hp:20000});
  s.morale.points=0;
  assert.ok(M.useCargo(s)&&!M.useCargo(s));
  assert.equal(M.restore(s).haul.used,id);
  if(id==='gem')assert.equal(s.enemies[0].frozen,1.3);
  if(id==='horn')assert.equal(s.morale.points,Math.ceil(s.morale.cost*.4));
  if(id==='haste'){
    s.cooldown=1;M.advance(s,.02);assert.ok(Math.abs(s.cooldown-.973)<1e-6);
    s.clock=s.haul.until;s.cooldown=1;M.advance(s,.02);assert.ok(Math.abs(s.cooldown-.98)<1e-6);
  }
  for(let i=0;i<30;i++){
    M.spawn(s,{lane,d,hp:1});M.damage(s,s.enemies.at(-1),10);
  }
  assert.deepEqual(s.events.filter(e=>e.kind==='combo').map(e=>e.count),[10,20,30]);
  s.clock+=1.7;M.spawn(s,{lane,d,hp:1});M.damage(s,s.enemies.at(-1),10);
  assert.equal(s.field.combo.count,1);assert.equal(s.stats.bestCombo,30);
}

const dir=await mkdtemp(path.join(tmpdir(),'citadel-cargo-'));
try{
  execFileSync(process.execPath,[new URL('../wechat/build-citadel.mjs',import.meta.url).pathname],{
    env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir,KINGDOM_CITADEL_SIEGE_GROWTH:'1',KINGDOM_CITADEL_AD_CONFIG:''},stdio:'pipe'});
  const bundle=await readFile(path.join(dir,'game.js'),'utf8');
  for(const [width,height] of [[568,320],[667,375]]){
    const memory=storage(2,power).data;memory.set(P.key,'untouched');
    const pickup=await sourceUI({memory:storage(2,treasure).data,siegeGrowth:true,width,height});
    pickup.touch('resume');
    assert.match(pickup.summary(),/第1颗宝石已镶嵌/);
    const ui=await sourceUI({memory,siegeGrowth:true,width,height});
    assert.match(ui.summary(),/战地强化/);
    ui.touch('refit:thunder',{dx:50});assert.equal(ui.value().active.refit.selected,null);
    ui.touch('refit:thunder');ui.touch('begin');
    assert.equal(ui.value().active.refit.selected,'thunder');
    const launch=()=>launchExpedition(bundle,memory,key,width,height);
    memory.set(key,JSON.stringify(power));
    const wx=await launch();
    wx.tap('雷霆弩箭');wx.tap('迎击第2波');
    assert.equal(wx.value().active.refit.selected,'thunder');
    memory.set(key,JSON.stringify(rally));
    const battle=await sourceUI({memory,siegeGrowth:true,width,height});
    battle.touch('resume');
    const a=battle.control('cargo');
    assert.ok(a.w>=44&&a.h>=44);
    for(const b of battle.controls())if(a!==b)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
    battle.touch('cargo',{cancel:true});assert.equal(battle.value().active.haul.held,'gem');
    const ready=await launch();ready.tap('继续战斗');ready.tap('冰霜宝石');ready.handlers.Hide();
    const again=await launch();assert.equal(again.value().active.haul.used,'gem');
    assert.ok(again.value().active.enemies.some(e=>e.frozen>0));
    assert.deepEqual([...wx.errors,...ready.errors,...again.errors],[]);
    assert.equal(memory.get(P.key),'untouched');
  }
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Treasure, pity, one-use items, six evolutions, combos, touch and wx resume passed.');
