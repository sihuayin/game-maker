import assert from 'node:assert/strict';
import {A,Campaign,Challenges,Rewards,T,play,E,F} from './helpers/army-simulation.mjs';

const tick=(s,n)=>{for(let i=0;i<n;i++)A.tick(s);};
const profile=Campaign.read(null);
assert.equal(Campaign.stages.length,20);
assert.deepEqual(Campaign.read('broken'),profile);
assert.deepEqual(Campaign.read('{"stars":[2,8,1],"collection":["shield","fake","shield"]}'),
  {...profile,stars:[2],collection:['shield']});
assert.equal(Campaign.award(profile,{scene:'campaign',level:4,mode:'won'}),undefined);
assert.equal(Campaign.award(profile,{scene:'full',level:1,mode:'won'}),undefined);
assert.equal(Campaign.award(profile,{scene:'campaign',level:1,mode:'lost'}),undefined);
{
  const progress={...Campaign.read(null),stars:Array(6).fill(1),scrap:3};
  const battle={scene:'campaign',level:7,mode:'lost',wave:2};
  assert.equal(Campaign.settleLoss(progress,battle),false);
  battle.wave=3;
  assert.ok(Campaign.settleLoss(progress,battle));
  assert.equal(progress.scrap,4);
  assert.equal(progress.stars.length,6);
  assert.equal(Campaign.settleLoss(progress,{...battle}),false);
  assert.deepEqual(Campaign.read(JSON.stringify(progress)),progress);
  assert.equal(A.start('campaign',1,7,6,progress).workshop,1);
}

for(const kind of ['elite','daily','endless']){
  assert.equal(Challenges.start(profile,kind),undefined);
}

// A staging formation is visible, but still outside castle range.
const march=A.start('campaign',264527,3);
march.mode='play';
let formed=false;
while(march.mode==='play'&&!march.breaks&&march.clock<45){
  A.tick(march);
  const forming=march.units.filter(u=>march.clock<u.leave);
  if(forming.length){
    formed=true;
    assert.ok(!forming.some(A.canHit));
  }
}
assert.ok(formed&&march.breaks&&march.routed);
assert.equal(march.routed,march.fugitives.length);
assert.ok(!march.units.some(u=>march.fugitives.some(f=>f.id===u.id)));
const kills=march.kills;
march.units=[];march.queue=[];march.incoming=[];march.shots=[];
tick(march,20);
assert.equal(march.mode,'play');
tick(march,20);
assert.equal(march.mode,'choose');
assert.equal(march.kills,kills);

for(const [level,hp,id,after,craft] of [[5,20,'frost',20,0],[6,22,'frost',30,0],[7,21,'storm',21,.08],[7,23,'storm',23,0]]){
  const run=A.start('campaign',1,level);
  run.mode='choose';run.lives=hp;
  A.choose(run,id);
  assert.equal(run.lives,after);
  assert.equal(run.craft||0,craft);
}

const flank=A.start('flank',1);
const flag=flank.units.find(u=>u.flag);
assert.ok(flank.units.some(u=>u.inspired));
assert.ok(flank.units.some(u=>u.guarded));
flank.mode='play';A.order(flank,flag);tick(flank,45);
assert.equal(flank.banners,1);
assert.equal(flank.calls,0);
assert.equal(flank.ward,3);
assert.ok(flank.units.some(u=>u.stun>flank.clock));
assert.equal(flank.finds.length,1);
assert.ok(['storm','mark','rocket','flame','guard'].includes(flank.finds[0]));
const missed=A.start('flank',1);missed.mode='play';tick(missed,200);
assert.ok(missed.calls>=1);

const ship=A.start('boss',10);
ship.mode='play';
const boss=ship.units.find(e=>e.kind==='boss');
A.order(ship,boss,'cannon');A.rally(ship);
for(let i=0;i<250&&boss.parts[1].hp>0;i++)A.tick(ship);
assert.equal(boss.parts[1].hp,0);
assert.ok(boss.parts[0].hp>0);
A.order(ship,boss,'horn');
for(let i=0;i<250&&!boss.final;i++)A.tick(ship);
assert.ok(boss.final&&boss.rush>0);
A.order(ship,boss);
for(let i=0;i<1000&&!ship.victoryAt;i++)A.tick(ship);
assert.ok(ship.victoryAt&&ship.retreat>0);
tick(ship,110);assert.equal(ship.mode,'won');

// Let the crown expire after both towers fall. Automatic attacks must
// not break it on behalf of the player.
const dark=A.start('boss',1);
dark.mode='play';
const king=dark.units.find(e=>e.cart);
king.chief=20;king.parts[1].hp=0;king.parts[0].hp=1;
A.order(dark,king);
tick(dark,300);
assert.ok(dark.eclipse&&!dark.sealBroken);
assert.equal(dark.lives,6);

