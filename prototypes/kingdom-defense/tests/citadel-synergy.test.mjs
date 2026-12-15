import assert from 'node:assert/strict';
import {api,scene} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {sourceUI} from './helpers/citadel-ui.mjs';

const {C,M,P}=api,{storage,copy,fight}=fieldHarness(api);
const tick=(s,n)=>{for(let i=0;i<n;i++)M.advance(s,.02);};
const reject=(s,change)=>{const bad=copy(s);change(bad);assert.equal(M.valid(bad),false);};
function resume(p,frames=60){
  const s=p.active;
  assert.ok(P.valid(p));
  const back=storage(2,p).reopen().load().active;
  tick(s,frames);tick(back,frames);
  assert.deepEqual(back,s);assert.ok(M.valid(s));
}

const rank=scene('rankPath');
const sparks=rank.active.field.sparks;
assert.ok(sparks.length>0&&sparks.length<=10);
reject(rank.active,s=>s.field.sparks[0].count=5);
reject(rank.active,s=>s.field.sparks=Array(11).fill(sparks[0]));
resume(rank);
assert.ok(!rank.active.field.sparks.some(p=>rank.active.clock-p.at>=.46));

const cap=scene('resonance'),castle=cap.active;
assert.equal(M.wingSchool(castle),'royal');
assert.ok(M.furyReady(castle));
const ordinary=copy(castle);ordinary.field.seized.targeted=false;
assert.ok(!M.furyReady(ordinary));
assert.ok(M.rally(castle)&&!M.rally(castle));
tick(castle,20);
assert.ok(castle.field.link.guard&&M.raging(castle));
reject(castle,s=>s.field.link.kind='shield');
reject(castle,s=>delete s.field.link.guard);
resume(cap,310);
assert.ok(!M.raging(castle)&&!M.furyReady(castle));
assert.equal(castle.events.filter(e=>e.kind==='device-link').length,1);

const delivery=scene('courier'),c=delivery.active,runner=c.enemies.find(e=>e.id===c.field.courier.id);
// Fast couriers can outrun the escort. Check both sides of the range boundary.
const close=copy(c),escort=close.enemies.find(e=>e.id===c.field.courier.escort);
escort.y=runner.y;escort.x=runner.x-130;
assert.ok(!M.courierCover(close,runner));
escort.x++;
assert.ok(M.courierCover(close,runner));
escort.frozen=1;
assert.ok(!M.courierCover(close,runner));
escort.frozen=0;
assert.ok(M.selectLane(close,runner.lane)&&!M.courierCover(close,runner));
const missed=copy(c);
M.damage(missed,missed.enemies.find(e=>e.id===runner.id),1e6);
assert.equal(missed.field.gift,undefined);
assert.ok(M.rally(c)&&!M.courierCover(c,runner));
tick(c,80);
for(let i=0;i<120&&!c.field.blessed;i++)tick(c,1);
assert.equal(c.field.gift,C.courierGift(c.level,c.seed));
assert.ok(c.field.blessed>0&&c.field.blessed<=6);
reject(c,s=>s.field.blessed=7);
reject(c,s=>s.field.gift='invalid');
resume(delivery);

// Use earned replays to exercise all three seeded supply drops, including
// an infantry group entering the circle after the courier has fallen.
const vault=scene('vault');
for(const gift of Object.keys(C.courierGifts)){
  let seed=1;
  while(seed<500&&C.courierGift(4,(seed+(vault.serial+1)*2654435761)>>>0)!==gift)seed++;
  const entry=storage(seed,vault).store.launch(4);
  const mid=fight(entry,seed).workshops[1],s=mid.active;
  assert.ok(M.begin(s,mid));s.phase='wave';
  const lane=s.lanes[0],d=C.entryDistance(M.route(s,lane),150);
  M.spawn(s,{lane,hp:20,d});
  const courier=s.enemies.at(-1);
  s.morale.points=s.morale.cost;
  assert.ok(M.rally(s));M.damage(s,courier,1e6);
  assert.equal(s.field.gift,gift);
  if(gift==='riders')assert.equal(s.field.rider.lane,lane);
  else{
    for(let i=0;i<8;i++)M.spawn(s,{lane,hp:2000,d:d+i});
    const pack=s.enemies.slice(-8);tick(s,1);
    assert.equal(pack.filter(e=>e.blessed).length,6);
    assert.ok(pack.filter(e=>e.blessed).every(e=>gift==='blizzard'?e.frozen>0:e.mark>0));
  }
  resume(storage(seed,mid).store.save(s),25);
}

