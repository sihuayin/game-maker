import assert from 'node:assert/strict';
import {A,C,E,F,Campaign,play} from './helpers/army-simulation.mjs';

const names=new Set(),events=new Set(),mods=new Set();
for(const seed of [1,2,4,7,10,12,17,24,65]){
  const {s}=play({seed,level:4,policy:'hunter'});
  assert.equal(s.mode,'won');
  assert.notEqual(s.incident.wave,s.event.wave);
  assert.ok(s.incident.won);
  events.add(s.incident.kind);
  if(s.blessed){
    names.add(s.miracle);
    const xp=s.xp;
    F.bonus(s,()=>assert.fail('duplicate upgrade'),()=>assert.fail('duplicate drop'));
    assert.equal(s.xp,xp);
    if(s.miracle===0||s.miracle===5)assert.ok(E.rank(s)>7);
  }
  for(const w of [1,2]){
    const offer=E.offer(s,w);
    assert.deepEqual(offer,E.offer({...s,seed:42},w));
    for(const k of offer)mods.add(k);
  }
}
assert.equal(names.size,F.miracles.length);
assert.deepEqual([...events].sort(),[0,1,2,3]);
assert.equal(mods.size,8);

const save=Campaign.read(null);
save.stars=[3,3,3];
const captured=play({level:4,seed:1,policy:'hunter'}).s;
Campaign.award(save,captured);
assert.ok(captured.prizes.includes('金车 · 工料 +2'));
const before=save.scrap;
Campaign.award(save,captured);
assert.equal(save.scrap,before);

const arsenalSave=Campaign.read(JSON.stringify({stars:Array(11).fill(1),gear:[8]}));
const {s:arsenal}=play({profile:arsenalSave,level:12,seed:43,policy:'hunter',decide(s,move,targets){
  move.target=targets.find(e=>e.incident)??move.target;
}});
assert.equal(arsenal.incident.kind,4);
assert.ok(arsenal.incident.won,'there is a playable route to capture the arms convoy');
assert.ok(arsenal.installed[arsenal.incident.mount]>=2);
assert.ok(arsenal.refits.includes(arsenal.incident.mount));
assert.equal(A.socketTier(arsenal,arsenal.incident.mount),3);

// Feed the same recovered parts into all four choices. Only the chosen
// branch can reach the third tier, including after a wave restore.
for(const [style,bonus,route] of [
  ['frost','pierce','steel'],['storm','pierce','thunder'],
  ['frost','blast','conquest'],['storm','blast','dragon']
]){
  const s=A.start('campaign',43,12,11,arsenalSave);
  for(const id of Object.keys(A.mounts))s.installed[id]=4;
  assert.ok(Object.keys(A.mounts).every(id=>A.socketTier(s,id)===2));
  s.mode='choose';A.choose(s,style);
  s.mode='choose';A.choose(s,bonus);
  assert.equal(E.doctrine(s),route);
  assert.deepEqual(Object.keys(A.mounts).filter(id=>A.socketTier(s,id)===3).sort(),E.doctrines[route].parts.slice().sort());
  if(route==='conquest')assert.deepEqual(s.reserve.map(a=>a.type),['shield','knight']);
  if(route==='dragon')assert.equal(s.eggKills,0);
  s.mode='lost';
  assert.ok(A.continueWave(s));
  assert.equal(E.doctrine(s),route);
  if(route==='dragon')assert.equal(s.eggKills,0);
}
const dragonRun=play({profile:arsenalSave,level:12,seed:43,style:'storm',bonus:'blast',policy:'adaptive'}).s;
assert.equal(dragonRun.drake,3);
assert.ok(dragonRun.pet);

function resurrection(destroyed){
  const s=A.start('campaign',43,12,11,arsenalSave);
  const cart=s.units.find(e=>e.necromancer);
  assert.ok(cart&&s.necromancy);
  s.mode='play';s.graves=5;
  cart.x=cart.stop;cart.spawn=.01;
  if(destroyed)cart.parts[0].hp=0;
  A.tick(s);
  return s.units.filter(e=>e.undead).length;
}
assert.equal(resurrection(false),3);
assert.equal(resurrection(true),0);

const initial=A.start('campaign',2,8);
initial.mode='play';
const medic={x:310,y:164,hp:200,role:'healer',pulse:0,uses:0};
const infantry=initial.units[0];infantry.hp=1;
C.update(initial,medic,()=>{});
assert.ok(infantry.hp>1);
const healed=infantry.hp;
C.update(initial,medic,()=>{});
assert.equal(infantry.hp,healed);
const smith={...medic,pulse:0,role:'smith'};
const cart=initial.units.find(e=>e.cart);
cart.x=320;cart.parts[0].hp=1;
C.update(initial,smith,()=>{});assert.ok(cart.parts[0].hp>1);
cart.parts[0].hp=0;smith.pulse=0;
C.update(initial,smith,()=>{});assert.equal(cart.parts[0].hp,0);
const leader={role:'leader',x:310,y:163};
C.update(initial,leader,()=>{});
assert.ok(leader.company);
C.defeat(initial,leader,()=>{});
A.tick(initial);
assert.ok(initial.routed>0&&!initial.units.some(u=>u.group===leader.company));

