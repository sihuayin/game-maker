import assert from 'node:assert/strict';
import {A,Campaign,Challenges,K,Rewards,U,play} from './helpers/army-simulation.mjs';

const profile=Campaign.read(null);
const build={style:'frost',bonus:'pierce',seed:264527,policy:'adaptive',profile};
const seeds=[1,4,8,12,19,264527,2117298,2117377];
const wins=s=>s.mode==='won';
const withCore=id=>({...profile,cores:K.read({equipped:id,pieces:{[id]:4}})});

for(let level=1;level<=6;level++){
  assert.ok(Campaign.award(profile,play({...build,level}).s));
}

const options={...build,level:7,interval:2.6};
const sum=(runs,key)=>runs.reduce((total,s)=>total+(s[key]||0),0);
const starts=policy=>seeds.map(seed=>play({...options,seed,policy}).s);
const flags=starts('banner'),holds=starts('carFirst'),idle=starts('idle');
assert.ok(flags.every(s=>wins(s)&&s.pairedFirst==='flag'&&s.pairedInfantry===9&&!s.pairedRiders));
assert.ok(holds.every(s=>wins(s)&&s.pairedFirst==='horn'&&!s.pairedInfantry));
assert.ok(holds.filter(s=>s.pairedRiders===10).length>=4,'late flag call changes the flank pressure');
assert.ok(idle.every(s=>s.mode==='lost'));
const fast=play({...options,policy:'banner',interval:.65}).s;
assert.equal(fast.pairedFirst,'flag');
assert.ok(!fast.pairedInfantry&&!fast.pairedRiders,'quick orders can interrupt both deployments');
assert.ok(fast.pairSecured);
const pincerSave=structuredClone(profile);
Campaign.award(pincerSave,fast);
assert.ok(pincerSave.pincerCleared&&fast.prizes.includes('夹攻全断 · 工料 +2'));
const replay=play({...options,profile:pincerSave,policy:'banner',interval:.65}).s;
Campaign.award(pincerSave,replay);
assert.ok(!replay.prizes.includes('夹攻全断 · 工料 +2'));
assert.ok(Campaign.read(JSON.stringify(pincerSave)).pincerCleared);

const respond=(policy,skip)=>seeds.map(seed=>play({...options,seed,policy,decide(s,move,targets){
  if(s.wave!==2)return;
  if(policy==='banner'){
    move.rally=!skip&&targets.filter(e=>e.holdTroop&&e.x<355).length>=5;
    return;
  }
  const riders=targets.filter(e=>e.flagRider&&!e.chargeStopped);
  if(s.bag[0]==='horn')move.supply=!skip&&riders.length>=5;
  if(skip&&move.target?.flagRider)move.target=null;
  const leader=riders.find(e=>e.captain);
  if(!skip&&leader&&riders.length<5){move.target=leader;move.part=undefined;}
}}).s);
const counterFoot=respond('banner',false),skipFoot=respond('banner',true);
const counterRiders=respond('carFirst',false),skipRiders=respond('carFirst',true);
assert.ok(sum(counterFoot,'holdIntercepts')>0);
assert.ok(sum(counterFoot,'holdLeaks')<sum(skipFoot,'holdLeaks'));
assert.ok(sum(counterRiders,'frozenRiders')>0&&sum(counterRiders,'routedRiders')>0);
assert.ok(sum(counterRiders,'riderLeaks')<sum(skipRiders,'riderLeaks'));

const base=play(options).s;
const horn=play({...options,profile:withCore('horn')}).s;
const hammer=play({...options,profile:withCore('thunder')}).s;
assert.ok(horn.joined>base.joined&&horn.counterattacks>base.counterattacks);
assert.ok(hammer.thunderstrikes>0&&hammer.joined<horn.joined);
assert.ok([base,horn,hammer].every(wins));

// The horn can counter even after the wave's awakening has been used.
const order=A.start('campaign',1,7,6,withCore('horn'));
order.mode='play';order.charge=100;order.awakenings=1;order.breaks=2;
order.reserve.push({type:'foot',ready:order.clock+1.1});
assert.ok(!A.canAwaken(order)&&A.canCounter(order));
order.breaks=1;
assert.ok(!A.canCounter(order),'a lone recruit still needs two broken formations');
order.reserve.push({type:'shield',ready:order.clock+1.1});
assert.ok(A.canCounter(order));
A.rally(order);
assert.equal(order.reserve[0].ready,order.clock);
assert.equal(order.counterattacks,1);
assert.equal(order.pushUntil,order.clock+5);

// Changing aim drops the hammer's partial charge, including on one vehicle.
const lock=A.start('campaign',1,7,6,withCore('thunder'));
lock.mode='play';
const [first,second]=lock.units;
A.order(lock,first);lock.boltChain=5;lock.boltTarget=first.id;
A.order(lock,first);assert.equal(lock.boltChain,5);
A.order(lock,second);assert.equal(lock.boltChain,0);

for(let level=7;level<=19;level++){
  assert.ok(Campaign.award(profile,play({...build,level}).s));
}