const empty=A.start('boss',2);
const hull=empty.units.find(u=>u.cart);
empty.mode='play';empty.units=[hull];hull.parts[1].hp=0;hull.loads=0;hull.hp=hull.max*.36;
tick(empty,75);
assert.ok(hull.final);assert.equal(empty.broken,0);

const full=play({scene:'full',style:'frost',bonus:'pierce',policy:'banner',seed:264527});
assert.equal(full.s.mode,'won');
assert.equal(full.s.heads.length,4);
assert.equal(full.times.length,6);
assert.ok(full.times[5]>65&&full.times[5]<95);
assert.deepEqual(play({scene:'full',style:'frost',bonus:'pierce',policy:'banner',seed:264527}).s.finds,full.s.finds);
assert.equal(Campaign.award(profile,full.s),undefined);

for(let level=1;level<=20;level++){
  const {s}=play({profile,level,style:'frost',bonus:'pierce',policy:'adaptive',seed:264527});
  assert.equal(s.fort,Campaign.tier(profile.stars.length));
  assert.deepEqual(s.mods,[E.offer(s,1)[1],E.offer(s,2)[1]]);
  if(level===19){
    // The same upgrades and encounter, with the flag targeted before the heavy cart.
    const fixed=play({profile,level,style:'frost',bonus:'pierce',policy:'banner',seed:264527}).s;
    assert.ok(s.lives>fixed.lives,'countering the siege saves the gate');
  }
  assert.equal(s.mode,'won','reachable level '+level);
  assert.equal(s.wave,3);assert.ok(s.clock<125);
  if(level%5===0)assert.equal(s.chief,level);
  if(level===20)assert.ok(s.sealBroken&&!s.eclipse);
  assert.ok(s.escaped&&!s.treasure,'untargeted treasure escapes');
  assert.equal(s.form,'royal');
  assert.ok(s.awakenings>=2&&s.awakenings<=3);
  assert.ok(Object.keys(s.installed).length);
  assert.equal(play({profile,level,policy:'idle',bonus:'pierce',seed:264527}).s.mode,'lost','idle level '+level);
  assert.ok(Campaign.award(profile,s));
  const saved=JSON.stringify(profile);
  Campaign.award(profile,s);
  assert.equal(JSON.stringify(profile),saved,'duplicate settlement');

  assert.equal(profile.stars.length,level);
  const previous=profile.stars[level-1];
  Campaign.award(profile,{...s,lives:1,rewarded:undefined,drop:null});
  assert.equal(profile.scrap,JSON.parse(saved).scrap);
  assert.equal(profile.stars[level-1],previous);
  assert.deepEqual(Campaign.read(JSON.stringify(profile)),profile);
}
assert.equal(Campaign.tier(profile.stars.length),7);
assert.ok(profile.cheers.length);
const unlocked=Campaign.read(JSON.stringify(profile));
const malformed=Campaign.read(JSON.stringify({...profile,records:{best:-1,score:'bad',elite:[-1,8,2]}}));
assert.equal(malformed.records.best,0);
assert.equal(malformed.records.score,0);
assert.deepEqual(malformed.records.elite.slice(0,3),[0,3,2]);
assert.equal(Challenges.start(profile,'elite',21),undefined);
const options={profile:unlocked,seed:264527,style:'frost',bonus:'pierce',policy:'adaptive'};
const elite=play({...options,level:1,challenge:'elite'}).s;
assert.equal(elite.mode,'won');
assert.equal(Campaign.award(unlocked,elite),undefined);
assert.equal(Rewards.offer(elite),undefined);
assert.ok(Challenges.record(unlocked,elite));
assert.equal(Challenges.record(unlocked,elite),false);
assert.ok(Challenges.record(unlocked,{...elite,stars:undefined,lives:1}));
assert.equal(unlocked.records.elite[0],elite.stars);
assert.equal(unlocked.scrap,profile.scrap+2);
const day=20261215;
assert.equal(Challenges.dayKey(new Date(2026,11,15)),day);
assert.deepEqual(Challenges.start(unlocked,'daily',1,3,day),Challenges.start(unlocked,'daily',12,9,day));
const daily=play({...options,challenge:'daily',day}).s;
assert.equal(daily.mode,'won');
assert.ok(Challenges.record(unlocked,daily));
const score=unlocked.records.score;
assert.ok(score>0);
Challenges.record(unlocked,{...daily,stars:undefined,lives:1,challenge:{...daily.challenge}});
assert.equal(unlocked.records.score,score);
assert.equal(unlocked.records.day,day);
Challenges.record(unlocked,{...daily,stars:undefined,lives:10,challenge:{...daily.challenge,day:day+1}});
const nextDayScore=unlocked.records.score;
const late={...daily,stars:undefined,lives:30,challenge:{...daily.challenge}};
assert.ok(Challenges.record(unlocked,late));
assert.ok(late.challenge.score>nextDayScore);
assert.equal(unlocked.records.day,day+1);
assert.equal(unlocked.records.score,nextDayScore);
assert.deepEqual(Campaign.read(JSON.stringify(unlocked)).records,unlocked.records);
const endless=play({...options,challenge:'endless',limit:700}).s;
assert.ok(endless.challenge.waves>=3&&endless.challenge.cycle>0);
assert.equal(Rewards.offer(endless),undefined);
assert.ok(Challenges.record(unlocked,endless));
assert.equal(unlocked.records.best,endless.challenge.waves);
assert.equal(Challenges.record(unlocked,endless),false);
assert.deepEqual(unlocked,{...profile,records:unlocked.records,scrap:profile.scrap+2});
assert.deepEqual(Campaign.read(JSON.stringify(unlocked)),unlocked);

