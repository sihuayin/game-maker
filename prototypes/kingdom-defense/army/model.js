'use strict';

// One battle at a time. All coordinates and timers belong to the field, never the viewport.
const Army=(()=>{
  const home={x:105,y:157},range=CitadelConfig.attackRange;
  const T=ArmyTreasury,E=ArmyEvolution,F=ArmyFortunes,R=ArmyRealm;
  const names={incident:'战场奇遇',courier:'宝藏目标',supply:'运兵车',ram:'冲城车',siege:'投石车',boss:'铁甲旗舰',
    shield:'盾墙',foot:'先锋',flag:'军旗手',raid:'突袭骑兵',pack:'步兵团',reinforce:'援军'};
  const parts={horn:'兵舱',shield:'重盾',cannon:'投石架',hull:'车体'};
  const loot={horn:'冰霜',shield:'铁壁',cannon:'流星',repair:'工匠修复',storm:'雷电宝石',
    mark:'爆裂印记',rocket:'导弹补给',flame:'龙焰',guard:'王国援军'};
  const details={horn:'冻结三秒',shield:'护盾 +8',cannon:'轰击圈内敌军',repair:'修复城防',
    storm:'雷弧跳击',mark:'击杀引爆',rocket:'追踪三发',flame:'龙焰四秒',guard:'骑士反击'};
  const specials=['storm','mark','rocket','flame','guard'];
  function random(s){
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function salvage(s,e,part){
    // Guaranteed utility after each dismantle. Rare drops replace an
    // everyday reward, never a required part. The first flag guarantees one.
    const roll=random(s);
    const k=!part||roll<.32||s.scene==='campaign'&&s.level<=3&&!s.finds.length?specials[Math.floor(random(s)*specials.length)]:roll>.93?'repair':part;
    s.finds.push(k);
    if(k==='shield')s.ward=Math.min(14,s.ward+8);
    else if(k==='storm')s.lightning+=10;
    else if(k==='mark')s.marks+=12;
    else s.bag.push(k);
    const grade=specials.includes(k)?1:0;
    fx(s,'loot',e,1.3,{title:T.grades[grade][0]+' · '+loot[k],grade});
    note(s,(part?parts[part]+'已拆':'夺旗')+' · '+loot[k]+' '+details[k],'build');
  }
  const mounts={
    flag:['战旗','鼓舞士气','rally'],shield:['巨盾','城前结盾','siege-chief'],
    horn:['兵舱','派兵反击','wave'],raid:['骑号','骑兵冲阵','chevron'],
    cannon:['投石架','反击敌群','blast'],core:['王核','王冠连射','royal-chief']
  };
  const forged={
    flag:['王国战旗','反攻时回收 20 士气'],
    shield:['城门重盾','首次破盾震退近城敌兵'],
    horn:['卫队号角','开门时后备队立即集结'],
    raid:['皇家骑号','骑号反击可截停冲锋'],
    cannon:['重型投石架','投石反击波及更远'],
    core:['王冠炮座','击破王冠后追加追踪']
  };
  const socketCount=(s,id)=>(s.gear[id]||0)+(s.installed[id]||0);
  function socketTier(s,id){
    const focus=E.doctrine(s);
    const ceiling=focus?(E.doctrines[focus].parts.includes(id)?3:2):E.canSpecialize(s)?2:3;
    return Math.min(ceiling,socketCount(s,id));
  }
  function showRefit(s,id){
    if(s.refits.includes(id))return;
    s.refits.push(id);
    s.socket=id;s.socketAt=s.clock;
    fx(s,'install',home,1.25,{id,title:forged[id][0],evolved:true});
    s.notices.push({title:'部件进化 · '+forged[id][0],detail:forged[id][1],grade:3});
  }
  // One trophy for each formation leader or subsystem. Each pickup
  // travels back to the keep and fires without a new button.
  function recover(s,e,id){
    const grade=id==='core'?3:id==='flag'||id==='cannon'?2:id==='raid'?0:1;
    const wait=s.scene==='campaign'?[.16,.28,.62,.82][grade]:0;
    s.incoming.push({id,grade,x:Math.max(196,e.x-41),y:Math.min(234,e.y+14),at:s.clock,fly:s.clock+wait,due:s.clock+wait+.54});
  }
  function pickup(s,item){
    if(s.mode!=='play'||!s.incoming.includes(item)||item.grade<1||s.clock>=item.fly)return false;
    item.fly=s.clock;item.due=s.clock+.28;item.quick=true;
    return true;
  }
  function commission(s){
    for(let i=0;i<s.incoming.length;){
      if(s.incoming[i].due>s.clock){i++;continue;}
      const {id,grade}=s.incoming.splice(i,1)[0];
      if(id==='treasure'){
        receiveTreasure(s);continue;
      }
      const previous=socketTier(s,id);
      s.installed[id]=(s.installed[id]||0)+1;
      T.discover(s);
      s.socket=id;s.socketAt=s.clock;
      if(s.scene==='campaign'&&s.drop==null){
        const pool=ArmyCampaign.gear.map((g,i)=>g[1]===id&&g[2]<=s.level?i:-1).filter(i=>i>=0);
        if(pool.length&&random(s)<.22)s.drop=pool[Math.floor(random(s)*pool.length)];
      }
      const tier=socketTier(s,id),level=s.gear[id]||0;
      if(id==='flag')s.charge=Math.min(100,s.charge+14+level*3);
      if(id==='shield')s.ward=Math.min(14,s.ward+3+level);
      if(id==='horn')s.guard=Math.max(s.guard,s.clock)+1+level*.25;
      if(id==='raid')s.counter+=1+Math.floor(level/2);
      if(id==='cannon')s.retort+=1+Math.floor(level/2);
      if(id==='core')s.rockets+=2+level;
      const evolved=previous<3&&tier===3;
      if(evolved)showRefit(s,id);
      else fx(s,'install',home,.9,{id});
      const surplus=E.canSpecialize(s)&&socketCount(s,id)>3&&s.salvageMorale<2;
      if(surplus){
        s.salvageMorale++;
        s.charge=Math.min(100,s.charge+6);
      }
      const detail=surplus?mounts[id][0]+'备件 · 士气 +6':mounts[id][0]+'装上城堡 · '+mounts[id][1];
      note(s,evolved?forged[id].join(' · '):detail,evolved||grade===3?'win':'build');
    }
  }
  const forms={
    storm:['雷霆城堡','连锁跳击','wave','#bda6ff'],
    frost:['寒冰城堡','霜环碎冰','frost','#8ceaff'],
    fire:['烈焰城堡','灼烧引爆','blast','#ff9c57'],
    royal:['皇家机械堡','连发追踪','royal-chief','#ffdc73']
  };
  function form(style,bonus){
    if(!bonus)return style;
    if(style==='storm')return bonus==='blast'?'fire':'storm';
    return bonus==='blast'?'frost':'royal';
  }
  const levels=[0,9,35,71,145,236,318];
  const upgrades=['木弩','双弩齐发','三弩协防','守城炮','元素共鸣','龙翼展开','皇家觉醒'];
  const distance=(a,b=home)=>Math.hypot(a.x-b.x,a.y-b.y);
  const canHit=e=>e.hp>0&&distance(e)<=range;
  const moduleOf=e=>e.parts?.find(p=>p.hp>0);
  const title=e=>ArmyCommand.roles[e.role]?.[0]??ArmyCampaign.chiefs[e.chief]?.[0]??
    (e.necromancer?'复生车':e.heavyCavalry&&e.captain?'重骑头领':names[e.kind]);
  const heading=(e,part)=>e.cart?title(e)+' · '+(e.seal?'王冠':parts[part??moduleOf(e)?.kind??'hull']):title(e);
  const selected=s=>s.units.find(e=>e.id===s.target&&e.hp>0);
  function partTimer(e,part){
    if(!e.deploy)return 0;
    if(part==='shield')return e.rush;
    if(part==='cannon')return e.throw;
    return part==='horn'&&e.loads?e.spawn:0;
  }
  const troop=(at,kind,x,y,rows,cols,hp,speed)=>({at,kind,x,y,rows,cols,hp,speed});
  const vehicle=(at,kind,x,y,hp,power)=>({at,kind,x,y,hp,power,cart:true});
  // Logical formations have no lanes. Members converge gradually as they approach the gate.
  const banner=(at,x,y,hp,speed)=>troop(at,'flag',x,y,1,1,hp,speed);
  function baseWave(w){
    if(w===1)return [
      troop(0,'foot',309,163,4,3,16,11),troop(0,'shield',455,211,3,2,38,11),
      vehicle(0,'supply',507,114,225,150),troop(1,'pack',630,151,4,4,21,19),
      troop(7,'shield',654,188,4,3,45,20),banner(7,688,144,105,20)
    ];
    if(w===2)return [
      troop(0,'shield',371,162,5,2,66,15),vehicle(0,'supply',491,114,745,335),
      vehicle(0,'ram',562,212,1080,550),troop(0,'pack',588,170,5,5,43,21),
      banner(0,454,161,243,16),troop(7,'raid',465,241,2,5,112,36),troop(14,'raid',432,87,2,5,119,36),
      troop(9,'pack',645,164,5,5,47,22)
    ];
    return [
      troop(0,'pack',397,174,5,4,38,15),vehicle(0,'siege',463,215,980,580),
      vehicle(0,'supply',516,114,965,500),troop(0,'shield',609,127,4,4,96,21),
      banner(1,531,181,328,19),troop(6,'raid',443,88,2,5,139,36),troop(6,'pack',660,194,4,5,51,22),
      vehicle(15,'boss',673,154,3420,1170),banner(17,483,209,394,18),troop(21,'raid',443,241,2,6,164,38),
      troop(14,'shield',669,120,3,4,94,23),troop(19,'pack',653,209,4,5,56,23)
    ];
  }
  function spawn(s,q){
    const group=++s.serial;
    if(q.lastStand)s.lastStandEntered=true;
    if(q.kind==='courier'||q.incident){
      s.units.push({...q,id:group,group,max:q.hp,visitor:true});
      const event=q.incident&&s.incident;
      const message=q.royalCargo?F.cargo[q.royalCargo][0]+' · '+F.cargoDetail(q):event?event.mount?'军械辎重 · 缴获'+mounts[event.mount][0]+' ×2':
        F.events[event.kind].slice(0,2).join(' · '):'限时宝藏 · 点'+T.events[s.event.kind][0]+'截获';
      note(s,message,'build');
      return;
    }
    if(q.cart){
      const kinds={supply:['horn'],ram:['shield'],siege:['cannon'],boss:['horn','cannon']}[q.kind];
      if(q.chief){
        const [title,detail]=ArmyCampaign.chiefs[q.chief];
        s.notices.unshift({title:'首领 · '+title,detail,grade:3});
        s.chief=q.chief;
      }
      s.units.push({...q,id:group,group,max:q.hp,speed:q.kind==='boss'?28:21,
        parts:kinds.map(kind=>({kind,hp:q.power,max:q.power})),stop:q.kind==='ram'?323:q.kind==='boss'?381:q.prepared||q.paired?380:s.wave===1?381:346,
        deploy:false,spawn:q.firstLoad??(s.wave===1?0:q.fastHorn?1.5:3),throw:q.firstRock??(q.kind==='boss'?3.8:5.5),
        rush:q.firstRush??7,loads:q.kind==='boss'?5:s.wave===1?3:4});
      return;
    }
    ArmyLegion.enlist(s,q,group);
    for(let col=0;col<q.cols;col++)for(let row=0;row<q.rows;row++){
      const flank=q.kind==='raid',wall=q.kind==='shield',shield=wall&&col===0,idx=++s.serial;
      const y=q.y+(row-(q.rows-1)/2)*(wall?26:flank?29:21);
      const x=q.x+col*(flank?39:wall?32:26)+(row%2)*5+(flank?Math.abs(row-.5)*18:0);
      const hp=wall&&!shield?Math.ceil(q.hp*.76):q.hp;
      s.units.push({id:idx,group,kind:q.kind,x,y,originX:x,originY:y,max:hp,hp,wall,role:q.role,escortRole:q.escortRole,vanguard:q.vanguard,pulse:s.clock,uses:0,
        escortWall:q.escortWall,guard:wall&&!shield,paired:q.paired,holdTroop:q.holdTroop,flagRider:q.flagRider,heavyCavalry:q.heavyCavalry,
        chargeWing:q.chargeWing,flag:q.kind==='flag',elite:q.elite,escort:q.escort,signalSlow:q.signal>=7,signal:q.signal??(s.wave===1?5:3.3),
        speed:q.speed,captain:flank&&!row&&!col&&!q.extra,extra:!!q.extra,shield,flank,spawned:s.clock,
        infantryCall:q.infantryCall,warningBanner:q.warningBanner,chiefFoot:q.chiefFoot,furyChief:q.furyChief,lastStand:q.lastStand});
      ArmyLegion.post(s.units.at(-1),s.cohorts[group],q,row,col);
    }
  }
  function fx(s,kind,e,life=.42,data={}){
    if(s.fx.length>=160)s.fx.shift();
    s.fx.push({kind,x:e.x,y:e.y,life,at:s.clock,...data});
  }
  function note(s,text,sound){
    s.message=text;s.msgUntil=s.clock+2;
    if(sound)s.sound=sound;
  }
  function wave(s,w,previousDoctrine=E.doctrine(s)){
    s.wave=w;s.time=0;s.finalPush=false;s.burst=false;s.mode='play';
    s.boltTarget=0;s.boltChain=0;
    s.salvageMorale=0;s.graves=0;
    s.queue=ArmyCampaign.plan(s.level,w,baseWave(w),{troop,vehicle,banner},s.tactics[w],s.scene==='campaign'&&!s.challenge).sort((a,b)=>a.at-b.at);
    ArmyRecruits.muster(s);
    if(!s.reinforced||w!==1)F.plan(s);
    R.arrange(s,troop);
    ArmyCommand.deploy(s,troop);
    ArmyChallenges.modify(s,troop);
    F.musterAssault(s);
    s.necromancy=s.queue.some(q=>q.necromancer||q.chief===15);
    ArmyLegion.prepare(s);
    if(s.event?.wave===w&&!s.prep&&!(w===1&&s.reinforced)){
      s.queue.push(T.courier(s.event,s.level));
      s.queue.sort((a,b)=>a.at-b.at);
    }
    s.drum=false;
    if(s.legend==='soul')s.dragonAt=s.clock+4;
    if(s.fort>=5)s.wingAt=s.clock+13;
    if(s.fort>=6)s.patrolReady=true;
    s.fires=[];
    s.target=0;s.focusEnd=0;
    s.fx=[];s.shots=[];s.combo=0;s.lastKill=-10;s.flags=[];s.walls=[];s.ice=0;s.rally=0;s.warned=0;s.msgUntil=0;
    s.charge=Math.max(s.charge, w===1?0:60);
    // Mirror a pincer on replay without changing the warning time or difficulty.
    if(s.mirror)for(const q of s.queue)if(q.kind==='raid')q.y=328-q.y;
    while(s.queue[0]?.at===0)spawn(s,s.queue.shift());
    formation(s);
    const doctrine=E.doctrine(s);
    if(doctrine&&doctrine!==previousDoctrine){
      for(const id of E.doctrines[doctrine].parts)if(socketTier(s,id)===3)showRefit(s,id);
      if(doctrine==='dragon')startEgg(s);
      if(doctrine==='conquest'){
        ArmyRecruits.musterRetinue(s);
        if(w>=2&&ArmyRecruits.ready(s)){
          const bonus=Math.min(40,100-s.charge);
          s.charge+=bonus;
          s.notices.push({title:'征服军团集结',detail:'破阵战果已兑现 · 反攻就绪',grade:2});
        }
      }
    }
    // Capture before any unit advances, including the chosen build, RNG and bag.
    if(s.scene==='campaign'&&!s.challenge&&!s.continued&&(w>1||s.reinforced)){
      const {checkpoint,...state}=s;
      s.checkpoint=JSON.stringify(state);
    }
  }
  function fit(s){
    const slots=Math.max(s.fort>=3?3:s.fort>=1?2:1,s.rank>=6?4:s.rank>=3?3:s.rank>=2?2:1);
    while(s.heads.length<slots)s.heads.push({angle:0,firedAt:-10,next:s.clock});
    s.artillery=s.fort>=2||s.rank>=4;
    s.wings=s.fort>=5||s.rank>=6;
  }
  function rankTitle(s){
    if(s.extraRanks)return s.rankGift;
    if(s.rank===7&&s.bonus&&s.scene==='campaign')return E.name(s);
    if(s.rank===1&&s.fort)return ArmyCampaign.forts[s.fort];
    if(s.rank===2&&s.fort>=1)return '疾速装填';
    if(s.rank===3&&s.fort>=3)return '侧塔增幅';
    if(s.rank===4&&s.fort>=2)return '重炮强化';
    if(s.rank===6&&s.fort>=5)return '四塔协防';
    return upgrades[s.rank-1];
  }
  function grow(s,n){
    s.xp+=n;
    while(s.rank<levels.length&&s.xp>=levels[s.rank]){
      s.growth={at:s.clock,heads:s.heads.length,artillery:Number(s.artillery),rank:s.rank};
      s.rank++;s.upAt=s.clock;
      s.firstLevelAt??=s.clock;
      fit(s);
      for(const h of s.heads){h.next=s.clock;h.empowered=true;}
      if(s.rank===7){s.charge=100;s.upAt=s.clock;}
      note(s,'Lv.'+s.rank+'  '+rankTitle(s),'build');
    }
    if(s.scene==='campaign'&&s.rank===7)E.overflow(s);
  }
  function start(scene='full',seed=Math.floor(Math.random()*4294967296),level=7,cleared=level-1,profile,challenge){
    const campaign=scene==='campaign';
    if(!campaign)level=7;
    const fort=campaign?ArmyCampaign.tier(cleared):0;
    const s={scene,level,fort,challenge,mirror:(campaign||scene==='full')&&!!(seed&1),title:ArmyCampaign.stageName(level,challenge),seed:seed>>>0,finds:[],marks:0,lightning:0,flame:0,guard:0,rockets:0,nextPulse:0,clock:0,serial:0,units:[],lives:30,kills:0,broken:0,adds:0,orders:0,
      calls:0,routs:0,banners:0,best:0,xp:0,rank:1,heads:[{angle:0,firedAt:-10,next:0}],upAt:-5,charge:0,ward:fort,bag:[],bonus:'',style:'',flash:-5};
    Object.assign(s,{feats:[],lowest:30,birth:seed>>>0,mods:[],extraRanks:0,focusShots:0,heavyShots:0,routed:0,breaks:0,streak:0,lastBreak:-10,bestStreak:0,pairs:[],notices:[],incoming:[],installed:{},gear:{},counter:0,retort:0,form:'',volleys:0,
      awakenings:0,workshop:0,earlyHorn:0,heals:0,earlyBoss:false,blockedCalls:0,damage:{},refits:[],royalSeal:0,peakIntercepts:[]});
    ArmyRecruits.init(s,cleared,profile);R.rhythm(s);
    ArmyCores.prepare(s,profile);
    s.sets=[];
    if(campaign){s.event=T.draw(seed,level,challenge?undefined:profile);F.init(s,profile);}
    s.tactics=scene==='flank'||scene==='boss'?[]:ArmyCampaign.draw(level,seed);
    fit(s);
    if(fort>=4)s.form=s.style='storm';

    if(fort>=7)s.charge=100;
    if(campaign)ArmyCampaign.equip(s,profile);
    if(campaign&&!challenge&&level>=7){
      const formations=(s.total===2?[2,3]:[1,2,3]).flatMap(w=>
        ArmyCampaign.plan(level,w,baseWave(w),{troop,vehicle,banner},s.tactics[w],true));
      s.bountyTargets={
        horn:formations.filter(q=>q.kind==='supply'||q.kind==='boss').length,
        cannon:formations.filter(q=>q.kind==='siege'||q.kind==='boss').length,
        flag:formations.filter(q=>q.kind==='flag').length
      };
      ArmyCampaign.planBounty(s,profile);
    }
    if(s.total===2){
      s.event.wave=2;s.incident.wave=3;
      grow(s,75);s.upAt=-5;s.growth=null;
    }
    // Shortcuts are fixed practice checkpoints, unrelated to saved campaigns.
    if(scene==='flank'||scene==='boss'){
      s.style='frost';grow(s,scene==='flank'?112:295);s.upAt=-4;s.charge=100;
      if(scene==='boss'){s.bonus='blast';s.form='frost';s.bag.push('rocket');}
      wave(s,scene==='flank'?2:3);
      if(scene==='flank'){
        s.time=6.8;s.units.forEach(e=>{e.x-=e.cart?123:e.kind==='shield'?119:e.flag?151:60;if(!e.cart)e.originX=e.x;});
        const i=s.queue.findIndex(q=>q.kind==='raid');
        spawn(s,s.queue.splice(i,1)[0]);
      }else{
        s.units=[];s.time=21;
        const boss=s.queue.find(q=>q.kind==='boss');
        spawn(s,{...boss,x:367});spawn(s,troop(0,'shield',448,150,4,3,69,21));
        spawn(s,troop(0,'raid',439,240,2,5,50,40));
        s.queue=[];
      }
    }else wave(s,1);
    formation(s);s.mode='ready';s.sound=null;return s;
  }
  function order(s,e,part){
    if(s.victoryAt!==undefined||!e||e.hp<=0||!s.units.includes(e)||s.mode!=='play'||part&&!e.parts?.some(p=>p.kind===part&&p.hp>0))return;
    const c=s.cohorts[e.group];
    if(c?.shaken&&!c.pursued&&e.shaken>s.clock&&canHit(e)){
      c.pursued=true;c.shock+=24;
      for(const u of s.units)if(u.group===e.group)u.shaken=s.clock+2.5;
      R.feat(s,'破阵追击',grow);
    }
    if(s.target===e.id&&(!part||part===s.part))return;
    if(s.core==='thunder'&&(s.target!==e.id||part&&s.part!==part)){
      s.boltTarget=0;s.boltChain=0;
    }
    s.target=e.id;s.part=part??moduleOf(e)?.kind;s.focusEnd=0;s.orders++;
    s.firstOrderAt??=s.clock;
    if(e.chiefFoot&&canHit(e))s.chiefFootOrdered=true;
    s.sound='wave';
  }
  function recordIntercept(s,part,remaining){
    if(s.wave<2||s.level<11||!E.canSpecialize(s))return;
    if(!s.peakIntercepts.includes(part))s.peakIntercepts.push(part);
    if(remaining>0&&remaining<=1.8)s.preciseIntercept=true;
  }
  function dismantleChain(s,e,part,firstAction){
    if(s.scene!=='campaign'||s.challenge||s.level<8||e.chief===20)return;
    let count=0,title;
    if(part==='horn'&&(e.necromancer||e.chief===15)){
      for(const u of s.units){
        if(u.hp<=0||u.revivedBy!==e.id)continue;
        u.fadeAt=s.clock+.65;
        u.stun=u.fadeAt;
        count++;
      }
      title='复生中断 · 亡兵瓦解';
    }else if(part==='horn'&&firstAction&&!e.paired&&!s.holdSurrender){
      s.holdSurrender=ArmyRecruits.surrender(s,e);
      count=Number(s.holdSurrender);
      title='兵舱告破 · 步兵归降';
    }else if(part==='cannon'){
      for(const u of s.units){
        if(count===8)break;
        if(u.cart||u.visitor||!canHit(u)||distance(e,u)>86)continue;
        count++;
        hit(s,u,Math.min(85,36+s.level*2));
        if(u.hp>0)u.stun=Math.max(u.stun||0,s.clock+.65);
      }
      title='投石架崩裂 · 波及附近敌军';
    }else if(part==='shield'){
      for(const u of s.units){
        if(u.hp<=0||u.cart||u.visitor||u.x<=e.x||distance(e,u)>108)continue;
        u.stun=Math.max(u.stun||0,s.clock+.9);
        u.shaken=s.clock+1.4;
        count++;
      }
      title='重盾崩裂 · 后阵失去掩护';
    }
    if(!count)return;
    s.chainBest=Math.max(s.chainBest||0,count);
    if(count>=4)s.chainAt=s.clock;
    fx(s,'dismantle',e,1.15,{title,count});
  }
  const canAwaken=s=>s.rank>=4&&s.awakenings<3&&(s.wave===3||!s.awakenings);
  const canCounter=s=>ArmyRecruits.ready(s)&&(ArmyRecruits.firstSortie(s)||canAwaken(s)||s.core==='horn'||E.doctrine(s)==='conquest'||
    s.darkPhase===3&&s.sealBroken&&!s.finalPush);
  function rally(s){
    if(s.victoryAt!==undefined||s.mode!=='play'||s.charge<100||!s.units.some(canHit)||s.rally>s.clock)return;
    const counter=canCounter(s);
    s.rallyUses=(s.rallyUses||0)+1;
    s.charge=0;s.rallyAt=s.clock;s.burst=canAwaken(s);
    const doctrine=E.doctrine(s);
    if(doctrine==='steel'){
      s.ward=Math.min(14,s.ward+(socketTier(s,'shield')===3?5:3));
      if(s.ascended==='steel')s.retort++;
    }
    if(doctrine==='thunder')s.lightning+=(socketTier(s,'flag')===3?6:3)+(s.ascended==='thunder'?2:0);
    if(doctrine==='dragon'&&s.drake>=3)s.flame=Math.max(s.flame,s.clock+(s.ascended==='dragon'?3:2));
    if(counter){
      ArmyRecruits.push(s,fx);
      if(socketTier(s,'flag')===3)s.charge=20;
    }
    if((counter||s.challenge)&&s.darkPhase===3&&s.sealBroken&&!s.finalPush){
      s.finalPush=true;
      const king=s.units.find(e=>e.chief===20&&e.final&&e.hp>0);
      if(king&&king.rush>0&&s.pushUntil>s.clock){
        king.rush+=s.challenge?.kind ? .9 : 1.5;
        if(!s.challenge){
          s.rockets+=3;
          s.discovery={at:s.clock,title:'城门反攻',detail:'友军截骑 · 城炮追击王城',grade:3};
        }
      }
    }
    s.rally=s.clock+(s.burst||s.pushUntil>s.clock?5:3.4);
    if(s.legend==='decree')s.guard=Math.max(s.clock,s.guard)+2.4;
    if(s.burst){
      if(!s.awakenings&&s.sets.includes(1))s.dragonAt=s.clock;
      if(s.mods.includes('meteor'))s.rockets+=2;
      s.awakenings++;s.awakeAt=s.clock;
      for(const head of s.heads){head.next=s.clock;head.empowered=true;}
      fx(s,'awaken',home,1.2);
      if(s.form==='royal')s.rockets+=2;
      if(s.crown)s.rockets++;
      if(s.pairs.includes('knights'))s.guard=Math.max(s.guard,s.clock)+1;
      if(s.fort===7){
        s.rockets+=5;
        s.notices.push({title:'传奇王城 · 王冠风暴',detail:'追踪齐发 · 五重追击',grade:3});
      }
      if(s.form==='frost')s.ice=Math.max(s.ice,s.clock)+1;
    }
    note(s,s.pushUntil>s.clock?'全军反攻 · 集结援军':s.burst?'王国觉醒 · 全塔齐射五秒':'王国齐射 · 装填加速','win');
  }
  function stopFlagCharge(s,group){
    let stopped=0;
    for(const rider of s.units){
      if(!rider.flagRider||rider.hp<=0||rider.chargeStopped||rider.group!==group)continue;
      rider.chargeStopped=true;rider.charging=false;rider.rushAt=0;stopped++;
      rider.stun=Math.max(rider.stun||0,s.clock+.8);
    }
    if(stopped)s.routedRiders=(s.routedRiders||0)+stopped;
    return stopped;
  }
  function use(s){
    if(s.victoryAt!==undefined||s.mode!=='play'||!s.bag.length||!s.units.some(canHit))return;
    const k=s.bag.shift();
    if(k==='repair'){s.heals++;if(s.lives===30)s.ward=Math.min(14,s.ward+3);else s.lives=Math.min(30,s.lives+5);}
    if(k==='horn'){
      s.ice=Math.max(s.clock,s.ice)+3;s.frostAt=s.clock;
    }
    if(k==='rocket')s.rockets+=3;
    if(k==='guard')s.guard=Math.max(s.clock,s.guard)+4;
    if(k==='flame')s.flame=Math.max(s.clock,s.flame)+4;
    if(k==='cannon')for(const e of s.units.filter(canHit)){
      fx(s,'boom',e);hit(s,e,92);
    }
    note(s,loot[k]+' · '+details[k],'shoot-mage');
  }
  function support(s){
    commission(s);
    advanceAscension(s);
    ArmyRecruits.advance(s,fx,grow,hit);
    if(s.bounty&&!s.bountyReady){
      const bounty=ArmyCampaign.bountyProgress(s);
      if(bounty.done===bounty.need){
        s.bountyReady=true;
        s.notices.push({title:'悬赏达成 · '+bounty.prize,detail:'守住本关后入库',grade:2});
      }
    }
    if(s.notices.length&&(!s.discovery||s.clock-s.discovery.at>1.9)){
      s.discovery={at:s.clock,...s.notices.shift()};
      s.sound='build';
    }
    if(s.pet&&s.clock>=s.petAt&&s.units.some(canHit)){
      s.petAt=s.clock+9;s.flame=Math.max(s.flame,s.clock+2);fx(s,'dragon',home,1.1);
    }
    if(s.surge!=null&&s.clock>=s.auxAt){
      const near=s.units.find(u=>!u.visitor&&canHit(u));
      if(near){
        if(s.surge===0||s.surge===2){
          const twin=s.surge===0;
          for(const k of twin?[-1,1]:[1]){
            const x=twin?home.x+58:202,y=twin?home.y+40*k:196;
            s.shots.push({x,y,e:near,at:s.clock,due:s.clock+.25,power:twin?19:48,cannon:!twin,volley:true});
            fx(s,'hit',{x,y},.15);
          }
        }
        if(s.surge===4){s.flame=Math.max(s.flame,s.clock+1.2);fx(s,'dragon',home,1.1);}
        s.auxAt=s.clock+[1,1,1.45,1,10][s.surge];
      }
    }
    if(s.patrolReady&&s.units.some(u=>!u.cart&&!u.visitor&&u.x<242)){
      s.patrolReady=false;s.guard=Math.max(s.guard,s.clock)+1.5;
      note(s,'王城卫队 · 自动迎击','build');
    }
    if(s.clock>=s.wingAt&&s.units.some(u=>!u.cart&&!u.visitor&&canHit(u))){
      s.wingAt=s.clock+22;
      fx(s,'dragon',home,1.1);
      s.flame=Math.max(s.flame,s.clock+1.1);
    }
    if(s.fires.length){
      s.fires=s.fires.filter(f=>f.end>s.clock);
      for(const f of s.fires)if(s.clock>=f.next){
        f.next=s.clock+.5;
        for(const u of s.units)if(!u.cart&&!u.visitor&&canHit(u)&&distance(f,u)<50)hit(s,u,7);
      }
    }
    if((s.clock>=s.freezeAt||s.clock>=s.dragonAt)&&s.units.some(u=>!u.visitor&&canHit(u))){
      if(s.clock>=s.freezeAt){
        s.ice=Math.max(s.ice,s.clock+1.2);s.freezeAt=s.clock+10;
        fx(s,'frost',{x:264,y:157},.8);
      }
      if(s.clock>=s.dragonAt){
        delete s.dragonAt;
        fx(s,'dragon',home,1.5);
        s.flame=Math.max(s.flame,s.clock+3);
      }
    }
    if(s.clock<s.nextPulse||(!s.counter&&!s.retort&&!s.rockets&&s.flame<=s.clock&&s.guard<=s.clock))return;
    const targets=s.units.filter(u=>!u.visitor&&canHit(u));
    if(!targets.length)return;
    s.nextPulse=s.clock+.5;
    if(s.counter&&targets.some(u=>!u.cart)){
      s.counter--;fx(s,'guard',home,.8);
      const advanced=socketTier(s,'raid')===3;
      for(const u of targets)if(!u.cart){
        if(advanced&&u.flagRider&&!u.chargeStopped&&u.rushAt>0)stopFlagCharge(s,u.group);
        u.chill=s.clock+.8;hit(s,u,26+(s.gear.raid||0)*5);
      }
    }
    if(s.retort){
      s.retort--;
      const e=targets.find(u=>!u.cart)??targets[0];
      s.shots.push({e,x:home.x,y:home.y-45,at:s.clock,due:s.clock+.48,power:104+(s.gear.cannon||0)*20,cannon:true,retort:true});
    }
    if(s.rockets){
      const e=targets.find(u=>u.id===s.target)??targets.find(u=>u.cart)??targets[0];
      s.rockets--;
      s.shots.push({e,x:home.x,y:home.y-30,at:s.clock,due:s.clock+.4,power:156,
        part:e.id===s.target?s.part:moduleOf(e)?.kind,cannon:true,rocket:true});
    }
    if(s.flame>s.clock){
      fx(s,'flame',home,.52);
      const ancient=E.ascending(s,'dragon');
      for(const u of targets){
        const alive=u.hp>0;
        hit(s,u,ancient?(u.cart?65:39):(u.cart?45:17));
        if(alive&&!u.cart&&u.hp<=0)s.flameKills=(s.flameKills||0)+1;
      }
    }
    if(s.guard>s.clock){
      fx(s,'guard',home,.8);
      for(const u of targets)if(!u.cart&&u.x<328){u.stun=s.clock+.52;hit(s,u,32);}
    }
  }
  function advanceAscension(s){
    if(E.ascensionReady(s)&&s.units.some(e=>!e.visitor&&canHit(e))){
      const id=s.ascended=E.doctrine(s);
      const [title,detail]=E.ascensions[id];
      s.ascendAt=s.clock;s.ascendUntil=s.clock+12;
      s.discovery={title,detail,grade:3,at:s.clock};
      fx(s,'awaken',home,1.4,{silentLabel:true});
      if(id==='steel'){
        s.ward=14;s.retort+=3;
      }else if(id==='thunder'){
        s.lightning+=12;
      }else if(id==='conquest'){
        ArmyRecruits.royalReinforcements(s,['shield','guard','knight','knight']);
        s.charge=100;
      }else{
        s.flame=Math.max(s.flame,s.ascendUntil);
        fx(s,'dragon',home,1.5);
      }
      s.sound='win';
    }
    if(E.ascending(s,'steel')&&s.clock>=(s.nextBastion||s.ascendAt+1.4)){
      s.nextBastion=s.clock+1.4;s.ward=Math.min(14,s.ward+4);s.retort++;
    }
  }
  // A broken line can no longer screen a cart. Breaking the banner also
  // interrupts riders already in their charge, including outside the ring.
  function scatter(s,e,kind){
    const flag=kind==='flag',wall=kind==='shield';
    ArmyLegion.shock(s,e,kind);
    s.routs++;if(flag)s.banners++;
    s.charge=Math.min(100,s.charge+12);
    const gained=flag&&!e.called?Math.min(3,14-s.ward):0;
    if(flag&&!e.called)s.blockedCalls++;
    s.ward+=gained;
    const title=flag?(e.called?'夺旗 · 敌军溃散':(e.infantryCall?'断援':'召骑中断')+(gained?' · 护盾 +'+gained:'')):wall?'破阵 · 护卫溃散':'车毁 · 震退';
    fx(s,'rout',e,1.1,{title,source:kind});
    for(const u of s.units){
      const independent=u.flagRider&&u.heavyCavalry||u.extra&&u.elite&&s.level>=16;
      if(u.hp<=0||u.cart||u.flag||u.visitor||flag&&e.called&&independent)continue;
      if(wall?u.group!==e.group:distance(e,u)>(flag?162:100))continue;
      u.stun=Math.max(u.stun||0,s.clock+(flag?2.4:.8));
      u.shaken=s.clock+3.5;u.charging=false;
      u.x+=flag?24:14;u.y+=u.y>e.y?7:-7;
      if(!wall)u.originY=u.y;
    }
    s.sound='build';
  }
  function formation(s){
    s.flags=s.units.filter(u=>u.flag&&u.hp>0);
    s.walls=s.units.filter(u=>u.shield&&u.hp>0);
    const leader=s.level===5&&s.units.find(e=>e.chief===5&&moduleOf(e));
    const escort=s.units.find(e=>e.prepared&&moduleOf(e));
    for(const u of s.units){
      u.covered=!!(u.escortWall&&leader)||!!(u.escort&&escort&&!escort.interrupted&&distance(u,escort)<150);
      u.inspired=!u.cart&&!u.flag&&!(u.shaken>s.clock)&&s.flags.some(f=>distance(f,u)<162);
      u.guarded=!!(u.guard||u.cart)&&s.walls.some(g=>g.hp>0&&g.x<u.x&&u.x-g.x<110&&
        (u.guard?g.group===u.group:Math.abs(g.y-u.y)<42));
      if(u.linked&&!u.necromancer){
        u.undeadEscort=s.units.some(e=>e.undead&&e.hp>0&&e.x<u.x&&distance(e,u)<115);
        u.guarded||=u.undeadEscort;
      }
    }
  }
  function receiveTreasure(s){
    const [title,detail]=T.collect(s);
    if(s.event.grade>=2){
      s.surge=s.event.kind;
      s.surgeAt=s.clock;s.auxAt=s.clock;
      const [name,effect]=T.surges[s.surge];
      s.notices.push({title:'突破 · '+name,detail:effect,grade:s.event.grade});
    }
    if(s.event.kind===0)grow(s,18);
    if(s.event.kind===4&&E.canSpecialize(s))startEgg(s);
    s.discovery=s.cache?{at:s.clock,title:ArmyCores.list[s.cache][0],detail:'传奇核心 · 通关后入库',grade:3}:
      {at:s.clock,title:T.grades[s.event.grade][0]+' · '+title,detail,grade:s.event.grade};
    T.discover(s);
    note(s,title+' · '+detail,'win');
    if(s.cache||s.event.grade===3)s.rareAt=s.clock;
    fx(s,'awaken',home,.74,{title:s.cache?'传奇核心已截获':T.grades[s.event.grade][0]+'入库'});
  }
  function startEgg(s){
    if(s.eggKills!=null||s.core==='egg')return;
    s.eggKills=0;
    s.drake=0;
    s.notices.push({title:'巨龙之卵',detail:'继续歼敌 · 孵化、展翼、喷火',grade:3});
  }
  function advanceDragon(s){
    const growth=s.eggKills;
    const step=E.doctrine(s)==='dragon'?9:15;
    const stage=Math.min(3,Math.floor(growth/step));
    if(stage<=s.drake)return;
    s.drake++;
    if(s.drake===3){s.pet=true;s.petAt=s.clock;}
    fx(s,'awaken',home,1.1,{title:['','幼龙破壳','龙翼展开','巨龙助战'][s.drake]});
  }
  function hit(s,e,power,aim){
    if(e.hp<=0||s.victoryAt!==undefined)return;
    if(e.visitor){
      if(aim!=='treasure')return;
      e.hp=Math.max(0,e.hp-power);
      if(!e.hp){
        if(e.royalCargo){
          F.collectCargo(s,e,fx,recover);
          if(e.royalCargo==='egg'){
            startEgg(s);
            if(s.eggKills!=null){
              s.eggKills+=E.doctrine(s)==='dragon'?9:15;
              advanceDragon(s);
            }
            s.petAt=s.clock;s.flame=Math.max(s.flame,s.clock+2);
          }
          if(s.target===e.id)s.target=0;
          return;
        }
        if(e.incident){F.collect(s,e,fx,recover);if(s.target===e.id)s.target=0;return;}
        if(s.core==='gold')s.event.grade=Math.min(3,s.event.grade+1);
        const grade=s.cache?3:s.event.grade;
        const delay=.62+grade*.15;
        s.incoming.push({id:'treasure',x:e.x,y:e.y,grade,at:s.clock,fly:s.clock+delay,due:s.clock+delay+.45});
        if(s.target===e.id)s.target=0;
      }
      return;
    }
    if(e.covered)power*=.35;
    if(e.guarded)power*=e.cart ? .58 : .45;
    if(e.flag&&s.level>=16&&!e.called&&e.id!==s.target&&s.wave>1)power*=.58;
    if(e.elite&&e.flag&&!e.called){
      if(s.target!==e.id)power*=.65;
      else if(s.level>=16)power*=1.5;
    }
    if(e.flag&&!e.called&&e.id!==s.target)power*=e.infantryCall ? .16 : e.paired ? .27 : .42;
    if(e.flagRider&&!e.chargeStopped)power*=s.target===e.id&&e.captain?1.5:e.heavyCavalry?.15:.56;
    if(e.elite&&e.flank&&e.charging&&e.group!==selected(s)?.group)power*=.75;
    if(e.holdTroop&&!(e.braced>s.clock)&&e.id!==s.target)power*=.6;
    if(e.shaken>s.clock)power*=1.5;
    if(e.inspired&&e.flank)power*=.6;
    const p=aim&&e.parts?.find(p=>p.kind===aim&&p.hp>0);
    if(p){
      const left=partTimer(e,p.kind);
      // A heavy cart can be interrupted once, even if the first rock is already airborne.
      if(e.prepared&&!e.interrupted&&s.target===e.id&&
        (p.kind==='cannon'||e.kind==='supply'&&!e.unloaded)){
        e.interrupted=true;
        const pause=1.7;
        if(p.kind==='cannon')e.throw+=pause;else e.spawn+=pause;
        fx(s,'rout',e,.85,{title:'打断装填 · +'+pause+'秒'});
      }
      p.hp=Math.max(0,p.hp-power);fx(s,'hit',e,.2);
      if(!p.hp){
        if(s.mods.includes('crack')){
          for(const u of s.units)if(!u.cart&&!u.visitor&&distance(e,u)<104)u.stun=Math.max(u.stun||0,s.clock+1.25);
          fx(s,'rout',e,.8,{title:'震荡'});
        }
        const focused=s.target===e.id;
        const firstAction=p.kind==='horn'?!e.unloaded:p.kind==='cannon'?!e.fired:e.rush>0;
        if(focused&&firstAction)recordIntercept(s,p.kind,left);
        if(focused&&left>0&&left<=1.25){
          R.feat(s,'完美拦截',grow);
        }
        if(p.kind==='shield')e.stop=e.x;
        if(e.scout&&focused){
          s.scoutStopped=true;
          fx(s,'rout',e,1.2,{title:'重盾击碎 · 缴获护盾'});
          note(s,'重盾已碎 · 冲锋中止，护盾已缴获','build');
        }
        if(e.chief===5){
          s.chiefShield=true;
          if(focused&&firstAction)s.chiefChargeStopped=true;
          for(const u of s.units)if(u.escortWall&&u.hp>0){
            if(s.cohorts[u.group])s.cohorts[u.group].abandoned=true;
            u.covered=false;u.shaken=s.clock+4;u.stun=s.clock+2;u.x+=27;
          }
          fx(s,'rout',e,1,{title:'巨盾崩裂 · 护卫溃散'});
        }
        if((e.chief===15||e.necromancer)&&p.kind==='horn'){
          if(e.chief===15)s.necromancyStopped=!e.revived;
          fx(s,'rout',e,1,{title:'亡灵封印 · 复生中断'});
        }
        if(e.chief===15&&p.kind==='cannon'&&!e.fired)s.chiefCannon=true;
        if(focused&&firstAction&&e.linked)s.linkedStops=(s.linkedStops||0)+1;
        if(focused&&firstAction&&p.kind==='cannon')s.earlyCannon=(s.earlyCannon||0)+1;
        if(!s.challenge&&e.chief===20&&s.darkPhase===2&&focused&&firstAction){
          const cover=Math.min(5,14-s.ward);
          if(cover>0){
            s.ward+=cover;
            s.discovery={title:parts[p.kind]+'已拆除',detail:'拦截首轮攻势 · 城防护盾 +'+cover,at:s.clock,grade:2};
          }
        }
        if(s.target===e.id)F.bonus(s,grow,fx);
        if(p.kind==='horn'){
          if(!e.unloaded)s.earlyHorn++;
          if(e.firstTransport&&focused&&firstAction)s.firstTransportStopped=true;
          ArmyCommand.respond(s,e,fx);
        }
        recover(s,e,p.kind);
        if(e.coreCarrier){
          recover(s,e,'core');
          e.coreCarrier=false;
        }
        if(focused)dismantleChain(s,e,p.kind,firstAction);
        if(s.firstTransportStopped&&e.firstTransport)
          fx(s,'rout',e,1.15,{title:'先锋兵舱已毁 · 6 名援军未能出战'});
        if(p.kind==='cannon'||p.kind==='horn')
          note(s,p.kind==='cannon'?'投石架已毁 · 停止投石':e.necromancer||e.chief===15?'兵舱已毁 · 停止复生':'兵舱已毁 · 停止出兵','build');
        s.broken++;if(!e.scout)salvage(s,e,p.kind);s.charge=Math.min(100,s.charge+22);
        const early=!e.deploy||(p.kind==='horn'&&e.loads>=2)||(p.kind==='cannon'&&!e.fired)||(p.kind==='shield'&&e.rush>0);
        grow(s,early?14:10);
        fx(s,'boom',e);fx(s,'spark',e,.55);
        if(e.kind==='boss'){
          if(moduleOf(e)){
            e.stun=s.clock+.85;
            if(e.chief!==20&&e.chief!==15){
              e.throw=Math.min(2.4,e.throw);e.spawn=Math.min(1.7,e.spawn);
            }
          }else lastStand(s,e);
        }
        if(s.target===e.id&&s.part===p.kind){s.target=0;s.part=null;}
      }
      return;
    }
    if(e.seal){
      if(s.target!==e.id)return;
      e.seal=Math.max(0,e.seal-power);
      if(!e.seal){
        s.sealBroken=true;s.charge=100;
        if(socketTier(s,'core')===3)s.rockets+=3;
        if(s.darkPhase){
          s.lastPush=s.breaks-2;
          if((s.core==='horn'||E.doctrine(s)==='conquest'||s.fort>=6)&&s.joined&&s.allies.length+s.reserve.length+s.camp.length===0){
            s.reserve.push({type:'shield',ready:s.clock},{type:'knight',ready:s.clock});
            fx(s,'rout',home,.85,{title:'两翼将至 · 后备队归位'});
          }
          s.rally=Math.min(s.rally,s.clock+.6);
          for(const y of [92,234])spawn(s,{...troop(0,'raid',s.challenge?410:458,y,2,4,300,49),elite:true,chargeWing:true});
          s.discovery={at:s.clock,title:'王冠破碎 · 士气全满',detail:'点城堡反攻 · 友军拦截两翼冲锋',grade:3};
        }
        e.rush+=1;
        fx(s,'rout',e,1.2,{title:'王冠破碎 · 士气全满'});
      }
      return;
    }
    if(e.cart&&moduleOf(e))power*=e.kind==='ram' ? .29 : .34;
    // An emptied hold cannot leave an unarmed ship parked forever. At
    // the hull threshold it falls apart without awarding a dismantle.
    if(e.kind==='boss'&&!e.final){
      const remaining=Math.max(0,e.hp-e.max*.36);
      if(power>=remaining&&!e.loads&&!e.parts.some(p=>p.kind==='cannon'&&p.hp>0)){
        for(const part of e.parts)part.hp=0;
        if(s.target===e.id)s.target=0;
        lastStand(s,e);
      }
      power=Math.min(power,remaining);
    }

    e.hp=Math.max(0,e.hp-power);
    if(e.hp>0)return;
    if(e.kind==='boss')collapse(s,e);
    if(!e.cart&&!e.undead&&!e.flag&&!e.role&&s.necromancy)s.graves=Math.min(18,s.graves+1);
    if(e.role)ArmyCommand.defeat(s,e,fx);
    if(e.flag){
      ArmyCommand.respond(s,e,fx);
      if(s.target===e.id&&!e.called){
        if(e.warningBanner){
          s.warningBannerStopped=true;
          note(s,'警戒旗已夺 · 12 名步兵未能出战','build');
        }
        else if(e.infantryCall)s.reserveBannerStopped=true;
        recordIntercept(s,'flag',e.signal);
        if(e.signal>0&&e.signal<=1.25)R.feat(s,'极限夺旗',grow);
      }
      recover(s,e,'flag');scatter(s,e,'flag');
      if(s.banners===1||random(s)<.35)salvage(s,e);
    }
    if(e.flank&&e.captain){
      recover(s,e,'raid');
      if(e.flagRider&&stopFlagCharge(s,e.group))
        fx(s,'rout',e,1.1,{title:'头领倒下 · 骑队失去冲势'});
    }
    if(e.shield&&!s.units.some(u=>u.group===e.group&&u.shield&&u.hp>0))scatter(s,e,'shield');
    if(e.cart&&e.kind!=='boss')scatter(s,e,'cart');
    s.combo=s.clock-s.lastKill<1.15?s.combo+1:1;
    s.lastKill=s.clock;s.best=Math.max(s.best,s.combo);
    if(s.combo%10===0){
      s.charge=Math.min(100,s.charge+8);fx(s,'combo',e,.8,{n:s.combo});
    }
    const xp=e.cart?7:e.flag?5:(e.kind==='reinforce'||e.extra) ? .1 : 1;
    ArmyLegion.loss(s,e);
    s.kills++;grow(s,xp);
    if(s.eggKills!=null&&!e.undead){s.eggKills++;advanceDragon(s);}
    if(s.core)ArmyCores.death(s,e,fx);
    s.charge=Math.min(100,s.charge+(e.cart?12:2));
    fx(s,'spark',e,.5);fx(s,e.cart?'boom':'fall',e,e.cart ? .55 : .26);
    if(!e.cart&&s.pairs.includes('shards')&&(e.chill>s.clock||s.ice>s.clock)&&!(s.shardAt>s.clock)){
      s.shardAt=s.clock+.34;
      fx(s,'frost',e,.35);
      for(const u of s.units)if(!u.cart&&canHit(u)&&distance(u,e)<63)hit(s,u,19);
    }
    if(e.marked){
      fx(s,'boom',e,.5);
      for(const u of s.units)if(u.hp>0&&canHit(u)&&distance(u,e)<75){
        if(s.legend==='curse'&&!u.cart)u.marked=true;
        hit(s,u,s.bonus==='blast'?70:46);
      }
    }
    if(s.target===e.id){
      const next=s.units.filter(t=>t.group===e.group&&t.hp>0).sort((a,b)=>distance(a)-distance(b))[0];
      s.target=next?.id??0;
    }
  }
  function lastStand(s,e){
    recover(s,e,'core');
    e.final=true;e.rush=s.level>=15?5.5:7;e.stun=s.clock+.85;
    if(e.chief===20){
      if(s.darkPhase)s.darkPhase=3;
      e.seal=e.maxSeal=s.darkPhase?1620:860;e.eclipse=s.darkPhase?4.8:3.6;
      // Reacquire after the towers fall. An earlier focus cannot break the crown.
      e.rush=s.darkPhase?4.6:5.5;
      s.target=0;
      s.notices=[];s.discovery={at:s.clock,title:'黑潮将至 · 点王城破冠',detail:'点王冠阻止黑潮 · 破冠后点城堡反攻',grade:3};
    }
    // The final guard joins from the rear. Destroying the flagship routes
    // the guard immediately, so a fast finish saves a cleanup wave.
    const elite=s.level>=15;
    spawn(s,troop(0,'shield',580,148,4,elite?4:3,elite?185:118,26));
    if(s.level===20)spawn(s,troop(0,'raid',525,237,2,4,174,36));
    note(s,title(e)+'破防 · 最后冲锋','wave');
    fx(s,'rout',e,1.2,{title:title(e)+'破防',source:e.seal?'seal':'chief'});
  }
  function collapse(s,e){
    s.earlyBoss=e.rush>0;s.victoryAt=s.clock;s.queue=[];s.target=0;
    s.warned=0;s.retreat=s.units.filter(u=>u.hp>0&&!u.cart).length;
    fx(s,'finale',e,2.1);
    note(s,title(e)+'瓦解 · 敌军撤退','win');
  }
  function hurt(s,amount,source){
    if(E.doctrine(s)==='steel'&&s.ward>0)s.absorbed=(s.absorbed||0)+Math.min(s.ward,amount);
    const forgedShield=socketTier(s,'shield')===3&&!s.shieldSpent;
    if(s.ward>0&&amount>=s.ward&&(s.pairs.includes('recoil')||forgedShield)){
      if(forgedShield)s.shieldSpent=true;
      fx(s,'rout',home,.65,{title:forgedShield?'城门重盾 · 震退敌军':'铁壁反击'});
      for(const u of s.units)if(!u.cart&&!u.visitor&&canHit(u)){
        u.x+=25;u.stun=Math.max(u.stun||0,s.clock+.85);
      }
    }
    const loss=Math.max(0,amount-s.ward);
    if(loss&&source){
      const applied=Math.min(loss,s.lives),wave=R.number(s);
      s.damage[source]=(s.damage[source]||0)+applied;
      const waves=(s.damageByWave??={})[source]??={};
      waves[wave]=(waves[wave]||0)+applied;
    }
    s.ward=Math.max(0,s.ward-amount);
    s.lives=Math.max(0,s.lives-loss);s.lowest=Math.min(s.lowest,s.lives);
    ArmyCores.danger(s,fx);
    s.flash=s.clock;fx(s,'loss',home,.8,{loss});s.sound='hit';
  }
  function breach(s){
    const [source]=Object.keys(s.damage).sort((a,b)=>s.damage[b]-s.damage[a]);
    const waves=Object.entries(s.damageByWave?.[source]??{});
    // Older checkpoints only know the total and the last wave that hit.
    const complete=waves.reduce((total,[,loss])=>total+loss,0)===s.damage[source];
    const wave=complete?waves.sort((a,b)=>b[1]-a[1])[0]?.[0]:undefined;
    return {source,wave};
  }
  function advanceUnit(s,e,dt){
    if(e.fadeAt&&s.clock>=e.fadeAt){e.hp=0;return;}
    // The flagship unfolds at the range boundary. Its two countdowns remain
    // independent, so a late second order cannot recall an outgoing stone.
    if(e.visitor){
      if(e.x>e.stop)e.x=Math.max(e.stop,e.x-e.speed*dt);
      else if((e.escape-=dt)<=0){
        e.hp=0;if(!e.incident&&!e.royalCargo)s.escaped=true;
        if(s.target===e.id)s.target=0;
        note(s,e.royalCargo?'皇家辎重已撤走':e.incident?'奇遇已结束 · 城防无损':'宝藏已撤走 · 城防无损');
      }
      return;
    }
    if(ArmyLegion.assemble(s,e))return;
    if(e.chief===10&&e.windup>0&&
      (s.ice>s.clock&&s.frostAt>=e.windupAt||s.rally>s.clock&&s.rallyAt>=e.windupAt)){
      s.beastInterrupted=true;
      R.feat(s,'完美拦截',grow);
      e.windup=0;e.stun=s.clock+1.2;s.charge=Math.min(100,s.charge+20);
      fx(s,'rout',e,1,{title:'冲击打断 · 士气 +20'});
    }
    if(e.burn>s.clock&&e.nextBurn<=s.clock){
      e.nextBurn=s.clock+.45;hit(s,e,9);
      if(e.hp<=0)return;
    }
    if(s.ice>s.clock&&canHit(e)){
      const timedFrost=s.frostAt>=e.spawned||s.rallyAt>=e.spawned&&s.burst&&s.form==='frost';
      if(e.flagRider&&!e.chargeStopped&&(!e.heavyCavalry||timedFrost)){
        e.chargeStopped=true;e.rushAt=0;
        s.frozenRiders=(s.frozenRiders||0)+1;
      }
      e.charging=false;return;
    }
    if(e.stun>s.clock){e.charging=false;return;}
    const step=e.speed*dt*(e.chill>s.clock&&(!e.flagRider||e.chargeStopped) ? .58 : 1);
    if(!e.cart){
      if(e.role)ArmyCommand.update(s,e,fx);
      if(e.flag&&canHit(e)&&!e.called&&(e.signal-=dt)<=0){
        e.called=true;
        if(e.infantryCall){
          if(s.level===5&&!s.challenge){
            for(const y of [116,211])
              spawn(s,{...troop(0,'reinforce',231,y,3,2,166,51),holdTroop:true,chiefFoot:true});
          }else spawn(s,{...troop(0,'reinforce',244,e.y,3,4,146,45),holdTroop:true});
          s.adds+=12;s.calls++;
          note(s,s.level===5?'红旗召来 12 名步兵 · 留齐射守两翼':'军旗调来 12 名步兵 · 留齐射防守','wave');
          return;
        }
        const commandCharge=e.paired||e.heavyCavalry;
        const count=commandCharge?5:s.wave===1?3:e.elite?7:e.signalSlow?3:5;
        const y=e.y>160?91:236;
        const vanguard=s.wave>1&&!e.signalSlow;
        const entry=commandCharge?355:vanguard?(e.elite&&s.level>=16?331:355):402;
        const armour=e.paired?315:e.heavyCavalry?275:85+35*s.wave;
        const hp=armour+Math.max(0,s.level-7)*(e.heavyCavalry?8:3)+(e.elite?82:0);
        const speed=e.heavyCavalry?58:e.paired?54:vanguard?49:39;
        const riders=troop(0,'raid',entry,y,2,count,hp,speed);
        spawn(s,{...riders,extra:!commandCharge,flagRider:commandCharge,heavyCavalry:e.heavyCavalry,elite:vanguard});
        s.adds+=count*2;s.calls++;
        if(e.paired){
          s.pairedRiders=count*2;
          if(s.style==='frost'&&s.bag[0]!=='horn'){
            const stored=s.bag.indexOf('horn');
            if(stored>=0)s.bag.splice(stored,1);
            s.bag.unshift('horn');
          }
        }
        if(s.level>=16&&vanguard&&!commandCharge){
          // Late reinforcements approach from both sides. A late banner
          // kill can still rout the regulars, but not the second detachment.
          spawn(s,{...troop(0,'raid',348,327-y,2,4,e.elite?289:229,e.elite?52:48),extra:true,elite:true});
          s.adds+=8;
        }
        note(s,e.heavyCavalry?'重骑压境 · 冰霜或先打头领':
          s.level>=16&&vanguard?'军旗召骑 · 双翼突袭':'军旗召集骑兵 · '+(y<150?'上方':'下方')+'突袭','wave');
      }
      if(e.flagRider&&!e.chargeStopped&&e.x<330&&!e.rushAt)e.rushAt=s.clock+(e.heavyCavalry?2.6:1.8);
      e.charging=e.flank&&e.x<318&&!e.chargeStopped&&!(e.shaken>s.clock||
        (e.flagRider?s.clock<e.rushAt:e.chill>s.clock));
      const chargingSpeed=e.flagRider ? 1.95 : 1.55;
      const advance=e.flagRider&&e.rushAt>s.clock ? .55 : 1;
      const fury=e.furyUntil>s.clock;
      e.x-=step*advance*(e.inspired?1.45:1)*(e.charging?chargingSpeed:fury?1.8:1);
      const t=Math.max(0,(e.x-home.x-44)/(e.originX-home.x-44));
      const y=home.y+(e.originY-home.y)*Math.pow(Math.min(t,1),e.flank ? .52 : .48);
      e.y+=Math.max(-1.2,Math.min(1.2,y-e.y));
      if(e.x<=home.x+46){
        if(e.chiefFoot)s.chiefFootLeak=true;
        e.hp=0;
        if(e.lastStand)s.lastStandLeaks=(s.lastStandLeaks||0)+1;
        if(e.flagRider)s.riderLeaks=(s.riderLeaks||0)+1;
        if(e.holdTroop)s.holdLeaks=(s.holdLeaks||0)+1;
        const charge=e.flagRider&&!e.chargeStopped;
        hurt(s,e.flag?6:charge?(e.heavyCavalry?11:6):e.flank?4:e.shield?2:e.holdTroop||fury?3:1,
          e.flank?'riders':e.holdTroop?'infantry':e.flag?'flag':'troops');
      }
      return;
    }
    if(e.final){
      if(e.seal&&(e.eclipse-=dt)<=0){
        e.seal=0;s.eclipse=true;hurt(s,24,'eclipse');
        fx(s,'rout',e,1,{title:'黑潮降临'});
      }
      e.rush-=dt;
      if(e.rush<=0){
        e.x-=dt*82;
        if(e.x<=home.x+53){hurt(s,s.darkPhase?36:30,'ram');e.hp=0;if(s.lives)collapse(s,e);}
      }
      return;
    }
    if(e.x>e.stop){
      e.x=Math.max(e.stop,e.x-step);
      if(e.x>e.stop)return;
    }
    if(e.chief===20&&!e.deploy&&s.darkPhase===1){
      s.darkPhase=2;
      s.discovery={at:s.clock,title:'黑暗王城展开',detail:e.prepared?'投石架先出手 · 拆塔可停火':
        e.mass?'兵舱将派盾兵 · 拆舱可断援':'双塔分别投石和出兵 · 点部件集火',grade:3};
    }
    if(e.chief===10){
      if(!e.deploy){
        e.windup=4.3;e.windupAt=s.clock;
        s.discovery={at:s.clock,title:'战争巨兽开始蓄力',detail:'用齐射或冰霜打断冲击',grade:2};
      }
      if(e.windup>0&&(e.windup-=dt)<=0){hurt(s,12,'beast');fx(s,'rout',e,.9,{title:'巨兽冲击'});}
    }
    e.deploy=true;
    for(const p of e.parts)if(p.hp>0){
      if(p.kind==='horn'&&e.loads>0&&(e.spawn-=dt)<=0){
        e.loads--;e.unloaded=true;
        if(s.wave===1&&e.loads===2)note(s,s.target===e.id?'首队已下车 · 正在拆兵舱':'援军下车 · 点运兵车可断援','wave');
        if(e.chief===15||e.necromancer){
          const count=Math.min(e.necromancer||9,s.graves||0);
          s.graves=(s.graves||0)-count;
          if(count){
            e.revived=true;
            const start=s.serial;
            const y=e.chief===15?155:e.y;
            const hp=e.necromancer?75+s.level*8:95;
            spawn(s,{...troop(0,'reinforce',e.x-(e.linked?63:35),y,Math.min(count,3),Math.ceil(count/3),hp,e.linked?39:33),
              holdTroop:e.linked});
            const revived=s.units.filter(u=>u.id>start);
            for(const [i,u] of revived.entries()){u.undead=true;u.revivedBy=e.id;if(i>=count)u.hp=0;}
            s.adds+=count;s.revivedCount=(s.revivedCount||0)+count;
            fx(s,'rout',e,1,{title:'亡灵复生 ×'+count});
          }
        }else if(e.chief===10){
          spawn(s,troop(0,'raid',405,e.loads%2?93:222,2,3,104,40));
          s.adds+=6;
        }else if(e.chief===20&&e.mass){
          spawn(s,troop(0,'shield',e.x-45,146,3,3,158,33));
          s.adds+=9;
        }else{
          const columns=e.paired?3:e.kind==='boss'?3:2;
          const infantry=troop(0,'reinforce',e.x-(e.paired?74:45),e.y,3,columns,e.paired?240:35+s.wave*8,e.paired?33:28);
          spawn(s,{...infantry,holdTroop:e.paired});
          s.adds+=3*columns;
          if(e.paired)s.pairedInfantry=(s.pairedInfantry||0)+3*columns;
        }
        e.spawn=e.necromancer?4.3:e.mass?1.95:e.kind==='boss'?2.6:3.1;
        fx(s,'dust',e,.6);
      }
      if(p.kind==='cannon'&&(e.throw-=dt)<=0){
        e.fired=true;
        const stone=(e.stone??9)+(e.undeadEscort?9:0);
        s.shots.push({from:e,at:s.clock,due:s.clock+1.1,rock:true,stone,x:e.x,y:e.y});
        e.throw=e.kind==='boss'?2.9:4;
      }
      if(p.kind==='shield'&&(e.rush-=dt)<=0){
        e.stop=home.x+51;e.speed=100;
        if(e.x<=e.stop){hurt(s,e.scout?5:16,'ram');e.hp=0;}
      }
    }
  }
  function fire(s){
    const near=s.units.filter(e=>canHit(e)&&(!e.visitor||s.target===e.id)).sort((a,b)=>distance(a)-distance(b));
    if(!near.length)return;
    let focus=selected(s);
    if(focus&&!canHit(focus)){
      const front=near.find(e=>e.group===focus.group);
      if(front){s.target=front.id;focus=front;}
    }
    if(focus&&canHit(focus)&&!s.focusEnd)s.focusEnd=s.clock+5;
    const locked=focus&&canHit(focus)&&s.focusEnd>s.clock;
    const groups=[...new Set(near.map(e=>e.group))];
    const volley=s.rally>s.clock;
    const haste=s.surge===1&&(s.clock-s.surgeAt)%10<3;
    const mounts=CitadelConfig.mounts(s.heads.length);
    s.heads.forEach((h,i)=>{
      const cannon=s.artillery&&!i;
      const reserve=i===s.heads.length-1&&i>0&&distance(near[0])<145;
      const priority=locked&&!reserve;
      const focusedUnit=priority&&(focus.captain&&focus.heavyCavalry?focus:near.find(t=>t.group===focus.group));
      const e=focusedUnit||(!reserve&&near.find(t=>t.group===groups[i]))||near[0];
      const x=home.x+mounts[i].x*.86,y=home.y+mounts[i].y*.86-7;
      const a=Math.atan2(e.y-y,e.x-x),delta=Math.atan2(Math.sin(a-h.angle),Math.cos(a-h.angle));
      h.angle+=Math.sign(delta)*Math.min(Math.abs(delta),.13);
      if(h.next>s.clock||Math.abs(delta)>.21)return;
      h.firedAt=s.clock;h.next=s.clock+(cannon?1.12:s.rank===1 ? .51 : .45)/(volley?2:1)/(haste?1.55:1)/(1+Math.min(4,s.fort)*.025)*(s.rank===1&&s.fort?1.12:1);
      const empowered=h.empowered;h.empowered=false;
      const side=s.fort>=3&&s.rank>=3&&i===2?1.15:1;
      const opening=priority&&s.mods.includes('focus')&&s.focusEnd-s.clock>=4;
      const power=(opening?1.2:1)*side*(1+(s.craft||0))*(1+Math.min(4,s.fort)*.038)*(1+s.workshop*.01)*(cannon?(s.rank>=4?72:40):s.rank>=4?30:22)*(s.rank===7?1.26:1)*(empowered?1.65:1)*(priority?1.24:1)*(s.bonus==='pierce'&&e.cart?1.6:1);
      if(cannon&&s.form==='royal'&&++s.volleys%4===0)s.rockets++;
      const shot={x,y,e,at:s.clock,due:s.clock+distance(e)/1030,power,cannon,focused:priority,part:e.visitor?'treasure':priority?s.part:null,volley:volley||empowered};
      if(priority&&!cannon){
        s.focusShots++;
        if(s.mods.includes('twin')&&s.focusShots%6===0)s.shots.push({...shot,due:shot.due+.11,volley:true});
        if(!e.cart&&!e.visitor){
          shot.slow=s.mods.includes('frostbite');
          shot.mark=s.mods.includes('burst')&&s.focusShots%5===0;
        }
      }
      if(cannon&&s.mods.includes('spark')&&++s.heavyShots%4===0)shot.blaze=true;
      s.shots.push(shot);
      if(!s.sound)s.sound=cannon?'shoot-cannon':'shoot-archer';
    });
  }
  function land(s,b){
    if(b.rock){
      hurt(s,b.stone??b.from.stone??9,'stone');
      if(b.from.linked&&!b.from.relayed&&s.victoryAt===undefined){
        b.from.relayed=true;
        const cart=s.units.find(e=>e.linked&&e.necromancer&&e.hp>0&&moduleOf(e));
        if(cart&&cart.loads&&cart.spawn>1.5){
          cart.spawn=1.5;
          fx(s,'rout',cart,1,{title:'投石号令 · 亡兵即将复生'});
        }
      }
      return;
    }
    const e=b.e;
    if(e.visitor){hit(s,e,b.power,b.part);return;}
    if(E.ascending(s,'thunder')&&b.focused&&b.part&&e.id===s.target&&e.hp>0&&s.clock>=(s.nextThunder||0)){
      s.nextThunder=s.clock+1.1;
      b.power+=110;
      fx(s,'lightstrike',e,.4);
    }
    if(s.core==='thunder'&&b.focused&&e.hp>0&&e.id===s.target&&b.part===s.part){
      s.boltHits=(s.boltHits||0)+1;
      if(s.boltTarget!==e.id){s.boltTarget=e.id;s.boltChain=0;}
      if(++s.boltChain===6){
        s.boltChain=0;s.thunderstrikes=(s.thunderstrikes||0)+1;
        const part=b.part&&e.parts?.find(p=>p.kind===b.part&&p.hp>0);
        if(part)b.power+=b.power*.7;
        fx(s,'lightstrike',e,.45);
        let n=0;
        for(const u of s.units)if(u!==e&&!u.cart&&!u.visitor&&canHit(u)&&distance(u,e)<120){
          fx(s,'arc',e,.25,{to:u});hit(s,u,38);
          if(++n===5)break;
        }
      }
    }
    if(b.slow)e.chill=s.clock+1.55;
    if(b.mark)e.marked=true;
    if(s.form==='fire'&&!e.cart&&e.hp>0){
      e.burn=s.clock+1.7;if(!(e.nextBurn>s.clock))e.nextBurn=s.clock+.45;
      if(b.cannon)e.marked=true;
    }
    if(s.form==='frost'&&e.chill>s.clock&&b.cannon)b.power*=1.45;
    if(e.hp>0&&!e.cart&&s.marks&&!e.marked){s.marks--;e.marked=true;}
    if(e.hp>0)hit(s,e,b.power,b.part);
    const lightning=!b.cannon&&s.lightning>0;
    if(lightning)s.lightning--;
    let arcs=lightning?3:s.style==='storm'||s.surge===3?(s.rank>=5?2:1):0;
    if(s.legend==='eye'&&!b.cannon)arcs+=2;
    if(s.crowned>s.clock){arcs+=2;if(!e.cart)e.chill=s.clock+2;}
    if(s.form==='storm'&&s.bonus)arcs++;
    if(s.burst&&s.rally>s.clock&&s.style==='storm')arcs++;
    if(E.ascending(s,'thunder')&&!b.cannon)arcs+=2;
    if(b.cannon)fx(s,'boom',e,.3);
    if(b.cannon&&(b.blaze||s.pairs.includes('embers'))&&s.fires.length<5){
      s.fires.push({x:e.x,y:e.y,next:s.clock+.2,end:s.clock+1.4});
    }
    if(b.rocket&&!b.split&&s.pairs.includes('split')){
      for(const target of s.units.filter(u=>u!==e&&!u.visitor&&canHit(u)).slice(0,2)){
        s.shots.push({x:e.x,y:e.y,e:target,at:s.clock,due:s.clock+.27,rocket:true,split:true,power:53});
      }
    }
    const radius=(s.bonus==='blast'?82:54)+(b.retort&&socketTier(s,'cannon')===3?32:0);
    const trackThunder=arcs>0&&E.doctrine(s)==='thunder';
    const stormIntercept=trackThunder&&b.focused&&s.level===20&&s.rally>s.clock;
    for(const other of s.units){
      if(other===e||other.visitor||!canHit(other))continue;
      if(b.cannon&&distance(e,other)<radius){
        if(s.form==='fire'&&!other.cart){other.burn=s.clock+1.7;other.nextBurn=s.clock+.45;}
        hit(s,other,b.power*(other.braced>s.clock ? .92 : .56));
      }
      else if(!b.cannon&&arcs>0&&!other.cart&&distance(e,other)<(lightning?85:55)){
        if(trackThunder)s.arcHits=(s.arcHits||0)+1;
        if(stormIntercept&&other.flank)other.chill=Math.max(other.chill||0,s.clock+.9);
        if(s.pairs.includes('chain')&&e.marked)other.marked=true;
        fx(s,'arc',e,.15,{to:other});hit(s,other,lightning?26:12);arcs--;
      }
    }
    if((s.style==='frost'||s.surge===3)&&!e.cart)e.chill=s.clock+1.7;
    if(s.rank>=5&&s.style==='frost'&&b.cannon){
      fx(s,'frost',e,.4);
      for(const u of s.units)if(!u.cart&&canHit(u)&&distance(u,e)<80)u.chill=s.clock+1.8;
    }
  }
  function finishWave(s){
    if(s.total===4&&s.wave===1&&!s.reinforced){
      s.reinforced=true;wave(s,1);s.sound='wave';return;
    }
    if(s.wave===2&&s.pairedFirst){
      const footHeld=!s.pairedInfantry||s.holdIntercepts>0;
      const ridersStopped=!s.pairedRiders||s.frozenRiders>0||s.routedRiders>0||s.pairedShieldBlocks>0;
      s.pairSecured=footHeld&&ridersStopped&&!s.holdLeaks&&!s.riderLeaks;
    }
    if(s.wave===3&&s.chiefFootOrdered&&!s.chiefFootLeak)s.counteredChiefFoot=true;
    s.sound='win';
    if(s.challenge?.kind==='endless'){
      s.challenge.waves++;
      if(s.wave===3){s.mode='camp';return;}
      if(s.challenge.cycle>0){wave(s,s.wave+1);return;}
    }
    s.mode=s.wave===3?'won':'choose';
  }
  function resumeEndless(s,choice){
    if(!ArmyChallenges.next(s,choice))return;
    wave(s,1);s.sound='build';
  }
  function tick(s){
    if(s.mode!=='play')return;
    const dt=.02;
    s.clock+=dt;s.time+=dt;
    if(s.victoryAt!==undefined){
      commission(s);
      const elapsed=s.clock-s.victoryAt;
      for(const e of s.units)if(!e.cart){e.x+=dt*152;e.flee=true;}
      // Incoming rocks already released still count.
      s.shots=s.shots.filter(b=>{
        if(!b.rock)return false;
        if(s.clock<b.due)return true;
        land(s,b);return false;
      });
      if(!s.lives){s.mode='lost';s.sound='lose';}
      else if(elapsed>=2.1){s.units=[];finishWave(s);}
      return;
    }
    if(s.invasion&&!s.drum&&s.time>=13){
      s.drum=true;s.sound='wave';
      s.discovery={at:s.clock,title:'万军压境',detail:'三阵集结 · 将领带队突进',grade:3};
    }
    if(s.lastStandAlert&&s.time-dt<s.lastStandAlert&&s.time>=s.lastStandAlert){
      s.discovery={at:s.clock,title:'敌军孤注一掷',detail:'大队步兵提前集结 · 留齐射可全歼',grade:2};
      s.sound='wave';
    }
    while(s.queue[0]?.at<=s.time)spawn(s,s.queue.shift());
    s.warned=s.queue.find(q=>q.kind==='raid'&&q.at-s.time<2.3)?.y??0;
    if(!selected(s)||s.focusEnd&&s.clock>=s.focusEnd){
      s.target=0;s.boltTarget=0;s.boltChain=0;
    }
    formation(s);
    for(const e of s.units)if(e.hp>0)advanceUnit(s,e,dt);
    const inFlight=s.shots;s.shots=[];
    for(const b of inFlight)if(s.clock<b.due)s.shots.push(b);else land(s,b);
    if(s.victoryAt===undefined)ArmyLegion.resolve(s,fx,grow);
    s.units=s.units.filter(e=>e.hp>0);
    if(s.ascendUntil>s.clock&&s.units.some(e=>!e.visitor&&canHit(e)))
      s.peakCombat=(s.peakCombat||0)+dt;
    if(s.lastStandEntered&&!s.lastStandCleared&&!s.lastStandLeaks&&!s.units.some(u=>u.lastStand)){
      s.lastStandCleared=true;
      s.notices.push({title:'敌军强攻已拦截',detail:'首次完成 · 通关后获得工料',grade:2});
    }
    s.fx=s.fx.filter(f=>s.clock-f.at<f.life);
    if(!s.lives){s.mode='lost';s.sound='lose';return;}
    if(s.victoryAt!==undefined)return;
    if(!s.queue.length&&!s.units.length&&!s.shots.length&&!s.incoming.length){
      // Let the last formation break before covering the field with a choice.
      if(s.fugitives.some(u=>s.clock-u.at<.7))return;
      finishWave(s);return;
    }
    support(s);
    if(s.victoryAt===undefined)fire(s);
  }
  function choose(s,id){
    if(s.mode!=='choose'||!(s.wave===1?['frost','storm']:['blast','pierce']).includes(id))return;
    if(s.level>=6&&s.lives<=22&&s.scene==='campaign'){
      if(id==='frost'||id==='blast'){s.lives=Math.min(30,s.lives+10);s.heals++;}
      else s.craft=(s.craft||0)+.08;
    }
    const before=E.doctrine(s);
    s.prep=false;
    if(s.wave===1)s.style=id;else s.bonus=id;
    s.form=form(s.style,s.bonus);
    E.install(s,id);
    if(id==='storm'&&s.sets.includes(2))s.lightning+=6;
    if(id==='pierce'&&s.sets.includes(5))s.rockets+=2;
    if(s.refreshed===s.wave){
      if(id==='storm')s.lightning+=6;
      if(id==='blast')s.marks+=6;
      if(id==='frost')s.bag.push('horn');
      if(id==='pierce')s.bag.push('rocket');
    }
    s.adMessage='';
    T.discover(s);
    wave(s,s.wave+1,before);
    s.sound='build';
  }
  function continueWave(s){
    if(s.mode!=='lost'||s.continued||!s.checkpoint||s.scene!=='campaign')return false;
    const state=JSON.parse(s.checkpoint);
    for(const k of Object.keys(s))delete s[k];
    Object.assign(s,state,{mode:'ready',continued:true});
    formation(s);return true;
  }
  return {pickup,resumeEndless,title,canAwaken,canCounter,continueWave,breach,home,range,names,mounts,forged,socketTier,forms,form,parts,levels,upgrades,rankTitle,loot,details,start,tick,choose,order,use,rally,selected,moduleOf,heading,canHit};
})();