function chapter(n){
  const s=A.start('campaign',123,n);
  s.mode='choose';A.choose(s,'frost');
  s.mode='choose';A.choose(s,'pierce');
  assert.equal(s.queue.filter(q=>q.vanguard&&q.muster).length,3);
  s.units=[];s.shots=[];
  s.queue=s.queue.filter(q=>q.chief);
  Object.assign(s.queue[0],{x:378,at:0});
  A.tick(s);
  return s;
}
const beast=chapter(10),boss=beast.units.find(e=>e.chief);
assert.ok(boss.windup>0);
beast.charge=100;A.rally(beast);A.tick(beast);
assert.equal(boss.windup,0);
const king=chapter(15);
king.graves=5;king.units[0].spawn=.01;A.tick(king);
assert.equal(king.graves,0);assert.equal(king.units.filter(e=>e.undead).length,5);
king.graves=4;king.units[0].parts[0].hp=0;king.units[0].spawn=.01;A.tick(king);
assert.equal(king.graves,4);

function lastWave(level,seed,style='frost',bonus='pierce',profile=arsenalSave){
  const s=A.start('campaign',seed,level,level-1,profile);
  s.mode='choose';A.choose(s,style);
  s.mode='choose';A.choose(s,bonus);
  return s;
}
const seeds=Array.from({length:512},(_,i)=>i);
const middle=A.start('campaign',43,12,11,arsenalSave);
middle.mode='choose';A.choose(middle,'storm');
const carrier=middle.queue.find(e=>e.coreCarrier)??middle.units.find(e=>e.coreCarrier);
assert.ok(carrier,'a marked engine carries the first mid-battle core');
middle.units=[];
middle.queue=[{...carrier,x:349,at:0}];
A.tick(middle);
const engine=middle.units[0],cargoPart=A.moduleOf(engine);
A.order(middle,engine,cargoPart.kind);
middle.shots.push({e:engine,due:middle.clock,power:1e5,part:cargoPart.kind});
A.tick(middle);
assert.equal(middle.incoming.filter(item=>item.id==='core').length,1);
assert.deepEqual(middle.peakIntercepts,[cargoPart.kind],'the second wave contributes to the final form');

for(const tactic of ['siege','swarm']){
  const seed=seeds.find(seed=>Campaign.draw(14,seed)[3]===tactic);
  const s=lastWave(14,seed);
  const carts=s.queue.filter(e=>e.linked);
  assert.equal(carts.length,2);
  const revival=carts.find(e=>e.necromancer),artillery=carts.find(e=>e.kind==='siege');
  assert.equal(artillery.firstRock<revival.firstLoad,tactic==='siege');
  s.units=[];
  s.queue=carts;
  for(const q of carts)Object.assign(q,{x:346,at:0});
  A.tick(s);
  assert.ok(s.units.every(A.canHit));
  const [hold,rock]=[s.units.find(e=>e.necromancer),s.units.find(e=>e.kind==='siege')];
  assert.ok(A.canHit({...rock,x:rock.stop}),'the artillery stops within the player’s attack range');
  hold.spawn=5;
  s.shots=[{rock:true,from:rock,due:s.clock}];
  A.tick(s);
  assert.equal(hold.spawn,1.5);
  hold.spawn=.01;s.graves=6;
  A.tick(s);
  assert.equal(s.revivedCount,6);
  A.tick(s);
  assert.ok(rock.guarded,'the revived infantry screens the artillery');
  if(tactic==='siege'){
    rock.throw=1;hold.spawn=1;
    A.order(s,rock,'cannon');
    A.tick(s); // Allow the initial focus order to begin.
    rock.throw=1;
    s.shots.push({e:rock,due:s.clock,power:1e5,part:'cannon'});
    A.tick(s);
    assert.ok(s.peakIntercepts.includes('cannon'));
    hold.spawn=1;
    A.order(s,hold,'horn');
    s.shots.push({e:hold,due:s.clock,power:1e5,part:'horn'});
    A.tick(s);
    assert.deepEqual(s.peakIntercepts,['cannon'],'a hold cannot be intercepted after its first release');
    for(let i=0;i<36;i++)A.tick(s);
    assert.ok(!s.units.some(e=>e.revivedBy===hold.id),'dismantling the hold dispels its summoned troops');
  }
}