// Escapes and failed runs never consume a guaranteed missing legend.
const due={...profile,legends:['curse','eye','heart','decree'],pity:T.guarantee-1};
assert.equal(T.draw(1,1,due).due,false);
const hunted={...options,profile:due,level:2};
const skipped=play(hunted).s;
assert.ok(skipped.escaped&&skipped.event.due);
Campaign.award(due,skipped);
assert.equal(due.pity,T.guarantee-1);
const found=play({...hunted,policy:'hunter'}).s;
assert.equal(found.legend,'soul');
Campaign.award(due,{...found,mode:'lost'});
assert.equal(due.pity,T.guarantee-1);
assert.ok(Campaign.award(due,found));
assert.equal(due.pity,0);
assert.ok(due.legends.includes('soul'));
const later={...found,event:T.draw(1,1)};
assert.equal(T.collect(later)[0],T.events[0][1]);
assert.equal(later.legend,'soul');
for(const [i,n] of [3,6,9,12,15,18,20].entries()){
  assert.equal(Campaign.tier(n-1),i);
  assert.equal(Campaign.tier(n),i+1);
}
const fresh=A.start('campaign',1,1);
assert.equal(fresh.heads.length,1);
assert.equal(fresh.artillery,false);
assert.equal(fresh.wings,false);
for(const level of [5,20]){
  const {s}=play({profile,level,seed:1,style:'frost',bonus:'pierce',policy:'adaptive'});
  assert.equal(s.mode,'won');
  Campaign.award(profile,s);
  assert.ok(s.completed);
}
assert.equal(profile.challenges.length,20);
const veteran=play({profile,level:1,policy:'idle',seed:264527,style:'frost',bonus:'pierce'}).s;
assert.equal(veteran.mode,'won','legendary keep can overpower the tutorial on replay');
assert.equal(profile.gear.length,12);
assert.equal(profile.relics.length,6);
assert.equal(Campaign.count(profile),27);
// Capture actual rare encounters, then clear the wave without an ad.
// All 11 discoveries have a gameplay path, including the final crown.
for(const [kind,seed] of [264,10,1282,1035,774].entries()){
  const {s}=play({level:2,policy:'hunter',seed,style:'storm',bonus:'blast'});
  assert.equal(s.mode,'won');
  assert.equal(s.event.kind,kind);
  assert.equal(s.surge,kind);
  assert.equal(s.event.grade,3);
  assert.equal(s.legend,T.events[kind][3]);
  assert.ok(s.treasure&&!s.escaped);
  assert.deepEqual(s.event,T.draw(seed,2));
  Campaign.award(profile,s);
}
const ice=play({level:1,style:'frost',bonus:'blast',policy:'hunter',seed:1}).s;
assert.ok(ice.pairs.includes('shards'));
const initial=profile.scrap;
Campaign.award(profile,ice);
assert.ok(profile.scrap>=initial+2);
assert.equal(profile.legends.length,5);
assert.equal(profile.pairs.length,6);
assert.equal(Campaign.catalog(profile),'38/38');
assert.equal(F.complete(profile).length,6);
const bonusSave={...profile,scrap:0};
assert.equal(Rewards.chest(ice,bonusSave).label,'工料 ×2');
assert.ok(await Rewards.watch(ice,bonusSave,async()=>'completed'));
assert.equal(bonusSave.scrap,2);
assert.equal(await Rewards.watch(ice,bonusSave,async()=>'completed'),false);
assert.equal(bonusSave.scrap,2);
const invalid=Campaign.read('{"stars":[1],"legends":["eye","eye","fake"],"pairs":["chain","chain",4]}');
assert.deepEqual(invalid.legends,['eye']);
assert.deepEqual(invalid.pairs,['chain']);
assert.deepEqual(Campaign.read(JSON.stringify(profile)),profile);
const replay=A.start('campaign',1,1,20,profile);
assert.equal(replay.heads.length,3);
assert.ok(replay.artillery&&replay.wings&&replay.crown);
assert.equal(replay.charge,100);
assert.equal(replay.workshop,Math.min(8,Math.floor(profile.scrap/Campaign.scrapCost)));
assert.equal(A.start('campaign',1,1,20,{...profile,scrap:999}).workshop,8);
assert.equal(new Set(['storm','frost'].flatMap(style=>['pierce','blast'].map(b=>A.form(style,b)))).size,4);
assert.deepEqual(Campaign.draw(6,123),[null,null,null,null]);
for(const seed of [0,4,8,12]){
  const battle=A.start('campaign',seed,20,20,profile);
  const tactic=battle.tactics[2];
  assert.notEqual(tactic,battle.tactics[3]);
  battle.mode='choose';A.choose(battle,'storm');
  tick(battle,280);
  const flag=battle.units.find(e=>e.flag);
  const cart=battle.units.find(e=>e.cart&&e.y===114);
  assert.ok(flag&&A.canHit(flag)&&A.canHit(cart),tactic+' simultaneous threats');
  if(tactic==='banner')assert.ok(flag.signal<cart.spawn);
  if(tactic==='siege')assert.ok(cart.prepared&&cart.throw<flag.signal);
  if(tactic==='flank')assert.ok(battle.units.some(e=>e.flank&&e.elite));
}
const awake=A.start('boss',1);
awake.mode='play';
A.rally(awake);
assert.equal(awake.rally-awake.clock,5);
for(let i=0;i<5;i++){awake.charge=100;awake.rally=0;A.rally(awake);}
assert.equal(awake.awakenings,3);
assert.equal(Rewards.offer(awake),undefined);