const storm=scene('twinspark');
assert.ok(M.rally(storm.active));tick(storm.active,45);
assert.ok(storm.active.field.bondAt>0);
assert.equal(M.bond(storm.active).name,'疾雷');
reject(storm.active,s=>s.field.tempo=3);
resume(storm,30);

const prepared=scene('royalPath');
for(const slots of [['ice','bomb'],['dragon','bomb'],['horn','echo'],['sand','ice']]){
  const p=copy(prepared),s=p.active,lane=s.lanes[0],r=M.route(s,lane);
  p.arsenal.vault.slots=slots;
  for(const id of slots)p.arsenal.vault.levels[id]=2;
  s.charms=Object.fromEntries(slots.map(id=>[id,2]));
  assert.equal(M.bond(s),C.bond([...slots].reverse()));
  const d=C.entryDistance(r,155);
  for(let i=0;i<10;i++)M.spawn(s,{lane,hp:2000,d:d+i});
  const group=s.enemies.slice(-10);
  if(slots.includes('sand')){
    s.lives=11;s.losses[lane].infantry+=19;
    M.spawn(s,{lane,hp:50000,d:r.length-45});tick(s,1);
    assert.ok(s.field.tideUntil>s.clock+3);
    tick(s,160);
    M.spawn(s,{lane,hp:2000,d});
    const reinforcement=s.enemies.at(-1);tick(s,1);
    assert.ok(reinforcement.slow>0);
  }else{
    assert.ok(M.rally(s));
    if(slots.includes('horn')){
      tick(s,249);assert.equal(s.field.returned,undefined);
      tick(s,3);assert.ok(s.field.returned);
    }else{
      const target=group.find(e=>e.mark);
      assert.ok(target);
      if(slots.includes('ice'))assert.ok(target.frozen>0);
      M.damage(s,target,1e6);
      if(slots.includes('ice'))assert.ok(group.some(e=>e.frozen===.8));
      else{
        const lit=group.filter(e=>e.secondaryMark);
        assert.equal(lit.length,2);
        M.damage(s,lit[0],1e6);
        assert.equal(group.filter(e=>e.secondaryMark).length,2);
      }
    }
  }
  assert.ok(s.field.bondAt>0);
  resume(p);
}

for(const [id,prefix] of [['evolve','refit:'],['evolutionPick','blueprint:']]){
  const p=scene(id);
  const ui=await sourceUI({siegeGrowth:true,memory:storage(2,p).data});
  const cards=()=>ui.controls().filter(b=>b.id.startsWith(prefix)&&!b.id.endsWith(':stock')).map(b=>b.id);
  const first=cards();assert.equal(first.length,2);
  ui.touch('compare',{dx:90});ui.touch('compare',{cancel:true});
  assert.deepEqual(cards(),first);
  ui.touch('compare');
  const extra=cards().find(k=>!first.includes(k));
  assert.ok(extra);ui.touch(extra);
  const saved=ui.value();
  assert.equal(prefix==='refit:'?saved.active.refit.selected:saved.active.blueprint,extra.split(':')[1]);
  assert.ok(P.valid(saved));
}
console.log('Experience, free card rotation, captured wings, escort and five treasure combinations passed.');