const final={...build,profile:{...profile,cores:K.read()},level:20,interval:2.6};
const last=seeds.map(seed=>play({...final,seed}));
assert.ok(last.filter(({s})=>wins(s)).length>=6,'terminal encounter is reachable without a core');
assert.ok(last.some(({s})=>s.wingIntercepts>0),'the recruited army can intercept a final wing');
for(const {s,phases} of last.filter(({s})=>wins(s))){
  assert.deepEqual(phases,[1,2,3]);
  assert.ok(s.sealBroken);
}
const siege={...final,seed:387121408};
const destroyCannon=play(siege).s,destroyHold=play({...siege,chiefPart:'horn'}).s;
assert.equal(destroyCannon.tactics[3],'siege');
assert.ok(destroyCannon.lives>destroyHold.lives,'choosing the cannon first saves city defence');

// Wing checks have an actual combat effect, not just a result counter.
const counter=A.start('campaign',1,20,19,final.profile);
counter.finalPush=true;counter.mode='play';counter.clock=1;counter.pushUntil=5;
const fighter={type:'knight',x:291,y:148,until:5,hp:2,next:0,seek:0};
const rider={id:80,x:313,y:148,hp:100,chargeWing:true,charging:true};
counter.units=[rider];counter.allies=[fighter];
U.advance(counter,()=>{},()=>{},()=>{});
assert.equal(counter.wingIntercepts,1);
assert.equal(rider.charging,false);
assert.ok(rider.x>313&&rider.stun>counter.clock);

// An elite shield guard blocks one charge across rests and wave transitions.
const guardRun=A.start('campaign',1,7,6,{...profile,service:{shield:3}});
guardRun.clock=1;guardRun.pushUntil=5;
const eliteGuard={type:'shield',x:284,y:148,until:5,hp:4,next:0,seek:0};
const charger={id:81,x:313,y:148,hp:400,flank:true,flagRider:true,charging:true};
guardRun.units=[charger];guardRun.allies=[eliteGuard];
U.advance(guardRun,()=>{},()=>{},()=>{});
assert.ok(eliteGuard.shieldUsed&&charger.chargeStopped);
assert.equal(guardRun.shieldBlocks,1);
assert.equal(eliteGuard.hp,4);
U.muster(guardRun);
assert.ok(guardRun.camp[0].shieldUsed);
guardRun.clock=2;guardRun.pushUntil=5;
charger.x=165;charger.chargeStopped=false;charger.charging=true;
U.advance(guardRun,()=>{},()=>{},()=>{});
guardRun.clock=3;
U.advance(guardRun,()=>{},()=>{},()=>{});
assert.ok(!charger.chargeStopped);
assert.equal(guardRun.shieldBlocks,1);

assert.ok(Campaign.award(profile,play({...build,level:20}).s));
const eliteResults={};
for(const level of [10,15,20]){
  const target=Challenges.drills[level];
  const p=withCore('horn');
  const battle=play({...build,level,profile:p,challenge:'elite',interval:2.6,seed:level===20?1:264527,
    decide(s,move,targets){
      const chief=targets.find(e=>e.chief===level);
      if(level===15&&chief?.parts.some(part=>part.kind==='horn'&&part.hp>0)){
        move.target=chief;move.part='horn';
      }
    }
  }).s;
  assert.equal(battle.mode,'won');
  assert.ok(target.passed(battle));
  assert.equal(Rewards.offer(battle),undefined);
  const save=Campaign.read(JSON.stringify(p));
  save.cores=K.read({equipped:'horn',pieces:{horn:4,[target.core]:1}});
  assert.ok(Challenges.record(save,{...battle,mode:'lost'})===false);
  assert.equal(save.cores.pieces[target.core],1);
  if(target.required){
    assert.ok(Challenges.record(save,{...battle,core:''}));
    assert.equal(save.cores.pieces[target.core],1);
  }
  assert.ok(Challenges.record(save,battle));
  assert.equal(save.cores.pieces[target.core],3);
  assert.ok(save.records.drillsDone.includes(level));
  assert.ok(Challenges.record(save,{...battle,stars:undefined}));
  assert.equal(save.cores.pieces[target.core],3);
  assert.deepEqual(Campaign.read(JSON.stringify(save)),save);
  eliteResults[level]=battle.lives;
}

console.log('Command passed:',{
  opening:{flagFirstWins:flags.filter(wins).length,holdFirstWins:holds.filter(wins).length,
    riderReinforcements:holds.filter(s=>s.pairedRiders>0).length,idleWins:idle.filter(wins).length},
  responses:{footLeaks:[sum(skipFoot,'holdLeaks'),sum(counterFoot,'holdLeaks')],
    riderLeaks:[sum(skipRiders,'riderLeaks'),sum(counterRiders,'riderLeaks')]},
  eliteResults,
  cores:{baseRecruitment:base.joined,hornRecruitment:horn.joined,hammerStrikes:hammer.thunderstrikes},
  final:{wins:last.filter(({s})=>wins(s)).length,runs:last.length,
    cannonFirstLives:destroyCannon.lives,holdFirstLives:destroyHold.lives}
});