// Each placement is optional. Interruptions or a double tap cannot grant loot.
const watch=async()=>'completed';
const run=A.start('campaign',3,1);
run.mode='choose';
const free=E.offer(run);
assert.equal(Rewards.offer(run),'refresh');
assert.equal(await Rewards.watch(run,profile),false);
assert.equal(await Rewards.watch(run,profile,async()=>'skipped'),false);
assert.equal(await Rewards.watch(run,profile,async()=>{throw Error('unavailable');}),false);
assert.equal(run.refreshed,undefined);
assert.deepEqual(await Promise.all([Rewards.watch(run,profile,watch),Rewards.watch(run,profile,watch)]),[true,false]);
assert.equal(new Set([...free,...E.offer(run)]).size,4);
A.choose(run,'frost');
assert.deepEqual(run.bag,['horn']);
assert.equal(Rewards.offer({...run,mode:'lost'}),undefined);
A.choose(Object.assign(run,{mode:'choose'}),'pierce');
const before=JSON.parse(run.checkpoint);
tick(run,30);
run.mode='lost';run.lives=0;run.bag=[];run.seed=123;
assert.equal(Rewards.offer(run),'continue');
assert.equal(await Rewards.watch(run,profile,watch),true);
assert.equal(run.mode,'ready');
for(const k of ['seed','units','lives','bag','queue','event','pairs','style','wave','xp','clock'])assert.deepEqual(run[k],before[k]);
run.mode='lost';
assert.equal(Rewards.offer(run),undefined);
assert.equal(A.continueWave(run),false);
const chest=play({level:1,policy:'banner',seed:264527}).s;
Campaign.award(profile,chest);
const chestSave={...profile,scrap:0};
assert.equal(Rewards.chest(chest,chestSave).label,'工料 ×1');
assert.equal(Rewards.offer(chest,{...chestSave,scrap:32}),undefined);
assert.equal(Rewards.offer(chest,chestSave),'chest');
assert.equal(await Rewards.watch(chest,chestSave,watch),true);
assert.equal(await Rewards.watch(chest,chestSave,watch),false);
assert.equal(chestSave.scrap,1);
for(const level of [11,13]){
  const battle=A.start('campaign',264527,level);
  for(const card of ['frost','pierce']){
    battle.mode='choose';
    A.choose(battle,card);
  }
  battle.mode='lost';
  assert.equal(Rewards.offer(battle),'continue','offer uses the final combat phase');
  assert.equal(await Rewards.watch(battle,profile,watch),true);
  assert.equal(battle.wave,3);
  assert.equal(Rewards.offer({...battle,mode:'lost'}),undefined);
}
console.log('Army campaign passed: 20 stages, four chiefs, 38 discoveries, tactics, forms, morale, growth, three challenge modes, replays and reward isolation.');
