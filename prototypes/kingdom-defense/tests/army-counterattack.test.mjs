import assert from 'node:assert/strict';
import {A,Campaign,Challenges,K,Rewards,R,U,play} from './helpers/army-simulation.mjs';

const noop=()=>{};
const saved=n=>Campaign.read(JSON.stringify({stars:Array(n).fill(3)}));
const old=saved(6);
assert.deepEqual(old.service,{});
assert.deepEqual(old.cores,K.read());
assert.deepEqual([0,2,3,5,6,8,9,14].map(U.grade),[0,0,1,1,2,2,3,3]);
for(const [i] of R.buildings.entries()){
  const ranks=Array.from({length:21},(_,n)=>R.site(i,n).rank);
  assert.deepEqual([...new Set(ranks.filter(Boolean))],[1,2,3]);
  assert.equal(R.site(i,20).next,0);
}

// A horn captures up to three soldiers at once. A surviving fighter keeps
// its health, while fallen soldiers and spectral recruits never return.
const army=A.start('campaign',1,7,6,old);
army.orders=1;army.core='horn';
for(let wave=1;wave<=3;wave++){
  U.muster(army);
  const men=Array.from({length:5},(_,i)=>({id:wave*10+i}));
  army.fugitives.push(...men);
  U.enlist(army,{abandoned:true,id:wave},men);
  assert.equal(army.reserve.length,3);
  assert.equal(army.service.knight,3*wave);
  assert.equal(army.promotions.length,wave);
  army.reserve=[];
}
assert.deepEqual(old.service,{});
army.allies=[{type:'shield',hp:2},{type:'foot',hp:0},{type:'foot',hp:1,ghost:true}];
U.muster(army);
assert.deepEqual(army.camp.map(a=>a.hp),[2]);
army.breaks=1;assert.ok(!U.ready(army));
army.breaks=2;assert.ok(U.ready(army));
U.push(army,noop);U.push(army,noop);
assert.equal(army.counterattacks,1);
assert.equal(army.pushUntil,army.clock+5);
army.units=[{id:999,hp:1,visitor:true,x:163,y:119}];
U.advance(army,noop,noop,assert.fail);
assert.equal(army.allies[0].hp,2);
assert.equal(army.allies[0].target,undefined);
army.clock+=5;
U.advance(army,noop,noop,assert.fail);
assert.equal(army.allies.length,0);
assert.equal(army.camp.length,1);

const first=A.start('campaign',1,7,6,old);
Object.assign(first,{mode:'play',orders:1,breaks:2,charge:100,rank:3});
const foe={hp:80,x:240,y:119,group:123};
first.units=[foe];
first.reserve=[{type:'shield',ready:first.clock+1.1}];
assert.ok(!A.canAwaken(first)&&A.canCounter(first));
A.rally(first);
U.advance(first,noop,noop,assert.fail);
assert.equal(first.allies.length,1,'the first reserve immediately answers the order');
assert.ok(first.allies[0].x>=183,'the first sortie starts at the forward gate');
assert.equal(first.counterattacks,1);
assert.equal(first.openingSortie,true);

const wish=saved(4);
K.select(wish,'horn');
assert.equal(Campaign.read(JSON.stringify(wish)).cores.target,'horn');
const stage5=play({profile:wish,level:5,seed:264527,policy:'adaptive'}).s;
assert.equal(stage5.mode,'won');
Campaign.award(wish,{...stage5,mode:'lost'});
assert.deepEqual(wish.cores.pieces,{});
Campaign.award(wish,stage5);Campaign.award(wish,stage5);
assert.deepEqual(wish.cores.pieces,{horn:1});

// A star-marked treasure grants its advertised core only on a successful capture.
const hunt=saved(6);
K.select(hunt,'egg');
const loot=play({profile:hunt,level:7,seed:4,policy:'hunter'}).s;
assert.ok(loot.cache&&loot.treasure);
const missed=structuredClone(hunt);
Campaign.award(missed,{...loot,treasure:false});
assert.ok(!missed.cores.pieces[loot.cache]);
Campaign.award(hunt,loot);
assert.equal(hunt.cores.pieces[loot.cache],4);
assert.equal(hunt.cores.pieces.egg,1);
assert.equal(hunt.cores.equipped,loot.cache);