for(const [style,bonus,id] of [
  ['frost','pierce','steel'],['storm','pierce','thunder'],
  ['frost','blast','conquest'],['storm','blast','dragon']
]){
  const s=lastWave(12,43,style,bonus);
  s.rank=7;s.xp=A.levels[6];
  for(const part of E.doctrines[id].parts)s.installed[part]=3;
  s.pushWins=1;
  if(id==='dragon')s.drake=3;
  const soldier=s.units.find(e=>!e.cart);
  soldier.x=310;
  assert.ok(!E.ascensionReady(s),'parts alone do not award the peak');
  s.peakIntercepts=['horn','cannon'];
  s.preciseIntercept=true;
  A.tick(s);
  assert.equal(s.ascended,id);
  assert.ok(E.ascending(s,id));
  const end=s.ascendUntil;
  A.tick(s);
  assert.equal(s.ascendUntil,end,'the peak triggers once');
  if(id==='steel')assert.equal(s.ward,14);
  if(id==='thunder')assert.ok(s.lightning>0);
  if(id==='conquest')assert.ok(s.reserve.some(a=>a.royal)||s.allies.some(a=>a.royal));
  if(id==='dragon')assert.equal(s.flame,s.ascendUntil);
  const profile=structuredClone(arsenalSave);
  s.mode='won';
  Campaign.award(profile,s);
  assert.deepEqual(profile.doctrines[id],{level:12,peak:true,best:E.records[id][1](s)});
  assert.deepEqual(Campaign.read(JSON.stringify(profile)).doctrines,profile.doctrines);
}

const cargoSeeds={};
for(const seed of seeds){
  const s=lastWave(12,seed);
  const cargo=s.queue.find(e=>e.royalCargo);
  if(cargo&&cargoSeeds[cargo.royalCargo]===undefined)cargoSeeds[cargo.royalCargo]=seed;
  if(Object.keys(cargoSeeds).length===Object.keys(F.cargo).length)break;
}
assert.deepEqual(Object.keys(cargoSeeds).sort(),Object.keys(F.cargo).sort());
for(const [kind,seed] of Object.entries(cargoSeeds)){
  const s=lastWave(12,seed);
  const cargo=s.queue.find(e=>e.royalCargo);
  s.queue=[];s.units=[];
  s.queue.push({...cargo,x:324,at:0,escape:.3});
  A.tick(s);
  const target=s.units.find(e=>e.royalCargo);
  const strike={e:target,power:target.hp,due:s.clock,part:'treasure'};
  s.shots.push({...strike,part:null});
  A.tick(s);
  assert.equal(target.hp,strike.power,'automatic damage does not capture the wagon');
  A.order(s,target);s.shots.push(strike);
  A.tick(s);
  assert.equal(s.cargoWon,kind);
  assert.equal(s.royalSeal,1);
}
const hunt=Campaign.read(JSON.stringify({stars:Array(13).fill(3),cores:{target:'thunder'}}));
const bountyRun=lastWave(14,43,'frost','pierce',hunt);
assert.equal(bountyRun.bounty.id,'thunder');
assert.match(Campaign.bountyProgress(bountyRun).prize,/雷神之锤/);
assert.ok(A.continueWave(Object.assign(bountyRun,{mode:'lost'})));
assert.equal(bountyRun.bounty.id,'thunder');
Object.assign(bountyRun,{mode:'lost',linkedStops:2,earlyHorn:3,earlyCannon:3,blockedCalls:3,joined:3});
assert.equal(Campaign.award(hunt,bountyRun),undefined);
assert.ok(!hunt.bounties.length&&!hunt.crowns.length);
bountyRun.mode='won';
assert.equal(Campaign.award(hunt,bountyRun),3);
assert.ok(hunt.bounties.includes(14)&&hunt.crowns.includes(14));
assert.ok(hunt.cores.pieces.thunder>=1);
assert.equal(A.start('campaign',43,14,14,hunt).bounty,undefined);
assert.deepEqual(Campaign.read(JSON.stringify(hunt)),hunt);

const simple=Campaign.read(JSON.stringify({stars:Array(13).fill(3)}));
const weakWin=lastWave(14,43,'frost','pierce',simple);
Object.assign(weakWin,{mode:'won',lives:30});
assert.equal(Campaign.award(simple,weakWin),2,'full lives alone do not award three stars');
const assaultSeed=seeds.find(seed=>lastWave(14,seed).lastStandAlert);
const assault=lastWave(14,assaultSeed);
assert.equal(assault.queue.filter(q=>q.lastStand).length,1);
assert.ok(!assault.queue.some(q=>q.royalCargo),'two optional events do not compete for attention');
console.log('Evolution passed: modifiers, linked assaults, four peak forms, four royal cargo rewards and collection reload.');
