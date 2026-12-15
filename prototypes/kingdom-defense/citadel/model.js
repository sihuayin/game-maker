'use strict';

// Deterministic battle model. All projectiles, slows and death explosions change
// actual combat state; presentation does not invent hits or cleared enemies.
const CitadelModel = (() => {
  const copy = v => JSON.parse(JSON.stringify(v));
  const live = ['approach','wave','recovery'];
  const stats = () => ({kills:0,runnerKills:0,shieldBreaks:0,hornBreaks:0,reinforcements:0,peakRoads:0,leaks:0,castleHits:0,shots:0,headShots:0,crossfires:0,salvos:0,parts:0,machines:0,vehicleLeaks:0,guardKills:0,slowed:0,marked:0,explosions:0,blastDamage:0,turns:0,damage:0,peakEnemies:0,maxBlastKills:0});
  const makeHeads = (count,angle=-Math.PI) => Array.from({length:count},()=>({angle,aim:angle,lane:null,firedAt:-10}));
  const losses = lanes => Object.fromEntries(lanes.map(lane=>[lane,{infantry:0,vehicle:0,stone:0}]));
  function create(index, profile, runId, seed=1) {
    const level=CitadelConfig.levels[index];
    if (!level) throw new Error('关卡不存在');
    const goal=CitadelConfig.replayGoal(index),replay=goal&&profile.cleared?.includes(index)?{objective:{id:goal.id,limit:goal.limit,advancedLimit:goal.advancedLimit}}:{};
    const field=!!profile.fieldRecords,offer=field?CitadelConfig.evolutionOffer(index,seed):CitadelConfig.refitOffer(index,seed);
    return {version:5,routeVersion:CitadelConfig.routeVersion,level:index,runId,seed:seed>>>0,...replay,...(offer?{refit:{version:field?4:3,offer,selected:null}}:{}),...(profile.rockets?{rockets:copy(profile.rockets)}:{}),home:{...level.home},lanes:[...level.lanes],losses:losses(level.lanes),legacyDamage:0,milestones:{},
      ...(field&&profile.arsenal?.badges?{badges:[...profile.arsenal.badges]}:{}),
      ...(field&&profile.arsenal?.forge?{forge:{...profile.arsenal.forge}}:{}),
      ...(CitadelConfig.dragonKeep(profile)?{dragonKeep:true}:{}),
      ...(field&&profile.arsenal?.crest?{crest:profile.arsenal.crest}:{}),
      ...(profile.fieldRecords&&profile.arsenal?.raised?{standard:profile.arsenal.raised}:{}),
      phase:'workshop',wave:0,lives:30,maxLives:30,clock:0,waveClock:0,transition:0,
      loadout:loadout(profile),heads:makeHeads(profile.heads??1),served:[],volley:null,priority:'auto',focus:'hull',angle:-Math.PI,aim:-Math.PI,cooldown:0,guardCooldown:0,
      enemies:[],machines:[],bullets:[],queue:[],effects:[],blasts:[],shotMarks:[],events:[],
      nextId:1,stats:stats(),pending:null,settlements:[],lastReward:0};
  }
  function battleRecord(s){if(s.finishedBattle)return copy(s.finishedBattle);return {version:1,level:s.level,seed:s.seed,runId:s.runId,result:s.phase,lives:s.lives,loadout:copy(s.loadout),ammo:s.rockets?.ammo??0,seconds:+s.clock.toFixed(2),reinforcements:s.stats.reinforcements,stoneHits:s.stats.castleHits,losses:copy(debrief(s).totals),...(s.refit?.selected?{refit:{version:s.refit.version,id:s.refit.selected}}:{}),...(s.pattern?{pattern:copy(s.pattern)}:{})};}
  function comparison(s,p){
    const prev=['won','lost'].includes(s.phase)?s.finishedBattle:s.previousBattle;if(!prev)return null;
    const next=loadout(p),changed=['attack','speed','heads'].some(k=>next[k]!==prev.loadout[k]),ammo=(s.rockets?.ammo??0)!==prev.ammo;
    return {record:prev,equipment:`${CitadelConfig.weapons[prev.loadout.weapon].name}／${CitadelConfig.cores[prev.loadout.core].name}／${CitadelConfig.itemName(prev.loadout)}${prev.refit&&prev.refit.id!=='stock'?'／'+CitadelConfig.refitSpec(prev.refit.id,prev.refit.version).name:''}`,detail:`上局${prev.result==='won'?'守住':'失守'} · 城防${prev.lives} · 来援${prev.reinforcements} · 投石${prev.stoneHits}次`,conditions:`${changed?'末段之后已成长':'末段战力未变'}${ammo?' · 余弹已变化':' · 延续上局余弹'} · 掉落继续推进`};
  }
  function loadout(p) {const tier=CitadelConfig.itemRank(p);return {attack:p.attack,speed:p.speed,heads:p.heads??1,weapon:p.weapon,core:p.core,item:p.item,...(tier>1?{itemTier:tier}:{}),...(p.battery?{battery:p.battery}:{}),...(CitadelConfig.usesArtillery(p)?{artillery:1,batteryVersion:2}:{})};}
  function equip(s,p) {
    if(s.phase==='workshop')s.routeVersion=CitadelConfig.routeVersion;
    if(s.morale&&!live.includes(s.phase))delete s.morale.guarding;
    if(p.fieldRecords&&p.arsenal?.badges)s.badges=[...p.arsenal.badges];
    if(p.fieldRecords&&p.arsenal?.forge)s.forge={...p.arsenal.forge};
    else delete s.forge;
    if(CitadelConfig.dragonKeep(p))s.dragonKeep=true;
    else delete s.dragonKeep;
    if(p.fieldRecords&&p.arsenal?.crest)s.crest=p.arsenal.crest;
    else delete s.crest;
    if(p.fieldRecords&&p.arsenal?.raised)s.standard=p.arsenal.raised;
    else delete s.standard;
    const next=loadout(p);if(s.loadout?.artillery!==next.artillery&&!live.includes(s.phase))s.bullets=[];
    s.loadout=next;const previous=s.heads??[];
    if(p.rockets)s.rockets=live.includes(s.phase)?copy(p.rockets):CitadelConfig.upgradeRocketStock(p.rockets);
    s.heads=makeHeads(s.loadout.heads,s.angle).map((h,i)=>previous[i]??h);s.volley=null;s.served=[];delete s.cannonReadyAt;
  }
  function log(s,kind,data={}) {s.events.push({at:+s.clock.toFixed(2),kind,...data});if(s.events.length>200)s.events.shift();}
  function fx(s,kind,x,y,extra={}) {s.effects.push({kind,x,y,life:.5,remaining:.5,...extra});}
  function milestone(s,name){s.milestones[name]??=+s.clock.toFixed(2);}
  const fieldFinal=s=>CitadelConfig.fieldFinal(s.level,s.wave,s.field);
  const fieldOrders=s=>fieldFinal(s)||!!s.assault?.fieldPressure||!!s.assault?.expedition;
  const fieldRush=s=>s.level===11&&!!supportWave(s)||s.level===6&&!!s.assault?.fieldPressure||s.level===18&&!!s.assault?.expedition;
  const shieldTrial=s=>s.level===CitadelConfig.shieldSalvage.level&&s.assault?.fieldPressure===2;
  const stoneFlight=s=>!!(s.assault?.siegeVersion||s.assault?.stoneVersion||fieldFinal(s)||s.level===4&&s.assault?.fieldPressure===1);
  const fieldYield=s=>Math.floor(CitadelConfig.fieldBudget(s.level,s.wave)*s.field.damage/s.field.pool+1e-7);
  function fieldProgress(s){
    if(!s.field||s.trial)return null;
    const step=CitadelConfig.nextGrowth(s.loadout,s.field.limit);
    return step?{name:step.kind==='heads'?`弩头 ${step.rank-1}→${step.rank}座`:step.name,points:Math.min(step.cost,s.field.balance),cost:step.cost}:null;
  }
  // Merge nearby gains in time. The animation never grants or delays a reward.
  function pickup(s,t,kind,amount){
    if(amount<=0)return;
    const flight=s.effects.find(f=>f.kind===kind&&f.remaining>.34);
    if(flight)flight.amount+=amount;
    else fx(s,kind,t.x,t.y,{amount,life:.56,remaining:.56});
  }
  // Wave budgets are independent of permanent material claims and paid retries.
  const thresholds=[0,30,85,160,235];
  function trainingLevel(xp){return thresholds.filter(n=>xp>=n).length;}
  function trainingBar({xp,level}){
    return level===5?1:(xp-thresholds[level-1])/(thresholds[level]-thresholds[level-1]);
  }
  // At full rank the second pick changes the wing, leaving the original bow intact.
  const wingSchool=s=>s.training?.evolution&&s.training.level===5&&s.wave===3?
    CitadelConfig.blueprints[s.blueprint]?.school??CitadelConfig.school(s.refit?.selected):CitadelConfig.school(s.refit?.selected);
  function trainingName(s){
    const school=CitadelConfig.schools[wingSchool(s)];
    return ['守城','协同齐射提速','副弩就位',school?school.name+'副弩':'双发副弩',school?school.name+'龙翼':'龙翼展开'][s.training.level-1];
  }
  // Cosmetic only. Merge nearby pickups in the same volley, never delay XP or
  // take a slot from the combat cue budget. The clock freezes on pause.
  function spark(s,t,heavy){
    if(!s.training?.evolution||s.training.level===5)return;
    const drops=s.field.sparks??=[];
    const near=drops.find(p=>s.clock-p.at<.09&&Math.hypot(t.x-p.x,t.y-p.y)<72);
    if(near){near.count=Math.min(4,near.count+1);near.gold||=heavy;return;}
    if(drops.length===10)drops.shift();
    drops.push({x:t.x,y:t.y,at:s.clock,gold:heavy,count:1});
  }
  function train(s){
    const t=s.training,f=s.field;
    if(!t)return;
    if(f.sparks?.length)while(f.sparks.length&&s.clock-f.sparks[0].at>=.46)f.sparks.shift();
    const kills=s.stats.kills-t.start,weight=f.pool?(t.troops?65:100):0;
    const earned=Math.floor((weight?weight*f.damage/f.pool:0)+(100-weight)*Math.min(1,kills/Math.max(1,t.troops)));
    t.xp=Math.min(300,t.base+earned);
    if(t.level===5||t.xp<thresholds[t.level])return;
    t.level=trainingLevel(t.xp);t.at=s.clock;
    if(t.level===5&&rallying(s))sideBow(s,threatLane(s),true);
    fx(s,'battle-rank',s.home.x,s.home.y,{life:.87,remaining:.87,major:true,title:'本局 Lv.'+t.level,detail:trainingName(s)});
    log(s,'battle-rank',{rank:t.level,wave:s.wave});
  }
  // The side bow follows a player order. No extra tap, permanent mount or range.
  // An order spent hauling the gold cart cannot also cover the opposite flank.
  const coordinated=s=>!s.command||s.command.remaining>0&&s.command.lane!==s.field.gold?.lane||
    s.field.brokenAt!==undefined&&rankCount(s)>=3;
  function sideBow(s,lane,burst=false){
    if(!coordinated(s))return;
    const t=s.training;
    if(!t||t.level<3||!burst&&t.next>s.clock)return;
    const near=s.enemies.filter(e=>!e.dead&&withinRange(s,e)).sort((a,b)=>Number(b.lane===lane)-Number(a.lane===lane)||a.length-a.d-(b.length-b.d));
    const target=near[0];if(!target)return;
    lane=target.lane;
    const school=t.level>=4?wingSchool(s):null;
    const x=s.home.x+58,y=s.home.y+8;
    const angle=Math.atan2(target.y-y,target.x-x);
    t.next=s.clock+2;t.angle=angle;
    const count=(t.level<4?1:school==='royal'?3:2)+(t.level===5?2:0);
    for(let i=0;i<count;i++){
      const unit=school==='storm'||t.level===5?near[i]??target:target;
      const sy=y+(i-(count-1)/2)*9;
      projectile(s,Math.atan2(unit.y-sy,unit.x-x),CitadelConfig.power(s.loadout.attack)*.8,
        {kind:'side',x,y:sy,ox:x,oy:sy,lane:unit.lane,target:unit.id,speed:570,side:school||true});
    }
    log(s,'side-bow',{lane,count});
  }
  // Legacy saves only. One pip per wave. Damage is still earned on replay even when materials are capped.
  const rankReady=s=>!!(!s.training&&s.field&&!s.trial&&s.level>=4&&s.field.pool>0&&s.field.damage>=s.field.pool*.25&&
    s.field.promoted===undefined&&(s.battleRank??0)<3);
  function battleRank(s){
    if(!rankReady(s))return;
    const f=s.field;
    f.promoted=s.clock;
    const rank=s.battleRank=(s.battleRank??0)+1;
    const detail=rank===1?'抵挡 1 点漏兵伤害':rank===2?'各路追射 1 箭':'各路追射 2 箭';
    if(rank>1)royalVolley(s,'school',rank-1);
    fx(s,'battle-rank',s.home.x,s.home.y,{life:.87,remaining:.87,major:true,title:'战阶 '+['Ⅰ','Ⅱ','Ⅲ'][rank-1],detail});
    log(s,'battle-rank',{rank,wave:s.wave});
  }
  function creditFieldHit(s,actual,t){
    const f=s.field;if(s.trial||!f||f.damage>=f.pool)return;
    // More damage can improve a failed attempt's payout up to this wave's cap.
    spark(s,t,true);
    const beforePoints=Math.max(f.prior,fieldYield(s));f.damage=Math.min(f.pool,f.damage+actual);
    const gain=Math.max(0,fieldYield(s)-beforePoints);
    f.balance+=gain;
    pickup(s,t,'material-gain',gain);
    spendField(s);
  }
  function spendField(s){
    const f=s.field;
    const {attack,speed,heads}=s.loadout,before={attack,speed,heads},next={...s.loadout};
    let step=CitadelConfig.nextGrowth(next,f.limit);
    if(!step||f.balance<step.cost)return;
    while(step&&f.balance>=step.cost){f.balance-=step.cost;next[step.kind]++;step=CitadelConfig.nextGrowth(next,f.limit);}
    s.loadout=loadout(next);s.heads=makeHeads(next.heads,s.angle).map((h,i)=>s.heads[i]??h);
    s.volley=null;s.served=[];
    const to={attack:next.attack,speed:next.speed,heads:next.heads},reward=CitadelConfig.growthReward({from:before,to},next,true);
    if(reward.major)f.debut=s.clock;
    fx(s,'field-upgrade',s.home.x,s.home.y,{life:1.05,remaining:1.05,from:before,major:reward.major,title:reward.title,detail:reward.lines[0],levels:reward.levels.join(" · ")});
    s.stats.fieldUpgrades=(s.stats.fieldUpgrades??0)+1;
    log(s,'field-upgrade',{from:before,to,title:reward.title});
  }
  // Bank a single full meter between waves. A burst cannot refill itself.
  const rallying=s=>s.phase==='wave'&&s.morale?.until>s.clock+1e-8;
  function cheer(s,amount){
    const meter=s.morale;
    if(!meter||rallying(s)||meter.points>=meter.cost)return;
    meter.points=Math.min(meter.cost,meter.points+amount);
    if(meter.points===meter.cost)log(s,'rally-ready',{wave:s.wave});
  }
  // Earn the final-wave burst across the whole defence. It shares the morale button.
  // Earlier chapters earn one six-second burst from a completed build and
  // a directed capture. Chapter four keeps its existing charge formula.
  const earlyFury=s=>s.level>=4&&s.level<14&&s.training?.evolution&&s.training.level===5&&
    s.field?.seized?.targeted&&!!CitadelConfig.blueprints[s.blueprint];
  function furyCharge(s){
    if(!s.field||s.trial||s.field.fury)return 0;
    if(s.level<14)return earlyFury(s)?CitadelConfig.fury.goal:0;
    return Math.min(CitadelConfig.fury.goal,Math.floor(s.stats.kills/2)+Math.min(30,s.stats.bestCombo??0)+
      s.stats.parts*3+(s.field.seized?20:0));
  }
  const furyReady=s=>s.wave===3&&furyCharge(s)===CitadelConfig.fury.goal;
  const raging=s=>!!s.field?.fury&&s.clock<s.field.fury.at+CitadelConfig.fury.duration&&rallying(s);
  function furyStrike(s){
    const f=s.field.fury;
    if(!raging(s)||f.salvos>=3||s.clock-f.at<.22+2*f.salvos)return;
    const arrows=royalVolley(s,'fury',1);
    if(!arrows)return;
    f.salvos++;
    const lane=threatLane(s),t=targets(s,lane)[0];
    if(!t)return;
    // Extra elemental ammunition uses the encounter seed, never the persistent inventory.
    const frost=((s.seed>>>f.salvos)&1)===1;
    if(frost){
      const unit=t.kind?s.machines.find(m=>m.parts.includes(t)):t;
      unit.frozen=Math.max(unit.frozen??0,.42);
      fx(s,'ice-ring',t.x,t.y,{radius:85});
    }else{
      fx(s,'arc',s.home.x,s.home.y,{tx:t.x,ty:t.y,storm:true});
      damage(s,t,CitadelConfig.power(s.loadout.attack),{kind:'fury'});
    }
    log(s,'fury-strike',{element:frost?'ice':'storm',arrows});
  }
  function canRally(s){
    return s.phase==='wave'&&!!s.morale&&s.morale.points===s.morale.cost&&!rallying(s)&&threats(s).length>0;
  }
  // The extra arrows use ordinary collision and range checks, without
  // spending rockets, resetting reloads or triggering another equipment proc.
  function royalVolley(s,source,arrows,roads=source==='afterglow'?[threatLane(s)]:s.lanes,scale=1){
    let count=0;
    for(const lane of roads){
      const list=targets(s,lane);
      if(!list.length)continue;
      for(let i=0;i<arrows;i++){
        const t=list[i%list.length],angle=Math.atan2(t.y-s.home.y,t.x-s.home.x);
        const offset=(i-(arrows-1)/2)*9;
        const x=s.home.x-Math.sin(angle)*offset,y=s.home.y+Math.cos(angle)*offset;
        projectile(s,Math.atan2(t.y-y,t.x-x),CitadelConfig.power(s.loadout.attack)*(source==='salvo'?2.5:1.25)*scale,
          {kind:'royal',x,y,ox:x,oy:y,lane,target:t.id,speed:570});
        count++;
      }
    }
    if(!count)return;
    fx(s,'royal',s.home.x,s.home.y,{source,life:.86,remaining:.86});
    log(s,'royal-volley',{source,count});
    return count;
  }
  // A new mount fires once on deployment. No ammunition or reload is spent.
  function debut(s){
    if(s.field?.debut===undefined||s.clock-s.field.debut<.16)return;
    if(s.loadout.artillery){
      const crowd=s.enemies.filter(e=>!e.dead&&withinRange(s,e));
      if(!crowd.length)return;
      const spec=CitadelConfig.artillery;
      const density=t=>crowd.reduce((n,e)=>n+Number(Math.hypot(t.x-e.x,t.y-e.y)<=spec.radius),0);
      let target=crowd[0],best=0;
      for(const t of crowd){const n=density(t);if(n>best){target=t;best=n;}}
      const dx=target.x-s.home.x,dy=target.y-s.home.y;
      projectile(s,Math.atan2(dy,dx),CitadelConfig.power(s.loadout.attack)*spec.power,
        {head:0,lane:target.lane,shell:true,shellInfantry:true,speed:spec.speed,splash:spec.splash,radius:spec.radius,flight:Math.max(1,Math.hypot(dx,dy))});
      s.stats.cannonShots=(s.stats.cannonShots??0)+1;
    }else if(!royalVolley(s,'debut',2))return;
    delete s.field.debut;
    log(s,'debut',{form:s.loadout.artillery?'cannon':'bows',wave:s.wave});
  }
  // Resolve after all impacts. A destroyed part cannot take the follow-up.
  function firePursuit(s){
    if(s.field?.pursuit!=='ready')return;
    if(!rallying(s)){delete s.field.pursuit;return;}
    const tier=CitadelConfig.pursuit(s.loadout.attack);
    if(royalVolley(s,'pursuit',tier.arrows,tier.all?s.lanes:[threatLane(s)]))s.field.pursuit='spent';
  }
  const screenCart=s=>s.machines.find(m=>m.screen&&!m.dead&&m.parts.some(p=>p.kind==='shield'&&!p.dead&&withinRange(s,p)));
  const covered=(m,e)=>!!m&&e.elite&&e.lane===m.lane&&Math.abs(e.d-m.d)<170;
  const rankCount=s=>s.enemies.filter(e=>e.elite&&!e.dead&&withinRange(s,e)).length;
  const charm=(s,id)=>s.charms?.[id]?CitadelConfig.charmPower(id,s.charms[id]):0;
  // Bond effects use the two equipped slots frozen at the start of this run.
  const bond=s=>s.training?.evolution&&s.charms?CitadelConfig.bond(Object.keys(s.charms)):undefined;
  function bondPulse(s){
    s.field.bondAt=s.clock;
    log(s,'bond',{name:bond(s).name});
  }
  function charmDeath(s,t){
    if(!t.mark||!s.training?.evolution||!(s.charms.ice&&s.charms.bomb||s.charms.dragon&&s.charms.bomb))return;
    const ice=!!s.charms.ice;
    if(ice?!t.frozen:t.secondaryMark)return;
    let n=0;
    for(const e of s.enemies){
      if(e.dead||e===t||!withinRange(s,e)||Math.hypot(e.x-t.x,e.y-t.y)>85)continue;
      if(ice)e.frozen=Math.max(e.frozen??0,.8);
      else{
        if(e.mark)continue;
        e.mark=4;e.secondaryMark=true;fx(s,'mark',e.x,e.y);
      }
      if(++n===(ice?4:2))break;
    }
    if(n){
      if(ice)fx(s,'ice-ring',t.x,t.y,{radius:85});
      bondPulse(s);
    }
  }
  function bondShots(s){
    if(!s.training?.evolution||!s.charms.gear||!s.charms.storm||!rallying(s))return;
    s.field.tempo=((s.field.tempo??0)+1)%3;
    if(s.field.tempo)return;
    let from=s.home,n=0;
    for(const e of s.enemies){
      if(e.dead||!withinRange(s,e))continue;
      fx(s,'arc',from.x,from.y,{tx:e.x,ty:e.y,storm:true});
      damage(s,e,CitadelConfig.power(s.loadout.attack)*.65,{kind:'school'});
      from=e;if(++n===3)break;
    }
    if(n)bondPulse(s);
  }
  function rallyCharms(s){
    if(!s.charms||s.field.charmAt!==undefined)return;
    const n=charm(s,'horn'),ice=charm(s,'ice'),bomb=charm(s,'bomb'),storm=charm(s,'storm');
    if(!(n||ice||bomb||storm))return;
    s.field.charmAt=s.clock;
    if(n){
      const lane=threatLane(s);
      s.field.patrol=[lane,...s.lanes.filter(l=>l!==lane)].slice(0,n).map(l=>guardUnit(s,l));
    }
    const near=s.enemies.filter(e=>!e.dead&&withinRange(s,e)).sort((a,b)=>homeDistance(s,a)-homeDistance(s,b));
    let from=s.home;
    for(const [i,e] of near.slice(0,Math.max(ice,bomb,storm)).entries()){
      if(i<ice){e.slow=Math.max(e.slow,2);fx(s,'frost',e.x,e.y);}
      if(s.training?.evolution&&i<ice&&i<bomb)e.frozen=Math.max(e.frozen??0,1.8);
      if(i<bomb){e.mark=6;fx(s,'mark',e.x,e.y);}
      if(i<storm){
        fx(s,'arc',from.x,from.y,{tx:e.x,ty:e.y,storm:true});
        damage(s,e,CitadelConfig.power(s.loadout.attack),{kind:'school'});from=e;
      }
    }
    if(s.training?.evolution&&ice&&bomb&&near.length)bondPulse(s);
    log(s,'charm-rally',{wave:s.wave});
  }
  function rally(s){
    if(!canRally(s))return false;
    if(s.field?.escort&&s.level===7){
      for(const e of s.enemies)if(e.elite&&!e.dead&&withinRange(s,e))e.frozen=Math.max(e.frozen??0,1);
    }
    if(s.field?.rankArmor&&rankCount(s)>=3){
      s.field.rankArmor=false;
      s.field.brokenAt=s.clock;
      log(s,'ranks-broken',{count:rankCount(s)});
      fx(s,'ranks-broken',s.home.x,s.home.y,{life:.72,remaining:.72});
    }
    const meter=s.morale,charged=furyReady(s);
    if(charged){
      s.field.fury={at:s.clock,kills:0,cars:0,salvos:0};
      log(s,'fury-start');
    }
    meter.points=0;meter.until=s.clock+(charged?CitadelConfig.fury:CitadelConfig.rally).duration;meter.uses++;
    battleRank(s);
    sideBow(s,threatLane(s));
    meter.streak=0;
    const flag=CitadelConfig.standard(s.standard);
    if(flag?.freeze){
      for(const e of s.enemies)if(!e.dead&&withinRange(s,e))e.frozen=Math.max(e.frozen??0,flag.freeze);
    }
    if(flag?.guard)meter.guarding=true;
    if(s.field&&s.field.crestAt===undefined&&['twins','crown'].includes(s.crest)){
      s.field.crestAt=s.clock;
      if(s.crest==='twins')s.field.crestGuard=guardUnit(s,threatLane(s));
      else royalVolley(s,'citadel',3);
      log(s,'crest-rally',{crest:s.crest});
    }
    s.cooldown=0;
    if(s.loadout.artillery)s.cannonReadyAt=s.clock;
    if(s.haul?.crown===3)royalVolley(s,'crown',2);
    const aid=s.replayEvent??s.aid;
    if(aid&&s.wave===2&&s.field.eventAt===undefined){
      s.field.eventAt=s.clock;
      if(aid==='escort')s.field.eventGuard=guardUnit(s,threatLane(s));
      if(aid==='festival')royalVolley(s,'festival',3);
      if(aid==='winter')for(const e of [...s.enemies,...s.machines]){
        if(e.dead||!(e.parts?e.parts.some(t=>!t.dead&&withinRange(s,t)):withinRange(s,e)))continue;
        e.frozen=Math.max(2,e.frozen??0);
        fx(s,'frost',e.x,e.y);
      }
      if(s.aid)s.aidUsed=true;
      log(s,s.aid?'campaign-aid':'replay-event',{id:aid});
    }
    rallyCharms(s);
    log(s,'rally-start',{wave:s.wave,uses:meter.uses});
    return true;
  }
  function salvage(s,m){
    if(!s.haul||s.field.crate||s.wave>2)return;
    const bag=s.haul;
    if(s.wave===2&&bag.claimed)return;
    const id=(s.wave===1&&bag.cache?.id)||CitadelConfig.cargoDraw(s.seed,s.wave,bag.pity);
    s.field.crate=id;
    if(s.wave===1)bag.held=bag.drop=id;
    else{
      bag.found=id;
      // Transfer part of this wave's settlement into the battle, once.
      if(id==='timber'){s.field.balance+=8;spendField(s);}
    }
    const item=CitadelConfig.cargo[id],title=(item.grade?item.grade+' · ':'')+item.name+' · '+(s.wave===1?'点击使用':item.brief);
    fx(s,'treasure',m.x,m.y,{life:1.35,remaining:1.35,id,title,tx:s.home.x,ty:s.home.y});
    log(s,'salvage',{id,wave:s.wave,machine:m.id});
  }
  // One active item per battle. The reserve can replace the local drop
  // between waves. The unspent item is settled only when the map is won.
  function swapCargo(s){
    const h=s.haul;
    if(s.phase!=='workshop'||!h?.reserve||!h.drop||!h.held||h.used||h.reserve===h.drop)return false;
    if(h.fromReserve){delete h.fromReserve;h.held=h.drop;}
    else{h.fromReserve=true;h.held=h.reserve;}
    return true;
  }
  function canUseCargo(s){
    const id=s.haul?.held;
    if(!id||s.phase!=='wave')return false;
    if(id==='horn')return !!s.morale&&!rallying(s)&&s.morale.points<s.morale.cost;
    if(id==='gem')return s.enemies.some(e=>!e.dead&&withinRange(s,e));
    return threats(s).length>0;
  }
  function useCargo(s){
    if(!canUseCargo(s))return false;
    const bag=s.haul,id=bag.held;
    delete bag.held;bag.used=id;
    if(id==='haste')bag.until=s.clock+6;
    if(id==='seal')bag.sealUntil=s.clock+5;
    if(id==='salvo')royalVolley(s,'salvo',3);
    if(id==='storm')bag.stormShots=[];
    if(id==='horn')cheer(s,Math.ceil(s.morale.cost*.4));
    if(id==='gem')for(const e of s.enemies)if(!e.dead&&withinRange(s,e))e.frozen=Math.max(e.frozen??0,1.3);
    fx(s,'cargo-use',s.home.x,s.home.y,{life:.8,remaining:.8,id});
    log(s,'cargo-used',{id,wave:s.wave});
    return true;
  }
  function combo(s,t){
    if(!s.haul)return;
    const chain=s.field.combo??={count:0,last:0};
    chain.count=s.clock-chain.last<=1.6?chain.count+1:1;
    chain.last=s.clock;
    s.stats.bestCombo=Math.max(s.stats.bestCombo??0,chain.count);
    const count=chain.count;
    if(![10,20,30,35,50].includes(count))return;
    const rank=s.field.chainRank;
    if(rank===undefined&&count>30)return;
    let title='';
    // One grant per tier per wave, even if the chain resets. The bonus
    // uses its own clock and never replaces a held item or consumes loot RNG.
    if(rank!==undefined&&count>rank&&count!==30){
      s.field.chainRank=count;
      if(count===10){
        const before=s.morale?.points;
        cheer(s,3);
        title=rallying(s)?'齐射中':s.morale?.points>before?'士气 +'+(s.morale.points-before):'士气已满';
      }else if(count===20){
        s.field.frenzy=s.clock+2;
        title='装填提速';
      }else if(count===35)title=fieldGift(s,'chain');
      else if(count===50){
        royalVolley(s,'festival',3);
        s.field.frenzy=s.clock+4;
        title='皇家庆典 · 加速4秒';
      }
      log(s,'chain-reward',{count,wave:s.wave,title});
    }
    s.effects=s.effects.filter(e=>e.kind!=='combo');
    fx(s,'combo',t.x,t.y,{life:1,remaining:1,count:chain.count,title});
    log(s,'combo',{count:chain.count});
  }
  function fieldGift(s,source){
    const roll=(Math.imul(s.seed^0x5a17,31)+s.wave+(source==='rider'?1:0))>>>0;
    const id=['ice','banner','gear'][roll%3],spec=CitadelConfig.spoils[id];
    const gifts=s.field.gifts??={};
    gifts[id]=s.clock+spec.duration;
    log(s,'field-gift',{id,source,wave:s.wave});
    // A rare escort or sigil accompanies the normal gift. It never uses a bag slot.
    const assisted=s.wave<3||source==='rider'||s.morale?.uses||s.stats.commands||s.haul?.used;
    if(assisted&&s.level>=4&&!CitadelConfig.goldConvoys[s.level]&&s.field.rankArmor===undefined&&!s.field.rare&&roll%4<2){
      const knight=roll%4===0;
      const rare=s.field.rare={kind:knight?'knight':'sigil',at:s.clock};
      if(knight){
        const front=s.enemies.filter(e=>!e.dead).sort((a,b)=>(a.length-a.d)-(b.length-b.d))[0];
        rare.guard=guardUnit(s,front?.lane??threatLane(s));
      }
      else rare.left=5;
      log(s,'rare-gift',{id:rare.kind,source});
      fx(s,'rare-gift',s.home.x,s.home.y,{life:1.25,remaining:1.25});
    }
    return spec.name;
  }
  const buff=(s,id)=>s.field?.supply?.id===id&&s.field.supply.until>s.clock||s.field?.gifts?.[id]>s.clock;
  // Reserve room for both guaranteed hull drops. The two bonus slots are
  // shared by rockets and expedition supplies; capped rolls do not consume RNG.
  const bonusFull=s=>!!s.haul&&(s.stats.rocketBoxes??0)+(s.stats.supplies??0)>=2;
  function collectSupply(s,m){
    if(!s.assault?.expedition||s.field.supply||bonusFull(s))return;
    const draw=CitadelConfig.expeditionDrop(s.seed,s.wave);
    if(!draw)return;
    const ceiling=s.continued?12:s.maxLives;
    const id=draw==='repair'&&s.lives>=ceiling?'banner':draw;
    const spec=CitadelConfig.spoils[id],healed=id==='repair'?Math.min(4,ceiling-s.lives):0;
    s.lives+=healed;
    s.field.supply={id,until:s.clock+spec.duration};
    s.stats.supplies=(s.stats.supplies??0)+1;
    if(healed)s.stats.repaired=(s.stats.repaired??0)+healed;
    const title=spec.name+' · '+(healed?'城防＋'+healed:spec.brief);
    fx(s,'supply',m.x,m.y,{life:1.15,remaining:1.15,title,id,tx:s.home.x,ty:s.home.y});
    log(s,'supply-drop',{id,wave:s.wave,healed});
  }
  function tierMoment(s,metric,at,title){
    if(!s.assault?.expedition||s.stats[metric]!==1)return;
    fx(s,'tier-moment',at.x,at.y,{life:1.15,remaining:1.15,metric,title});
    log(s,'tier-moment',{metric,title});
  }
  function rocketDrop(s,m,part){
    const stock=s.rockets;if(!stock||m.rocketRolled||stock.ammo>0||bonusFull(s))return;
    if(stock.version===2&&(stock.rest>0||(s.stats.rocketBoxes??0)>=CitadelConfig.rocketLimit(s.level)))return;
    m.rocketRolled=true;let x=stock.rng;x^=x<<13;x^=x>>>17;x^=x<<5;stock.rng=x>>>0;
    const guaranteed=stock.boxes===0||stock.misses>=CitadelConfig.rocket.pity,won=guaranteed||stock.rng%100<CitadelConfig.rocket.chance;
    log(s,'rocket-roll',{machine:m.id,won,guaranteed});
    if(!won){stock.misses++;return;}
    stock.ammo=CitadelConfig.rocket.rounds;stock.misses=0;stock.boxes++;s.stats.rocketBoxes=(s.stats.rocketBoxes??0)+1;
    if(stock.version===2)stock.rest=CitadelConfig.rocket.rest;
    fx(s,'rocket-crate',part.x,part.y,{life:1.1,remaining:1.1,tx:s.home.x,ty:s.home.y-18});
    log(s,'rocket-collected',{machine:m.id,ammo:stock.ammo});
  }
  // A deliberate tap reserves the single slot. Automatic aim never reserves it.
  const spoilKind=target=>target==='hull'?'shield':target;
  function availableSpoil(s,kind){
    if(!s.field||s.trial||s.wave!==3||s.level<4||s.field.seized||!Object.hasOwn(CitadelConfig.spoilsOfWar,kind))return false;
    return s.machines.some(m=>!m.dead&&!m.gold&&m.parts.some(p=>!p.dead&&p.kind===kind))||
      s.queue.some(q=>q.kind==='vehicle'&&!q.gold&&q[kind==='cannon'?'fire':kind]);
  }
  function reserveSpoil(s,target){
    if(!s.field||s.trial||s.command?.remaining>0||s.focus!==target)return false;
    const kind=spoilKind(target);
    if(s.field.wanted===kind||!availableSpoil(s,kind)){delete s.field.wanted;return false;}
    s.field.wanted=kind;
    return true;
  }
  function seize(s,m,t,commanded){
    if(m.gold||!s.field||s.level<4||s.wave!==3||s.field.seized||!CitadelConfig.spoilsOfWar[t.kind])return;
    const targeted=s.field.wanted===t.kind;
    if(!targeted&&s.field.wanted&&availableSpoil(s,s.field.wanted))return;
    const aimed=commanded&&spoilKind(s.focus)===t.kind||
      targeted&&(s.command?s.command.remaining>0&&s.command.lane===m.lane:s.priority===m.lane);
    if(!aimed&&!rallying(s))return;
    const a=s.field.seized={kind:t.kind,lane:m.lane,at:s.clock,part:t.id};
    delete s.field.wanted;
    if(targeted){
      a.targeted=true;
      if(t.kind==='shield'){
        for(const e of s.enemies)if(!e.dead&&e.lane===m.lane&&withinRange(s,e))e.frozen=Math.max(e.frozen??0,1);
        fx(s,'horn-shock',t.x,t.y,{life:.6,remaining:.6});
      }else if(t.kind==='horn')s.field.flankGuard=guardUnit(s,s.lanes.find(l=>l!==m.lane&&targets(s,l).length)??m.lane);
      else royalVolley(s,'salvo',3,[m.lane]);
    }
    if(charm(s,'echo'))royalVolley(s,'school',charm(s,'echo'));
    a.grade=s.field.prize??0;
    // Snapshot the rank before granting this victory's part.
    a.rank=s.forge?.[t.kind]??0;
    if(t.kind==='shield')a.wall=6;
    if(t.kind==='horn')s.field.guard=guardUnit(s,m.lane);
    if(t.kind==='cannon')Object.assign(a,{rounds:3,next:s.clock+.35,angle:Math.atan2(t.y-s.home.y,t.x-s.home.x)});
    if(s.level%5===4){
      a.form=Math.floor(s.level/5);
      a.pulses=0;
      log(s,'citadel-awake',{form:a.form});
    }
    fx(s,'seized',t.x,t.y,{life:1.35,remaining:1.35});
    log(s,'seized',{part:t.kind,lane:m.lane});
  }
  function capture(s,t,id){
    if(!s.field||s.trial||s.captures?.includes(id))return;
    (s.captures??=[]).push(id);
    const trained=s.badges?.includes(id);
    if(id==='drum')s.field.drumUntil=s.clock+(trained?6:4);
    else{
      // Repairs can save the defence, but never restore a perfect score.
      s.field.repaired=Math.max(0,Math.min(trained?3:2,(s.continued?12:s.maxLives-1)-s.lives));
      s.lives+=s.field.repaired;
      if(!s.field.repaired)s.field.brace=trained?3:2;
    }
    fx(s,'capture',t.x,t.y,{id,life:1.6,remaining:1.6});
    log(s,'capture',{id,healed:s.field.repaired??0});
  }
  function guardUnit(s,lane){
    return {lane,at:s.clock,hits:[],next:s.clock};
  }
  function guardPosition(s,g,flank=0){
    const r=route(s,g.lane);
    const distance=g===s.field?.rare?.guard?Math.min(268,48+245*(s.clock-g.at)):Math.min(210,48+105*(s.clock-g.at));
    return position(s,g.lane,r.length-distance,flank);
  }
  function grantLegend(s,a){
    const id=CitadelConfig.legendDrop(s);
    if(!id)return;
    const item=s.field.legend={id,at:s.clock};
    if(id==='legion')item.guards=s.lanes.map(l=>guardUnit(s,l));
    if(id==='sand')for(const e of [...s.enemies,...s.machines]){
      if(e.dead||!(e.parts?e.parts.some(t=>!t.dead&&withinRange(s,t)):withinRange(s,e)))continue;
      e.frozen=Math.max(e.frozen??0,2);
      fx(s,'frost',e.x,e.y);
    }
    if(id==='echo'){
      if(a.kind==='shield')item.wall=6;
      if(a.kind==='horn')item.guards=[guardUnit(s,a.lane)];
      if(a.kind==='cannon')a.rounds+=3;
    }
    log(s,'legend',{id});
  }
  function advanceLegend(s,item){
    if(item.guards)for(const g of item.guards)advanceGuard(s,g);
    if(item.id!=='dragon'||s.clock-item.at>=3)return;
    for(const e of s.enemies){
      if(e.dead||e.mark>0||!withinRange(s,e))continue;
      e.mark=6;delete e.secondaryMark;
      fx(s,'mark',e.x,e.y);
    }
  }
  function openPrize(s,a){
    a.open=true;
    if(a.grade===0){
      if(rallying(s))a.deferred=true;
      else cheer(s,5);
    }
    if(a.grade===1)for(const e of s.enemies){
      if(!e.dead&&e.lane===a.lane&&withinRange(s,e))e.frozen=Math.max(e.frozen??0,1.5);
    }
    if(a.grade===2)royalVolley(s,'salvo',4);
    if(a.grade===3)a.scorched=[];
    grantLegend(s,a);
    log(s,'spoils-open',{grade:a.grade});
  }
  function dragonX(s){
    return s.home.x+CitadelConfig.attackRange*((s.clock-s.field.seized.at-.65)/1.6*2-1);
  }
  function advanceGuard(s,g){
    if(g&&s.clock-g.at<5&&s.clock>=g.next){
      const rank=g===s.field.guard?s.field.seized.rank:0;
      const pos=guardPosition(s,g);
      const line=s.enemies.filter(e=>!e.dead&&e.lane===g.lane&&withinRange(s,e)&&!g.hits.includes(e.id)&&Math.hypot(e.x-pos.x,e.y-pos.y)<65);
      for(const e of line.slice(0,Math.min(3,9-g.hits.length))){
        if(g===s.field.rare?.guard){
          e.d=Math.max(0,e.d-38);Object.assign(e,position(s,e.lane,e.d,e.flank??0));
        }
        g.hits.push(e.id);e.frozen=Math.max(e.frozen??0,rank>=2?1.8:1.4);
        damage(s,e,CitadelConfig.power(s.loadout.attack)*3,{kind:'guard'});
        fx(s,'guard',e.x,e.y);
      }
      if(!line.length&&!g.hitFrame&&s.clock-g.at>=1.35){
        const frame=s.machines.find(m=>m.lane===g.lane&&!m.dead&&m.parts.some(p=>p.kind==='hull'&&!p.dead&&withinRange(s,p)&&Math.hypot(p.x-pos.x,p.y-pos.y)<82));
        if(frame){
          g.hitFrame=frame.id;
          const hull=frame.parts.find(p=>p.kind==='hull');
          damage(s,hull,CitadelConfig.power(s.loadout.attack)*(rank===3?8:4),{kind:'guard'});
          fx(s,'guard',hull.x,hull.y);
          log(s,'guard-breach',{lane:g.lane});
        }
      }
      g.next=s.clock+.12;
    }
  }
  // This cue changes wall time only. Save its original timestamp across pauses.
  function signalDecision(s,kind){
    s.field.decision??={kind,at:s.clock};
  }
  function decision(s){
    const courier=s.field?.courier;
    if(s.phase==='wave'&&courier&&s.clock-courier.at<1.1&&!s.training.caught&&
      s.enemies.some(e=>!e.dead&&e.id===courier.id))return 'courier';
    const d=s.field?.decision;
    if(!d||s.phase!=='wave'||s.clock-d.at>=1.1)return null;
    if(d.kind==='ranks'&&!s.field.rankArmor||d.kind==='gold'&&s.field.gold.state!=='marked')return null;
    return d.kind;
  }
  // The first rally active during or after capture triggers the selected school once.
  function awaken(s,a){
    const id=CitadelConfig.school(s.refit?.selected);
    if(!id||s.refit.version!==4||s.trial)return;
    let count=0;
    if(id==='royal')count=royalVolley(s,'school',2)??0;
    else{
      const near=s.enemies.filter(e=>!e.dead&&withinRange(s,e)).sort((u,v)=>u.length-u.d-(v.length-v.d));
      const power=CitadelConfig.power(s.loadout.attack);
      if(id==='storm'){
        let from=s.home;
        for(const t of near.concat(activeParts(s).filter(({p})=>withinRange(s,p)).map(({p})=>p))){
          if(t.dead)continue;
          fx(s,'arc',from.x,from.y,{tx:t.x,ty:t.y,storm:true});
          damage(s,t,power*1.4,{kind:'school'});
          from=t;if(++count===4)break;
        }
      }else if(id==='blaze'){
        for(const t of near.filter(e=>!e.mark).slice(0,4)){
          t.mark=6;fx(s,'mark',t.x,t.y);count++;
          damage(s,t,power,{kind:'school'});
        }
      }else{
        for(const t of near.slice(0,5)){
          t.frozen=Math.max(t.frozen??0,1.2);count++;
          fx(s,'ice-ring',t.x,t.y,{radius:85});
          damage(s,t,power*.65,{kind:'school'});
        }
      }
    }
    // The last vehicle can be alone in range. Only affect the exposed module once.
    if(!count&&(id==='blaze'||id==='frost')){
      const target=activeParts(s).find(({p})=>withinRange(s,p));
      if(target){
        const {p,m}=target;
        if(id==='frost'){
          m.frozen=Math.max(m.frozen??0,.65);
          fx(s,'ice-ring',p.x,p.y,{radius:85});
        }else{
          m.mark=6;fx(s,'mark',p.x,p.y);
        }
        damage(s,p,CitadelConfig.power(s.loadout.attack),{kind:'school'});
        count=1;
      }
    }
    if(!count)return;
    s.field.awake={id,count,at:s.clock};
    if(s.training?.evolution&&a.targeted&&doctrine(s)===id){
      // One captured device joins the school. Its ordinary charge is left intact.
      const link=s.field.link={kind:a.kind,at:s.clock};
      if(a.kind==='cannon')royalVolley(s,'school',2,[a.lane]);
      if(a.kind==='horn')link.guard=guardUnit(s,threatLane(s));
      if(a.kind==='shield')for(const e of s.enemies){
        if(!e.dead&&withinRange(s,e))e.frozen=Math.max(e.frozen??0,1.25);
      }
      log(s,'device-link',{part:a.kind,id});
    }
    log(s,'school-awake',{id,count,part:a.kind});
  }
  // Couriers bring an escort on the same road. Orders or freezing the escort
  // break its cover. Intercepting earns a short-lived reward before settlement.
  function courierCover(s,t){
    const q=s.field?.courier;
    return !!(q&&q.id===t.id&&q.escort&&!rallying(s)&&s.priority!==q.lane&&
      s.enemies.some(e=>e.id===q.escort&&!e.dead&&!e.frozen&&Math.hypot(e.x-t.x,e.y-t.y)<130));
  }
  function intercept(s){
    const f=s.field,gift=CitadelConfig.courierGift(s.level,s.seed);
    f.gift=gift;
    if(gift==='riders')f.rider=guardUnit(s,f.courier.lane);
    log(s,'intercept',{gift});
  }
  function advanceAid(s){
    if(!s.field.decision&&s.wave===3){
      if(s.field.rankArmor&&rankCount(s)>=3&&canRally(s))signalDecision(s,'ranks');
      if(s.level===15&&s.enemies.some(e=>e.squad==='guard'&&!e.dead&&withinRange(s,e)))signalDecision(s,'guard');
    }
    // A trophy detachment and a captured horn can protect separate lanes.
    const rare=s.field.rare;
    if(rare?.guard)advanceGuard(s,rare.guard);
    if(rare?.left&&s.clock-rare.at<5){
      for(const e of s.enemies){
        if(!rare.left)break;
        if(e.dead||e.sigil||!withinRange(s,e))continue;
        rare.left--;e.sigil=true;e.mark=6;delete e.secondaryMark;
        fx(s,'relay',e.x,e.y,{life:.7,remaining:.7});
      }
    }
    const courier=s.field.courier;
    if(courier&&courier.at===undefined&&s.enemies.some(e=>e.id===courier.id&&!e.dead&&withinRange(s,e)))courier.at=s.clock;
    if(s.field.tideUntil>s.clock&&s.field.tideUntil-s.clock<=3){
      for(const e of s.enemies)if(!e.dead&&withinRange(s,e))e.slow=Math.max(e.slow,.35);
    }
    if(s.training?.evolution&&s.charms.echo&&s.field.patrol&&!s.field.returned&&s.clock-s.field.charmAt>=5){
      s.field.returned=guardUnit(s,threatLane(s));bondPulse(s);
    }
    if(s.field.returned)advanceGuard(s,s.field.returned);
    if(s.field.link?.guard)advanceGuard(s,s.field.link.guard);
    if(s.field.rider)advanceGuard(s,s.field.rider);
    if(s.field.gift&&s.field.gift!=='riders'&&s.clock-s.field.caughtAt<4){
      const frost=s.field.gift==='blizzard';
      for(const e of s.enemies){
        if((s.field.blessed??0)>=6)break;
        if(e.dead||!withinRange(s,e)||e.blessed||!frost&&e.mark)continue;
        s.field.blessed=(s.field.blessed??0)+1;e.blessed=true;
        if(frost)e.frozen=Math.max(e.frozen??0,1.15);else e.mark=6;
        fx(s,frost?'frost':'mark',e.x,e.y);
      }
    }
    if(s.field.patrol)for(const guard of s.field.patrol)advanceGuard(s,guard);
    if(s.charms?.dragon&&rallying(s)&&!(s.field.nextFlame>s.clock)){
      let left=charm(s,'dragon');
      for(const e of s.enemies)if(!e.dead&&!e.mark&&withinRange(s,e)){
        e.mark=6;fx(s,'mark',e.x,e.y);s.field.nextFlame=s.clock+4;
        if(!--left)break;
      }
    }
    advanceGuard(s,s.field.crestGuard);
    advanceGuard(s,s.field.eventGuard);
    if(s.field.fury)furyStrike(s);
    advanceGuard(s,s.field.guard);
    advanceGuard(s,s.field.flankGuard);
    if(s.field.wanted&&!availableSpoil(s,s.field.wanted))delete s.field.wanted;
    const a=s.field.seized;
    if(a&&!a.open&&s.clock-a.at>=.65)openPrize(s,a);
    if(s.field.legend)advanceLegend(s,s.field.legend);
    if(a&&!s.field.awake&&rallying(s))awaken(s,a);
    if(a?.deferred&&!rallying(s)){delete a.deferred;cheer(s,5);}
    if(a?.scorched&&s.clock-a.at<2.26){
      const x=dragonX(s);
      for(const t of all(s)){
        if(!withinRange(s,t)||Math.abs(x-t.x)>42||a.scorched.includes(t.id))continue;
        a.scorched.push(t.id);
        damage(s,t,CitadelConfig.power(s.loadout.attack)*(t.kind?4:9),{kind:'dragon'});
        fx(s,'hit',t.x,t.y);
      }
    }
    if(s.dragonKeep&&a?.form!==undefined&&a.pulses===3&&!a.wingStrike&&s.clock-a.at>=2.7&&s.clock-a.at<4){
      if(royalVolley(s,'citadel',2))a.wingStrike=true;
    }
    if(a?.form!==undefined&&a.pulses<3&&s.clock-a.at>=.48+.72*a.pulses&&s.clock-a.at<3){
      if(royalVolley(s,'citadel',1+a.form))a.pulses++;
    }
    if(!a?.rounds||s.clock<a.next)return;
    const lane=targets(s,a.lane).length?a.lane:threatLane(s),t=targets(s,lane)[0];
    if(!t)return;
    const x=s.home.x,y=s.home.y-48;
    a.angle=Math.atan2(t.y-y,t.x-x);
    a.next=s.clock+.85;a.rounds--;
    projectile(s,a.angle,4*CitadelConfig.power(s.loadout.attack),{kind:'support',shell:true,x,y,ox:x,oy:y,lane,
      speed:380,splash:a.rank===3?.70:.55,radius:a.rank>=2?88:76,flight:Math.max(1,Math.hypot(t.x-x,t.y-y))});
    log(s,'support-shot',{lane});
  }
  function castleDamage(s,lane,kind,amount) {
    if(kind==='infantry'&&s.battleRank&&!s.rankBlock){
      s.rankBlock=true;amount--;
      fx(s,'standard-guard',s.home.x,s.home.y,{life:.9,remaining:.9,blocked:1,rank:true});
      if(!amount)return;
    }
    if(kind!=='infantry'&&s.morale?.guarding&&rallying(s)){
      const blocked=Math.min(amount,CitadelConfig.standard(s.standard).guard);
      delete s.morale.guarding;
      amount-=blocked;
      log(s,'standard-guard',{blocked,lane});
      fx(s,'standard-guard',s.home.x,s.home.y,{life:.9,remaining:.9,blocked});
      if(!amount)return;
    }
    const a=s.field?.seized;
    if(a?.wall&&a.lane===lane){
      const blocked=Math.min(amount,a.wall);a.wall=0;a.blocked=blocked;amount-=blocked;
      fx(s,'standard-guard',s.home.x,s.home.y,{life:.9,remaining:.9,blocked,wall:true});
      if(a.rank>=2)for(const e of s.enemies){
        if(!e.dead&&e.lane===lane&&withinRange(s,e))e.frozen=Math.max(e.frozen??0,a.rank===3?2:1);
      }
      if(a.rank===3){
        const target=targets(s,lane)[0];
        if(target){
          fx(s,'arc',s.home.x,s.home.y,{tx:target.x,ty:target.y});
          damage(s,target,CitadelConfig.power(s.loadout.attack)*blocked,{kind:'thorns'});
          log(s,'thorns',{lane,blocked});
        }
      }
      log(s,'wall-block',{lane,blocked});
      if(!amount)return;
    }else if(s.field?.legend?.wall&&a.lane===lane&&a.blocked){
      const blocked=Math.min(amount,s.field.legend.wall);amount-=blocked;s.field.legend.wall=0;
      fx(s,'standard-guard',s.home.x,s.home.y,{life:.9,remaining:.9,blocked,wall:true});
      if(!amount)return;
    }
    if(kind!=='infantry'&&s.crest==='fortress'&&!s.stats.crestBlock){
      s.stats.crestBlock=Math.min(amount,3);amount-=s.stats.crestBlock;
      fx(s,'standard-guard',s.home.x,s.home.y,{life:.95,remaining:.95,blocked:s.stats.crestBlock,crest:true});
      log(s,'crest-guard',{lane,blocked:s.stats.crestBlock});
      if(!amount)return;
    }
    if(s.field?.brace){
      const blocked=Math.min(s.field.brace,amount);
      s.field.brace-=blocked;amount-=blocked;
      fx(s,'standard-guard',s.home.x,s.home.y,{life:.9,remaining:.9,blocked,brace:true});
      log(s,'repair-block',{blocked,lane});
      if(!amount)return;
    }
    const actual=Math.min(s.lives,amount);s.lives-=actual;s.losses[lane][kind]+=actual;
    if(s.charms?.sand&&s.lives>0&&s.lives<=10&&!s.training.sand){
      s.training.sand=true;
      if(s.training.evolution&&s.charms.ice){
        s.field.tideUntil=s.clock+charm(s,'sand')+3;
        bondPulse(s);
      }
      for(const e of [...s.enemies,...s.machines]){
        if(e.dead||!(e.parts?e.parts.some(p=>!p.dead&&withinRange(s,p)):withinRange(s,e)))continue;
        e.frozen=Math.max(e.frozen??0,charm(s,'sand'));fx(s,'frost',e.x,e.y);
      }
      log(s,'charm-sand');
    }
    milestone(s,'firstDamage');log(s,'castle-damaged',{lane,source:kind,damage:actual});
    fx(s,kind==='stone'?'bombard':'leak',s.home.x,s.home.y);
  }
  function debrief(s){
    const totals={infantry:0,vehicle:0,stone:0};let worst=null;
    for(const [lane,damage]of Object.entries(s.losses)){let sum=0;for(const k of Object.keys(totals)){totals[k]+=damage[k];sum+=damage[k];}if(sum>(worst?.damage??0))worst={lane,damage:sum};}
    const maximum=Math.max(...Object.values(totals)),sources=Object.keys(totals).filter(k=>maximum>0&&totals[k]===maximum);
    const dominant=sources.length===1?sources[0]:null;
    const advice=dominant?{infantry:'可免费换散射或寒霜，减少漏兵。',vehicle:'可免费换铁矢与贯穿，优先集火车架。',stone:'可优先“废投石”，也可免费换铁矢拆炮架。'}[dominant]:sources.length?'损伤来源并列，可免费换装再试。':s.legacyDamage?'旧档损伤未分类，可免费换装再试。':'这次没有新增城防损失，可免费换装再试。';
    const cause=sources.length?`${sources.map(k=>({infantry:'漏兵',vehicle:'撞城',stone:'投石'})[k]).join('／')}${sources.length>1?'各':''}损失${maximum}点${s.legacyDamage?`，已分类中最多；另${s.legacyDamage}点未分类`:sources.length>1?'，并列最多':'，占本局最多'}`:s.legacyDamage?'旧档损伤未分类':'本局没有新增城防损失';
    return {totals,worst,dominant,sources,cause,advice,legacy:s.legacyDamage};
  }
  const route=(s,lane)=>CitadelConfig.route(s.home,lane,s.routeVersion??1);
  function position(s,lane,d,flank=0) {const {x,y,angle}=CitadelConfig.sampleRoute(route(s,lane),d);return{x:x-Math.sin(angle)*flank,y:y+Math.cos(angle)*flank};}
  function spawn(s,q) {
    const r=route(s,q.lane),id='e'+s.nextId++,type=q.type??(q.heavy?'heavy':'foot'),spec=CitadelConfig.troops[type];
    s.enemies.push({id,lane:q.lane,type,armor:q.armor??spec.armor,d:q.d??0,hp:q.hp,maxHp:q.hp,speed:spec.speed,heavy:type==='heavy',radius:type==='heavy'?17:12,
      slow:0,mark:0,dead:false,...(q.squad?{squad:q.squad}:{}),...(q.support?{support:q.support}:{}),flank:q.flank??0,...(q.elite?{elite:true}:{}),...(s.assault?.pacingVersion&&q.stage?{stage:q.stage}:{}),...position(s,q.lane,q.d??0,q.flank??0),length:r.length});
    // Mark an ordinary escort, preserving queue length, formations and boss scripts.
    if(s.wave===2&&s.training?.bounty&&!s.field.courier&&!q.support&&!q.squad){
      const e=s.enemies.at(-1),kind=s.training.bounty;
      s.field.courier={id:e.id,lane:e.lane};
      if(kind==='swift')e.speed*=1.18;
      if(kind==='iron')e.armor=Math.min(100,e.armor+6);
      log(s,'courier',{id:e.id,lane:e.lane,kindId:kind});
    }else if(s.training?.evolution&&q.at!==undefined&&s.field.courier?.lane===q.lane&&!s.field.courier.escort&&!q.squad&&!q.support){
      s.field.courier.escort=id;
    }
  }
  function makeMachine(s,q) {
    const r=route(s,q.lane),theta=CitadelConfig.sampleRoute(r,q.d??0).angle;
    const type=q.type??(q.fire?'siege':q.horn?'supply':'ram'),spec=CitadelConfig.vehicles[type];
    const d=q.d??0,at=position(s,q.lane,d),id='m'+s.nextId++;
    const m={id,type,name:spec.name,lane:q.lane,...at,d,length:r.length,theta,speed:spec.speed,impact:q.impact??spec.impact,stop:q.stop??spec.stop,slow:0,mark:0,leaked:false,
      hp:q.hp,maxHp:q.hp,dead:false,fire:q.fire??0,fireIn:q.fireIn??q.fire??0,spawn:q.spawn??4.4,spawnIn:q.spawnIn??2,burst:q.burst??1,parts:[]};
    if(s.assault?.pacingVersion&&q.stage)m.stage=q.stage;
    if(s.field&&q.fireIn>q.fire)m.firstWindup=q.fireIn;
    if(q.screen)m.screen=true;
    if(q.repair){
      const spec=CitadelConfig.repairCart;
      m.name='修理车';m.repair={charges:spec.charges,left:spec.first[s.level]};
    }
    if(q.squad){m.squad=q.squad;m.name='分裂运输车';}
    if(q.boss){
      m.boss=q.boss;m.name=CitadelConfig.chapterBosses[q.boss].name;
      if(q.bond)m.bond=q.bond;
      if(q.boss==='crown')m.stageName='armor';
    }
    if(q.gold){m.gold=true;m.name='黄金运输车';}
    if(q.flagship){m.flagship=true;if(!m.boss)m.name='王旗攻城车';}
    if(q.reinforcement)m.reinforcement=copy(q.reinforcement);
    if(q.reinforcementLead!==undefined)m.reinforcementLead=q.reinforcementLead;
    if(q.stoneDamage!==undefined)m.stoneDamage=q.stoneDamage;
    if(q.rush)m.rush={...copy(q.rush),left:q.rush.windup,phase:'march'};
    if(s.routeVersion>=5&&q.horn){m.spawnArmed=false;if(!s.assault?.openingVersion&&!fieldFinal(s)&&!s.assault?.fieldRelief&&!s.assault?.expedition)m.spawnIn=Math.min(m.spawnIn,CitadelConfig.vehicles.supply.entryWindup);}
    function part(kind,name,a,b,w,h,hp) {m.parts.push({id:id+'-'+kind,kind,name,a,b,x:at.x+Math.cos(theta)*a-Math.sin(theta)*b,y:at.y+Math.sin(theta)*a+Math.cos(theta)*b,angle:theta,w,h,hp,maxHp:hp,dead:false});}
    part('hull','车架',0,0,62,54,q.hp);m.parts[0].armor=q.armor??0;
    if(q.shield)part('shield','木盾',48,0,12,102,q.shield);
    const inward=s.routeVersion>=3?Math.sign(-(s.home.x-at.x)*Math.sin(theta)+(s.home.y-at.y)*Math.cos(theta))||1:1;
    if(m.boss==='fortress'){
      part('horn','主兵舱',-8,inward*66,36,36,q.horn*.6);
      part('horn','副兵舱',-8,-inward*66,36,36,q.horn*.4);
      m.parts.at(-1).id+='-rear';
    }else if(q.horn)part('horn','号角',-8,q.fire?66:inward*66,32,32,q.horn);
    if(q.fire)part('cannon','投石架',-10,-66,38,38,q.cannonHp??Math.round(q.hp*.22));
    if(m.stop&&s.routeVersion>=3){
      // A sideways approach can put a horn/cannon outside range even when
      // the chassis has arrived. Deploy only where every live part is targetable.
      const reachable=d=>{const at=CitadelConfig.sampleRoute(r,d),c=Math.cos(at.angle),v=Math.sin(at.angle);return m.parts.every(p=>Math.hypot(at.x+c*p.a-v*p.b-s.home.x,at.y+v*p.a+c*p.b-s.home.y)<=CitadelConfig.attackRange-4);};
      const start=CitadelConfig.entryDistance(r,m.stop);let d=start;
      while(d<r.length-70&&!reachable(d))d=Math.min(r.length-70,d+2);
      if(d>start){let lo=Math.max(start,d-2),hi=d;for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(reachable(mid))hi=mid;else lo=mid;}d=hi;}
      m.stopD=d;
    }
    s.machines.push(m);log(s,'machine-arrived',{lane:q.lane,id});
    return m;
  }
  function begin(s,p) {
    if(s.phase!=='workshop'||s.wave>=3)return false;
    if(s.wave===1&&s.refit&&!s.refit.selected)s.refit.selected='stock';
    if(s.wave===2&&s.blueprint===null)s.blueprint='stock';
    equip(s,p);s.wave++;s.waveClock=0;s.transition=1.7;s.phase='approach';
    s.enemies=[];s.machines=[];s.bullets=[];s.blasts=[];s.effects=[];s.shotMarks=[];s.cooldown=0;s.pending=null;delete s.growth;delete s.armoryReward;delete s.frostShots;delete s.lootReward;
    const ordinary=CitadelConfig.fieldEncounter(s.level,s.wave,s.seed,s.pattern,!!p.fieldRecords),lesson=p.cannonLesson==='pending'&&s.loadout.artillery?CitadelConfig.cannonLesson(ordinary):null,showcase=!lesson?CitadelConfig.showcasePlan(ordinary,p,s.home):null,plan=lesson??showcase??ordinary;
    if(p.fieldRecords){
      if(s.wave===2&&s.level>=4&&!s.trial)s.blueprint=null;
      s.haul??={pity:CitadelConfig.relics(p).pity,claimed:!!p.arsenal?.treasures?.some(t=>t.level===s.level)};
      if(s.wave===1){
        const cache=CitadelConfig.cacheRoll(p,s.level,s.seed);
        if(cache)s.haul.cache={...cache};
        if(p.arsenal.reserve)s.haul.reserve=p.arsenal.reserve;
      }
      s.haul.crown=CitadelConfig.relics(p).rank;
      delete s.haul.until;delete s.haul.sealUntil;
      s.morale??={points:0,cost:CitadelConfig.moraleCost(s.level),until:0,uses:0,kills:0,parts:0};
      s.morale.until=0;
      if(s.morale.banked){delete s.morale.banked;cheer(s,12);}
      delete s.morale.guarding;
      const pool=plan.queue.reduce((hp,q)=>hp+(q.kind==='vehicle'?q.hp:0),0);
      if(s.wave===1&&!s.trial){
        const v=p.arsenal.vault;
        s.charms=Object.fromEntries((v?.slots??[]).map(id=>[id,v.levels[id]]));
        s.training={level:1,xp:0,evolution:1};
        const bounty=CitadelConfig.bounty(s.level,s.seed,!!s.replayEvent);
        if(bounty)s.training.bounty=bounty;
      }
      if(s.training)Object.assign(s.training,{base:s.training.xp,start:s.stats.kills,troops:plan.queue.filter(q=>q.kind!=='vehicle').length});
      s.field={chainRank:0,pool,damage:0,prior:p.fieldRecords[s.level*3+s.wave-1],balance:p.materials,limit:CitadelConfig.growthLimit(p)};
    }
    if(s.field&&s.wave===3&&s.level>=4){
      s.field.prizeVersion=2;
      s.field.prize=CitadelConfig.prizeRank(p.arsenal.prizes??[],s.level,s.seed);
      if(!s.trial&&p.arsenal.polished?.includes(s.level)){
        s.field.polished=true;s.field.prize++;
      }
    }
    delete s.cannonLesson;if(lesson)s.cannonLesson=copy(lesson.lesson);
    delete s.showcase;if(showcase)s.showcase={...copy(showcase.showcase),base:Object.fromEntries(['crossfires','headShots','fractures','relays','freezes'].map(k=>[k,s.stats[k]??0]))};
    s.assault={version:plan.version,...(plan.stoneVersion?{stoneVersion:plan.stoneVersion}:{}),...(plan.convoyVersion?{convoyVersion:plan.convoyVersion}:{}),...(plan.siegeVersion?{siegeVersion:plan.siegeVersion}:{}),...(plan.royalTempoVersion?{royalTempoVersion:plan.royalTempoVersion}:{}),...(plan.royalVersion?{royalVersion:plan.royalVersion}:{}),...(plan.middleVersion?{middleVersion:plan.middleVersion}:{}),...(plan.bridgeVersion?{bridgeVersion:plan.bridgeVersion}:{}),...(plan.openingVersion?{openingVersion:plan.openingVersion}:{}),...(plan.pacingVersion?{pacingVersion:plan.pacingVersion}:{}),...(plan.tacticsVersion?{tacticsVersion:plan.tacticsVersion}:{}),variant:plan.variant,groups:plan.groups,current:-1};s.queue=copy(plan.queue);
    if(s.trial){
      // Reuse the final wave. Earlier maps need more scaling for a fully grown keep.
      const {mode,round}=s.trial;
      const scale=mode==='endless'?1+Math.min(4,.1*(round-1)):CitadelConfig.trials[mode].scales[round-1];
      for(const q of s.queue){
        for(const key of ['hp','shield','horn','cannonHp'])if(q[key]>0)q[key]=Math.ceil(q[key]*scale);
      }
      s.morale.points=s.morale.cost;
    }
    if(s.field&&s.queue.some(q=>q.repair))s.field.escort=true;
    if(!s.trial&&s.field&&s.wave===3&&CitadelConfig.goldConvoys[s.level]&&!p.arsenal.goldClaims?.includes(s.level)){
      const cart=s.queue.find(q=>q.type==='ram'&&!q.fire&&!q.rush&&!q.horn&&!q.repair);
      if(cart){
        cart.gold=true;
        s.field.gold={lane:cart.lane,state:'coming',left:CitadelConfig.goldConvoys[s.level]};
      }
    }
    if(plan.queue.some(q=>q.support)){
      s.assault.supportVersion=1;
      if(s.level===16)s.assault.reinforcedHorns=true;
    }
    if(plan.rankArmor)s.field.rankArmor=true;
    if(plan.eliteDamage)s.assault.eliteDamage=plan.eliteDamage;
    if(plan.runnerSlowCap)s.assault.runnerSlowCap=plan.runnerSlowCap;
    if(plan.expedition)s.assault.expedition=1;
    if(plan.fieldPressure)s.assault.fieldPressure=plan.fieldPressure;
    if(plan.fieldRelief)s.assault.fieldRelief=1;
    if(plan.fieldFlanks)s.assault.fieldFlanks=1;
    if(!s.trial&&s.wave===3&&s.field){
      if(s.level===10)s.field.formation='flanks';
      if(s.level===15)s.field.formation='convoy';
      if(s.level===18)s.field.formation='brace';
    }
    if(plan.fieldBatteries)s.assault.fieldBatteries=1;
    if(plan.command)s.assault.commandVersion=1;
    delete s.command;if(plan.command){s.command={version:1,feedback:1,charges:plan.command.charges,lane:null,remaining:0,...(plan.command.training?{training:true}:{})};s.priority='auto';}
    delete s.stones;delete s.review;if(plan.tacticsVersion)s.review={version:1,commands:0,parts:0,horns:0,cannons:0};
    for(const q of s.queue)q.d=0;
    s.queue.sort((a,b)=>a.at-b.at);
    log(s,'wave-start',{wave:s.wave,loadout:copy(s.loadout)});return true;
  }
  function activeParts(s) {return s.machines.filter(m=>!m.dead).flatMap(m=>m.parts.filter(p=>!p.dead).map(p=>({p,m})));}
  const refit=s=>s.wave>=2?CitadelConfig.refitSpec(s.refit?.selected,s.refit?.version)??null:null;
  function chooseBlueprint(s,id){
    if(s.phase!=='workshop'||s.wave!==2||s.blueprint!==null||
      id!=='stock'&&!CitadelConfig.blueprintOffer(s.level,s.seed).includes(id))return false;
    s.blueprint=id;
    log(s,'blueprint-selected',{id});
    return true;
  }
  function chooseRefit(s,id){
    if(s.phase!=='workshop'||s.wave!==1||!s.refit||s.refit.selected||id!=='stock'&&!s.refit.offer.includes(id))return false;
    s.refit.selected=id;log(s,'refit-selected',{id});return true;
  }
  function cue(s){
    const groups=s.assault?.groups??[];if(!groups.length)return null;
    if(s.assault.pacingVersion){const current=groups[s.assault.current];return current?{...current,at:s.assault.contactAt??s.waveClock,upcoming:false}:null;}
    const next=groups.find(g=>g.at>s.waveClock),current=[...groups].reverse().find(g=>g.at<=s.waveClock);
    return next&&next.at-s.waveClock<=2?{...next,upcoming:true,seconds:Math.ceil(next.at-s.waveClock)}:current?{...current,upcoming:false}:null;
  }
  function showcaseNotice(s){
    const t=s.showcase;if(!t)return null;const spec=CitadelConfig.showcases[t.id];
    const metric=spec.kind==='heads'?'crossfires':spec.kind==='evolution'?'headShots':{breaker:'fractures',bomb:'relays',frost:'freezes'}[spec.kind];
    const current=s.events.slice(s.events.findLastIndex(e=>e.kind==='wave-start')+1);
    const fulfilled=spec.kind==='cannon'?current.some(e=>e.kind==='cannon-burst'&&e.kills>=3):spec.kind==='evolution'?current.some(e=>e.kind==='battery-fired'&&!e.cannon):(s.stats[metric]??0)>t.base[metric];
    const detail=spec.kind==='evolution'?CitadelConfig.weaponPattern(s.loadout):spec.brief;
    let trigger=current.find(e=>spec.kind==='cannon'?e.kind==='cannon-burst'&&e.kills>=3:spec.kind==='heads'?e.kind==='battery-fired'&&new Set(e.lanes).size>1:spec.kind==='evolution'?e.kind==='battery-fired'&&!e.cannon:e.kind==={breaker:'hull-fractured',bomb:'mark-relayed',frost:'unit-frozen'}[spec.kind]);
    if(t.feedbackVersion&&spec.kind==='frost')trigger=current.find(e=>e.kind==='unit-frozen'&&e.vehicle)??trigger;
    const first=current.find(e=>e.kind==='battery-fired');
    const relays=t.feedbackVersion?current.filter(e=>e.kind==='relay-burst'):[],last=relays.at(-1)??trigger;
    const visible=fulfilled?!!last&&s.clock-last.at<2.6:!!threats(s).length&&(!first||s.clock-first.at<3);
    const relayKills=relays.reduce((n,e)=>n+e.kills,0),payoff=relayKills>0?`殉爆Ⅱ · 接力击败${relayKills}名`:spec.kind==='frost'&&trigger?.vehicle?`寒霜Ⅱ · 敌车冻结0.6秒`:spec.result;
    return {fulfilled,visible,title:spec.title,text:fulfilled?(t.feedbackVersion?payoff:spec.result):`${spec.title} · ${detail}`,...(t.feedbackVersion?{detailVersion:1}:{})};
  }
  function withinRange(s,t) {return Math.hypot(t.x-s.home.x,t.y-s.home.y)<=CitadelConfig.attackRange+1e-7;}
  function marching(s){
    const lanes=s.lanes.map(lane=>({lane,infantry:0,vehicles:0,count:0})),byLane=new Map(lanes.map(r=>[r.lane,r]));
    for(const unit of [...s.enemies,...s.machines])if(!unit.dead&&!withinRange(s,unit)){
      const row=byLane.get(unit.lane);row[unit.parts?'vehicles':'infantry']++;row.count++;
    }
    return {lanes,total:lanes.reduce((n,r)=>n+r.count,0)};
  }
  // Presentation may spend less wall time marching; every simulated tick,
  // spawn, cooldown and combat rule still advances by the original 20 ms.
  function marchRate(s){
    if(!s||s.phase!=='wave'||(s.routeVersion??1)<6||s.bullets.length||s.blasts.length||s.effects.some(e=>e.remaining>0)||dismantleNotice(s))return 1;
    const distance=t=>Math.hypot(t.x-s.home.x,t.y-s.home.y);
    if(s.enemies.some(e=>!e.dead&&distance(e)<=CitadelConfig.attackRange+e.speed+8))return 1;
    if(s.machines.some(m=>!m.dead&&distance(m)<=CitadelConfig.attackRange+m.speed+8+Math.max(...m.parts.map(p=>Math.hypot(p.a,p.b)+Math.hypot(p.w,p.h)/2))))return 1;
    return s.queue.length||s.enemies.some(e=>!e.dead)||s.machines.some(m=>!m.dead)?2:1;
  }
  // Only a player's road order can secure the chest. The cart keeps fighting
  // after losing its cargo, so missing a prize never skips an enemy or a drop.
  function markConvoy(s,lane){
    const g=s.field?.gold;
    if(g?.state==='open'&&g.lane===lane){
      g.state='marked';
      if(s.level===10)signalDecision(s,'gold');
    }
  }
  function finishConvoy(s,m,killed){
    const g=s.field.gold;
    if(g.state==='missed'||g.state==='caught')return;
    const caught=killed&&g.state==='marked'&&g.left>0;
    g.state=caught?'caught':'missed';
    if(caught)g.prize=CitadelConfig.goldPrize(s.level,s.haul,s.seed);
    log(s,'gold-'+g.state,{lane:m.lane,prize:g.prize});
    fx(s,'gold-result',m.x,m.y,{life:1.55,remaining:1.55,prize:g.prize});
  }
  function selectRepair(s){
    const m=s.machines.find(m=>m.repair?.charges&&!m.dead&&m.parts.some(p=>!p.dead&&withinRange(s,p)));
    if(s.phase!=='wave'||!m||!selectLane(s,m.lane))return false;
    s.field.repairFocus=m.id;s.volley=null;
    return true;
  }
  function repairTarget(s,m){
    if(!m.repair?.charges||m.dead||s.field?.repairFocus===m.id||!m.parts.some(p=>!p.dead&&withinRange(s,p)))return null;
    const range=CitadelConfig.repairCart.range;
    return s.machines.find(other=>other!==m&&other.lane===m.lane&&!other.dead&&!other.repair&&other.hp<other.maxHp&&
      Math.hypot(other.x-m.x,other.y-m.y)<=range);
  }
  function tickRepair(s,m,dt){
    const target=repairTarget(s,m);
    if(!target||m.frozen>0)return;
    const kit=m.repair,spec=CitadelConfig.repairCart;
    kit.left=Math.max(0,kit.left-dt);
    if(kit.left>0)return;
    const hp=Math.min(target.maxHp-target.hp,spec.amount[s.level]);
    target.hp+=hp;target.parts.find(p=>p.kind==='hull').hp=target.hp;
    // Do not award materials twice for damage that has been repaired.
    target.mended=(target.mended??0)+hp;
    kit.charges--;kit.left=spec.interval;
    fx(s,'repair',m.x,m.y,{tx:target.x,ty:target.y,amount:Math.ceil(hp),life:.8,remaining:.8});
    log(s,'frame-repaired',{id:m.id,target:target.id,amount:hp});
  }
  const guardNear=(s,e)=>s.enemies.some(o=>o.squad==='guard'&&o!==e&&!o.dead&&o.hp>0&&!o.frozen&&withinRange(s,o)&&
    o.lane===e.lane&&Math.abs(o.d-e.d)<=125);
  function squadDown(s,t,title){
    log(s,'squad-down',{role:t.squad,lane:t.lane});
    fx(s,'squad-down',t.x,t.y,{role:t.squad,title,life:1.25,remaining:1.25});
  }
  function bossStatus(m){
    if(m.dead)return m.leaked?'撞破城门':'首领解体';
    if(m.boss==='twins')return m.fire?(m.bond==='red'?'赤兽催射':'蓝兽护甲'):'已停炮';
    if(m.boss==='crown'&&!m.rush){
      if(m.stageName==='armor')return '重盾推进';
      if(!m.fire)return '残甲 · 血量32%时冲锋';
      if(m.spawnArmed&&m.parts.some(p=>p.kind==='horn'&&!p.dead))
        return '增援'+Math.max(1,Math.ceil(m.spawnIn))+'秒 · 拆角延缓冲锋';
      return m.parts.some(p=>p.kind==='horn'&&!p.dead)?'驻扎增援 · 炮架护身':'增援已停 · 炮架护身';
    }
    if(m.boss==='fortress'&&m.burst===3&&m.podCall)return '双舱加急 · 援军强化';
    if(m.boss==='fortress')return m.burst?'每轮增援'+m.burst+'兵 · 拆兵舱':'双舱已停 · 拆车架';
    if(!m.rush)return '拆投石架 · 两发后重盾冲锋';
    const r=m.rush;
    if(r.phase==='broken')return m.exposed?'冲锋已停 · 核心易伤':'冲锋已停 · 拆车架';
    const state=r.phase==='charge'?'冲锋中':Math.ceil(r.left)+'秒后冲锋';
    return (m.throws===2?'重盾':'破盾停冲')+' · '+state;
  }
  function bossMoment(s,m,stage){
    const life=stage==='fall'?1.35:1.15;
    fx(s,'boss-stage',m.x,m.y,{boss:m.boss,...(m.bond?{bond:m.bond}:{}),stage,life,remaining:life});
    log(s,'boss-'+stage,{boss:m.boss,lane:m.lane,id:m.id});
  }
  function beginCharge(s,m){
    if(m.dead||m.rush)return;
    const crown=m.boss==='crown',spec=CitadelConfig.chapterBosses[m.boss],impact=spec.impact;
    const windup=crown&&m.parts.some(p=>p.kind==='horn'&&!p.dead)?4:spec.windup;
    const plate=m.throws===2?spec.reinforced:spec.plate;
    if(crown){
      m.stageName='rush';
      for(const p of m.parts)if(p.kind!=='hull'){p.dead=true;p.hp=0;}
      m.spawnArmed=false;
    }
    // After the second shot the spent rack folds away. It cannot block
    // further shots or award a late dismantle during the charge.
    const rack=m.parts.find(p=>p.kind==='cannon');
    rack.dead=true;rack.hp=0;
    m.fire=0;m.impact=impact;
    m.rush={phase:'windup',speed:110,windup,left:windup};
    const a=57;
    m.parts.push({kind:'shield',name:'冲锋盾',id:m.id+'-plate',a,b:0,w:16,h:110,angle:m.theta,
      x:m.x+Math.cos(m.theta)*a,y:m.y+Math.sin(m.theta)*a,hp:plate,maxHp:plate,dead:false});
    bossMoment(s,m,'charge');
  }
  function tickConvoy(s,m,dt){
    const g=s.field.gold;
    if(g.state==='coming'){
      if(!m.parts.some(p=>!p.dead&&withinRange(s,p)))return;
      g.state='open';
      markConvoy(s,s.priority);
      log(s,'gold-open',{lane:m.lane});
    }else if(g.state==='open'||g.state==='marked'){
      g.left=Math.max(0,g.left-dt);
      if(!g.left)finishConvoy(s,m,false);
    }
  }
  function selectLane(s,id) {if(!['workshop',...live].includes(s.phase)||!['auto',...s.lanes].includes(id))return false;
    if(s.command&&live.includes(s.phase)){
      const ok=concentrate(s,id);
      if(ok&&s.field?.repairFocus)delete s.field.repairFocus;
      return ok;
    }
    if(s.field?.repairFocus)delete s.field.repairFocus;
    markConvoy(s,id);
    if(s.priority!==id){s.priority=id;s.stats.turns++;log(s,'lane-selected',{lane:id});}return true;}
  // A shield can shatter just before the chassis crosses the range circle.
  // Hold the order across that gap without changing who can actually be hit.
  function orderAvailable(s,lane){
    const g=s.field?.gold;
    if(g?.lane===lane&&(g.state==='open'||g.state==='marked')||threats(s).some(t=>t.lane===lane))return true;
    // Keep a paid order alive while the reserved bay follows a broken front shield
    // through the edge of the circle. Neither targeting nor the four-second cap changes.
    return !!(s.field?.wanted&&s.command?.lane===lane&&s.machines.some(m=>!m.dead&&!m.gold&&m.lane===lane&&
      m.parts.some(p=>!p.dead&&p.kind===s.field.wanted&&homeDistance(s,p)<=CitadelConfig.attackRange+80)));
  }
  function concentrate(s,lane){
    const c=s.command;if(!c||s.phase!=='wave'||!['auto',...s.lanes].includes(lane))return false;
    if(lane==='auto'){if(c.lane){log(s,'command-ended',{lane:c.lane,reason:'cancel'});c.lane=null;c.remaining=0;s.priority='auto';s.volley=null;}return true;}
    if(c.remaining>0||c.charges<=0||!orderAvailable(s,lane))return false;
    markConvoy(s,lane);
    c.charges--;c.lane=lane;c.remaining=CitadelConfig.commandSpec(s.level,fieldOrders(s)).seconds;s.priority=lane;s.volley=null;s.served=[];
    if(rallying(s))sideBow(s,lane);
    if(s.assault?.fieldBatteries)s.field.firstBatteryOrder??={lane,focus:s.focus};
    if(s.review)s.review.commands++;
    s.stats.commands=(s.stats.commands??0)+1;s.stats.turns++;log(s,'command-started',{lane,focus:s.focus,...(c.feedback?{order:s.stats.commands,wave:s.wave}:{})});return true;
  }
  function commandNotice(s){const c=s.command;if(!c)return null;const ended=[...s.events].reverse().find(e=>e.kind==='command-ended'&&s.clock-e.at<2.6);return {active:c.remaining>0,ended:!!ended,lane:c.lane,remaining:c.remaining,charges:c.charges,text:c.remaining>0?`${CitadelConfig.directions[c.lane].name}集火 · ${Math.ceil(c.remaining)}秒 · 其余道路减防`:ended?'集火结束 · 武器已恢复分守':!c.charges?'本波指令已用完 · 武器自动分守':c.training?`试令 · 点道路集火4秒，余${c.charges}次`:`点道路集火4秒 · 本波剩${c.charges}次`};}
  const breachBonus=(s,m)=>s.level===6&&supportWave(s)&&s.machines.some(o=>o!==m&&o.leaked&&o.rush?.phase==='charge')?4:0;
  function flankGuard(s,t){
    return s.field?.formation==='flanks'&&t.elite&&t.type==='runner'&&!t.frozen&&
      s.field.gold?.state!=='marked'&&s.field.gold?.state!=='caught'&&
      !(s.command?.remaining&&s.command.lane===t.lane)&&s.enemies.some(e=>e!==t&&e.elite&&!e.dead&&e.lane===t.lane&&Math.abs(e.d-t.d)<74);
  }
  function convoyArmor(s,m){
    return s.field?.formation==='convoy'&&!m.cracked&&!m.frozen&&s.loadout.item!=='breaker'&&
      CitadelConfig.school(s.refit?.selected)!=='royal';
  }
  function convoyBoost(s,m){
    return s.field?.formation==='convoy'&&!m.cracked&&!m.slow&&!m.frozen&&
      !rallying(s)&&!m.dead&&s.machines.some(o=>o!==m&&o.dead)&&m.parts.some(p=>!p.dead&&withinRange(s,p));
  }
  function chargeImpact(s,m,speedFactor){
    if(m.rush.phase==='broken')return CitadelConfig.vehicles.ram.impact;
    if(s.assault?.expedition||s.level===11)return m.impact;
    // A second unbroken ram hits the breach left by the first. Keep this
    // tied to the saved machine state, including after an app suspension.
    return Math.ceil(m.impact*speedFactor)+breachBonus(s,m);
  }
  const slowFactor=m=>m.slow>0?m.slowFactor??.6:1;
  function twinAid(s,m){
    if(!m.bond)return null;
    return s.machines.find(other=>other!==m&&other.bond&&other.fire&&!other.dead&&!(other.frozen>0))?.bond;
  }
  const enraged=(s,m)=>!!(m.bond&&m.fire&&!m.dead&&s.machines.some(other=>other!==m&&other.bond&&other.dead&&!other.leaked));
  const loadingRate=(s,m)=>enraged(s,m)?1.32:twinAid(s,m)==='red'?1.16:s.level===13&&s.field?.escort&&s.focus==='cannon'&&!s.field.repairFocus ? .7 : 1;
  const chilledBattery=(s,m)=>s.assault?.fieldBatteries&&s.loadout.item==='frost'&&m.slow>0&&s.command?.lane===m.lane&&s.focus==='cannon';
  // Road distance keeps a bend or adjacent lane from sharing an aura.
  // Derive it from live units so a freeze, kill or leak takes effect immediately.
  // In-progress saves with the original 16k horns keep their old focus bonus.
  const priorHorns={...CitadelConfig.supportWaves[16],bonus:60};
  function supportWave(s){
    if(s.assault?.supportVersion!==1)return null;
    return s.level===16&&!s.assault.reinforcedHorns?priorHorns:CitadelConfig.supportWaves[s.level];
  }
  const activeSupport=(s,e)=>e.support&&!e.dead&&e.hp>0&&!e.frozen&&withinRange(s,e);
  const supportedBy=(e,leader)=>!e.support&&!e.kind&&!e.parts&&!e.dead&&e.lane===leader.lane&&Math.abs(e.d-leader.d)<=125;
  function pressureNotice(s){
    if(!s.command&&!s.assault?.pacingVersion||s.phase!=='wave')return null;
    if(s.assault?.runnerSlowCap){
      const close=s.enemies.filter(e=>!e.dead&&e.elite&&e.type==='runner'&&withinRange(s,e)).length;
      if(close)return {text:'圈内金标 '+close+'兵 · 减速上限'+s.assault.runnerSlowCap+'%'};
    }
    if(s.assault?.fieldBatteries||s.assault?.expedition&&s.level===19){
      const battery=s.machines.filter(m=>!m.dead&&m.fire&&m.d>=(m.stopD??Infinity)-1e-7).sort((a,b)=>b.stoneDamage-a.stoneDamage||a.fireIn-b.fireIn)[0];
      if(battery?.frozen>0)return {text:CitadelConfig.directions[battery.lane].name+' · 冻结中，投石暂停'};
      if(battery)return {text:`${CitadelConfig.directions[battery.lane].name} · ${chilledBattery(s,battery)?'寒霜延缓投石':`投石${Math.max(1,Math.ceil(battery.fireIn/loadingRate(s,battery)))}秒`} · 每击损${battery.stoneDamage}城防`};
    }
    if(fieldRush(s)){
      const ram=s.machines.filter(m=>!m.dead&&['windup','charge'].includes(m.rush?.phase)).sort((a,b)=>a.rush.left-b.rush.left||b.impact-a.impact)[0];
      if(ram){const lane=CitadelConfig.directions[ram.lane].name;return {text:`${lane}${ram.rush.phase==='windup'?`蓄势${Math.ceil(ram.rush.left)}秒`:'盾车冲锋'} · ${breachBonus(s,ram)?'连撞':'撞击'}${chargeImpact(s,ram,slowFactor(ram))}城防`};}
    }
    for(const m of s.machines.filter(m=>!m.dead)){
      const lane=CitadelConfig.directions[m.lane].name;
      if(m.rush?.phase==='windup')return {text:`${lane}盾车蓄势${Math.ceil(m.rush.left)}秒 · 破盾可停冲`};
      if(m.fire&&m.d>=(m.stopD??Infinity)-1e-7)return {text:`${lane}投石${Math.max(1,Math.ceil(m.fireIn))}秒 · 每击损${m.stoneDamage??2}城防`};
      if(m.spawnArmed&&m.parts.some(p=>p.kind==='horn'&&!p.dead))return {text:`${lane}号角${Math.max(1,Math.ceil(m.spawnIn))}秒 · 来援${m.burst??1}名${m.reinforcementLead?'前投':''}${m.reinforcement?.elite?'金标兵':m.reinforcement?.type==='runner'?'疾跑兵':'步兵'}`};
    }
    return null;
  }
  // Observers report the present battlefield, never future queues or a
  // recommended order. A frozen or still-moving battery has no live countdown.
  function battleIntel(s){
    const inBattle=s.phase==='wave',coverage=commandCoverage(s),roads=inBattle?threats(s):[];
    return s.lanes.map(lane=>{
      const troops=s.enemies.filter(e=>!e.dead&&e.lane===lane),cars=s.machines.filter(m=>!m.dead&&m.lane===lane),facts=[];
      if(inBattle)for(const m of cars){
        if(m.repair){
          const ready=repairTarget(s,m),r=m.repair,locked=s.field.repairFocus===m.id;
          facts.push({kind:'repair',state:!r.charges?'spent':locked?'blocked':m.frozen>0?'frozen':ready?'ready':'march',machine:m.id,
            seconds:ready&&!m.frozen?Math.ceil(r.left):null,text:locked?'修理中断':r.charges?'修理车余'+r.charges+'次':'修理耗尽'});
        }
        if(m.squad==='split'&&m.parts.some(p=>p.kind==='horn'&&!p.dead)&&withinRange(s,m)){
          facts.push({kind:'split',state:'ready',seconds:null,machine:m.id,text:'车毁跳出3兵'});
        }
        if(m.gold&&s.field.gold.state!=='missed'){
          const g=s.field.gold,coming=g.state==='coming',seconds=coming?null:Math.ceil(g.left);
          facts.push({kind:'gold',state:coming?'march':'ready',seconds,machine:m.id,
            text:coming?'金车行军中':(g.state==='marked'?'已锁定':'金车')+seconds+'秒'});
        }
        for(const p of m.parts.filter(p=>!p.dead&&['horn','cannon'].includes(p.kind))){
          const cannon=p.kind==='cannon';if(cannon&&!m.fire)continue;
          const near=withinRange(s,p),armed=cannon?m.d>=(m.stopD??Infinity)-1e-7:m.spawnArmed!==false;
          const state=!near?'march':(m.frozen??0)>0?'frozen':!armed?'deploy':'ready',seconds=state==='ready'?Math.max(1,Math.ceil(cannon?m.fireIn/loadingRate(s,m):m.spawnIn)):null;
          const text=(cannon?'投石':m.boss==='fortress'?'兵舱':'增援')+(state==='march'?'行军中':state==='frozen'?'冻结中':state==='deploy'?'架设中':seconds+'秒');
          facts.push({kind:p.kind,state,seconds,part:p.id,machine:m.id,text:cannon&&(s.field||s.assault?.expedition)?`${text} · 损${m.stoneDamage??2}${chilledBattery(s,m)?' · 减速':''}`:text});
        }
        if(m.rush?.phase==='windup'||(m.boss||fieldRush(s))&&m.rush?.phase==='charge'){
          const seconds=Math.max(0,Math.ceil(m.rush.left));
          const status=seconds?`冲锋${seconds}秒`:'冲锋中';
          facts.push({kind:'shield',state:'ready',seconds,machine:m.id,text:fieldRush(s)?`${status} · ${breachBonus(s,m)?'连撞':'撞击'}${chargeImpact(s,m,slowFactor(m))}`:status});
        }
      }
      for(const e of troops)if(e.squad&&withinRange(s,e)){
        const text={rider:'宝藏骑兵',banner:'旗手催行',guard:'重甲护卫'}[e.squad];
        if(!facts.some(f=>f.kind===e.squad))facts.push({kind:e.squad,state:e.frozen?'frozen':'ready',seconds:null,text:e.frozen?'冻结中':text});
      }
      for(const e of troops)if(e.support&&withinRange(s,e)){
        const pause=e.frozen>0;
        facts.push({kind:e.support,state:pause?'frozen':'ready',seconds:null,text:(e.support==='drum'?'战鼓':'护卫')+(pause?'冻结中':e.support==='drum'?'加速':'减伤')});
      }
      const names=[...new Set(facts.map(f=>f.kind))],brief=names.map(kind=>{
        const same=facts.filter(f=>f.kind===kind).sort((a,b)=>Number(a.state==='march')-Number(b.state==='march')||(a.seconds??Infinity)-(b.seconds??Infinity));return same[0].text+(same.length>1?'等'+same.length+'处':'');
      }).join('／');
      const inRange=roads.some(t=>t.lane===lane),assigned=coverage.find(r=>r.lane===lane)?.heads??s.heads.filter((h,i)=>h.lane===lane&&(CitadelConfig.cannonHead(s.loadout,i)?cannonTarget(s,lane):targets(s,lane)[0])).length;
      return {lane,infantry:troops.length,vehicles:cars.length,inRange,heads:inRange?assigned:0,focused:!!s.command?.remaining&&s.command.lane===lane,facts,brief:brief||(inRange?(troops.length?'步兵接近':'车队接近'):troops.length||cars.length?'未入射程':'暂无敌军')};
    });
  }
  function battleReview(s){
    const boss=s.machines.find(m=>m.boss);
    if(boss&&['beast','fortress'].includes(boss.boss)&&['won','lost'].includes(s.phase)){
      const fact=boss.name+' · '+(boss.dead?bossStatus(boss):'未击破');
      const advice=boss.boss==='beast'?'第二发前拆架，可削弱冲锋盾':'主舱出两兵，副舱出一兵，拆车架全停';
      return {fact,detail:advice,advice};
    }
    if(!(s.assault?.expedition&&s.level===18||[16,19].includes(s.level)||s.level===14&&s.assault?.siegeVersion)||!['won','lost'].includes(s.phase))return null;
    const loss=debrief(s),r=s.review,won=s.phase==='won';
    if(s.assault?.expedition&&s.level===18){
      const broken=s.machines.some(m=>m.rush&&m.parts.some(p=>p.kind==='shield'&&p.dead));
      return {fact:(broken?'重盾击破':'重盾仍在')+' · 撞城损失'+loss.totals.vehicle+'点',detail:'增援'+s.stats.reinforcements+'兵 · 剩余城防'+s.lives,advice:'盾车蓄势或冲锋时，集火破盾增伤70%'};
    }
    if(s.assault?.fieldBatteries){
      const order=s.field.firstBatteryOrder,lanes=s.field.disarmedBatteries??[];
      const first=order?`首令${CitadelConfig.directions[order.lane].name}${{hull:'拆车架',horn:'断援',cannon:'废炮'}[order.focus]}`:'自动分守';
      const result=lanes.length?` · 集火停炮${lanes.length}处`:s.field.delayedBattery?' · 寒霜推迟发射':'';
      return {fact:`${first}${result}`,advice:loss.totals.stone?'重炮每击损8城防 · 比较首令与补救时机':'首通缴获破城铁矢Ⅱ · 下关拆部件可带动裂损',detail:`投石造成${loss.totals.stone}点损失 · 剩余城防${s.lives}`};
    }
    const fact=won&&r?.cannons?`末波集火 · 废炮${r.cannons}处`:won&&r?.horns?`末波集火 · 断援${r.horns}处`:loss.dominant?`${{infantry:'漏兵',vehicle:'撞城',stone:'投石'}[loss.dominant]}造成${loss.totals[loss.dominant]}点损失`:s.stats.maxBlastKills>=3?`本关殉爆 · 一爆${s.stats.maxBlastKills}杀`:`本关来援${s.stats.reinforcements}名 · 剩余城防${s.lives}`;
    const advice=loss.dominant==='stone'?'下次可试：优先废投石，再分守清兵':loss.dominant==='infantry'?'下次可试：散射或寒霜，集火时留意漏兵':loss.dominant==='vehicle'?'下次可试：贯穿配铁矢，集中拆车':s.level===16?(s.loadout.item==='bomb'?'换法可试：铁矢拆车，比较断援顺序':'换法可试：连爆清群，接住号角增援'):(s.loadout.item==='breaker'?'换法可试：寒霜留敌，再分守清群':'换法可试：铁矢先拆车，比较废炮顺序');
    return {fact,advice,detail:`本关来援${s.stats.reinforcements}名 · 投石命中${s.stats.castleHits}次`,recorded:!!r};
  }
  function focus(s,id) {if(!['hull','horn','cannon'].includes(id))return false;if(s.field?.repairFocus)delete s.field.repairFocus;if(s.command&&s.focus!==id)s.volley=null;s.focus=id;return true;}
  function focusOptions(s){
    const kinds=new Set(s.machines.filter(m=>!m.dead).flatMap(m=>m.parts.filter(p=>!p.dead).map(p=>p.kind)));
    for(const q of s.queue.filter(q=>q.kind==='vehicle')){if(q.horn)kinds.add('horn');if(q.fire)kinds.add('cannon');}
    return ['hull',...['horn','cannon'].filter(kind=>kinds.has(kind))];
  }
  function cycleFocus(s){
    const options=focusOptions(s),current=options.includes(s.focus)?s.focus:'hull';
    return options.length>1&&focus(s,options[(options.indexOf(current)+1)%options.length]);
  }
  function dismantleNotice(s){
    // Older snapshots used the part kind as the event name; accept both shapes
    // without rewriting a saved battle or inventing a destroyed part.
    const part=e=>e?.kind==='part-destroyed'?e.part:e?.kind;
    // Events round to hundredths; accept that rounding on the first frame.
    const recent=[...s.events].reverse().find(e=>['shield','horn','cannon'].includes(part(e))&&s.lanes.includes(e.lane)&&Number.isFinite(e.at)&&s.clock+.006>=e.at&&s.clock-e.at<3.2);
    if(!recent)return null;
    if(recent.cabin)return {kind:'horn',lane:recent.lane,text:recent.cabin+'已拆 · '+(recent.troopsLeft?'每轮还出'+recent.troopsLeft+'兵':'双舱已停')};
    return {kind:part(recent),lane:recent.lane,text:`${CitadelConfig.directions[recent.lane].name} · ${{shield:'盾已破，箭路打通',horn:'号角已毁，停止增援',cannon:'投石架已毁，停止炮击'}[part(recent)]}`};
  }
  function commandResult(s){
    const e=[...s.events].reverse().find(e=>['part-destroyed','command-intercepted'].includes(e.kind)&&e.order&&e.wave===s.wave&&s.clock+.006>=e.at&&s.clock-e.at<3.2);
    if(!e)return null;
    if(e.cabin)return {lane:e.lane,part:e.part,order:e.order,text:CitadelConfig.directions[e.lane].name+' · '+e.cabin+'已拆，'+(e.troopsLeft?'每轮还出'+e.troopsLeft+'兵':'双舱已停')};
    if(e.kind==='command-intercepted')return {lane:e.lane,order:e.order,text:`${CitadelConfig.directions[e.lane].name}集火 · 击破金标疾跑兵`};
    const result=e.stoppedRush?'破盾，冲锋已止':e.part==='shield'?'破盾，箭路打通':e.part==='horn'?'断援，停止出兵':e.part==='cannon'?'废炮，停止投石':e.silenced?.length?'拆车，整车停工':'拆毁车架';
    return {lane:e.lane,part:e.part,order:e.order,text:`${CitadelConfig.directions[e.lane].name}集火 · ${result}`};
  }
  function commandCoverage(s){
    if(!s.command?.remaining||s.phase!=='wave')return [];
    return threats(s).map(t=>({...t,focused:t.lane===s.command.lane,heads:s.heads.filter((h,i)=>h.lane===t.lane&&(CitadelConfig.cannonHead(s.loadout,i)?cannonTarget(s,t.lane):targets(s,t.lane)[0])).length}));
  }
  const homeDistance=(s,t)=>Math.hypot(t.x-s.home.x,t.y-s.home.y);
  function threats(s) {
    const units=[...s.enemies.filter(e=>!e.dead&&withinRange(s,e)),...s.machines.filter(m=>!m.dead&&m.parts.some(p=>!p.dead&&withinRange(s,p)))];
    return s.lanes.map(lane=>({lane,distance:Math.min(...units.filter(e=>e.lane===lane).map(e=>homeDistance(s,e)))})).filter(t=>Number.isFinite(t.distance)).sort((a,b)=>a.distance-b.distance);
  }
  function threatLane(s) {
    const list=threats(s);
    if(s.command?.remaining>0&&list.some(t=>t.lane===s.command.lane))return s.command.lane;
    if(list[0]?.distance<120)return list[0].lane;
    return list.find(t=>t.lane===s.priority)?.lane??list[0]?.lane??(s.priority!=='auto'?s.priority:s.lanes[0]);
  }
  function targets(s,lane=threatLane(s)) {
    const infantry=s.enemies.filter(e=>!e.dead&&e.lane===lane&&withinRange(s,e)).sort((a,b)=>homeDistance(s,a)-homeDistance(s,b));
    const machines=s.machines.filter(m=>!m.dead&&m.lane===lane&&m.parts.some(p=>!p.dead&&withinRange(s,p))).sort((a,b)=>homeDistance(s,a)-homeDistance(s,b));
    const ordered=s.command?.remaining>0&&s.command.lane===lane;
    const raiders=ordered&&s.assault?.fieldFlanks?infantry.filter(e=>e.elite&&e.type==='runner'):[];
    const rushing=m=>m.rush?.phase==='windup'||(fieldRush(s)||m.boss==='beast'||m.boss==='crown')&&m.rush?.phase==='charge'&&m.parts.some(p=>p.kind==='shield'&&!p.dead);
    if(ordered){const score=m=>rushing(m)?0:m.parts.some(p=>!p.dead&&p.kind===s.focus&&withinRange(s,p))?1:2;machines.sort((a,b)=>score(a)-score(b)||homeDistance(s,a)-homeDistance(s,b));}
    const parts=machines.flatMap(m=>{const parts=m.parts.filter(p=>!p.dead&&withinRange(s,p)),chosen=(ordered||m.boss==='beast'||m.boss==='crown')&&rushing(m)?parts.findLast(p=>p.kind==='shield')??parts[0]:parts.find(p=>p.kind===s.focus)??parts.find(p=>p.kind==='hull')??parts[0];return [chosen,...parts.filter(p=>p!==chosen)];});
    const escort=machines.find(m=>m.screen&&(rallying(s)||s.priority===lane));
    if(escort){
      const lead=parts.filter(p=>escort.parts.includes(p)).sort((a,b)=>Number(b.kind==='shield')-Number(a.kind==='shield'));
      return [...lead,...parts.filter(p=>!escort.parts.includes(p)),...infantry];
    }
    if(s.field?.repairFocus&&s.priority===lane){
      const cart=machines.find(m=>m.id===s.field.repairFocus&&m.repair?.charges);
      if(cart){
        const marked=parts.filter(p=>cart.parts.includes(p));
        return [...marked,...parts.filter(p=>!cart.parts.includes(p)),...infantry];
      }
    }
    if(s.field?.chainRank!==undefined&&s.wave===3&&s.level===8&&s.focus==='horn'){
      const horn=parts.find(p=>p.kind==='horn');
      if(horn)return [horn,...parts.filter(p=>p!==horn),...infantry];
    }
    if(s.field?.escort&&s.level===13&&s.focus==='cannon'){
      const cannon=parts.find(p=>p.kind==='cannon');
      if(cannon)return [cannon,...parts.filter(p=>p!==cannon),...infantry];
    }
    if(raiders.length)return [...raiders,...infantry.filter(e=>!raiders.includes(e)),...parts];
    if(ordered&&supportWave(s))infantry.sort((a,b)=>Number(!!b.support)-Number(!!a.support));
    if(ordered&&parts.length)return [...parts,...infantry];
    if(infantry[0]&&(!machines[0]||homeDistance(s,infantry[0])<=homeDistance(s,machines[0])))return [...infantry,...parts];
    return [...parts,...infantry];
  }
  function bowTargets(s,lane){
    const list=targets(s,lane);if(s.loadout.batteryVersion!==2)return list;
    // Do not waste fast arrows on far fragile troops already covered by an
    // incoming shell. Near-gate threats and all vehicle parts stay available.
    const shells=s.bullets.filter(b=>b.shell&&b.shellInfantry&&!b.dead);
    return list.filter(t=>t.kind||homeDistance(s,t)<120||!shells.some(b=>t.hp<=b.power*b.splash-(t.armor??0)&&Math.hypot(t.x-(b.ox+b.dx*b.flight),t.y-(b.oy+b.dy*b.flight))<=b.radius-10));
  }
  function allocation(s) {
    const list=threats(s).filter(t=>s.loadout.batteryVersion!==2||bowTargets(s,t.lane).length);if(!list.length)return null;
    const available=s.heads.map((_,i)=>i).filter(i=>!CitadelConfig.cannonHead(s.loadout,i)||s.loadout.batteryVersion!==2&&s.clock>=(s.cannonReadyAt??0));
    if(!available.length)return null;
    if(s.command?.remaining>0&&list.some(t=>t.lane===s.command.lane)){
      const lane=s.command.lane,other=list.find(t=>t.lane!==lane),keep=other&&available.length>1?available.at(-1):null;
      return {jobs:available.map(head=>({head,lane:head===keep?other.lane:lane})),served:[]};
    }
    const ordered=[...list].sort((a,b)=>(a.distance<120?-1:a.lane===s.priority?0:1)-(b.distance<120?-1:b.lane===s.priority?0:1)||a.distance-b.distance);
    const cannonLane=s.loadout.batteryVersion===2&&list.length>1&&s.clock-s.heads[0].firedAt<=CitadelConfig.interval(s.loadout.speed,s.heads.length)*1.1?s.heads[0].lane:null;
    let served=s.served.filter(lane=>list.some(t=>t.lane===lane));if(cannonLane&&!served.includes(cannonLane))served.push(cannonLane);const selected=[];
    while(selected.length<Math.min(available.length,list.length)) {
      let candidates=ordered.filter(t=>!selected.includes(t.lane)&&!served.includes(t.lane));
      if(!selected.length&&list[0].distance<120)candidates=[list[0]];
      if(!candidates.length){served=cannonLane?[cannonLane]:[];candidates=ordered.filter(t=>!selected.includes(t.lane)&&!served.includes(t.lane));if(!candidates.length){served=[];candidates=ordered.filter(t=>!selected.includes(t.lane));}}
      const lane=candidates[0].lane;selected.push(lane);if(!served.includes(lane))served.push(lane);
    }
    const lanes=[...selected];while(lanes.length<available.length)lanes.push(list[0].lane);
    const mounts=CitadelConfig.mounts(s.heads.length),free=[...available],jobs=[];
    // Keep a head on its existing road where possible, then minimize rotation.
    for(const lane of lanes){const t=(s.loadout.batteryVersion===2?bowTargets(s,lane):targets(s,lane))[0];free.sort((a,b)=>Number(s.heads[b].lane===lane)-Number(s.heads[a].lane===lane)||Math.abs(delta(s.heads[a].angle,Math.atan2(t.y-s.home.y-mounts[a].y,t.x-s.home.x-mounts[a].x)))-Math.abs(delta(s.heads[b].angle,Math.atan2(t.y-s.home.y-mounts[b].y,t.x-s.home.x-mounts[b].x))));jobs.push({head:free.shift(),lane});}
    return {jobs,served};
  }
  function projectile(s,angle,power,extra={}) {
    const b={id:s.nextId++,shot:s.nextId,x:s.home.x,y:s.home.y,ox:s.home.x,oy:s.home.y,dx:Math.cos(angle),dy:Math.sin(angle),
      speed:500,power,left:1,max:1,hits:[],kind:'main',phase:'out',travel:0,range:CitadelConfig.attackRange,dead:false,...extra};
    if(refit(s)&&!b.rocket&&!['support','royal','side'].includes(b.kind))b.refit=s.refit.selected;
    if(b.kind==='main'&&s.command?.feedback&&s.command.remaining>0&&b.lane===s.command.lane){b.commandOrder=s.stats.commands;b.commandLane=s.command.lane;b.commandWave=s.wave;}
    s.bullets.push(b);return b;
  }
  function bonusRocket(s,head,lane,target,origin){
    if(head!==0||s.rockets?.version!==2||s.rockets.ammo<=0)return;
    const spec=CitadelConfig.rocket,shot=s.nextId++,a=Math.atan2(target.y-origin.y,target.x-origin.x);
    projectile(s,a,CitadelConfig.power(s.loadout.attack)*spec.power,{...origin,ox:origin.x,oy:origin.y,shot,head,lane,rocket:true,target:target.id,speed:spec.speed,splash:spec.splash,radius:spec.radius,flight:Math.hypot(target.x-origin.x,target.y-origin.y)});
    s.rockets.ammo--;s.stats.rocketShots=(s.stats.rocketShots??0)+1;
    fx(s,'rocket-launch',origin.x,origin.y,{life:.55,remaining:.55,ordinal:spec.rounds-s.rockets.ammo});
    log(s,'rocket-fired',{head,lane,ammo:s.rockets.ammo,bonus:true});
    if(!s.rockets.ammo)fx(s,'rocket-empty',s.home.x,s.home.y,{life:1.8,remaining:1.8});
  }
  function fire(s,head,lane,chosen=null) {
    const list=s.loadout.batteryVersion===2&&!CitadelConfig.cannonHead(s.loadout,head)?bowTargets(s,lane):targets(s,lane),t=chosen??list[0],mount=CitadelConfig.mounts(s.heads.length)[head],origin={x:s.home.x+mount.x,y:s.home.y+mount.y};
    const bannerBoost=buff(s,'banner')&&s.volley?.jobs.filter(j=>j.lane===lane).length>=2;
    const p=s.loadout,evolved=CitadelConfig.evolved(p),power=CitadelConfig.power(p.attack)*(bannerBoost?1.25:1)*(s.haul?.sealUntil>s.clock?1.5:1);
    const shot=s.nextId++;s.stats.headShots++;s.heads[head].firedAt=s.clock;milestone(s,'firstShot');
    if(head===0&&s.rockets?.version===1&&s.rockets.ammo>0){
      const spec=CitadelConfig.rocket,a=Math.atan2(t.y-origin.y,t.x-origin.x);
      projectile(s,a,power*spec.power,{...origin,ox:origin.x,oy:origin.y,shot,head,lane,rocket:true,target:t.id,speed:spec.speed,splash:spec.splash,radius:spec.radius,flight:Math.hypot(t.x-origin.x,t.y-origin.y)});
      s.rockets.ammo--;s.stats.rocketShots=(s.stats.rocketShots??0)+1;log(s,'rocket-fired',{head,lane,ammo:s.rockets.ammo});
      if(p.artillery){s.cannonReadyAt=s.clock+CitadelConfig.cannonReload(p);s.stats.cannonShots=(s.stats.cannonShots??0)+1;}
      return true;
    }
    if(CitadelConfig.cannonHead(p,head)){
      const spec=CitadelConfig.artillery,a=Math.atan2(t.y-origin.y,t.x-origin.x);
      projectile(s,a,power*spec.power,{...origin,ox:origin.x,oy:origin.y,shot,head,lane,shell:true,...(p.batteryVersion===2?{shellInfantry:!t.kind}:{}),speed:spec.speed,splash:spec.splash,radius:spec.radius,flight:Math.hypot(t.x-origin.x,t.y-origin.y)});
      s.cannonReadyAt=s.clock+(p.batteryVersion===2?CitadelConfig.cannonReload(p):CitadelConfig.interval(p.speed,s.heads.length)*spec.reload)*(refit(s)?.reload??1);
      s.stats.cannonShots=(s.stats.cannonShots??0)+1;log(s,'cannon-fired',{head,lane});bonusRocket(s,head,lane,t,origin);return true;
    }
    const count=p.weapon==='fan'?(evolved?5:3):p.weapon==='pierce'&&evolved?2:1;
    for(let i=0;i<count;i++) {
      const target=p.weapon==='fan'?list[i%list.length]:t;
      const a=Math.atan2(target.y-origin.y,target.x-origin.x),capacity=p.weapon==='pierce'?(evolved?6:4):1;
      const rail=evolved&&p.weapon==='pierce'?(i*2-1)*7:0,x=origin.x-Math.sin(a)*rail,y=origin.y+Math.cos(a)*rail;
      projectile(s,a,power*(p.weapon==='fan'?.67:p.weapon==='pierce'?1.08:1.2),{x,y,ox:x,oy:y,shot,head,lane,left:capacity,max:capacity,return:p.core==='return',split:p.core==='split'});
    }
    bonusRocket(s,head,lane,t,origin);
    return true;
  }
  function delta(a,b) {return Math.atan2(Math.sin(b-a),Math.cos(b-a));}
  function cannonTarget(s,lane){
    const list=targets(s,lane),first=list[0];if(!first)return null;
    if(!first.kind&&homeDistance(s,first)>=120&&first.hp<CitadelConfig.power(s.loadout.attack)*.6){
      return list.find(t=>!t.kind&&t.hp>first.hp&&homeDistance(s,t)<=homeDistance(s,first)+48)??first;
    }
    return first;
  }
  // Read the head's current aim, never its requested focus alone. A target
  // which has died/moved since the last update is omitted until reacquired.
  // The lead ray uses the same rotated rectangles and first rail as fire().
  function aiming(s){
    if(s.phase!=='wave')return [];
    const mounts=CitadelConfig.mounts(s.heads.length),units=all(s),p=s.loadout;
    return s.heads.flatMap((h,head)=>{
      if(!h.lane)return [];
      const cannon=CitadelConfig.cannonHead(p,head),target=cannon&&p.batteryVersion===2?cannonTarget(s,h.lane):(p.batteryVersion===2?bowTargets(s,h.lane):targets(s,h.lane))[0];
      if(!target)return [];
      const origin={x:s.home.x+mounts[head].x,y:s.home.y+mounts[head].y},a=Math.atan2(target.y-origin.y,target.x-origin.x);
      if(Math.abs(delta(h.aim,a))>.015)return [];
      const missile=head===0&&s.rockets?.version===1&&s.rockets.ammo>0,pierce=!cannon&&!missile&&p.weapon==='pierce',rail=pierce&&CitadelConfig.evolved(p)?-7:0;
      const from={x:origin.x-Math.sin(a)*rail,y:origin.y+Math.cos(a)*rail},to={x:target.x-Math.sin(a)*rail,y:target.y+Math.cos(a)*rail};
      const end=segment(from.x,from.y,to.x,to.y,target)??1;
      const hits=units.filter(t=>t.id!==target.id&&withinRange(s,t)).map(t=>({t,hit:segment(from.x,from.y,to.x,to.y,t)})).filter(x=>x.hit!==null&&x.hit<end).sort((a,b)=>a.hit-b.hit);
      const capacity=pierce?(CitadelConfig.evolved(p)?6:4):1,shield=hits.slice(0,capacity).find(x=>x.t.kind==='shield');
      return [{head,lane:h.lane,target,from,turning:Math.abs(delta(h.angle,h.aim))>.14,shield:shield?.t??null,through:!!shield&&pierce&&hits.indexOf(shield)<capacity-1,
        intercept:shield?{x:from.x+(to.x-from.x)*shield.hit,y:from.y+(to.y-from.y)*shield.hit}:null}];
    });
  }
  function aimNotice(s,aims=aiming(s)){
    const a=aims.find(a=>a.shield&&!a.through)??aims.find(a=>a.target.kind===s.focus)??aims.find(a=>a.target.kind);
    if(!a)return null;
    const lane=CitadelConfig.directions[a.lane].name,name=a.target.name??CitadelConfig.troops[a.target.type].name;
    return {head:a.head,target:a.target.id,blocked:!!a.shield&&!a.through,text:`${lane} · ${a.turning?'转向':'瞄准'}${name}${a.shield?(a.through?' · 贯穿木盾':s.loadout.weapon==='fan'&&!CitadelConfig.cannonHead(s.loadout,a.head)?' · 主箭受盾':' · 木盾挡路'):''}`};
  }
  function cannonBattery(s,dt){
    const h=s.heads[0],lane=threatLane(s),target=cannonTarget(s,lane);if(!target)return;
    const mount=CitadelConfig.mounts(s.heads.length)[0];h.lane=lane;h.aim=Math.atan2(target.y-s.home.y-mount.y,target.x-s.home.x-mount.x);
    h.angle+=Math.sign(delta(h.angle,h.aim))*Math.min(Math.abs(delta(h.angle,h.aim)),dt*5.2);
    if(s.clock>=(s.cannonReadyAt??0)&&Math.abs(delta(h.angle,h.aim))<=.14){fire(s,0,lane,target);s.stats.shots++;log(s,'battery-fired',{lanes:[lane],cannon:true});}
  }
  // Derived from the two choices so no permanent bonus leaks into the next map.
  function doctrine(s){
    if(!s.field||s.trial||s.wave!==3||!s.blueprint||s.blueprint==='stock')return;
    const id=CitadelConfig.blueprints[s.blueprint]?.school;
    if(id===CitadelConfig.school(s.refit?.selected))return id;
  }
  function proc(s,count){
    if(!count)return;
    const f=s.field;
    f.procs=(f.procs??0)+1;
    f.procAt=s.clock;
    log(s,'doctrine',{id:doctrine(s),count});
  }
  // Propagation is local, capped, and never recursively calls damage on death.
  function spread(s,t,id){
    const ice=id==='frost';
    if(ice?!(t.frozen>0)||s.field.shatterUntil>s.clock:!(t.mark>0)||t.secondaryMark)return;
    let count=0;
    for(const e of s.enemies){
      if(e.dead||e===t||!withinRange(s,e)||Math.hypot(e.x-t.x,e.y-t.y)>92)continue;
      if(ice)e.frozen=Math.max(e.frozen??0,.55);
      else{
        if(e.mark>0)continue;
        e.mark=6;e.secondaryMark=true;
        fx(s,'relay',e.x,e.y,{life:.65,remaining:.65});
      }
      if(++count===(ice?4:2))break;
    }
    if(count&&ice){
      s.field.shatterUntil=s.clock+.5;
      fx(s,'ice-ring',t.x,t.y,{radius:85});
    }
    proc(s,count);
  }
  function fireBlueprint(s,lane){
    const id=s.blueprint,spec=CitadelConfig.blueprints[id];
    if(!spec||s.wave!==3)return;
    const n=s.field.cycles=(s.field.cycles??0)+1;
    if((n-1)%4)return;
    const t=targets(s,lane)[0];
    if(!t)return;
    const linked=doctrine(s);
    const power=CitadelConfig.power(s.loadout.attack)*(linked?1.25:1);
    const near=s.enemies.filter(e=>!e.dead&&withinRange(s,e)).sort((a,b)=>a.length-a.d-(b.length-b.d));
    if(id==='twin'||id==='seeker'){
      const goal=id==='seeker'?near[0]??t:t;
      if(linked==='blaze'&&!goal.kind){goal.mark=6;fx(s,'mark',goal.x,goal.y);}
      for(const offset of id==='twin'?[-13,13]:[0]){
        const x=s.home.x+offset,y=s.home.y-16;
        projectile(s,Math.atan2(goal.y-y,goal.x-x),power*(id==='seeker'?3:1.35),
          {kind:'royal',lane,blueprint:id,x,y,ox:x,oy:y,speed:540,target:goal.id});
      }
    }else if(id==='meteor')royalVolley(s,'meteor',1,s.lanes,linked?1.25:1);
    else if(id==='ice'){
      const unit=t.kind?s.machines.find(m=>m.parts.includes(t)):t;
      unit.frozen=Math.max(unit.frozen??0,.38);
      for(const e of near)if(Math.hypot(e.x-t.x,e.y-t.y)<85)e.frozen=Math.max(e.frozen??0,.7);
      fx(s,'ice-ring',t.x,t.y,{radius:85});
      damage(s,t,power,{kind:'blueprint'});
    }else if(!near.length){
      if(id==='chain')fx(s,'arc',s.home.x,s.home.y,{tx:t.x,ty:t.y,storm:true});
      else fx(s,'mark',t.x,t.y);
      damage(s,t,power,{kind:'blueprint'});
    }else if(id==='fire'){
      for(const e of near.slice(0,3)){
        e.mark=6;fx(s,'mark',e.x,e.y);
        damage(s,e,power*.75,{kind:'blueprint'});
      }
    }else{
      let last=s.home;
      const chain=s.field.combo;
      const extra=linked==='storm'&&chain&&s.clock-chain.last<=1.6?Math.min(4,Math.floor(chain.count/5)):0;
      proc(s,Math.min(extra,Math.max(0,near.length-4)));
      for(const e of near.slice(0,4+extra)){
        fx(s,'arc',last.x,last.y,{tx:e.x,ty:e.y,storm:true});
        damage(s,e,power,{kind:'blueprint'});last=e;
      }
    }
    log(s,'blueprint-fired',{id,cycle:n});
  }
  function battery(s,dt) {
    // Combo haste cannot multiply the rally burst. Normal vehicle drops keep their own bonus.
    const rally=rallying(s),gear=s.field?.supply?.id==='gear'&&s.field.supply.until>s.clock;
    const haste=s.field?.frenzy>s.clock ? .1 : 0;
    const gearBoost=gear||(!rally&&buff(s,'gear'));
    const boost=rally&&s.training?.level>=2&&coordinated(s) ? .1 : 0;
    const extra=(rally?CitadelConfig.rally.rate-1+charm(s,'gear')/100+boost:haste)+(gearBoost ? .2 : 0)+(s.haul?.until>s.clock ? .35 : 0)+(s.field?.drumUntil>s.clock ? .2 : 0);
    if(extra&&s.cannonReadyAt>s.clock)s.cannonReadyAt=Math.max(s.clock,s.cannonReadyAt-dt*extra);
    const independent=s.loadout.batteryVersion===2;if(independent)cannonBattery(s,dt);
    s.cooldown-=dt*(1+extra);
    const urgent=threats(s)[0];
    if(s.volley&&(s.volley.jobs.some(j=>!(independent?bowTargets(s,j.lane):targets(s,j.lane)).length)||!s.command?.remaining&&urgent?.distance<120&&!s.volley.jobs.some(j=>j.lane===urgent.lane)))s.volley=null;
    if(!s.volley)s.volley=allocation(s);
    const jobs=s.volley?.jobs??[];let aligned=!!jobs.length;
    for(let i=0;i<s.heads.length;i++){
      if(independent&&i===0)continue;
      const h=s.heads[i],job=jobs.find(j=>j.head===i),t=job&&(independent?bowTargets(s,job.lane):targets(s,job.lane))[0],mount=CitadelConfig.mounts(s.heads.length)[i];
      if(t){h.lane=job.lane;h.aim=Math.atan2(t.y-s.home.y-mount.y,t.x-s.home.x-mount.x);}
      h.angle+=Math.sign(delta(h.angle,h.aim))*Math.min(Math.abs(delta(h.angle,h.aim)),dt*5.2);
      if(job&&Math.abs(delta(h.angle,h.aim))>.14)aligned=false;
    }
    s.angle=s.heads[0].angle;s.aim=s.heads[0].aim;
    if(aligned&&s.cooldown<=0){
      const lanes=new Set(jobs.map(j=>j.lane));s.stats.shots++;s.stats.crossfires+=Number(lanes.size>1);s.stats.salvos+=jobs.length-lanes.size;
      const served=s.volley.served;
      for(const job of jobs)fire(s,job.head,job.lane);
      bondShots(s);
      if(s.blueprint&&s.blueprint!=='stock')fireBlueprint(s,jobs[0].lane);
      s.served=served;log(s,'battery-fired',{lanes:jobs.map(j=>j.lane)});s.volley=null;s.cooldown=CitadelConfig.interval(s.loadout.speed,s.heads.length)*(refit(s)?.reload??1);
    }
  }
  function paired(s){
    return s.wave>=2&&s.refit?.version===4?CitadelConfig.pairing(s.loadout,s.refit.selected):null;
  }
  function recordPair(s,x,y){
    if(!s.stats.pairTriggers){
      const id=s.refit.selected;
      log(s,'pair-triggered',{id,wave:s.wave});
      fx(s,'pair-triggered',x,y,{id,life:1.1,remaining:1.1});
    }
    s.stats.pairTriggers=(s.stats.pairTriggers??0)+1;
  }
  function stormHit(s,t,shot){
    const shots=s.haul.stormShots;
    if(shots.length>=4||shots.includes(shot))return;
    shots.push(shot);
    const shields=activeParts(s).filter(({p})=>p.kind==='shield'&&p.hp>0).map(({p})=>p);
    let origin=t;
    const seen=new Set([t.id]);
    for(let i=0;i<3;i++){
      const distance=e=>Math.hypot(e.x-origin.x,e.y-origin.y);
      const next=s.enemies.filter(e=>!e.dead&&!seen.has(e.id)&&withinRange(s,e)&&distance(e)<=128&&
        !shields.some(p=>segment(origin.x,origin.y,e.x,e.y,p)!==null)).sort((a,b)=>distance(a)-distance(b))[0];
      if(!next)break;
      fx(s,'arc',origin.x,origin.y,{life:.32,remaining:.32,tx:next.x,ty:next.y,storm:true});
      seen.add(next.id);origin=next;
      damage(s,next,CitadelConfig.power(s.loadout.attack)*1.5,{kind:'storm'});
    }
  }
  function damage(s,t,power,source={kind:'main'}) {
    if(t.dead)return;
    const infantry=!t.kind,machine=infantry?null:s.machines.find(m=>m.parts.some(p=>p.id===t.id)),unit=machine??t;
    if(machine?.dead)return;
    if(infantry&&s.field?.courier?.id===t.id&&courierCover(s,t))power*=.55;
    if(source.side==='frost')unit.slow=Math.max(unit.slow,1.5);
    if(source.side==='blaze'&&infantry)t.mark=6;
    const commanded=machine&&source.commandOrder&&source.commandLane===machine.lane&&source.commandWave===s.wave;
    const mod=!source.rocket&&['main','fragment','cannon-blast'].includes(source.kind)?refit(s):null;
    const scale=mod?(mod.power??1)*(infantry?mod.infantry??1:(mod.parts??1)*(t.kind==='shield'?mod.shield??1:t.kind==='hull'?mod.hull??1:1)):1;
    const support=commanded&&supportWave(s);
    const weakSpot=machine?.boss==='beast'&&machine.throws===2&&t.kind==='hull'&&machine.rush?.phase!=='broken'?.3:
      support&&support.part===t.kind?1+support.bonus/100:
      commanded&&s.assault?.expedition&&s.level===18&&t.kind==='shield'&&['windup','charge'].includes(machine.rush?.phase)?1.7:1;
    // The braced shield resists stray shots while the ram is winding up.
    if(s.field?.formation==='brace'&&!commanded&&t.kind==='shield'&&machine?.rush?.phase==='windup')power*=.5;
    const pair=mod&&paired(s);
    const brittle=pair&&mod.finish&&t.kind==='hull'&&(unit.slow>0||unit.frozen>0);
    if(brittle)recordPair(s,t.x,t.y);
    const precision=machine?(t.kind==='hull'?(t.hp<t.maxHp*.5?mod?.finish??1:1):mod?.component??1):1;
    const flagPower=machine&&t.kind!=='hull'&&rallying(s)?CitadelConfig.standard(s.standard)?.power??1:1;
    if(s.field?.escort&&s.level===13&&t.kind==='cannon'&&s.focus!=='cannon')power*=.7;
    if(s.training&&!commanded&&s.focus!==t.kind&&
      (machine?.boss==='beast'&&t.kind==='cannon'||machine?.boss==='fortress'&&t.kind==='horn'))power*=.5;
    if(machine?.boss==='beast'&&machine.throws===1&&t.kind==='cannon'&&!commanded&&!rallying(s))power*=.8;
    if(machine&&t.kind==='hull'){
      // Intact emplacements guard the frame. Breaking the visible threat also opens the core.
      if(s.training&&machine.boss==='beast'&&!machine.rush&&machine.parts.some(p=>p.kind==='cannon'&&!p.dead))power*=.4;
      if(s.training&&machine.boss==='fortress'&&machine.burst===3)power*=.4;
      if(machine.exposed>0)power*=1.4;
      if(machine.boss==='fortress'&&!machine.burst)power*=1.15;
      if(machine.boss==='crown'&&machine.fire)power*=.17;
      if(twinAid(s,machine)==='blue')power*=.88;
      if(s.level===15&&s.wave===3&&s.field?.chainRank!==undefined){
        if(guardNear(s,machine))power*=.55;
        if(convoyArmor(s,machine))power*=.65;
        if(machine.cracked)power*=1.55;
        if(pair&&mod.component&&machine.parts.some(p=>p.kind==='shield'&&p.dead))power*=1.25;
        if(unit.slow>0&&!guardNear(s,machine)&&rallying(s))power*=1.25;
      }
    }
    if(infantry&&t.elite&&s.field?.rankArmor)power*=s.level===17?.50:.52;
    if(s.field&&s.wave===3&&[1,3].includes(s.level)){
      if(infantry&&covered(screenCart(s),t))power*=.35;
      if(machine?.screen&&t.kind==='shield'&&(rallying(s)||s.priority===machine.lane))power*=4;
    }
    if(s.field?.escort&&infantry&&t.elite&&t.type==='runner'){
      if(s.level===7&&rallying(s))power*=1.15;
      if(flankGuard(s,t))power*=.65;
      if(s.level===10&&source.commandOrder&&source.commandLane===t.lane&&source.commandWave===s.wave)power*=s.field.formation==='flanks'?1.7:1.2;
    }
    // Splinters hit behind the guard, even while the captain is alive.
    if(infantry&&supportWave(s)&&source.kind!=='splinter'&&s.enemies.some(e=>e.support==='captain'&&activeSupport(s,e)&&supportedBy(t,e)))power*=.55;
    const iron=s.loadout.item==='breaker'&&['main','fragment'].includes(source.kind);
    // Give the last phase a visible transition even on a critical hit.
    const floor=machine?.boss==='crown'&&t.kind==='hull'&&!machine.rush&&!machine.fire?1:0;
    const actual=Math.min(Math.max(0,t.hp-floor),Math.max(1,power*scale*weakSpot*flagPower*precision*(brittle?1.2:1)*(iron&&t.kind?1.6:1)-(['blast','fracture'].includes(source.kind)||iron?0:(t.armor??0))));t.hp-=actual;s.stats.damage+=actual;
    if(machine&&actual>0){
      const repeated=t.kind==='hull'?Math.min(machine.mended??0,actual):0;
      if(repeated)machine.mended-=repeated;
      if(actual>repeated)creditFieldHit(s,actual-repeated,t);
    }
    if(source.kind==='blast')s.stats.blastDamage+=actual;
    if(source.shell||source.kind==='cannon-blast')s.stats.cannonDamage=(s.stats.cannonDamage??0)+actual;
    if(source.rocket||source.kind==='rocket-blast')s.stats.rocketDamage=(s.stats.rocketDamage??0)+actual;
    if(mod){if(!s.stats.refitHits)log(s,'refit-used',{refit:s.refit.selected});s.stats.refitHits=(s.stats.refitHits??0)+1;}
    if(source.kind==='main') {
      if(s.haul?.stormShots&&!source.rocket&&Number.isSafeInteger(source.shot))stormHit(s,t,source.shot);
      if(mod?.slow&&!source.rocket){if(mod.slowFactor)unit.slowFactor=mod.slowFactor;unit.slow=Math.max(unit.slow,mod.slow+(s.loadout.item==='frost'?2+mod.frostExtra-mod.slow:0));s.stats.refitSlows=(s.stats.refitSlows??0)+1;fx(s,'frost',unit.x,unit.y);}
      if(buff(s,'ice')){
        unit.slow=Math.max(unit.slow,s.loadout.item==='frost'?3:2);
        if(s.loadout.item==='frost')unit.slowFactor=.45;
        else fx(s,'frost',unit.x,unit.y);
      }
      if(s.loadout.item==='frost') {unit.slow=Math.max(unit.slow,2);s.stats.slowed++;fx(s,'frost',unit.x,unit.y);
        if(shieldTrial(s)&&commanded&&(machine.rush?.phase==='charge'||machine.rush?.phase==='windup'&&machine.rush.left<=2)&&s.command?.lane===machine.lane&&source.commandOrder===s.stats.commands&&t.hp>1e-6){
          machine.rush.phase='broken';
          s.field.shieldSalvage=true;
          fx(s,'rush-braked',machine.x,machine.y,{life:.85,remaining:.85});
          log(s,'rush-braked',{id:machine.id,lane:machine.lane});
        }
        if(CitadelConfig.itemRank(s.loadout)>=2&&source.phase!=='back'&&Number.isInteger(source.shot)){
          s.frostShots??=[];
          if(!s.frostShots.includes(source.shot)){
            s.frostShots.push(source.shot);if(s.frostShots.length>120)s.frostShots.shift();
            if((unit.freezeImmune??0)<=0&&t.hp>0){unit.frostStacks=(unit.frostUntil??0)>=s.clock?(unit.frostStacks??0)+1:1;unit.frostUntil=s.clock+3;
              if(unit.frostStacks>=4){unit.frostStacks=0;unit.frozen=.6;unit.freezeImmune=4.6;s.stats.freezes=(s.stats.freezes??0)+1;fx(s,'freeze',unit.x,unit.y,{life:.7,remaining:.7});tierMoment(s,'freezes',unit,'寒霜Ⅱ · 冻结0.6秒');log(s,'unit-frozen',{id:unit.id,lane:unit.lane,...(s.showcase?.feedbackVersion?{vehicle:!!machine}:{} )});}}
          }
        }
      }
      if(s.loadout.item==='bomb'&&!s.shotMarks.includes(source.shot)) {
        s.shotMarks.push(source.shot);if(s.shotMarks.length>120)s.shotMarks.shift();
        if(pair&&mod.slow){
          const other=s.enemies.find(e=>!e.dead&&e!==unit&&!e.mark&&withinRange(s,e)&&Math.hypot(e.x-t.x,e.y-t.y)<=85);
          if(other){
            other.mark=6;other.secondaryMark=true;s.stats.marked++;
            fx(s,'relay',other.x,other.y,{life:.7,remaining:.7});recordPair(s,other.x,other.y);
          }
        }
        if(unit.mark<=0)delete unit.secondaryMark;unit.mark=6;s.stats.marked++;fx(s,'mark',unit.x,unit.y);
      }
    }
    if(t.kind==='hull')machine.hp=t.hp;
    fx(s,'hit',t.x,t.y,{life:.15,remaining:.15});
    if((mod?.splash||mod?.ice)&&source.kind==='main'&&source.phase!=='back'&&Number.isInteger(source.shot)){
      s.refitShots??=[];
      if(!s.refitShots.includes(source.shot)){s.refitShots.push(source.shot);if(s.refitShots.length>120)s.refitShots.shift();
        const shields=activeParts(s).filter(({p})=>p.kind==='shield'&&p.hp>0).map(({p})=>p);
        const candidates=s.enemies.filter(e=>!e.dead&&e.id!==t.id&&withinRange(s,e));
        let origin=t,hits=0;
        const base=mod.targets??2;
        const extra=pair&&mod.chain?(unit.frozen>0?2:unit.slow>0?1:0):0;
        for(let i=0;i<base+extra;i++){
          const distance=e=>Math.hypot(e.x-origin.x,e.y-origin.y);
          const e=candidates.filter(e=>distance(e)<=mod.radius&&!shields.some(p=>segment(origin.x,origin.y,e.x,e.y,p)!==null)).sort((a,b)=>distance(a)-distance(b))[0];
          if(!e)break;
          hits++;candidates.splice(candidates.indexOf(e),1);
          if(mod.ice){
            if(pair&&e.slow>0){
              const hp=e.hp;
              damage(s,e,power*.3,{kind:'refit'});
              s.stats.refitDamage=(s.stats.refitDamage??0)+hp-e.hp;
              recordPair(s,e.x,e.y);
            }
            e.slow=Math.max(e.slow,mod.ice);s.stats.refitSlows=(s.stats.refitSlows??0)+1;
          }else{
            const hp=e.hp;damage(s,e,power*mod.splash,{kind:'refit'});s.stats.refitDamage=(s.stats.refitDamage??0)+hp-e.hp;
          }
          if(mod.chain){fx(s,'arc',origin.x,origin.y,{life:.24,remaining:.24,tx:e.x,ty:e.y});origin=e;}
        }
        if(hits>base)recordPair(s,t.x,t.y);
        if(hits){
          s.stats.refitSplashes=(s.stats.refitSplashes??0)+1;
          if(!mod.chain)fx(s,mod.ice?'ice-ring':'explosion',t.x,t.y,{life:.3,remaining:.3,radius:mod.radius});
        }
      }
    }
    if(t.hp>1e-6)return;
    t.hp=0;t.dead=true;
    if(rallying(s)){
      if(raging(s)){
        if(infantry)s.field.fury.kills++;
        else if(t.kind==='hull')s.field.fury.cars++;
      }
      const m=s.morale;
      m[infantry?'kills':'parts']++;
      if(s.field&&!s.field.pursuit&&!infantry&&['shield','horn','cannon'].includes(t.kind)&&CitadelConfig.pursuit(s.loadout.attack))
        s.field.pursuit='ready';
      if(infantry&&m.streak!==undefined){
        m.streak++;
        m.best=Math.max(m.best??0,m.streak);
      }
    }else{
      const before=s.morale?.points;
      cheer(s,infantry?1:t.kind==='hull'?CitadelConfig.rally.hull:CitadelConfig.rally.part);
      if(s.morale)pickup(s,t,'morale-gain',s.morale.points-before);
    }
    // Hits, leaks and broken parts are not kills. Keep only distinct entries
    // for this wave so discovery survives the bounded combat event history.
    if(s.field&&(infantry||t.kind==='hull'&&!machine.boss)){
      const id=unit.squad??unit.support??(unit.repair?'repair':unit.gold?'gold':unit.type);
      const seen=s.field.defeated??=[];
      if(!seen.includes(id))seen.push(id);
    }
    if(infantry) {
      if(t.squad==='banner'){
        for(const e of s.enemies)if(supportedBy(e,t)&&!e.squad)e.frozen=Math.max(e.frozen??0,1);
        squadDown(s,t,'军旗倒下 · 敌兵混乱');
      }else if(t.squad==='rider'){
        cheer(s,20);
        squadDown(s,t,'截获 · '+fieldGift(s,'rider'));
      }
      else if(t.squad==='guard'&&!s.enemies.some(e=>e.squad==='guard'&&e.lane===t.lane&&!e.dead))squadDown(s,t,'重甲护卫瓦解');
      if(t.support==='drum'&&(rallying(s)||s.command?.remaining>0&&s.command.lane===t.lane))capture(s,t,'drum');
      if(t.support){
        s.stats.supportKills=(s.stats.supportKills??0)+1;
        log(s,'support-down',{id:t.id,lane:t.lane,support:t.support});
        fx(s,'support-down',t.x,t.y,{support:t.support,life:1,remaining:1});
      }
      charmDeath(s,t);
      const flow=doctrine(s);
      if(flow==='blaze'||flow==='frost')spread(s,t,flow);
      if(s.field?.courier?.id===t.id&&(rallying(s)||s.command?.remaining>0&&s.command.lane===t.lane||!s.command&&s.priority===t.lane)){
        s.training.caught=true;s.field.caughtAt=s.clock;
        if(s.training.bounty==='turn')royalVolley(s,'school',2,[t.lane]);
        if(s.training.evolution)intercept(s);
        log(s,'courier-caught',{lane:t.lane});
      }
      if(s.training&&s.stats.kills-s.training.start<s.training.troops)spark(s,t,!!(t.heavy||t.elite));
      s.stats.kills++;combo(s,t);milestone(s,'firstKill');if(t.type==='runner')s.stats.runnerKills++;if(source.kind==='guard')s.stats.guardKills++;
      if(source.shell||source.kind==='cannon-blast')s.stats.cannonKills=(s.stats.cannonKills??0)+1;
      if(source.rocket||source.kind==='rocket-blast')s.stats.rocketKills=(s.stats.rocketKills??0)+1;
      if((s.assault?.bridgeVersion&&s.level===5||s.assault?.royalVersion&&s.level===10&&s.wave===3)&&t.elite&&source.commandOrder&&source.commandLane===t.lane&&source.commandWave===s.wave)log(s,'command-intercepted',{id:t.id,lane:t.lane,order:source.commandOrder,wave:s.wave});
      fx(s,'death',t.x,t.y);
      if(t.mark>0) {s.blasts.push({x:t.x,y:t.y,at:s.clock+.10,power:55+CitadelConfig.power(s.loadout.attack)*.55,...(t.sigil||CitadelConfig.itemRank(s.loadout)>=2&&s.loadout.item==='bomb'?{relay:!t.secondaryMark}:{}),...(t.secondaryMark&&(s.showcase?.feedbackVersion||s.assault?.expedition)?{secondary:true}:{})});log(s,'marked-death',{id:t.id});}
    } else {
      s.stats.parts++;milestone(s,'firstPart');
      seize(s,machine,t,commanded);
      if(t.kind!=='hull'&&doctrine(s)==='royal')proc(s,royalVolley(s,'school',2));
      if(s.crest==='beast'&&t.kind==='shield'){
        let count=0;
        for(const e of s.enemies){
          if(e.dead||e.lane!==machine.lane||!withinRange(s,e)||Math.hypot(e.x-t.x,e.y-t.y)>130)continue;
          e.frozen=Math.max(e.frozen??0,1);count++;
        }
        fx(s,'horn-shock',t.x,t.y,{life:.6,remaining:.6});
        log(s,'crest-shock',{lane:machine.lane,count});
      }
      const result=commanded?{order:source.commandOrder,wave:s.wave,stoppedRush:t.kind==='shield'&&['windup','charge'].includes(machine.rush?.phase),...(t.kind==='hull'?{silenced:machine.parts.filter(p=>!p.dead&&['horn','cannon'].includes(p.kind)).map(p=>p.kind)}:{})}:{};
      if(machine.boss==='crown'&&t.kind==='horn'){
        machine.spawnArmed=false;
        bossMoment(s,machine,'cut');
      }
      if(machine.boss==='fortress'&&t.kind==='horn'){
        const pods=machine.parts.filter(p=>p.kind==='horn');
        machine.burst=pods.reduce((n,p,i)=>n+(p.dead?0:CitadelConfig.chapterBosses.fortress.pods[i]),0);
        if(!machine.burst)machine.spawnArmed=false;
        result.cabin=t.name;result.troopsLeft=machine.burst;
        bossMoment(s,machine,machine.burst?'half':'cut');
      }
      fx(s,'break',t.x,t.y,{life:1.15,remaining:1.15,name:t.name,...result});log(s,'part-destroyed',{part:t.kind,machine:machine.id,lane:machine.lane,...result});if(commanded)s.stats.commandParts=(s.stats.commandParts??0)+1;
      if(commanded&&s.review){s.review.parts++;s.review.horns+=Number(t.kind==='horn')+Number(!!result.silenced?.includes('horn'));s.review.cannons+=Number(t.kind==='cannon')+Number(!!result.silenced?.includes('cannon'));}
      if(s.assault?.fieldRelief&&commanded&&(t.kind==='horn'&&!result.troopsLeft||result.silenced?.includes('horn')))s.field.cutSupply=true;
      if(s.assault?.fieldBatteries&&commanded&&(t.kind==='cannon'||result.silenced?.includes('cannon'))){
        const lanes=s.field.disarmedBatteries??=[];
        if(!lanes.includes(machine.lane))lanes.push(machine.lane);
      }
      if(machine.boss==='beast'&&t.kind==='cannon')beginCharge(s,machine);
      if(machine.squad==='split'&&t.kind==='hull'&&machine.parts.some(p=>p.kind==='horn'&&!p.dead)){
        for(const flank of [-14,0,14]){
          spawn(s,{type:'runner',lane:machine.lane,d:machine.d,flank,hp:2100,elite:true});
          s.field.reinforced=true;
          s.stats.reinforcements++;
        }
        squadDown(s,machine,'跳车突围 · 3兵');
      }
      if(machine.bond&&(t.kind==='cannon'||t.kind==='hull'&&machine.fire)&&
         s.machines.some(m=>m.bond&&m!==machine&&!m.dead))bossMoment(s,machine,'unlink');
      if(machine.boss&&t.kind==='hull')bossMoment(s,machine,'fall');
      if(t.kind==='hull'&&machine.repair&&s.field.repairFocus===machine.id){
        capture(s,t,'repair');
        delete s.field.repairFocus;
      }
      if(t.kind==='shield'&&machine.screen){
        const ordered=rallying(s)||s.priority===machine.lane;
        s.field.screenDown={at:s.clock,ordered,count:0};
        fx(s,'screen-down',t.x,t.y,{life:.85,remaining:.85});
      }
      if(t.kind==='shield')s.stats.shieldBreaks++;if(t.kind==='horn')s.stats.hornBreaks++;
      if(s.field&&s.level===2&&s.wave===2&&commanded&&t.kind==='horn')s.field.salvage=true;
      if(shieldTrial(s)&&result.stoppedRush)s.field.shieldSalvage=true;
      const shards=paired(s)&&s.refit.selected==='breach';
      if(t.kind==='shield'&&(s.loadout.item==='splinter'||shards)){
        const radius=108,before=s.stats.kills;
        const nearby=s.enemies.filter(e=>!e.dead&&e.lane===machine.lane&&Math.hypot(t.x-e.x,t.y-e.y)<=radius);
        if(shards&&nearby.length)recordPair(s,t.x,t.y);
        const factor=(s.loadout.item==='splinter'?2.8:0)+(shards?1.6:0);
        for(const e of nearby)damage(s,e,CitadelConfig.power(s.loadout.attack)*factor,{kind:'splinter'});
        const defeated=s.stats.kills-before;
        s.stats.splinterHits=(s.stats.splinterHits??0)+nearby.length;
        s.stats.splinterKills=(s.stats.splinterKills??0)+defeated;
        fx(s,'shield-splinters',t.x,t.y,{life:.75,remaining:.75,radius,kills:defeated});
        if(nearby.length)log(s,'shield-splintered',{lane:machine.lane,hits:nearby.length,kills:defeated});
      }
      if(['shield','horn','cannon'].includes(t.kind)){s.insights??={};s.insights[t.kind]??=s.clock;}
      rocketDrop(s,machine,t);
      collectSupply(s,machine);
      const m=machine;
      if(t.kind==='hull') {m.dead=true;m.hp=0;s.stats.machines++;milestone(s,'firstVehicle');fx(s,'machine-break',m.x,m.y,{life:1.2,remaining:1.2,...(s.haul&&m.parts.length>1?{heavy:true}:{})});
        if(m.gold)finishConvoy(s,m,true);
        if(s.haul?.crown>=2&&s.stats.machines===1){
          if(rallying(s))s.morale.banked=true;
          else cheer(s,12);
          fx(s,'encourage',s.home.x,s.home.y,{life:.9,remaining:.9});
          log(s,'crown-morale');
        }
        salvage(s,m);
        if(m.flagship){
          fx(s,'flagship-fall',m.x,m.y,{...(m.boss==='crown'?{crown:true}:{}),life:1.35,remaining:1.35});
          log(s,'flagship-fall',{lane:m.lane});
        }
        if(m.mark>0){s.blasts.push({x:m.x,y:m.y,at:s.clock+.10,power:55+CitadelConfig.power(s.loadout.attack)*.55,...(CitadelConfig.itemRank(s.loadout)>=2&&s.loadout.item==='bomb'?{relay:true}:{})});log(s,'marked-vehicle-destroyed',{id:m.id});}}
      else if(t.kind==='cannon')m.fire=0;
      if(t.kind!=='hull'&&iron&&source.kind==='main'&&CitadelConfig.itemRank(s.loadout)>=2&&!m.cracked&&!m.dead){
        m.cracked=true;const hull=m.parts.find(p=>p.kind==='hull'),before=hull.hp;
        damage(s,hull,hull.maxHp*.08,{kind:'fracture'});s.stats.fractures=(s.stats.fractures??0)+1;s.stats.fractureDamage=(s.stats.fractureDamage??0)+before-hull.hp;
        tierMoment(s,'fractures',m,'铁矢Ⅱ · 裂损'+Math.round(before-hull.hp));
        fx(s,'fracture',m.x,m.y,{life:.8,remaining:.8});log(s,'hull-fractured',{id:m.id,lane:m.lane,damage:before-hull.hp});
      }
    }
  }
  function segment(ax,ay,bx,by,t) {
    if(t.kind) {
      const c=Math.cos(-t.angle),s=Math.sin(-t.angle),x=(ax-t.x)*c-(ay-t.y)*s,y=(ax-t.x)*s+(ay-t.y)*c;
      const dx=(bx-ax)*c-(by-ay)*s,dy=(bx-ax)*s+(by-ay)*c;let lo=0,hi=1;
      for(const [o,d,min,max]of [[x,dx,-t.w/2-2,t.w/2+2],[y,dy,-t.h/2-2,t.h/2+2]]) {
        if(Math.abs(d)<1e-9){if(o<min||o>max)return null;continue;}
        let a=(min-o)/d,b=(max-o)/d;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return null;
      }return lo;
    }
    const dx=bx-ax,dy=by-ay,fx=ax-t.x,fy=ay-t.y,r=t.radius+3,a=dx*dx+dy*dy,c=fx*fx+fy*fy-r*r;
    if(c<=0)return 0;if(a<1e-12)return null;const b=2*(fx*dx+fy*dy),d=b*b-4*a*c;if(d<0)return null;
    const hit=(-b-Math.sqrt(d))/(2*a);return hit>=0&&hit<=1?hit:null;
  }
  function all(s) {return [...activeParts(s).map(x=>x.p),...s.enemies.filter(e=>!e.dead)];}
  function cannonBurst(s,b,x,y,kills=s.stats.kills){
    // Only the direct collision damages a vehicle part. Living shields also
    // occlude nearby infantry; a destroyed shield opens the blast immediately.
    const shields=activeParts(s).filter(({p})=>p.kind==='shield').map(({p})=>p);
    for(const e of s.enemies.filter(e=>!e.dead&&withinRange(s,e)&&!b.hits.includes(e.id)&&Math.hypot(e.x-x,e.y-y)<=b.radius)){
      if(shields.some(p=>segment(x,y,e.x,e.y,p)!==null))continue;
      damage(s,e,b.power*b.splash,{kind:b.rocket?'rocket-blast':'cannon-blast'});if(!b.rocket)s.stats.cannonSplashHits=(s.stats.cannonSplashHits??0)+1;
    }
    const defeated=s.stats.kills-kills;
    if(b.rocket){s.stats.rocketBursts=(s.stats.rocketBursts??0)+1;s.stats.maxRocketKills=Math.max(s.stats.maxRocketKills??0,defeated);}
    else {s.stats.cannonBursts=(s.stats.cannonBursts??0)+1;s.stats.maxCannonKills=Math.max(s.stats.maxCannonKills??0,defeated);}
    fx(s,b.rocket?'rocket-blast':'cannon-blast',x,y,{life:.65,remaining:.65,radius:b.radius,kills:defeated});log(s,b.rocket?'rocket-burst':'cannon-burst',{x,y,kills:defeated});b.dead=true;
  }
  function advanceBullets(s,dt) {
    for(const b of [...s.bullets]) {
      if(b.dead)continue;
      if(!withinRange(s,b)){b.dead=true;continue;}
      if(b.target) {
        let t=all(s).find(t=>t.id===b.target&&(!b.rocket||withinRange(s,t)));
        if(b.rocket&&!t){const near=t=>withinRange(s,t)&&Math.hypot(t.x-b.x,t.y-b.y)<=160;t=targets(s,b.lane).find(near)??all(s).filter(near).sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y))[0];if(t){b.target=t.id;s.stats.rocketRetargets=(s.stats.rocketRetargets??0)+1;}}
        if(t){const a=Math.atan2(t.y-b.y,t.x-b.x);b.dx=Math.cos(a);b.dy=Math.sin(a);if(b.rocket)b.flight=Math.min(b.range,b.travel+Math.hypot(t.x-b.x,t.y-b.y));}
      }
      if(b.phase==='back') {const d=Math.hypot(b.ox-b.x,b.oy-b.y);if(d<b.speed*dt+3){b.dead=true;continue;}b.dx=(b.ox-b.x)/d;b.dy=(b.oy-b.y)/d;}
      let nx=b.x+b.dx*b.speed*dt,ny=b.y+b.dy*b.speed*dt,edge=false;
      const landing=(b.rocket||b.kind==='support'||b.shell&&s.loadout.batteryVersion===2)&&b.travel+b.speed*dt>=b.flight;
      if(landing){const distance=Math.max(0,b.flight-b.travel);nx=b.x+b.dx*distance;ny=b.y+b.dy*distance;}
      if(!withinRange(s,{x:nx,y:ny})) {
        const ax=b.x-s.home.x,ay=b.y-s.home.y,dx=nx-b.x,dy=ny-b.y,A=dx*dx+dy*dy,B=2*(ax*dx+ay*dy),D=B*B-4*A*(ax*ax+ay*ay-CitadelConfig.attackRange**2);
        const ratio=Math.max(0,Math.min(1,(-B+Math.sqrt(Math.max(0,D)))/(2*A)));nx=b.x+dx*ratio;ny=b.y+dy*ratio;edge=true;
      }
      const hits=all(s).filter(t=>withinRange(s,t)&&!b.hits.includes(t.id)).map(t=>({t,hit:segment(b.x,b.y,nx,ny,t)})).filter(x=>x.hit!==null).sort((a,b)=>a.hit-b.hit);
      for(const {t,hit} of hits) {
        if(t.dead||b.left<=0)continue;
        const x=b.x+(nx-b.x)*hit,y=b.y+(ny-b.y)*hit;b.hits.push(t.id);b.left--;
        const kills=s.stats.kills;damage(s,t,b.power,b);
        if(b.shell||b.rocket){b.x=x-b.dx;b.y=y-b.dy;cannonBurst(s,b,b.x,b.y,kills);break;}
        if(b.split&&!b.didSplit) {
          b.didSplit=true;
          const others=all(s).filter(o=>o.id!==t.id&&withinRange(s,o)&&Math.hypot(o.x-x,o.y-y)<160).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).slice(0,2);
          for(const other of others)projectile(s,Math.atan2(other.y-y,other.x-x),b.power*.42,{x,y,ox:x,oy:y,kind:'fragment',...(b.commandOrder?{commandOrder:b.commandOrder,commandLane:b.commandLane,commandWave:b.commandWave}:{}),shot:b.shot,target:other.id,hits:[t.id],range:230,speed:390});
        }
        if(b.left===0){b.x=x;b.y=y;break;}
      }
      if(b.dead)continue;
      if(b.left>0){b.x=nx;b.y=ny;}b.travel+=b.speed*dt;
      if(b.left<=0||edge||landing||b.travel>b.range||b.x<0||b.x>1040||b.y<0||b.y>600) {
        if(b.shell||b.rocket)cannonBurst(s,b,b.x,b.y);
        else if(b.return&&b.phase==='out'){b.phase='back';b.power*=.75;b.left=b.max;b.hits=[];b.travel=0;}else b.dead=true;
      }
    }
    s.bullets=s.bullets.filter(b=>!b.dead);
  }
  function advance(s,dt) {
    if(!live.includes(s.phase)||!Number.isFinite(dt)||dt<=0||dt>.1)return;
    if(s.phase==='approach'||s.phase==='recovery') {
      if((s.assault?.expedition||s.haul)&&s.phase==='recovery')s.effects=s.effects.filter(f=>(f.remaining-=dt)>0);
      s.transition=Math.max(0,s.transition-dt);if(s.transition===0)s.phase=s.phase==='approach'?'wave':s.wave===3?'won':'workshop';return;}
    const wasRallying=rallying(s),wasRaging=raging(s);
    // Crown afterglow keeps its original four-second beat even in a six-second burst.
    const glowAt=wasRaging?s.field.fury.at+CitadelConfig.rally.duration:s.morale?.until;
    const glow=wasRallying&&s.clock+1e-8<glowAt;
    s.clock+=dt;s.waveClock+=dt;
    if(glow&&s.clock+1e-8>=glowAt&&s.haul?.crown)royalVolley(s,'afterglow',1);
    if(wasRallying&&!rallying(s)&&s.haul?.crown){
      if(s.morale.banked){delete s.morale.banked;cheer(s,12);}
    }
    if(s.morale?.guarding&&!rallying(s))delete s.morale.guarding;
    if(s.command?.remaining>0){const c=s.command;c.remaining=Math.max(0,c.remaining-dt);if(c.remaining===0||!orderAvailable(s,c.lane)){log(s,'command-ended',{lane:c.lane,reason:c.remaining===0?'expired':'clear'});c.lane=null;c.remaining=0;s.priority='auto';s.volley=null;if(s.field?.repairFocus)delete s.field.repairFocus;}}
    if(s.stones){
      for(const stone of s.stones)stone.remaining=Math.max(0,stone.remaining-dt);
      for(const stone of s.stones.filter(stone=>stone.remaining===0)){castleDamage(s,stone.lane,'stone',stone.damage);s.stats.castleHits++;log(s,'stone-landed',{machine:stone.machine,lane:stone.lane,damage:stone.damage});}
      s.stones=s.stones.filter(stone=>stone.remaining>0);
    }
    if(s.rockets?.version===2)s.rockets.rest=Math.max(0,s.rockets.rest-dt);
    if(s.assault&&!s.assault.pacingVersion){let current=-1;for(let i=0;i<s.assault.groups.length;i++)if(s.assault.groups[i].at<=s.waveClock)current=i;
      if(current!==s.assault.current){s.assault.current=current;log(s,'assault-stage',{stage:s.assault.groups[current]?.id});}}
    s.effects=s.effects.filter(e=>(e.remaining-=dt)>0);
    while(s.queue[0]&&s.queue[0].at<=s.waveClock) {const q=s.queue.shift();q.kind==='vehicle'?makeMachine(s,q):spawn(s,q);}
    for(const m of s.machines.filter(m=>!m.dead)) {
      if(m.boss&&!m.announced&&m.parts.some(p=>!p.dead&&withinRange(s,p))){
        m.announced=true;bossMoment(s,m,'enter');
      }
      if(m.boss==='crown'&&!m.rush){
        if(m.stageName==='armor'&&m.d>=m.stopD-1e-7){
          m.stageName='camp';bossMoment(s,m,'camp');
        }else if(m.stageName==='camp'&&!m.fire&&m.hp<=m.maxHp*CitadelConfig.chapterBosses.crown.threshold)beginCharge(s,m);
      }
      if(m.repair)tickRepair(s,m,dt);
      if(m.gold)tickConvoy(s,m,dt);
      if(m.exposed)m.exposed=Math.max(0,m.exposed-dt);
      m.slow=Math.max(0,m.slow-dt);if(m.slow===0&&m.slowFactor!==undefined)delete m.slowFactor;m.mark=Math.max(0,m.mark-dt);
      if(m.freezeImmune!==undefined)m.freezeImmune=Math.max(0,m.freezeImmune-dt);
      if((m.frozen??0)>0){m.frozen=Math.max(0,m.frozen-dt);continue;}
      const r=route(s,m.lane);let stop=m.stopD??CitadelConfig.entryDistance(r,m.stop||70),speed=m.speed;
      if(m.rush){const rush=m.rush,shield=m.parts.find(p=>p.kind==='shield'&&(!['beast','crown'].includes(m.boss)||p.id===m.id+'-plate'));
        if(shield?.dead&&rush.phase!=='broken'){
          if(m.boss==='crown')m.exposed=2.5;
          if(m.boss){m.stop=70;delete m.stopD;bossMoment(s,m,'halt');}
          rush.phase='broken';log(s,'rush-broken',{id:m.id,lane:m.lane});}
        if(m.boss&&rush.phase==='broken')speed=0;
        if(rush.phase==='march'&&m.parts.some(p=>!p.dead&&withinRange(s,p))){rush.phase='windup';log(s,'rush-windup',{id:m.id,lane:m.lane});}
        if(rush.phase==='windup'){speed=0;rush.left=Math.max(0,rush.left-dt);if(rush.left===0){rush.phase='charge';log(s,'rush-charged',{id:m.id,lane:m.lane});}}
        if(rush.phase==='charge'){
          if(m.boss&&m.stop){delete m.stopD;m.stop=0;stop=CitadelConfig.entryDistance(r,70);}
          speed=rush.speed;
        }
      }
      const speedFactor=slowFactor(m)*(convoyBoost(s,m)?1.65:1);
      m.d=Math.min(stop,m.d+speed*speedFactor*dt);
      Object.assign(m,position(s,m.lane,m.d));
      m.theta=CitadelConfig.sampleRoute(r,m.d).angle;
      for(const p of m.parts){p.x=m.x+Math.cos(m.theta)*p.a-Math.sin(m.theta)*p.b;p.y=m.y+Math.sin(m.theta)*p.a+Math.cos(m.theta)*p.b;p.angle=m.theta;}
      if(!m.stop&&m.d>=stop-1e-7){
        const impact=fieldRush(s)&&m.rush?chargeImpact(s,m,speedFactor):m.impact;
        if(m.gold)finishConvoy(s,m,false);
        m.dead=true;m.leaked=true;castleDamage(s,m.lane,'vehicle',impact);s.stats.vehicleLeaks++;s.stats.leaks++;log(s,'vehicle-impact',{id:m.id,damage:impact});
        continue;
      }
      // Legacy single-horn saves record entering range even for a broken horn.
      // The fortress instead uses the remaining live bay after either one falls.
      const horn=m.parts.find(p=>p.kind==='horn'&&(!s.field||!p.dead));
      if(m.spawnArmed===false&&horn&&m.stageName!=='armor'&&(fieldFinal(s)||s.assault?.fieldRelief?m.d>=stop-1e-7:withinRange(s,horn)))m.spawnArmed=true;
      if(horn&&!horn.dead&&m.spawnArmed!==false&&(m.spawnIn-=dt)<=0) {
        if(s.field?.chainRank!==undefined&&s.level===8&&s.wave===3){
          m.calls=(m.calls??0)+1;
          if(m.calls===4){m.reinforcement.hp=4650;fx(s,'squad-down',horn.x,horn.y,{title:'精锐援军抵达',role:'reinforce',life:1,remaining:1});}
        }
        if(m.boss==='crown'&&m.stageName==='camp'&&m.reinforcement){
          // A second uninterrupted call brings tougher reinforcements.
          if(m.campCalled)m.reinforcement.hp=Math.max(3200,m.reinforcement.hp);
          else m.campCalled=true;
        }
        const surge=m.boss==='fortress'&&m.burst===3;
        const troops=m.reinforcement??CitadelConfig.legacyReinforcement(s.level,s.wave);
        const group=surge&&m.podCall?{...troops,hp:Math.ceil(troops.hp*1.25)}:troops;
        if(surge)m.podCall=true;
        if(s.field&&s.wave===3)s.field.reinforced=true;
        m.spawnIn=m.spawn;for(let i=0;i<(m.burst??1);i++){s.stats.reinforcements++;spawn(s,{lane:m.lane,d:Math.max(0,m.d+(m.reinforcementLead??-35)-i*12),flank:m.burst>1?(i%2?10:-10):0,...group});}fx(s,'summon',horn.x,horn.y,{life:.85,remaining:.85});}
      if(m.fire&&m.d>=stop-1e-7) {
        const delayed=chilledBattery(s,m);
        if(delayed)s.field.delayedBattery=true;
        m.fireIn-=dt*(delayed?(m.bond ? .36 : .45):loadingRate(s,m));
        if(m.fireIn>0)continue;
        if(m.firstWindup)delete m.firstWindup;
        m.fireIn=m.fire;const p=m.parts.find(p=>p.kind==='cannon');
        if(stoneFlight(s)){s.stones??=[];s.stones.push({machine:m.id,lane:m.lane,damage:m.stoneDamage??2,remaining:.65});log(s,'stone-launched',{machine:m.id,lane:m.lane,damage:m.stoneDamage??2});}
        else {castleDamage(s,m.lane,'stone',m.stoneDamage??2);s.stats.castleHits++;}
        if(m.boss==='beast'&&(m.throws=(m.throws??0)+1)===2)beginCharge(s,m);
        const flight=stoneFlight(s);fx(s,'stone-shot',p.x,p.y,{life:flight ? .65 : .55,remaining:flight ? .65 : .55,tx:s.home.x,ty:s.home.y,...(flight?{flight:true}:{})});
      }
    }
    // The shield can enter range a little ahead of the last escort.
    const down=s.field?.screenDown;
    if(down&&s.clock-down.at<1.55){
      const cart=s.machines.find(m=>m.screen);
      for(const e of s.enemies)if(!e.dead&&!e.routed&&e.elite&&e.lane===cart.lane&&withinRange(s,e)){
        e.routed=true;down.count++;
        e.frozen=Math.max(e.frozen??0,down.ordered?2.1:.4);
        if(down.ordered)damage(s,e,e.maxHp*.74,{kind:'guard'});
      }
    }
    const banner=s.level===8&&s.field&&s.enemies.find(e=>e.squad==='banner');
    const drums=supportWave(s)?s.enemies.filter(e=>e.support==='drum'&&activeSupport(s,e)):[];
    for(const e of s.enemies.filter(e=>!e.dead)) {
      e.slow=Math.max(0,e.slow-dt);if(e.slow===0&&e.slowFactor!==undefined)delete e.slowFactor;e.mark=Math.max(0,e.mark-dt);
      if(e.freezeImmune!==undefined)e.freezeImmune=Math.max(0,e.freezeImmune-dt);
      if((e.frozen??0)>0){e.frozen=Math.max(0,e.frozen-dt);continue;}
      const cap=e.elite&&e.type==='runner'&&s.assault?.runnerSlowCap;
      const speed=cap?Math.max(1-cap/100,slowFactor(e)):slowFactor(e);
      const haste=drums.some(d=>!d.dead&&supportedBy(e,d))?1.45:banner&&e!==banner&&!banner.dead&&!banner.frozen&&withinRange(s,banner)&&supportedBy(e,banner)?1.3:1;
      const charge=s.field?.formation==='flanks'&&withinRange(s,e)&&flankGuard(s,e)?1.25:1;
      e.d+=e.speed*speed*haste*charge*dt;Object.assign(e,position(s,e.lane,e.d,e.flank??0));
      if(e.length-e.d<=46){
        const eliteStrike=e.elite&&(s.assault?.eliteDamage===3||s.assault?.expedition&&s.level===16&&s.wave===3);
        e.dead=true;castleDamage(s,e.lane,'infantry',e.heavy||eliteStrike?3:e.elite&&s.machines.some(m=>m.screen&&m.lane===e.lane)?2:1);s.stats.leaks++;
      }
    }
    if(s.lives<=0){s.lives=0;s.phase='lost';log(s,'lost');return;}
    if(s.assault?.pacingVersion){let current=s.assault.current;
      for(let i=current+1;i<s.assault.groups.length;i++){const id=s.assault.groups[i].id,anchor=s.assault.expedition&&s.level===19&&s.wave<3?null:s.pattern?.id===1?(id==='advance'?(s.queue.some(q=>q.stage==='advance'&&q.horn)||s.machines.some(m=>m.stage==='advance'&&m.parts.some(p=>p.kind==='horn'))?'horn':null):id==='escort'?'cannon':null):s.assault.siegeVersion?(id==='advance'?'cannon':null):s.assault.royalVersion?(id==='escort'?(s.level===12?'horn':s.level===11?'vehicle':null):null):s.assault.bridgeVersion?null:s.assault.middleVersion?(id==='escort'&&s.level!==8?'horn':null):id==='escort'?s.level===16||s.level===19?'horn':'vehicle':s.level===19&&id==='advance'?'cannon':null;
        const infantry=!anchor&&s.enemies.some(e=>!e.dead&&e.stage===id&&withinRange(s,e));
        const machine=s.machines.some(m=>!m.dead&&m.stage===id&&m.parts.some(p=>!p.dead&&(anchor==='vehicle'||!anchor||p.kind===anchor)&&withinRange(s,p)));
        if(infantry||machine)current=i;}

      if(current!==s.assault.current){s.assault.current=current;s.assault.contactAt=s.waveClock;log(s,'assault-stage',{stage:s.assault.groups[current].id});}
    }
    battery(s,dt);
    s.stats.peakRoads=Math.max(s.stats.peakRoads,threats(s).length);
    s.stats.peakEnemies=Math.max(s.stats.peakEnemies??0,s.enemies.filter(e=>!e.dead).length);
    s.guardCooldown-=dt;
    if(s.guardCooldown<=0) {
      const near=s.enemies.filter(e=>!e.dead&&e.length-e.d<135).sort((a,b)=>(a.length-a.d)-(b.length-b.d)).slice(0,2);
      if(near.length){for(const t of near){damage(s,t,16,{kind:'guard'});fx(s,'guard',t.x,t.y);}s.guardCooldown=.8;}
    }
    advanceBullets(s,dt);
    const due=s.blasts.filter(b=>b.at<=s.clock);s.blasts=s.blasts.filter(b=>b.at>s.clock);
    for(const blast of due) {
      s.stats.explosions++;const kills=s.stats.kills;
      for(const t of all(s).filter(t=>Math.hypot(t.x-blast.x,t.y-blast.y)<=92))damage(s,t,blast.power,{kind:'blast'});
      // Echoes are separate damage events, never a new mark or relay.
      if(!blast.echo&&paired(s)&&s.refit.selected==='ember'){
        recordPair(s,blast.x,blast.y);
        s.blasts.push({x:blast.x,y:blast.y,at:s.clock+.24,power:blast.power*.5,echo:true});
      }
      if(blast.relay){const target=s.enemies.filter(e=>!e.dead&&e.mark<=0&&Math.hypot(e.x-blast.x,e.y-blast.y)<=92).sort((a,b)=>Math.hypot(a.x-blast.x,a.y-blast.y)-Math.hypot(b.x-blast.x,b.y-blast.y)||a.id.localeCompare(b.id))[0];
        if(target){target.mark=6;target.secondaryMark=true;s.stats.relays=(s.stats.relays??0)+1;tierMoment(s,'relays',target,'殉爆Ⅱ · 印记接力');fx(s,'relay',target.x,target.y,{life:.7,remaining:.7});log(s,'mark-relayed',{id:target.id,lane:target.lane});}}
      const defeated=s.stats.kills-kills;
      if(defeated>=2)cheer(s,Math.min(3,defeated-1));
      if(blast.secondary){
        log(s,'relay-burst',{kills:defeated});
        if(s.assault?.expedition)s.stats.relayKills=(s.stats.relayKills??0)+defeated;
      }s.stats.maxBlastKills=Math.max(s.stats.maxBlastKills??0,defeated);fx(s,'explosion',blast.x,blast.y,{life:.75,remaining:.75,radius:92,kills:defeated});
    }
    debut(s);
    firePursuit(s);
    if(s.field){advanceAid(s);train(s);}
    s.enemies=s.enemies.filter(e=>!e.dead);
    if(!s.queue.length&&!s.enemies.length&&!s.machines.some(m=>!m.dead)&&!s.blasts.length&&!s.stones?.length) {
      // A last-hit capture still opens before the wave is settled.
      if(s.field?.seized&&!s.field.seized.open)openPrize(s,s.field.seized);
      const materials=Math.max(0,55+CitadelConfig.levels[s.level].chapter*10+s.stats.machines*5-(s.field?CitadelConfig.fieldWaveReward(s.level,s.wave):0));
      if(!s.trial)s.pending={id:`${s.runId}:${s.wave}`,wave:s.wave,materials:materials-(s.field?.crate==='timber'?8:0)};
      s.phase='recovery';s.transition=1.4;log(s,'wave-won',{wave:s.wave});
    }
  }
  function canContinue(s){
    return !!s?.field&&!s.trial&&s.phase==='lost'&&s.lives===0&&s.wave===3&&!s.continued&&
      (s.queue.length>0||s.machines.some(m=>!m.dead)||s.enemies.some(e=>!e.dead)||!!s.stones?.length);
  }
  function earnedTrophy(s){
    if(!s.field||s.phase!=='won'||s.wave!==3)return;
    const bosses=s.machines.filter(m=>m.boss),id=bosses[0]?.boss;
    if(CitadelConfig.chapterBosses[id]?.level===s.level&&bosses.length===(id==='twins'?2:1)&&
      bosses.every(m=>m.boss===id&&m.dead&&!m.leaked&&m.parts.some(p=>p.kind==='hull'&&p.dead)))return id;
  }
  function valid(s) {
    if(s?.version>=1&&s?.version<=4){try{return valid(migrate(s));}catch{return false;}}
    if(s?.continued!==undefined&&(!s.field||s.trial||s.wave!==3||s.continued!==true||s.lives>12||s.phase==='approach'||s.phase==='workshop'))return false;
    if(!s||s.version!==5||!Number.isInteger(s.level)||!CitadelConfig.levels[s.level]||typeof s.runId!=='string'||s.runId.length>100||!['workshop','approach','wave','recovery','won','lost'].includes(s.phase))return false;
    for(const k of ['enemies','machines','bullets','queue','effects','blasts','shotMarks','events','settlements'])if(!Array.isArray(s[k])||s[k].length>2000)return false;
    if([...s.enemies,...s.queue].some(q=>!q||typeof q!=='object'))return false;
    if(s.machines.some(m=>!m||!Array.isArray(m.parts)||m.parts.some(p=>!p||typeof p!=='object')))return false;
    if(s.trial!==undefined&&(!s.trial||CitadelConfig.trialLevel(s.trial.mode,s.trial.round)!==s.level||
      s.wave!==3||s.phase==='workshop'||!s.field||!s.morale||s.pending||s.field.gold||s.forgeReward||s.trophyReward))return false;
    if(s.routeVersion!==undefined&&![1,2,3,4,5,6].includes(s.routeVersion))return false;
    if(!Number.isInteger(s.wave)||s.wave<0||s.wave>3||!Number.isInteger(s.lives)||s.lives<0||s.lives>30||s.maxLives!==30)return false;
    const level=CitadelConfig.levels[s.level];
    if(JSON.stringify(s.home)!==JSON.stringify(level.home)||JSON.stringify(s.lanes)!==JSON.stringify(level.lanes)||!['auto',...s.lanes].includes(s.priority)||!['hull','horn','cannon'].includes(s.focus))return false;
    if(!validLoadout(s.loadout))return false;
    if(s.growthJourney!==undefined){const g=s.growthJourney,attributes=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===3&&['attack','speed','heads'].every(k=>Number.isInteger(p[k])&&p[k]>=(k==='heads'?1:0)&&p[k]<=(k==='heads'?4:CitadelConfig.expeditionRank));if(!g||typeof g!=='object'||Array.isArray(g)||Object.keys(g).some(k=>!['from','to'].includes(k))||!attributes(g.from)||g.to!==undefined&&(!['won','lost'].includes(s.phase)||!attributes(g.to)||['attack','speed','heads'].some(k=>g.to[k]<g.from[k])))return false;}
    if(s.objective!==undefined){const g=CitadelConfig.replayGoal(s.level);if(!g||!s.objective||typeof s.objective!=='object'||Array.isArray(s.objective)||s.objective.id!==g.id||!Number.isFinite(s.objective.limit)||s.objective.limit<0||s.objective.limit>1000||Object.keys(s.objective).some(k=>!['id','limit','advancedLimit'].includes(k)))return false;
      if(s.objective.advancedLimit!==undefined&&(!Number.isFinite(s.objective.advancedLimit)||s.objective.advancedLimit<0||s.objective.advancedLimit>=s.objective.limit))return false;}
    const finite=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e8;
    if(s.field!==undefined){
      const f=s.field;
      if(!f||s.wave===0||!finite(f.pool)||f.pool<=0||!finite(f.damage)||f.damage<0||f.damage>f.pool||!Number.isInteger(f.prior)||f.prior<0||f.prior>CitadelConfig.fieldBudget(s.level,s.wave)||!Number.isSafeInteger(f.balance)||f.balance<0||![CitadelConfig.maxRank,CitadelConfig.expeditionRank].includes(f.limit)||f.salvage!==undefined&&(f.salvage!==true||s.level!==2||s.wave!==2))return false;
    }
    if(s.haul!==undefined){
      const h=s.haul,cache=h?.cache,pick=cache?.id??CitadelConfig.cargoDraw(s.seed,1,0);
      if(cache!==undefined&&(!cache||s.level<6||cache.level!==s.level||cache.spent!==undefined||
        cache.id!==null&&!CitadelConfig.rareCargo.includes(cache.id)||
        cache.award!==undefined&&(!cache.id||!CitadelConfig.standard(cache.award))))return false;
      if(h?.crown!==undefined&&![0,1,2,3].includes(h.crown))return false;
      if(h?.reserve!==undefined&&!CitadelConfig.carryable.includes(h.reserve))return false;
      if(h?.fromReserve!==undefined&&(h.fromReserve!==true||!h.reserve||!h.drop||h.reserve===h.drop))return false;
      if(h?.drop!==undefined&&(h.drop!==pick||!(h.held||h.used)))return false;
      if(h?.sealUntil!==undefined&&(h.used!=='seal'||!finite(h.sealUntil)||h.sealUntil<0||h.sealUntil>s.clock+5+1e-6))return false;
      const storm=h?.stormShots;
      if(storm!==undefined&&(h.used!=='storm'||!Array.isArray(storm)||storm.length>4||new Set(storm).size!==storm.length||storm.some(n=>!Number.isSafeInteger(n)||n<0)))return false;
      const selected=h?.fromReserve?h.reserve:pick;
      if(!s.field||!h||![0,1,2].includes(h.pity)||typeof h.claimed!=='boolean'||
        h.held!==undefined&&h.held!==selected||h.used!==undefined&&h.used!==selected||h.held&&h.used||
        h.until!==undefined&&(h.used!=='haste'||!finite(h.until)||h.until<0||h.until>s.clock+6+1e-6)||
        h.found!==undefined&&(s.wave<2||h.claimed||h.found!==CitadelConfig.cargoDraw(s.seed,2,h.pity)))return false;
      const crate=s.wave===1?h.drop??h.held??h.used:s.wave===2?h.found:undefined;
      if(s.field.crate!==crate)return false;
    }else if(s.field?.crate!==undefined)return false;
    const convoy=[...s.queue,...s.machines];
    const repair=convoy.filter(q=>q?.repair!==undefined),spec=CitadelConfig.repairCart;
    if(s.field?.escort!==undefined&&(s.field.escort!==true||!spec.amount[s.level]||s.wave!==3))return false;
    if(repair.length!==(s.field?.escort?1:0))return false;
    for(const q of repair){
      const r=q.repair;
      if(q.type!=='ram'||q.gold||!r)return false;
      if(s.queue.includes(q)){if(r!==true)return false;}
      else if(!Number.isInteger(r.charges)||r.charges<0||r.charges>spec.charges||
        !finite(r.left)||r.left<0||r.left>spec.interval)return false;
    }
    if(s.field?.repairFocus!==undefined){
      const cart=repair[0];
      if(!s.field.escort||cart.id!==s.field.repairFocus||!cart.repair.charges||cart.dead||cart.lane!==s.priority)return false;
    }
    if(convoy.some(q=>q?.podCall!==undefined&&(q.boss!=='fortress'||q.podCall!==true||!s.machines.includes(q))||
      q?.exposed!==undefined&&(q.boss!=='crown'||q.rush?.phase!=='broken'||!finite(q.exposed)||q.exposed<0||q.exposed>2.5)))return false;
    const bosses=convoy.filter(q=>q?.boss!==undefined);
    if(bosses.length>1&&(bosses.length!==2||bosses.some(q=>q.boss!=='twins')||bosses[0].bond===bosses[1].bond))return false;
    for(const q of bosses){
      if(!s.field||s.wave!==3||typeof q.boss!=='string'||!Object.hasOwn(CitadelConfig.chapterBosses,q.boss)||CitadelConfig.chapterBosses[q.boss].level!==s.level||
        q.type!==(q.boss==='fortress'?'supply':'siege')||q.announced!==undefined&&q.announced!==true)return false;
      if(['twins','crown'].includes(q.boss)&&s.field.chainRank===undefined)return false;
      if(q.boss==='twins'&&(bosses.length!==2||!['red','blue'].includes(q.bond))||q.boss==='crown'&&!q.flagship)return false;
      if(s.queue.includes(q)&&(q.stageName!==undefined||q.rush&&q.boss==='crown'))return false;
      if(!s.machines.includes(q))continue;
      if(['twins','crown'].includes(q.boss)){
        const rack=q.parts.find(p=>p.kind==='cannon');
        if(!rack||!!rack.dead===!!q.fire)return false;
      }
      if(q.boss==='twins')continue;
      if(q.campCalled!==undefined&&(q.boss!=='crown'||q.stageName==='armor'||q.campCalled!==true))return false;
      if(q.boss==='crown'){
        const plate=q.parts.find(p=>p.id===q.id+'-plate');
        if(!['armor','camp','rush'].includes(q.stageName)||!!q.rush!==(q.stageName==='rush')||!!q.rush!==!!plate||
          plate&&(plate.kind!=='shield'||plate.maxHp!==CitadelConfig.chapterBosses.crown.plate||q.fire||q.spawnArmed||
            q.parts.some(p=>p!==plate&&p.kind!=='hull'&&!p.dead)))return false;
      }else if(q.boss==='beast'){
        const rack=q.parts.find(p=>p.kind==='cannon');
        if(!rack||!!q.rush!==!!rack.dead||!!q.rush===!!q.fire)return false;
        if(q.throws===2&&!q.rush||q.throws!==undefined&&![1,2].includes(q.throws)||!!q.rush!==q.parts.some(p=>p.id===q.id+'-plate'&&p.kind==='shield'))return false;
      }else{
        const pods=q.parts.filter(p=>p.kind==='horn');
        if(pods.length!==2||pods[0].id===pods[1].id||q.burst!==pods.reduce((n,p,i)=>n+(p.dead?0:CitadelConfig.chapterBosses.fortress.pods[i]),0))return false;
      }
    }
    if(s.effects.some(f=>!f||f.kind==='boss-stage'&&(!bosses.length||f.boss!==bosses[0].boss||!['enter','charge','halt','half','cut','fall','camp','unlink'].includes(f.stage))||
      f.kind==='repair'&&(!s.field?.escort||!finite(f.tx)||!finite(f.ty)||!finite(f.amount)||f.amount<0||f.amount>spec.amount[s.level])))return false;
    if(s.machines.some(m=>m.mended!==undefined&&(!s.field?.escort||!finite(m.mended)||m.mended<0||m.mended>spec.amount[s.level]*spec.charges)))return false;
    const gold=s.field?.gold;
    if(gold!==undefined){
      const limit=CitadelConfig.goldConvoys[s.level];
      if(!gold||!s.haul||!limit||s.wave!==3||!s.lanes.includes(gold.lane)||
        !['coming','open','marked','caught','missed'].includes(gold.state)||
        !finite(gold.left)||gold.left<0||gold.left>limit||!gold.left&&gold.state!=='missed'||
        gold.prize!==(gold.state==='caught'?CitadelConfig.goldPrize(s.level,s.haul,s.seed):undefined))return false;
    }
    const combo=s.field?.combo,best=s.stats?.bestCombo;
    if(best!==undefined&&(!s.haul||!Number.isSafeInteger(best)||best<1||best>s.stats.kills))return false;
    if(combo!==undefined&&(!best||!combo||!Number.isInteger(combo.count)||combo.count<1||combo.count>best||!finite(combo.last)||combo.last<0||combo.last>s.clock))return false;
    if(s.effects.some(f=>['material-gain','morale-gain'].includes(f.kind)&&(!s.field||!Number.isSafeInteger(f.amount)||f.amount<=0)))return false;
    const screen=s.field?.screenDown,escorts=convoy.filter(q=>q.screen!==undefined);
    if(screen!==undefined||escorts.length){
      if(!s.field||s.wave!==3||![1,3].includes(s.level)||escorts.length!==1||escorts[0].type!=='ram'||escorts[0].screen!==true)return false;
      if(screen!==undefined&&(!screen||!escorts[0].parts?.some(p=>p.kind==='shield'&&p.dead)||!finite(screen.at)||screen.at<0||screen.at>s.clock||typeof screen.ordered!=='boolean'||!Number.isInteger(screen.count)||screen.count<0))return false;
    }
    const drops=s.field?.sparks;
    if(s.training?.evolution!==undefined&&s.training.evolution!==1)return false;
    if(drops!==undefined&&(!s.training?.evolution||!Array.isArray(drops)||drops.length>10||
      drops.some(p=>!p||!finite(p.x)||!finite(p.y)||!finite(p.at)||p.at>s.clock||p.at<0||
        typeof p.gold!=='boolean'||![1,2,3,4].includes(p.count))))return false;
    if(s.charms!==undefined&&(!s.training||!CitadelConfig.validCharms(s.charms)||Object.keys(s.charms).length>2))return false;
    if(s.vaultReward!==undefined){
      const r=s.vaultReward;
      if(!s.training||s.phase!=='won'||!r||typeof r.duplicate!=='boolean'||r.id!==undefined&&!Object.hasOwn(CitadelConfig.charms,r.id)||
        r.duplicate&&!r.id||r.shards!==(s.training.caught?2:0)+(r.duplicate?3:r.id?0:1))return false;
    }
    if(s.training!==undefined){
      const t=s.training;
      if(!t||!s.charms||t.bounty!==CitadelConfig.bounty(s.level,s.seed,!!s.replayEvent)||
        t.caught!==undefined&&(!t.bounty||s.wave<2||t.caught!==true)||t.sand!==undefined&&(!s.charms.sand||t.sand!==true))return false;
      if(!s.field||s.trial||s.battleRank!==undefined||![t.base,t.xp,t.start,t.troops].every(n=>Number.isSafeInteger(n)&&n>=0)||
        t.start>s.stats.kills||t.base>(s.wave-1)*100||t.xp<t.base||t.xp>t.base+100||t.level!==trainingLevel(t.xp)||
        t.level>1&&(!finite(t.at)||t.at<0||t.at>s.clock)||t.next!==undefined&&(!finite(t.next)||t.next>s.clock+2||!finite(t.angle)))return false;
    }
    if(s.rankBlock!==undefined&&(!s.battleRank||s.rankBlock!==true))return false;
    if(s.battleRank!==undefined&&(s.trial||!s.field||s.level<4||!Number.isInteger(s.battleRank)||s.battleRank<1||
      s.battleRank>s.wave-Number(s.field.promoted===undefined)||!(s.morale?.uses>=s.battleRank)))return false;
    if(s.field?.promoted!==undefined&&(!s.battleRank||!finite(s.field.promoted)||s.field.promoted<0||
      s.field.promoted>s.clock||!s.field.pool||s.field.damage<s.field.pool*.25))return false;
    if(s.field?.debut!==undefined&&(!finite(s.field.debut)||s.field.debut<0||s.field.debut>s.clock||!s.stats.fieldUpgrades))return false;
    if(s.badges!==undefined&&!CitadelConfig.validBadges(s.badges))return false;
    if(s.captures!==undefined&&(!s.field||s.trial||!CitadelConfig.validBadges(s.captures)||
      s.captures.some(id=>id==='drum'?(!Array.isArray(s.field.defeated)||!s.field.defeated.includes('drum')):!s.machines.some(m=>m.repair&&m.dead&&!m.leaked))))return false;
    if(s.field?.drumUntil!==undefined&&(!s.captures?.includes('drum')||!finite(s.field.drumUntil)||s.field.drumUntil<0||s.field.drumUntil>s.clock+6.001))return false;
    if(s.field?.brace!==undefined&&(s.field.repaired!==0||!Number.isInteger(s.field.brace)||s.field.brace<0||s.field.brace>3))return false;
    if(s.field?.repaired!==undefined&&(!s.captures?.includes('repair')||!Number.isInteger(s.field.repaired)||s.field.repaired<0||s.field.repaired>3))return false;
    if(s.effects.some(f=>f?.kind==='capture'&&!s.captures?.includes(f.id)))return false;
    if((s.field?.procs===undefined)!==(s.field?.procAt===undefined))return false;
    if(s.field?.reinforced!==undefined&&(s.wave!==3||s.field.reinforced!==true||!s.stats.reinforcements))return false;
    if(s.field?.procs!==undefined&&(!doctrine(s)||!Number.isSafeInteger(s.field.procs)||s.field.procs<1||
      !finite(s.field.procAt)||s.field.procAt<0||s.field.procAt>s.clock))return false;
    if(s.field?.shatterUntil!==undefined&&(!s.field.procs||s.field.shatterUntil<0||doctrine(s)!=='frost'||!finite(s.field.shatterUntil)||s.field.shatterUntil>s.clock+.501))return false;
    if(s.field?.formation!==undefined&&(s.trial||s.wave!==3||s.field.formation!==({10:'flanks',15:'convoy',18:'brace'})[s.level]))return false;
    const cueTime=s.field?.decision;
    if(cueTime!==undefined&&(!cueTime||s.wave!==3||!finite(cueTime.at)||cueTime.at<0||cueTime.at>s.clock||
      !(cueTime.kind==='ranks'&&s.field.rankArmor!==undefined||cueTime.kind==='gold'&&s.level===10&&s.field.gold||
        cueTime.kind==='guard'&&s.level===15)))return false;
    if(s.field?.rankArmor!==undefined){
      if(s.wave!==3||![7,12,17].includes(s.level)||typeof s.field.rankArmor!=='boolean')return false;
      if(s.field.rankArmor?s.field.brokenAt!==undefined:!s.morale?.uses||!finite(s.field.brokenAt)||s.field.brokenAt<0||s.field.brokenAt>s.clock)return false;
    }else if(s.field?.brokenAt!==undefined)return false;
    if(s.forge!==undefined&&!CitadelConfig.validForge(s.forge))return false;
    if(s.dragonKeep!==undefined&&(s.dragonKeep!==true||!Object.keys(CitadelConfig.salvageParts).every(k=>s.forge?.[k]===3)))return false;
    const seized=s.field?.seized;
    if(s.field?.wanted!==undefined&&(typeof s.field.wanted!=='string'||s.trial||s.level<4||s.wave!==3||seized||!Object.hasOwn(CitadelConfig.spoilsOfWar,s.field.wanted)))return false;
    if(seized?.targeted!==undefined&&(s.trial||seized.targeted!==true))return false;
    if(s.field?.prize!==undefined&&(s.wave!==3||s.level<4||!Number.isInteger(s.field.prize)||!CitadelConfig.prizes[s.field.prize]))return false;
    if(s.field?.polished!==undefined&&(s.field.polished!==true||!s.field.prize||s.field.prizeVersion!==2))return false;
    if(s.field?.prizeVersion!==undefined&&(s.field.prizeVersion!==2||s.field.prize===undefined))return false;
    const awake=s.field?.awake;
    if(awake!==undefined&&(!awake||!seized||!s.morale?.uses||s.refit?.version!==4||
      !Object.hasOwn(CitadelConfig.schools,awake.id)||awake.id!==CitadelConfig.school(s.refit.selected)||
      !finite(awake.at)||awake.at<seized.at||awake.at>s.clock||!Number.isInteger(awake.count)||
      awake.count<1||awake.count>(awake.id==='royal'?s.lanes.length*2:awake.id==='frost'?5:4)))return false;
    if(seized!==undefined){
      if(!seized||s.wave!==3||s.level<4||!Object.hasOwn(CitadelConfig.spoilsOfWar,seized.kind)||
        !finite(seized.at)||seized.at<0||seized.at>s.clock||
        !s.machines.some(m=>!m.gold&&m.lane===seized.lane&&m.parts.some(p=>p.dead&&p.id===seized.part&&p.kind===seized.kind)))return false;
      if(seized.rank!==undefined&&(!Number.isInteger(seized.rank)||seized.rank<0||seized.rank>(s.forge?.[seized.kind]??0)))return false;
      if(seized.wingStrike!==undefined&&(seized.wingStrike!==true||!s.dragonKeep||seized.pulses!==3))return false;
      if(seized.grade!==(s.field.prize??0)||seized.open!==undefined&&seized.open!==true||
        seized.deferred!==undefined&&(!seized.open||seized.grade!==0||seized.deferred!==true))return false;
      if(seized.grade===3&&seized.open?!Array.isArray(seized.scorched)||seized.scorched.length>2000||
        seized.scorched.some(id=>typeof id!=='string'||id.length>100):seized.scorched!==undefined)return false;
      if(s.level%5===4?seized.form!==Math.floor(s.level/5)||!Number.isInteger(seized.pulses)||seized.pulses<0||seized.pulses>3:
        seized.form!==undefined||seized.pulses!==undefined)return false;
      if(seized.kind==='shield'?seized.wall===0?!Number.isInteger(seized.blocked)||seized.blocked<1||seized.blocked>6:
        seized.wall!==6||seized.blocked!==undefined:seized.wall!==undefined||seized.blocked!==undefined)return false;
      if(seized.kind==='cannon'?!Number.isInteger(seized.rounds)||seized.rounds<0||seized.rounds>(s.field.legend?.id==='echo'?6:3)||
        !finite(seized.angle)||!finite(seized.next)||seized.next>s.clock+.851:seized.rounds!==undefined)return false;
    }
    const validGuard=(g,at)=>g&&s.lanes.includes(g.lane)&&g.at===at&&finite(g.next)&&g.next>=at&&g.next<=s.clock+.121&&
      Array.isArray(g.hits)&&g.hits.length<=9&&new Set(g.hits).size===g.hits.length&&g.hits.every(id=>typeof id==='string')&&
      (g.hitFrame===undefined||s.machines.some(m=>m.id===g.hitFrame&&m.lane===g.lane));
    const f=s.field;
    if(f?.bondAt!==undefined&&(!bond(s)||!finite(f.bondAt)||f.bondAt<0||f.bondAt>s.clock))return false;
    if(f?.tempo!==undefined&&(!s.training?.evolution||!s.charms?.gear||!s.charms.storm||![0,1,2].includes(f.tempo)))return false;
    if(f?.returned!==undefined&&(!s.training?.evolution||!s.charms?.echo||!s.charms.horn||!f.patrol||!finite(f.returned?.at)||f.returned.at>s.clock||
      f.returned.at-f.charmAt<5||!validGuard(f.returned,f.returned.at)))return false;
    if(f?.tideUntil!==undefined&&(!s.training?.evolution||!s.training.sand||!s.charms?.ice||!finite(f.tideUntil)||f.tideUntil<0||f.tideUntil>s.clock+7))return false;
    const link=s.field?.link;
    if(link!==undefined&&(!link||!awake||!seized?.targeted||link.kind!==seized.kind||!s.training?.evolution||
      link.at!==awake.at||doctrine(s)!==awake.id||(link.kind==='horn'?!validGuard(link.guard,link.at):link.guard!==undefined)))return false;
    const courier=s.field?.courier;
    if(s.field?.caughtAt!==undefined&&(!courier||!s.training?.caught||!finite(s.field.caughtAt)||s.field.caughtAt<0||s.field.caughtAt>s.clock))return false;
    if(courier!==undefined&&(!s.training?.bounty||s.wave!==2||!courier||typeof courier.id!=='string'||!s.lanes.includes(courier.lane)||
      courier.at!==undefined&&(!finite(courier.at)||courier.at<0||courier.at>s.clock)))return false;
    if(courier?.escort!==undefined&&(!s.training?.evolution||typeof courier.escort!=='string'||courier.escort===courier.id))return false;
    if(f?.gift!==undefined&&(!s.training?.caught||!s.training.evolution||f.caughtAt===undefined||f.gift!==CitadelConfig.courierGift(s.level,s.seed)))return false;
    if(f?.gift==='riders'?!validGuard(f.rider,f.caughtAt):f?.rider!==undefined)return false;
    if(f?.blessed!==undefined&&(!['embers','blizzard'].includes(f.gift)||!Number.isInteger(f.blessed)||f.blessed<1||f.blessed>6))return false;
    const patrol=s.field?.patrol,at=s.field?.charmAt;
    if(at!==undefined&&(!finite(at)||at<0||at>s.clock||!s.charms||!s.morale?.uses))return false;
    if(at!==undefined&&s.charms.horn?(!Array.isArray(patrol)||patrol.length!==Math.min(charm(s,'horn'),s.lanes.length)||
      patrol.some(g=>!validGuard(g,at))||new Set(patrol.map(g=>g.lane)).size!==patrol.length):patrol!==undefined)return false;
    if(s.field?.nextFlame!==undefined&&(!s.charms?.dragon||!finite(s.field.nextFlame)||s.field.nextFlame>s.clock+4))return false;
    const item=s.field?.legend;
    if(item!==undefined){
      if(!item||typeof item.id!=='string'||!seized?.open||!Object.hasOwn(CitadelConfig.legends,item.id)||item.id!==CitadelConfig.legendDrop(s)||
        !finite(item.at)||item.at<seized.at||item.at>s.clock)return false;
      const lanes=item.id==='legion'?s.lanes:item.id==='echo'&&seized.kind==='horn'?[seized.lane]:null;
      if(lanes?!Array.isArray(item.guards)||item.guards.length!==lanes.length||
        item.guards.some((g,i)=>!validGuard(g,item.at)||g.lane!==lanes[i]):item.guards!==undefined)return false;
      if(item.id==='echo'&&seized.kind==='shield'?![0,6].includes(item.wall):item.wall!==undefined)return false;
    }
    if(s.replayEvent!==undefined&&(s.trial||s.level<4||s.replayEvent!==CitadelConfig.replayEvent(s.level,s.seed)))return false;
    const aid=s.replayEvent??s.aid;
    if(s.aid!==undefined&&(s.replayEvent||s.trial||!s.aid||s.aid!==CitadelConfig.campaignAid(s.level,s.seed)))return false;
    const eventAt=s.field?.eventAt;
    if(s.aidUsed!==undefined&&(!s.aid||s.aidUsed!==true||s.wave<2||!s.morale?.uses))return false;
    if(s.aid&&s.wave===2&&!!s.aidUsed!==(eventAt!==undefined))return false;
    if(eventAt!==undefined&&(!aid||s.wave!==2||!s.morale?.uses||!finite(eventAt)||eventAt<0||eventAt>s.clock))return false;
    if(eventAt!==undefined&&aid==='escort'?!validGuard(s.field.eventGuard,eventAt):s.field?.eventGuard!==undefined)return false;
    const rare=s.field?.rare;
    if(rare!==undefined){
      if(!rare||!s.field.gifts||s.level<4||!finite(rare.at)||rare.at<0||rare.at>s.clock)return false;
      if(rare.kind==='knight'?!validGuard(rare.guard,rare.at)||rare.left!==undefined:
        rare.kind!=='sigil'||rare.guard!==undefined||!Number.isInteger(rare.left)||rare.left<0||rare.left>5)return false;
    }
    if(s.enemies.some(e=>e?.sigil!==undefined&&(rare?.kind!=='sigil'||e.sigil!==true)))return false;
    if(seized?.targeted&&seized.kind==='horn'?!validGuard(s.field.flankGuard,seized.at):s.field?.flankGuard!==undefined)return false;
    if(seized?.kind==='horn'?!validGuard(s.field.guard,seized.at)||s.field.guard.lane!==seized.lane:s.field?.guard!==undefined)return false;
    if(s.field?.crestGuard!==undefined&&!validGuard(s.field.crestGuard,s.field.crestAt))return false;
    if(s.masteryReward!==undefined&&(!seized||s.trophyReward!==undefined||s.lives!==30||s.masteryReward!==earnedTrophy(s)))return false;
    if(s.effects.some(f=>!f||f.kind==='seized'&&!seized))return false;
    if(s.field?.pursuit!==undefined&&(!['ready','spent'].includes(s.field.pursuit)||!s.morale?.parts||!CitadelConfig.pursuit(s.loadout.attack)))return false;
    if(s.field?.defeated!==undefined&&!CitadelConfig.validEntries(s.field.defeated,CitadelConfig.bestiary))return false;
    if(s.trophyReward!==undefined&&(!s.field||s.phase!=='won'||typeof s.trophyReward!=='string'||
      s.trophyReward!==earnedTrophy(s)))return false;
    if(s.field?.chainRank===undefined&&(s.field?.frenzy!==undefined||s.field?.gifts!==undefined))return false;
    if(s.field?.chainRank!==undefined){
      const f=s.field;
      if(![0,10,20,35,50].includes(f.chainRank)||f.chainRank>(best??s.stats?.kills))return false;
      if(f.frenzy!==undefined&&(!finite(f.frenzy)||f.frenzy<0||f.frenzy>s.clock+4.001||f.chainRank<20))return false;
      if(f.gifts!==undefined&&(f.chainRank<35&&!(s.level===7&&s.wave===3)||!f.gifts||typeof f.gifts!=='object'||Array.isArray(f.gifts)||Object.entries(f.gifts).some(([k,v])=>
        !['ice','gear','banner'].includes(k)||!finite(v)||v<0||v>s.clock+CitadelConfig.spoils[k].duration+.001)))return false;
    }
    if([...s.enemies,...convoy].some(q=>q.squad!==undefined&&(s.field?.chainRank===undefined||s.wave!==3||CitadelConfig.squads[s.level]!==q.squad||
      ({split:'supply',banner:'foot',guard:'heavy',rider:'runner'})[q.squad]!==q.type)||q.bond!==undefined&&q.boss!=='twins'||
      q.stageName!==undefined&&q.boss!=='crown'||q.calls!==undefined&&(s.level!==8||s.wave!==3||!q.reinforcement||!Number.isSafeInteger(q.calls)||q.calls<1)))return false;
    if(s.effects.some(f=>f.kind==='battle-rank'&&(!s.battleRank&&!s.training||typeof f.title!=='string'||typeof f.detail!=='string')))return false;
    if(s.effects.some(f=>f.kind==='combo'&&(![10,20,30,35,50].includes(f.count)||f.title!==undefined&&
        (typeof f.title!=='string'||f.title.length>36))||
      f.kind==='squad-down'&&(!s.field||s.wave!==3||typeof f.title!=='string'||f.title.length>36||
        f.role!==CitadelConfig.squads[s.level]&&!(s.level===8&&f.role==='reinforce'))||
      f.kind==='arc'&&(!finite(f.tx)||!finite(f.ty))||f.kind==='ice-ring'&&f.radius!==85||
      f.kind==='royal'&&(f.source==='pursuit'?s.field?.pursuit!=='spent':!['crown','afterglow','salvo','festival','citadel','debut','school','fury','meteor'].includes(f.source))||
      f.kind==='cargo-use'&&!CitadelConfig.carryable.includes(f.id)||
      f.kind==='treasure'&&(!s.field?.crate||f.id!==s.field.crate||!finite(f.tx)||!finite(f.ty)||typeof f.title!=='string'||f.title.length>36)))return false;
    if(s.assault?.runnerSlowCap!==undefined&&(s.assault.eliteDamage!==3||s.assault.runnerSlowCap!==({5:20,10:10})[s.level]))return false;
    if(s.assault?.eliteDamage!==undefined&&(!s.field||s.assault.eliteDamage!==3||s.wave!==3||![5,7,8,9,10,12,17].includes(s.level)))return false;
    if(s.crest!==undefined&&(typeof s.crest!=='string'||!Object.hasOwn(CitadelConfig.trophies,s.crest)))return false;
    if(s.field?.crestAt!==undefined&&(!finite(s.field.crestAt)||s.field.crestAt<0||s.field.crestAt>s.clock||!s.morale?.uses))return false;
    if(s.stats?.crestBlock!==undefined&&![1,2,3].includes(s.stats.crestBlock))return false;
    if(s.standard!==undefined&&!CitadelConfig.standard(s.standard))return false;
    if(s.standardReward!==undefined&&(s.phase!=='won'||!s.field||CitadelConfig.standard(s.standardReward)?.level!==s.level))return false;
    if(s.field?.cutSupply!==undefined&&(!s.assault?.fieldRelief||s.field.cutSupply!==true))return false;
    const fury=s.field?.fury;
    if(fury!==undefined&&(!fury||s.trial||s.level<14&&!earlyFury(s)||s.wave!==3||!s.morale?.uses||!finite(fury.at)||fury.at<0||fury.at>s.clock||
      ['kills','cars','salvos'].some(k=>!Number.isSafeInteger(fury[k])||fury[k]<0)||
      fury.kills>s.morale.kills||fury.cars>s.stats.machines||fury.salvos>3||
      s.morale.until<fury.at+CitadelConfig.fury.duration-1e-6))return false;
    if(s.morale!==undefined){
      const m=s.morale;
      if(m?.banked!==undefined&&(m.banked!==true||!(s.haul?.crown>=2)||!m.uses||!s.stats?.machines||m.until<=s.clock))return false;
      if(m?.guarding!==undefined&&(m.guarding!==true||s.standard!=='oak'||!m.uses||m.until<=s.clock))return false;
      for(const count of [m?.streak,m?.best])if(count!==undefined&&(!Number.isSafeInteger(count)||count<0||count>m.kills||!m.uses))return false;
      if((m?.streak??0)>(m?.best??0))return false;
      if(!s.field||!m||typeof m!=='object'||m.cost!==CitadelConfig.moraleCost(s.level)||!finite(m.until)||m.until<0||m.until>Math.max(s.clock+CitadelConfig.rally.duration,fury?fury.at+CitadelConfig.fury.duration:0)+1e-6||
        !['points','uses','kills','parts'].every(k=>Number.isSafeInteger(m[k])&&m[k]>=0)||m.points>m.cost||
        m.kills>s.stats?.kills||m.parts>s.stats?.parts||rallying(s)&&(m.points!==0||!m.uses))return false;
    }
    if(s.field?.supply!==undefined){
      const drop=s.field.supply;
      if(!s.assault?.expedition||!drop||!Object.prototype.hasOwnProperty.call(CitadelConfig.spoils,drop.id)||!finite(drop.until)||drop.until<0||drop.until>s.clock+CitadelConfig.spoils[drop.id].duration+1e-6)return false;
    }
    if(s.stats?.supplies!==undefined&&(!s.assault?.expedition||!Number.isInteger(s.stats.supplies)||s.stats.supplies<1||s.stats.supplies>s.wave))return false;
    if(s.stats?.repaired!==undefined&&(!s.stats.supplies||!Number.isInteger(s.stats.repaired)||s.stats.repaired<1||s.stats.repaired>4*s.stats.supplies))return false;
    if(s.stats?.fieldUpgrades!==undefined&&(!s.field||!Number.isInteger(s.stats.fieldUpgrades)||s.stats.fieldUpgrades<0))return false;
    const validPattern=p=>CitadelConfig.validPattern(p,s.level);
    if(s.pattern!==undefined&&(![14,19].includes(s.level)||!validPattern(s.pattern)))return false;
    for(const field of ['previousBattle','finishedBattle'])if(s[field]!==undefined){const r=s[field];if(!r||r.version!==1||r.level!==s.level||r.seed!==s.seed||typeof r.runId!=='string'||r.runId.length>100||field==='finishedBattle'&&(!['won','lost'].includes(s.phase)||r.result!==s.phase||r.lives!==s.lives)||(field==='previousBattle'?r.runId===s.runId:r.runId!==s.runId)||!['won','lost'].includes(r.result)||!Number.isInteger(r.lives)||r.lives<0||r.lives>30||!validLoadout(r.loadout)||!Number.isInteger(r.ammo)||r.ammo<0||r.ammo>3||!finite(r.seconds)||r.seconds<0||!Number.isInteger(r.reinforcements)||r.reinforcements<0||!Number.isInteger(r.stoneHits)||r.stoneHits<0||!r.losses||['infantry','vehicle','stone'].some(k=>!Number.isInteger(r.losses[k])||r.losses[k]<0)||r.refit!==undefined&&(!r.refit||![1,2,3,4].includes(r.refit.version)||r.refit.id!=='stock'&&!CitadelConfig.refitSpec(r.refit.id,r.refit.version)||Object.keys(r.refit).some(k=>!['version','id'].includes(k)))||r.pattern!==undefined&&!validPattern(r.pattern)||Object.keys(r).some(k=>!['version','level','seed','runId','result','lives','loadout','ammo','seconds','reinforcements','stoneHits','losses','refit','pattern'].includes(k)))return false;}

    if(s.stones!==undefined&&(!stoneFlight(s)||!Array.isArray(s.stones)||s.stones.length>30||s.stones.some(stone=>!stone||typeof stone.machine!=='string'||!s.lanes.includes(stone.lane)||!Number.isInteger(stone.damage)||stone.damage<1||stone.damage>10||!finite(stone.remaining)||stone.remaining<0||stone.remaining>.65||Object.keys(stone).some(k=>!['machine','lane','damage','remaining'].includes(k)))))return false;
    if(s.assault?.expedition!==undefined&&(s.assault.expedition!==1||!s.field||s.level<15||s.level>19||s.level===18&&s.wave===3&&!s.command))return false;
    if(s.command&&s.level===18&&(!s.assault?.expedition||s.wave!==3))return false;
    if(s.assault?.fieldPressure!==undefined&&(![1,2].includes(s.assault.fieldPressure)||s.assault.fieldPressure===2&&s.level!==6||!s.field||![4,6].includes(s.level)||s.wave!==3||s.assault.pacingVersion!==1||!s.command))return false;
    if(s.field?.shieldSalvage!==undefined&&(!shieldTrial(s)||s.field.shieldSalvage!==true))return false;
    if(s.assault?.fieldRelief!==undefined&&(s.assault.fieldRelief!==1||!s.field||s.level!==9||s.wave!==3||s.assault.middleVersion!==1))return false;
    if(s.assault?.fieldBatteries!==undefined&&(s.assault.fieldBatteries!==1||!s.field||s.level!==14||s.wave!==3||s.assault.siegeVersion!==1))return false;
    if(s.field?.firstBatteryOrder!==undefined&&(!s.assault?.fieldBatteries||!s.lanes.includes(s.field.firstBatteryOrder?.lane)||!['hull','horn','cannon'].includes(s.field.firstBatteryOrder?.focus)))return false;
    if(s.field?.disarmedBatteries!==undefined&&(!s.assault?.fieldBatteries||!Array.isArray(s.field.disarmedBatteries)||s.field.disarmedBatteries.length>2||new Set(s.field.disarmedBatteries).size!==s.field.disarmedBatteries.length||s.field.disarmedBatteries.some(lane=>!s.lanes.includes(lane))))return false;
    if(s.field?.delayedBattery!==undefined&&(!s.assault?.fieldBatteries||s.field.delayedBattery!==true))return false;
    if(s.assault?.fieldFlanks!==undefined&&(s.assault.fieldFlanks!==1||!s.field||s.level!==10||s.wave!==3||s.assault.royalVersion!==1))return false;
    for(const k of ['splinterHits','splinterKills','relayKills'])if(s.stats?.[k]!==undefined&&(!Number.isSafeInteger(s.stats[k])||s.stats[k]<0))return false;
    if(s.command!==undefined){const c=s.command,spec=CitadelConfig.commandSpec(s.level,fieldOrders(s));if(!spec||!c||c.version!==1||!Number.isInteger(c.charges)||c.charges<0||c.charges>spec.charges||!finite(c.remaining)||c.remaining<0||c.remaining>4||c.remaining>0&&(!s.lanes.includes(c.lane)||s.priority!==c.lane)||c.remaining===0&&c.lane!==null||Object.keys(c).some(k=>!['version','charges','lane','remaining','training','feedback'].includes(k)))return false;}
    for(const q of [...s.queue,...s.machines]){
      if(!q||typeof q!=='object')return false;
      if(q.firstWindup!==undefined&&(!s.field||!finite(q.firstWindup)||q.firstWindup<=0))return false;
      if(q.flagship!==undefined&&(q.flagship!==true||!s.assault?.expedition||s.level!==19||s.wave!==3||q.type!=='siege'))return false;
      if(q.impact!==undefined&&(!Number.isInteger(q.impact)||q.impact<1||q.impact>30)||q.stoneDamage!==undefined&&(!Number.isInteger(q.stoneDamage)||q.stoneDamage<1||q.stoneDamage>10))return false;
      if(q.reinforcementLead!==undefined&&(!finite(q.reinforcementLead)||q.reinforcementLead<0||q.reinforcementLead>100))return false;
      if(q.rush!==undefined){const r=q.rush;if(!r||![4,5,6].includes(r.windup)||r.speed!==110&&!(fieldRush(s)&&r.speed===CitadelConfig.fieldRushSpeed)||Object.keys(r).some(k=>!['windup','speed','left','phase'].includes(k))||r.left!==undefined&&(!finite(r.left)||r.left<0||r.left>r.windup)||r.phase!==undefined&&!['march','windup','charge','broken'].includes(r.phase)||s.machines.includes(q)&&(r.left===undefined||r.phase===undefined))return false;}
    }
    if(s.command&&[10,11,12].includes(s.level)&&(s.assault?.royalVersion!==1||s.wave!==3))return false;
    if(s.command?.feedback!==undefined&&s.command.feedback!==1)return false;
    if(s.events?.some(e=>e.kind==='part-destroyed'&&e.order!==undefined&&(!Number.isInteger(e.order)||e.order<1||e.order>(s.stats.commands??0)||!s.lanes.includes(e.lane)||!Number.isInteger(e.wave)||e.wave<1||e.wave>3||typeof e.stoppedRush!=='boolean'||e.silenced!==undefined&&(!Array.isArray(e.silenced)||e.silenced.some(k=>!['horn','cannon'].includes(k))))))return false;
    if(s.events.some(e=>e.kind==='command-intercepted'&&(!(s.level===5&&s.assault?.bridgeVersion===1&&e.wave===1||s.level===10&&s.assault?.royalVersion===1&&s.wave===3&&e.wave===3)||!Number.isInteger(e.order)||e.order<1||e.order>(s.stats.commands??0)||!s.lanes.includes(e.lane)||typeof e.id!=='string')))return false;
    if(s.command?.training!==undefined&&(s.command.training!==true||!(s.level===5&&s.wave===1||s.level===2&&s.wave===2&&s.assault?.openingVersion===1)))return false;
    if(s.command&&s.level===2&&(s.command.charges>1||!fieldFinal(s)&&(s.assault?.openingVersion!==1||s.wave!==2||s.command.training!==true)))return false;
    if(s.blueprint!==undefined&&(!s.field||s.level<4||s.trial||s.wave<2||
      (s.wave===2?s.blueprint!==null&&s.phase!=='workshop':s.blueprint===null)||
      s.blueprint!==null&&s.blueprint!=='stock'&&!CitadelConfig.blueprintOffer(s.level,s.seed).includes(s.blueprint)))return false;
    if(s.field?.cycles!==undefined&&(!CitadelConfig.blueprints[s.blueprint]||s.wave!==3||!Number.isSafeInteger(s.field.cycles)||
      s.field.cycles<1||s.field.cycles>s.stats.shots))return false;
    if(s.bullets.some(b=>b?.kind==='side'?!(s.training?.level>=3)||!s.lanes.includes(b.lane)||
      b.side!==true&&(!Object.hasOwn(CitadelConfig.schools,b.side)||b.side!==CitadelConfig.school(s.refit?.selected)&&b.side!==wingSchool(s)):b?.side!==undefined))return false;
    if(s.bullets.some(b=>b?.blueprint!==undefined&&(b.kind!=='royal'||b.blueprint!==s.blueprint||!['seeker','twin'].includes(b.blueprint))))return false;
    if(s.refit!==undefined){
      const r=s.refit;
      if(!r||![1,2,3,4].includes(r.version)||!Array.isArray(r.offer))return false;
      if(r.refreshed!==undefined&&(r.refreshed!==true||r.version!==4||s.trial))return false;
      const offer=r.version===4?CitadelConfig.evolutionOffer(s.level,s.seed,r.refreshed):CitadelConfig.refitOffer(s.level,s.seed);
      if(JSON.stringify(r.offer)!==JSON.stringify(offer)||
        r.selected!==null&&r.selected!=='stock'&&!r.offer.includes(r.selected)||
        Object.keys(r).some(k=>!['version','offer','selected','refreshed'].includes(k)))return false;
    }
    if(s.stats?.pairTriggers!==undefined&&(!Number.isSafeInteger(s.stats.pairTriggers)||s.stats.pairTriggers<1||s.refit?.version!==4||s.wave<2))return false;
    if(s.effects.some(f=>f.kind==='pair-triggered'&&(!s.stats?.pairTriggers||f.id!==s.refit?.selected)))return false;
    if(s.refitShots!==undefined&&(!Array.isArray(s.refitShots)||s.refitShots.length>120||s.refitShots.some(x=>!Number.isInteger(x)||x<0)))return false;
    if(s.bullets.some(b=>b?.commandOrder!==undefined&&(!Number.isInteger(b.commandOrder)||b.commandOrder<1||b.commandOrder>(s.stats.commands??0)||!s.lanes.includes(b.commandLane)||b.commandWave!==s.wave)))return false;
    for(const k of ['commandParts','refitDamage','refitSplashes','refitSlows','refitHits'])if(s.stats?.[k]!==undefined&&(!finite(s.stats[k])||s.stats[k]<0))return false;
    if(s.bullets.some(b=>b?.refit!==undefined&&(!CitadelConfig.refitSpec(b.refit,s.refit?.version)||b.rocket)))return false;
    if(s.stats?.commands!==undefined&&(!Number.isInteger(s.stats.commands)||s.stats.commands<0||s.stats.commands>6))return false;
    if(s.growth){for(const k of ['from','to'])if(!s.growth[k]||!['attack','speed','heads'].every(a=>Number.isInteger(s.growth[k][a]))||!validLoadout({...s.loadout,...s.growth[k],artillery:CitadelConfig.artilleryCount(s.growth[k])&&s.loadout.battery!=='bows'?1:undefined,batteryVersion:undefined}))return false;
      if(['attack','speed','heads'].some(k=>s.growth.to[k]<s.growth.from[k]))return false;}
    if(s.armoryReward!==undefined&&(!Array.isArray(s.armoryReward)||s.armoryReward.length>3||s.armoryReward.some(r=>!r||!CitadelConfig.armoryUpgrades.some(u=>u.item===r.item&&u.rank===r.rank)||Object.keys(r).some(k=>!['item','rank'].includes(k)))))return false;
    if(s.lootReward!==undefined){const r=s.lootReward;if(!r||r.version!==1||r.wave!==s.wave||!['frost','bomb','breaker','splinter'].includes(r.item)||r.item==='splinter'&&(!s.field?.shieldSalvage||s.phase!=='won'||r.duplicate)||typeof r.duplicate!=='boolean'||r.materials!==(r.duplicate?15:0)||Object.keys(r).some(k=>!['version','wave','item','duplicate','materials'].includes(k)))return false;}
    if(s.frostShots!==undefined&&(!Array.isArray(s.frostShots)||s.frostShots.length>120||s.frostShots.some(n=>!Number.isInteger(n)||n<0)))return false;
    for(const unit of [...(Array.isArray(s.enemies)?s.enemies:[]),...(Array.isArray(s.machines)?s.machines:[])]){
      if(!unit||typeof unit!=='object')return false;
      if(unit.slowFactor!==undefined&&(![.35,.45].includes(unit.slowFactor)||!(unit.slowFactor===.45&&s.field?.supply?.id==='ice')&&![2,3,4].includes(s.refit?.version)))return false;
      for(const k of ['frozen','freezeImmune','frostUntil'])if(unit[k]!==undefined&&(!finite(unit[k])||unit[k]<0))return false;
      if(unit.frostStacks!==undefined&&(!Number.isInteger(unit.frostStacks)||unit.frostStacks<0||unit.frostStacks>3))return false;
      if(unit.blessed!==undefined&&(unit.blessed!==true||!s.field?.blessed))return false;
      if(unit.secondaryMark!==undefined&&typeof unit.secondaryMark!=='boolean'||unit.cracked!==undefined&&typeof unit.cracked!=='boolean')return false;
      if(unit.spawnArmed!==undefined&&typeof unit.spawnArmed!=='boolean')return false;
    }
    for(const k of ['fractures','fractureDamage','relays','freezes','cannonShots','cannonBursts','cannonDamage','cannonKills','cannonSplashHits','maxCannonKills'])if(s.stats?.[k]!==undefined&&(!finite(s.stats[k])||s.stats[k]<0))return false;
    if(s.cannonReadyAt!==undefined&&(!finite(s.cannonReadyAt)||s.cannonReadyAt<0||s.loadout.artillery!==1))return false;
    if(s.rockets!==undefined&&(!CitadelConfig.validRocketStock(s.rockets)||!CitadelConfig.artilleryCount(s.loadout)))return false;
    for(const k of ['rocketBoxes','rocketShots','rocketBursts','rocketDamage','rocketKills','maxRocketKills','rocketRetargets'])if(s.stats?.[k]!==undefined&&(!finite(s.stats[k])||s.stats[k]<0))return false;
    if(s.machines?.some(m=>m.rocketRolled!==undefined&&(typeof m.rocketRolled!=='boolean'||!s.rockets)))return false;
    if(s.cannonLesson!==undefined&&(!s.cannonLesson||!s.lanes.includes(s.cannonLesson.lane)||!Number.isInteger(s.cannonLesson.count)||s.cannonLesson.count<3||s.cannonLesson.count>9))return false;
    if(s.showcase!==undefined&&(s.showcase?.feedbackVersion!==undefined&&s.showcase.feedbackVersion!==1||!s.showcase||!CitadelConfig.showcases[s.showcase.id]||!Array.isArray(s.showcase.lanes)||s.showcase.lanes.length<1||s.showcase.lanes.some(id=>!s.lanes.includes(id))||!s.showcase.base||['crossfires','headShots','fractures','relays','freezes'].some(k=>!Number.isInteger(s.showcase.base[k])||s.showcase.base[k]<0)))return false;
    if(s.resultMark!==undefined&&(!s.resultMark||!Number.isInteger(s.resultMark.priorLives)||s.resultMark.priorLives<0||s.resultMark.priorLives>30||['perfect','basic','advanced'].some(k=>typeof s.resultMark[k]!=='boolean')||Object.keys(s.resultMark).some(k=>!['priorLives','perfect','basic','advanced'].includes(k))))return false;
    if(s.resultMark&&(s.phase!=='won'||s.wave!==3||s.resultMark.perfect&&s.lives!==30||(s.resultMark.basic||s.resultMark.advanced)&&!s.objective||s.resultMark.advanced&&s.objective?.advancedLimit===undefined))return false;
    if(s.insights&&(typeof s.insights!=='object'||Array.isArray(s.insights)||Object.entries(s.insights).some(([k,v])=>!['shield','horn','cannon'].includes(k)||!finite(v)||v<0||v>s.clock)))return false;
    if(s.assault&&(!s.assault||![1,2].includes(s.assault.version)||![0,1].includes(s.assault.variant)||!Number.isInteger(s.assault.current)||!Array.isArray(s.assault.groups)||s.assault.groups.length>3||s.assault.current< -1||s.assault.current>=s.assault.groups.length||s.assault.groups.some((g,i)=>!g||!['advance','escort','surge'].includes(g.id)||typeof g.title!=='string'||g.title.length>20||!finite(g.at)||g.at<0||i&&g.at<=s.assault.groups[i-1].at||!Number.isInteger(g.count)||g.count<0||!Array.isArray(g.lanes)||!g.lanes.length||g.lanes.some(l=>!s.lanes.includes(l)))))return false;
    if(s.assault?.contactAt!==undefined&&(!s.assault.pacingVersion||!finite(s.assault.contactAt)||s.assault.contactAt<0||s.assault.contactAt>s.waveClock))return false;
    if([...s.enemies,...s.machines,...(s.assault?.pacingVersion?s.queue:[])].some(q=>q.stage!==undefined&&(!s.assault?.pacingVersion||!['advance','escort','surge'].includes(q.stage))))return false;
    if(s.assault?.pacingVersion!==undefined&&(s.assault.pacingVersion!==1||!s.assault.fieldPressure&&![3,4,5,7,8,9,10,11,12,13,14,16,18,19].includes(s.level)))return false;
    if(s.assault?.siegeVersion!==undefined&&(s.assault.siegeVersion!==1||![13,14].includes(s.level)||s.assault.pacingVersion!==1))return false;
    if(s.assault?.pacingVersion&&[13,14].includes(s.level)&&s.assault.siegeVersion!==1)return false;
    if(s.assault?.royalTempoVersion!==undefined&&(s.assault.royalTempoVersion!==1||s.level!==10||s.assault.royalVersion!==1))return false;
    if(s.assault?.convoyVersion!==undefined&&(s.assault.convoyVersion!==1||s.level!==18||s.assault.pacingVersion!==1))return false;
    if(s.assault?.stoneVersion!==undefined&&(s.assault.stoneVersion!==1||s.level!==19))return false;
    if(s.assault?.royalVersion!==undefined&&(s.assault.royalVersion!==1||![10,11,12].includes(s.level)||s.assault.pacingVersion!==1))return false;
    if(s.assault?.pacingVersion&&[10,11,12].includes(s.level)&&s.assault.royalVersion!==1)return false;
    if(s.assault?.middleVersion!==undefined&&(s.assault.middleVersion!==1||![7,8,9].includes(s.level)||s.assault.pacingVersion!==1))return false;
    if(s.assault?.pacingVersion&&[7,8,9].includes(s.level)&&s.assault.middleVersion!==1)return false;
    if(s.assault?.bridgeVersion!==undefined&&(s.assault.bridgeVersion!==1||![3,4,5].includes(s.level)||s.assault.pacingVersion!==1))return false;
    if(s.assault?.pacingVersion&&[3,4,5].includes(s.level)&&s.assault.bridgeVersion!==1)return false;
    if(s.assault?.tacticsVersion!==undefined&&(s.assault.tacticsVersion!==1||![16,19].includes(s.level)||s.wave!==3||s.assault.pacingVersion!==1||!s.command))return false;
    if(s.assault?.openingVersion!==undefined&&(s.assault.openingVersion!==1||s.level!==2||s.wave!==2||!s.command))return false;
    if(s.review!==undefined){const r=s.review;if(!r||r.version!==1||!s.assault?.tacticsVersion||!['commands','parts','horns','cannons'].every(k=>Number.isInteger(r[k])&&r[k]>=0)||r.commands>2||r.commands!==(s.stats.commands??0)||r.parts>(s.stats.commandParts??0)||r.horns>2||r.cannons>2||r.horns+r.cannons>r.parts*2||Object.keys(r).some(k=>!['version','commands','parts','horns','cannons'].includes(k)))return false;}
    if(s.assault?.commandVersion!==undefined&&(s.assault.commandVersion!==1||!s.command))return false;
    if(!s.losses||Object.keys(s.losses).length!==s.lanes.length||s.lanes.some(lane=>!s.losses[lane]||['infantry','vehicle','stone'].some(k=>!Number.isInteger(s.losses[lane][k])||s.losses[lane][k]<0))||!Number.isInteger(s.legacyDamage)||s.legacyDamage<0||!s.milestones||Object.entries(s.milestones).some(([k,v])=>!['firstShot','firstKill','firstPart','firstVehicle','firstDamage'].includes(k)||!finite(v)||v<0))return false;
    const laneList=a=>Array.isArray(a)&&a.length<=s.lanes.length&&new Set(a).size===a.length&&a.every(lane=>s.lanes.includes(lane));
    if(!Number.isInteger(s.loadout.heads)||!Array.isArray(s.heads)||s.heads.length!==s.loadout.heads||s.heads.some(h=>!h||!finite(h.angle)||!finite(h.aim)||!finite(h.firedAt)||h.lane!==null&&!s.lanes.includes(h.lane))||!laneList(s.served))return false;
    if(s.volley!==null&&(!s.volley||!Array.isArray(s.volley.jobs)||s.volley.jobs.length<1||s.volley.jobs.length>s.heads.length||s.loadout.artillery!==1&&s.volley.jobs.length!==s.heads.length||new Set(s.volley.jobs.map(j=>j?.head)).size!==s.volley.jobs.length||s.volley.jobs.some(j=>!j||!Number.isInteger(j.head)||j.head<0||j.head>=s.heads.length||!s.lanes.includes(j.lane))||!laneList(s.volley.served)))return false;
    if(s.volley&&s.volley.jobs.length<s.heads.length&&(s.volley.jobs.length!==s.heads.length-1||s.volley.jobs.some(j=>j.head===0)||s.loadout.batteryVersion!==2&&!finite(s.cannonReadyAt)))return false;
    if(s.volley&&s.loadout.batteryVersion===2&&s.volley.jobs.length!==s.heads.length-1)return false;
    for(const k of ['clock','waveClock','transition','angle','aim','cooldown','guardCooldown','nextId','lastReward'])if(!finite(s[k]))return false;
    if(!Number.isInteger(s.seed)||s.seed<0||s.seed>4294967295)return false;
    for(const k of Object.keys(stats()))if((!['peakEnemies','maxBlastKills'].includes(k)||s.stats?.[k]!==undefined)&&(!finite(s.stats?.[k])||s.stats[k]<0))return false;
    if(s.enemies.some(e=>e?.flank!==undefined&&(!finite(e.flank)||Math.abs(e.flank)>16))||s.machines.some(m=>m?.burst!==undefined&&(!Number.isInteger(m.burst)||m.burst<(m.boss==='fortress'?0:1)||m.burst>3))||s.queue.some(q=>q?.flank!==undefined&&(!finite(q.flank)||Math.abs(q.flank)>16)||q?.burst!==undefined&&(!Number.isInteger(q.burst)||q.burst<1||q.burst>3)||q?.spawnIn!==undefined&&(!finite(q.spawnIn)||q.spawnIn<0)))return false;
    if(s.assault?.supportVersion!==undefined&&(!s.field||s.wave!==3||!supportWave(s)))return false;
    if(s.assault?.reinforcedHorns!==undefined&&(!supportWave(s)||s.level!==16||s.assault.reinforcedHorns!==true))return false;
    const validSupport=role=>supportWave(s)?.roles?.includes(role);
    const officers=[...s.enemies,...s.queue,...s.machines].filter(q=>q?.support!==undefined);
    if(officers.some(q=>q.kind||q.parts||!validSupport(q.support))||new Set(officers.map(e=>e.support)).size!==officers.length)return false;
    if(s.stats.supportKills!==undefined&&(!supportWave(s)||!Number.isSafeInteger(s.stats.supportKills)||s.stats.supportKills<1||s.stats.supportKills>s.stats.kills||s.stats.supportKills>supportWave(s).roles.length))return false;
    if(s.effects.some(f=>f.kind==='support-down'&&(!validSupport(f.support)||!s.stats.supportKills)))return false;
    if([...s.enemies,...s.queue].some(q=>q?.elite!==undefined&&typeof q.elite!=='boolean'))return false;
    if(s.machines.some(m=>m?.stopD!==undefined&&(!finite(m.stopD)||m.stopD<0||m.stopD>m.length)))return false;
    if([...s.machines,...s.queue].some(q=>q?.reinforcement!==undefined&&(!q.reinforcement||typeof q.reinforcement!=='object'||Array.isArray(q.reinforcement)||!Object.keys(CitadelConfig.troops).includes(q.reinforcement.type)||!finite(q.reinforcement.hp)||q.reinforcement.hp<=0||q.reinforcement.armor!==undefined&&(!Number.isInteger(q.reinforcement.armor)||q.reinforcement.armor<0||q.reinforcement.armor>100)||q.reinforcement.elite!==undefined&&q.reinforcement.elite!==true||Object.keys(q.reinforcement).some(k=>!['type','hp','armor','elite'].includes(k)))))return false;
    if(s.queue.some(q=>q?.armor!==undefined&&(!Number.isInteger(q.armor)||q.armor<0||q.armor>100)))return false;
    if(s.enemies.some(e=>!Number.isInteger(e?.armor)||e.armor<0||e.armor>100)||s.machines.some(m=>m?.parts?.some(p=>p?.armor!==undefined&&(!Number.isInteger(p.armor)||p.armor<0||p.armor>100))))return false;
    for(const e of s.enemies)if(!e||!CitadelConfig.troops[e.type]||!finite(e.armor)||!finite(e.x)||!finite(e.y)||!finite(e.hp)||!finite(e.maxHp)||!finite(e.d)||!finite(e.length)||!finite(e.speed)||!finite(e.radius)||!finite(e.slow)||!finite(e.mark)||!s.lanes.includes(e.lane)||typeof e.id!=='string'||typeof e.dead!=='boolean')return false;
    const carts=[...s.queue,...s.machines].filter(q=>q?.gold);
    if(carts.length!==(gold?1:0))return false;
    if(gold){
      const cart=carts[0];
      if(cart.gold!==true||cart.type!=='ram'||cart.lane!==gold.lane||gold.state!=='coming'&&!cart.parts||
        gold.state==='caught'&&(!cart.dead||cart.leaked||cart.hp!==0)||
        cart.dead&&!['caught','missed'].includes(gold.state))return false;
    }
    for(const m of s.machines)if(!m||!finite(m.x)||!finite(m.y)||!finite(m.hp)||!finite(m.maxHp)||!finite(m.fire)||!finite(m.fireIn)||!finite(m.spawn)||!finite(m.spawnIn)||!finite(m.theta)||typeof m.id!=='string'||typeof m.dead!=='boolean'||!s.lanes.includes(m.lane)||!Array.isArray(m.parts)||!m.parts.some(p=>p?.kind==='hull')||m.parts.some(p=>!p||!['hull','shield','horn','cannon'].includes(p.kind)||!finite(p.x)||!finite(p.y)||!finite(p.hp)||!finite(p.maxHp)||!finite(p.angle)||!finite(p.w)||!finite(p.h)||typeof p.dead!=='boolean'||typeof p.id!=='string'))return false;
    for(const m of s.machines)if(!CitadelConfig.vehicles[m.type]||!finite(m.d)||!finite(m.length)||!finite(m.speed)||!finite(m.stop)||!finite(m.impact)||!finite(m.slow)||!finite(m.mark)||typeof m.leaked!=='boolean'||m.parts.some(p=>!finite(p.a)||!finite(p.b)))return false;
    for(const b of s.bullets)if(!b||!finite(b.x)||!finite(b.y)||!finite(b.ox)||!finite(b.oy)||!finite(b.power)||!finite(b.speed)||!finite(b.dx)||!finite(b.dy)||!finite(b.left)||!finite(b.max)||!finite(b.range)||!finite(b.travel)||!Array.isArray(b.hits)||!['out','back'].includes(b.phase))return false;
    if(s.bullets.some(b=>b.kind==='support'&&(!b.shell||!s.lanes.includes(b.lane))))return false;
    for(const b of s.bullets)if(b.shell!==undefined&&(b.shell!==true||(b.kind==='support'?s.field?.seized?.kind!=='cannon':s.loadout.artillery!==1||b.kind!=='main'||b.head!==0)||b.phase!=='out'||b.return||b.split||!finite(b.splash)||b.splash<=0||b.splash>1||!finite(b.radius)||b.radius<=0||b.radius>92||!finite(b.flight)||b.flight<=0))return false;
    for(const b of s.bullets)if(b.rocket!==undefined&&(b.rocket!==true||!s.rockets||b.shell||b.kind!=='main'||b.head!==0||!s.lanes.includes(b.lane)||typeof b.target!=='string'||b.target.length>100||b.phase!=='out'||b.return||b.split||b.left!==1||b.max!==1||!finite(b.radius)||b.radius<=0||b.radius>92||!finite(b.splash)||b.splash<=0||b.splash>1||!finite(b.flight)||b.flight<0||!finite(b.speed)||b.speed<=0))return false;
    if(s.bullets.some(b=>b.shellInfantry!==undefined&&(typeof b.shellInfantry!=='boolean'||!b.shell||s.loadout.batteryVersion!==2)))return false;
    for(const q of s.queue)if(!q||!finite(q.at)||!s.lanes.includes(q.lane)||!finite(q.hp)||(q.kind&&q.kind!=='vehicle')||q.type!==undefined&&!(q.kind==='vehicle'?CitadelConfig.vehicles[q.type]:CitadelConfig.troops[q.type])||q.d!==undefined&&(!finite(q.d)||q.d<0)||q.fire!==undefined&&(!finite(q.fire)||q.fire<0)||q.fireIn!==undefined&&(!finite(q.fireIn)||q.fireIn<0)||q.spawn!==undefined&&(!finite(q.spawn)||q.spawn<=0)||q.kind==='vehicle'&&(!CitadelConfig.vehicles[q.type]||!finite(q.shield)||!finite(q.horn)))return false;
    for(const f of s.effects)if(!f||!finite(f.x)||!finite(f.y)||!finite(f.life)||!finite(f.remaining)||f.life<=0)return false;
    if(s.effects.some(f=>f.kind==='standard-guard'&&(!Number.isInteger(f.blocked)||f.blocked<1||f.blocked>CitadelConfig.standard('oak').guard)))return false;
    if(s.effects.some(f=>f.kind==='supply'&&(!s.field?.supply||f.id!==s.field.supply.id||!finite(f.tx)||!finite(f.ty)||typeof f.title!=='string'||f.title.length>36)))return false;
    if(s.effects.some(f=>f.kind==='tier-moment'&&(!s.assault?.expedition||!['freezes','fractures','relays'].includes(f.metric)||typeof f.title!=='string'||f.title.length>36)||f.kind==='flagship-fall'&&(!s.assault?.expedition||s.level!==19||s.wave!==3)))return false;
    if(s.effects.some(f=>f.kind==='shield-splinters'&&(!finite(f.radius)||f.radius<=0||f.radius>108||!Number.isSafeInteger(f.kills)||f.kills<0)))return false;
    if(s.effects.some(f=>f.kind==='rocket-crate'&&(!finite(f.tx)||!finite(f.ty))||f.kind==='rocket-blast'&&(!finite(f.radius)||f.radius<=0||f.radius>92)))return false;
    if(s.effects.some(f=>f.kind==='rocket-launch'&&(!Number.isInteger(f.ordinal)||f.ordinal<1||f.ordinal>3)))return false;
    for(const b of s.blasts)if(!b||!finite(b.x)||!finite(b.y)||!finite(b.at)||!finite(b.power)||b.relay!==undefined&&typeof b.relay!=='boolean'||b.secondary!==undefined&&typeof b.secondary!=='boolean'||
      b.echo!==undefined&&(b.echo!==true||b.relay||b.secondary||s.refit?.selected!=='ember'||s.refit.version!==4))return false;
    if(s.settlements.some(id=>typeof id!=='string'||!id.startsWith(s.runId+':')))return false;
    if(s.pending&&(!Number.isInteger(s.pending.wave)||s.pending.wave<1||s.pending.wave>3||s.pending.id!==`${s.runId}:${s.pending.wave}`||!Number.isInteger(s.pending.materials)||s.pending.materials<0||s.pending.materials>1000))return false;
    if(s.rewardStats&&(['kills','shields'].some(k=>!Number.isSafeInteger(s.rewardStats[k])||s.rewardStats[k]<0)))return false;
    return true;
  }
  function validLoadout(p) {return !!p&&Number.isInteger(p.attack)&&p.attack>=0&&p.attack<=CitadelConfig.expeditionRank&&Number.isInteger(p.speed)&&p.speed>=0&&p.speed<=CitadelConfig.expeditionRank&&(p.heads===undefined||Number.isInteger(p.heads)&&p.heads>=1&&p.heads<=4)&&(p.battery===undefined||['bows','mixed'].includes(p.battery))&&(p.batteryVersion===undefined||p.batteryVersion===2&&p.artillery===1)&&(p.artillery===undefined||p.artillery===1&&p.battery!=='bows'&&p.attack>=CitadelConfig.artillery.attack&&p.heads>=CitadelConfig.artillery.minHeads)&&(p.itemTier===undefined||[1,2].includes(p.itemTier)&&p.item!=='none')&&!!CitadelConfig.weapons[p.weapon]&&!!CitadelConfig.cores[p.core]&&!!CitadelConfig.items[p.item];}
  function migrate(value) {
    const s=copy(value);
    if(s.version===1){s.version=2;s.stats.vehicleLeaks=0;
    for(const m of s.machines){const type=m.parts.some(p=>p.kind==='cannon')?'siege':m.parts.some(p=>p.kind==='horn')?'supply':'ram',spec=CitadelConfig.vehicles[type];
      Object.assign(m,{type,name:spec.name,d:route(s,m.lane).length-Math.hypot(m.x-s.home.x,m.y-s.home.y),length:route(s,m.lane).length,
        speed:spec.speed,impact:spec.impact,stop:spec.stop,slow:0,mark:0,leaked:false});
      for(const p of m.parts){const dx=p.x-m.x,dy=p.y-m.y;p.a=dx*Math.cos(m.theta)+dy*Math.sin(m.theta);p.b=-dx*Math.sin(m.theta)+dy*Math.cos(m.theta);}
      m.hp=m.parts.find(p=>p.kind==='hull').hp;
    }
    for(const q of s.queue)if(q.kind==='machine'){q.kind='vehicle';q.type=q.fire?'siege':q.horn?'supply':'ram';}
    s.bullets=s.bullets.filter(b=>withinRange(s,b));}
    if(s.version===2){s.version=3;s.loadout.heads=1;s.heads=makeHeads(1,s.angle);s.heads[0].aim=s.aim;s.served=[];s.volley=null;Object.assign(s.stats,{headShots:0,crossfires:0,salvos:0});}
    if(s.version===3){s.version=4;s.rewardStats={kills:s.stats.kills,shields:0};for(const k of ['runnerKills','shieldBreaks','hornBreaks','reinforcements','peakRoads'])s.stats[k]=0;for(const e of s.enemies){e.type=e.heavy?'heavy':'foot';e.armor=CitadelConfig.troops[e.type].armor;}}
    if(s.version===4){s.version=5;s.losses=losses(s.lanes);s.legacyDamage=s.maxLives-s.lives;s.milestones={};}
    return s;
  }
  function restore(value) {const s=migrate(value);if(!valid(s))throw new Error('战斗存档不完整，原记录已保留');return s;}
  return {create,courierCover,bond,wingSchool,trainingBar,trainingName,rankReady,doctrine,enraged,reserveSpoil,availableSpoil,spoilKind,flankGuard,convoyArmor,convoyBoost,chooseBlueprint,furyCharge,furyReady,raging,decision,canContinue,screenCart,covered,rankCount,dragonX,guardPosition,earnedTrophy,bossStatus,twinAid,guardNear,selectRepair,repairTarget,swapCargo,canUseCargo,useCargo,canRally,rally,rallying,battleRecord,comparison,begin,advance,equip,chooseRefit,refit,selectLane,concentrate,orderAvailable,commandNotice,commandResult,commandCoverage,pressureNotice,supportWave,activeSupport,supportedBy,battleIntel,battleReview,focus,focusOptions,cycleFocus,dismantleNotice,showcaseNotice,aiming,aimNotice,targets,threatLane,threats,allocation,activeParts,withinRange,marching,marchRate,position,route,damage,segment,spawn,makeMachine,valid,validLoadout,restore,loadout,debrief,fieldProgress,fieldYield,live,cue};
})();