assert.equal(K.ids.length,8);
for(const id of K.ids){
  const profile=saved(20);
  K.select(profile,id);
  const level=K.list[id][3];
  const b=A.start('campaign',1,level,20,profile);
  K.bank(profile,{...b,prizes:[],completed:true});
  const loaded=Campaign.read(JSON.stringify(profile));
  assert.equal(loaded.cores.equipped,id);
  assert.equal(loaded.cores.target,'');
  assert.equal(loaded.cores.pieces[id],4);
  assert.equal(A.start('campaign',1,level,20,loaded).core,id);
  const elite=Challenges.start(loaded,'elite',level,1);
  assert.equal(elite.core,Challenges.drills[level]?id:undefined);
  assert.equal(Challenges.start(loaded,'daily',1,1,20261215).core,undefined);
  K.select(loaded,id);assert.equal(loaded.cores.equipped,'');
}
const gear=id=>{
  const profile=saved(20);
  profile.cores=K.read({equipped:id,pieces:{[id]:4}});
  return profile;
};
const replay=core=>play({profile:gear(core),level:7,seed:264527,policy:'hunter'}).s;
assert.equal(replay('egg').drake,3);
assert.ok(replay('thunder').boltHits>=12);
assert.ok(replay('ghost').deployed.foot>0);
assert.equal(replay('gold').event.grade,3);
const frozen={core:'snow',clock:1,ice:3,units:[{hp:1,x:202,y:149},{hp:1,x:350,y:149}]};
K.death(frozen,{x:210,y:150},noop);
assert.ok(frozen.units[0].stun>1&&!frozen.units[1].stun);
for(const core of ['sand','phoenix']){
  const s={core,clock:10,lives:core==='sand'?10:0,ice:0};
  K.danger(s,noop);
  assert.ok(s.spent);
  if(core==='sand')assert.equal(s.ice,14);
  else assert.equal(s.lives,6);
  s.lives=0;s.clock=20;
  K.danger(s,assert.fail);assert.equal(s.lives,0);
}
const retry=replay('ghost'),snapshot=JSON.parse(retry.checkpoint);
retry.mode='lost';retry.service.foot=99;
assert.ok(await Rewards.watch(retry,gear('ghost'),async()=>'completed'));
assert.deepEqual(retry.service,snapshot.service);
assert.equal(retry.core,'ghost');
assert.equal(retry.cache,snapshot.cache);
retry.mode='lost';assert.ok(!Rewards.offer(retry));

const opening=play({level:1,policy:'adaptive',seed:264527});
assert.match(opening.log[0],/^[0-5]ram$/);
assert.ok(opening.times[1]<15);
for(let seed=1;seed<=24;seed++){
  const {s,rallies}=play({level:1,policy:'skills',seed});
  assert.equal(s.orders,0);
  assert.ok(rallies>0);
  assert.equal(s.mode,'lost');
}

// Compare contacts with actual sorties. A survivor can deploy more than once.
const profile=Campaign.read(null),stats={};
let runs=0,pushes=0;
for(let level=1;level<=20;level++){
  for(const seed of level<7?[264527]:[1,2,3,8,12,19,264527]){
    const {s,phases}=play({profile,level,style:'frost',bonus:'pierce',policy:'adaptive',seed});
    if(level>=7){
      runs++;pushes+=s.counterattacks;
      for(const k in s.deployed){
        const row=stats[k]??={sorties:0,contacts:0};
        row.sorties+=s.deployed[k];row.contacts+=s.contacts[k]||0;
      }
    }
    if(seed===264527){
      if(level===20){
        assert.deepEqual(phases,[1,2,3]);
        assert.ok(s.sealBroken&&s.finalPush);
      }
      assert.ok(Campaign.award(profile,s));
      assert.deepEqual(Campaign.read(JSON.stringify(profile)).service,profile.service);
    }
  }
}
assert.equal(runs,98);
assert.ok(pushes>=runs);
for(const type of ['shield','foot','knight','guard']){
  const {contacts,sorties}=stats[type];
  assert.ok(contacts>sorties*.5&&contacts<=sorties,type);
}
console.log('Counterattacks, promotions, cores and first-stage pacing passed.',{runs,pushes,stats});
