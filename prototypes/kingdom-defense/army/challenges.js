'use strict';

// Personal records only. Use the device's calendar and no online services.
const ArmyChallenges=(()=>{
  const names={elite:'精英远征',endless:'无尽围城',daily:'每日挑战'};
  const traits=[
    ['疾行','步兵与骑兵移速提高 12%'],
    ['坚盾','盾墙耐久提高 35%'],
    ['铁甲','战车部件耐久提高 18%'],
    ['先锋','每波追加一队突袭骑兵']
  ];
  const drills={
    10:{goal:'打断巨兽冲击',core:'thunder',passed:s=>s.beastInterrupted},
    15:{goal:'复生前拆掉亡灵兵舱',core:'ghost',passed:s=>s.necromancyStopped},
    20:{goal:'带征服号角破冠并反攻截骑',core:'phoenix',required:'horn',
      passed:s=>s.sealBroken&&s.wingIntercepts>0}
  };
  const dayKey=(date=new Date())=>date.getFullYear()*10000+(date.getMonth()+1)*100+date.getDate();
  const dailySeed=key=>Math.imul(key,2654435761)>>>0;
  function read(raw){
    const positive=n=>Number.isSafeInteger(n)&&n>0?n:0;
    const elite=Array.from({length:20},(_,i)=>Math.min(3,positive(raw?.elite?.[i])));
    const drillsDone=Array.isArray(raw?.drillsDone)?[...new Set(raw.drillsDone.filter(n=>Number.isInteger(n)&&drills[n]&&elite[n-1]))]:[];
    return {elite,drillsDone,best:positive(raw?.best),day:positive(raw?.day),score:positive(raw?.score)};
  }
  function start(profile,kind,level=1,seed=Math.floor(Math.random()*4294967296),day=dayKey()){
    if(profile.stars.length!==20||!Object.hasOwn(names,kind))return;
    if(kind==='elite'&&(!Number.isInteger(level)||level<1||level>20))return;
    if(kind==='daily'){seed=dailySeed(day);level=7+seed%14;}
    if(kind==='endless')level=7;
    const challenge={kind,day,trait:(seed>>>12)%traits.length,waves:0,cycle:0};
    return Army.start('campaign',seed,level,20,profile,challenge);
  }
  function modify(s,troop){
    const c=s.challenge;
    if(!c)return;
    const survival=c.kind==='endless';
    const factor=survival?1+c.cycle*.16+c.cycle*c.cycle*.026:c.kind==='daily'?1.06:1.12+(20-s.level)*.024;
    if(c.trait===3)s.queue.push(troop(10,'raid',502,227,2,3,80+s.level*2,32));
    for(const q of s.queue){
      q.hp=Math.round(q.hp*factor*(q.kind==='shield'&&c.trait===1?1.35:1));
      if(q.cart)q.power=Math.round(q.power*factor*(c.trait===2?1.18:1));
      if(c.trait===0&&!q.cart&&!['flag','shield'].includes(q.kind))q.speed*=1.12;
    }
    s.queue.sort((a,b)=>a.at-b.at);
  }
  function record(profile,s){
    const c=s.challenge,r=profile.records;
    if(!c)return false;
    if(c.kind==='endless'){
      if(c.waves<=r.best)return false;
      r.best=c.waves;return true;
    }
    if(s.mode!=='won'||s.stars)return false;
    s.stars=s.lives===30?3:s.lives>=15?2:1;
    s.prizes=[];
    if(c.kind==='elite'){
      const n=s.level-1;
      if(!r.elite[n]){profile.scrap+=2;s.prizes.push('精英首胜 · 工料 +2');}
      r.elite[n]=Math.max(r.elite[n],s.stars);
      const drill=drills[s.level];
      if(drill&&!r.drillsDone.includes(s.level)&&(!drill.required||s.core===drill.required)&&drill.passed(s)){
        r.drillsDone.push(s.level);
        ArmyCores.grant(profile,s,drill.core,2);
        s.drillComplete=true;
      }
    }else{
      c.score=s.lives*1000+s.broken*100+s.routed+s.kills;
      if(c.day>=r.day){
        r.score=Math.max(c.day===r.day?r.score:0,c.score);
        r.day=c.day;
      }
    }
    return true;
  }
  function next(s,choice){
    const c=s.challenge;
    if(c?.kind!=='endless'||s.mode!=='camp'||!['heal','power'].includes(choice))return false;
    if(choice==='heal')s.lives=Math.min(30,s.lives+10);
    else s.craft=(s.craft||0)+.09;
    c.cycle++;c.trait=(c.trait+1)%traits.length;
    s.level=[7,10,15,20][Math.min(3,c.cycle)];
    s.title=CitadelConfig.levels[s.level-1].name;
    s.tactics=ArmyCampaign.draw(s.level,s.seed);
    s.event=ArmyTreasury.draw(s.seed,s.level);
    s.treasure=false;s.escaped=false;
    s.awakenings=0;s.chief=null;s.sealBroken=false;s.eclipse=false;
    delete s.victoryAt;
    s.notices=[];s.discovery=null;
    return true;
  }
  return {dayKey,read,names,traits,drills,start,modify,record,next};
})();
