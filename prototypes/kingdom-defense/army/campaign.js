'use strict';

const ArmyCampaign=(()=>{
  // Chapter tuning is independent of player performance, loot and replay count.
  const stages=[
    ['初守河畔','先锋车进圈就点车拆盾，士气满了点城堡',.65],
    ['双盾推进','盾牌保护后排，击碎盾墙能让全队后退',.71],
    ['号角初鸣','运兵车驻停出兵，点兵舱可以断援',.76],
    ['红旗压境','军旗鼓舞周围敌兵，点红旗阻止集结',.83],
    ['冲城先锋','红旗和冲城车同时进场，留意冲锋倒计时',.9],
    ['疾风奇袭','骑兵从侧翼加速，冰霜能打断冲锋',.95],
    ['铁盾军团','夺旗阻断骑兵，拆掉旗舰两件装备',1],
    ['双舱护送','两辆运兵车轮流集结，别让援军汇合',1.02],
    ['烽火齐燃','两面军旗接力，夺旗可以打断冲锋',1.04],
    ['断援决战','旗舰兵舱优先出兵，破防后小心冲撞',1.07],
    ['疾影双骑','上下两翼同时发起骑兵突袭',1.08],
    ['不死的军团','拆复生车的兵舱，阻止亡兵再起',1.10],
    ['营地反扑','亡兵会再起，保留清场能力应对反扑',1.12],
    ['亡灵围城','复生车与投石车并进，留意两个倒计时',1.14],
    ['堡垒决战','旗舰加装重甲，拆件后留齐射阻止冲撞',1.17],
    ['铁骑破围','冲城车掩护骑兵突袭，先夺旗可断增援',1.18],
    ['双角夹击','上下两翼轮番出兵，阻止军旗再召援军',1.20],
    ['连破千军','密集步兵连续进场，十连破可积累士气',1.21],
    ['疾风护送','精骑护卫旗舰，冰霜可争取拆件时间',1.23],
    ['王国决战','铁甲旗舰携双翼骑兵压境，破阵后集中反击',1.26]
  ];
  const chapters=['边境初战','军团压境','王国危机','王者决战'];
  const stageName=(level,challenge)=>!challenge&&level>=12&&level<=14?stages[level-1][0]:CitadelConfig.levels[level-1].name;
  const chiefs={
    5:['巨盾统领','击破统领巨盾，护卫会溃散'],
    10:['战争巨兽','出现冲击倒计时后，点齐射或冰霜打断'],
    15:['亡灵君王','看双塔倒计时，拆兵舱断复生，拆投石架停火'],
    20:['黑暗王城','双塔倒下后点王城，及时击破王冠可阻止黑潮']
  };
  const key='kingdom.army.campaign.1';
  const forts=['木寨','双弩石堡','火炮城堡','皇家要塞','元素王城','龙翼要塞','卫队王城','传奇王城'];
  const abilities=['单弩起步','双弩开局','常驻守城炮','侧塔协防','开局附雷','龙翼定时吐焰','卫队自动迎击','觉醒召唤王冠风暴'];
  const thresholds=[3,6,9,12,15,18,20];
  const tier=cleared=>thresholds.filter(n=>cleared>=n).length;
  // Each pair upgrades the matching recovered ability. Duplicates go to
  // a shared workshop, so the inventory never needs manual maintenance.
  const gear=[
    ['橡木盾徽','shield',1],['铁卫盾徽','shield',5],
    ['先锋营帐','horn',3],['禁卫营帐','horn',8],
    ['赤羽战旗','flag',4],['狮心战旗','flag',9],
    ['疾风马鞍','raid',6],['银翼马鞍','raid',11],
    ['青铜支架','cannon',7],['星铁支架','cannon',14],
    ['王城核心','core',10],['龙翼核心','core',16]
  ];
  const relics=[
    ['守望之印','开局护盾 +2',5],['号角之冠','开局士气 +25',7],['雷霆之心','开局附带雷弧',10],
    ['霜雪王冠','开局携带冰霜',13],['炽焰宝珠','开局附带印记',15],['群星王座','觉醒追加追踪',20]
  ];
  const goals={
    combo:['单次连破 30 名敌兵',s=>s.best>=30],
    horn:['出兵前拆掉一个兵舱',s=>s.earlyHorn>0],
    flags:['夺旗且全程阻止召骑',s=>s.banners>0&&!s.calls],
    clean:['不用修复物资守住城门',s=>!s.heals],
    boss:['冲锋前击败首领',s=>s.earlyBoss],
    shield:['拆除冲城车重盾',s=>s.installed.shield>0],
    rider:['缴获两枚骑号',s=>s.installed.raid>=2],
    perfect:['守住至少 20 点城防',s=>s.lives>=20]
  };
  const missions=[
    ['shield',0],['combo',0],['horn',2],['flags',4],['clean',1],['rider',6],['boss',8],
    ['horn',3],['flags',5],['boss',10],['rider',7],['shield',1],['combo',3],['boss',9],
    ['perfect',10],['flags',11],['horn',3],['combo',9],['rider',7],['boss',11]
  ];
  const mission=level=>{
    const [goal,id]=missions[level-1];
    return {id,description:goals[goal][0],check:goals[goal][1],relic:relics.findIndex(r=>r[2]===level)};
  };
  const crowns={
    5:['冲锋前破重盾，并阻止步兵来援',s=>s.chiefChargeStopped&&s.reserveBannerStopped],
    7:['截断旗车夹攻，援军零漏城',s=>s.pairSecured],
    10:['打断巨兽冲击，并在冲撞前消灭它',s=>s.beastInterrupted&&s.earlyBoss],
    14:['末波复生与投石均未发动',s=>s.linkedStops===2],
    15:['两座亡灵塔首次发动前拆除',s=>s.necromancyStopped&&s.chiefCannon],
    20:['破冠并由出城部队截住两翼骑兵',s=>s.sealBroken&&s.interceptedWings===3]
  };
  const podium={
    3:['在先锋运兵车出兵前拆舱',s=>s.firstTransportStopped],
    4:['在警戒旗召援前夺旗',s=>s.warningBannerStopped],
    5:['夺红旗，或及时拆统领重盾并截住援军',s=>s.reserveBannerStopped||s.chiefChargeStopped&&s.counteredChiefFoot],
    7:['拦下旗车两支援军',s=>s.pairSecured],
    10:['打断巨兽冲击',s=>s.beastInterrupted],
    14:['拦下末波任一战车的首次进攻',s=>s.linkedStops>=1],
    15:['阻止复生或投石首次发动',s=>s.necromancyStopped||s.chiefCannon],
    20:['破冠并由友军截住骑兵',s=>s.sealBroken&&s.wingIntercepts>0]
  };
  function starGoal(level){
    const target=podium[level];
    return target?{description:target[0],check:target[1]}:mission(level);
  }
  const bountyGoals=[
    {label:'出兵前拆兵舱',count:s=>s.earlyHorn,need:1,mounts:['horn']},
    {label:'首次投石前拆架',count:s=>s.earlyCannon,need:2,mounts:['cannon','core']},
    {label:'召援前夺军旗',count:s=>s.blockedCalls,need:2,mounts:['flag','shield']},
    {label:'收编敌兵',count:s=>s.joined,need:3,mounts:['raid','horn']}
  ];
  function planBounty(s,p){
    if(!p||s.challenge||s.scene!=='campaign'||s.level<7||p.bounties?.includes(s.level))return;
    const choices=[0,1,2].filter((id)=>s.bountyTargets?.[['horn','cannon','flag'][id]]>=bountyGoals[id].need);
    if(s.barracks)choices.push(3);
    if(!choices.length)return;
    const wish=p.cores.target;
    if(wish&&ArmyCores.list[wish][3]<=s.level){
      s.bounty={goal:choices[ArmyEvolution.roll(s.birth,714)%choices.length],reward:'core',id:wish};
      return;
    }
    for(const [i,entry] of gear.entries()){
      if(entry[2]>s.level||p.gear.includes(i)||i===mission(s.level).id)continue;
      const goal=choices.find(id=>bountyGoals[id].mounts.includes(entry[1]));
      if(goal!==undefined){s.bounty={goal,reward:'gear',id:i};return;}
    }
    s.bounty={goal:choices[ArmyEvolution.roll(s.birth,715)%choices.length],reward:'scrap'};
  }
  function bountyProgress(s){
    if(!s.bounty)return null;
    const {goal,reward,id}=s.bounty;
    const {label,count,need}=bountyGoals[goal];
    const done=Math.min(need,count(s)||0);
    const prize=reward==='gear'?gear[id][0]:reward==='core'?ArmyCores.list[id][0]+'碎片':'工料 ×2';
    return {done,need,label,prize};
  }
  function read(raw){
    const profile={cores:ArmyCores.read(),service:{},medals:[],records:ArmyChallenges.read(),doctrines:{},stars:[],collection:[],gear:[],relics:[],challenges:[],legends:[],pairs:[],cheers:[],relief:[],bounties:[],crowns:[],assaults:[],pincerCleared:false,pity:0,scrap:0};
    let parsed;
    try{parsed=JSON.parse(raw);}catch{return profile;}
    if(!Array.isArray(parsed?.stars))return profile;
    for(const n of parsed.stars){
      if(!Number.isInteger(n)||n<1||n>3||profile.stars.length===stages.length)break;
      profile.stars.push(n);
    }
    profile.cores=ArmyCores.read(parsed.cores);
    if(profile.stars.length<5)profile.cores=ArmyCores.read({target:profile.cores.target});
    if(profile.stars.length>=6)for(const k of Object.keys(ArmyRecruits.types)){
      const n=parsed.service?.[k];
      if(Number.isInteger(n)&&n>0)profile.service[k]=Math.min(9,n);
    }
    if(profile.stars.length===stages.length){
      profile.records=ArmyChallenges.read(parsed.records);
      if(parsed.finale&&typeof parsed.finale==='object'&&!Array.isArray(parsed.finale))profile.finale=finaleRecord(parsed.finale);
    }
    profile.doctrines=ArmyEvolution.readRecords(parsed.doctrines,profile.stars.length);
    const unique=(a,valid)=>Array.isArray(a)?[...new Set(a.filter(valid))]:[];
    if(profile.stars.length)profile.medals=unique(parsed.medals,k=>typeof k==='string'&&Object.hasOwn(ArmyRealm.medals,k));
    profile.collection=unique(parsed.collection,k=>typeof k==='string'&&Object.hasOwn(Army.loot,k));
    profile.pairs=unique(parsed.pairs,k=>typeof k==='string'&&Object.hasOwn(ArmyTreasury.pairs,k));
    profile.legends=unique(parsed.legends,k=>typeof k==='string'&&Object.hasOwn(ArmyTreasury.legends,k));
    profile.gear=unique(parsed.gear,k=>Number.isInteger(k)&&gear[k]?.[2]<=profile.stars.length);
    profile.cheers=unique(parsed.cheers,k=>Number.isInteger(k)&&k>=1&&k<=profile.stars.length);
    profile.relief=unique(parsed.relief,k=>Number.isInteger(k)&&k>=7&&k<=Math.min(stages.length,profile.stars.length+1));
    profile.bounties=unique(parsed.bounties,k=>Number.isInteger(k)&&k>=7&&k<=profile.stars.length);
    profile.crowns=unique(parsed.crowns,k=>Number.isInteger(k)&&k<=profile.stars.length&&Object.hasOwn(crowns,k));
    profile.assaults=unique(parsed.assaults,k=>Number.isInteger(k)&&k>=9&&k<=profile.stars.length);
    profile.pincerCleared=profile.stars.length>=7&&parsed.pincerCleared===true;
    profile.challenges=unique(parsed.challenges,k=>Number.isInteger(k)&&k>=1&&k<=profile.stars.length);
    profile.relics=unique(parsed.relics,k=>Number.isInteger(k)&&profile.challenges.includes(relics[k]?.[2]));
    if(Number.isInteger(parsed.pity)&&parsed.pity>0)profile.pity=Math.min(ArmyTreasury.guarantee-1,parsed.pity);
    if(Number.isSafeInteger(parsed.scrap)&&parsed.scrap>0)profile.scrap=parsed.scrap;
    return profile;
  }
  function grant(profile,id){
    if(profile.gear.includes(id)){profile.scrap++;return '工料 +1';}
    profile.gear.push(id);
    return gear[id][0];
  }
  function count(profile){return profile.collection.length+profile.gear.length+profile.relics.length;}
  function catalog(profile){
    const found=count(profile)+profile.pairs.length+profile.legends.length;
    const total=gear.length+relics.length+Object.keys(Army.loot).length+
      Object.keys(ArmyTreasury.legends).length+Object.keys(ArmyTreasury.pairs).length;
    return found+'/'+total;
  }
  function settleLoss(profile,s){
    if(s.scene!=='campaign'||s.challenge||s.mode!=='lost'||s.level<7||s.level!==profile.stars.length+1||s.wave!==3||
      profile.relief.includes(s.level))return false;
    profile.relief.push(s.level);
    profile.scrap++;
    s.relief=true;
    return true;
  }
  function finaleRecord(raw,doctrine=raw.doctrine){
    const totals={};
    for(const key of ['broken','joined','pushWins'])
      totals[key]=Number.isSafeInteger(raw[key])&&raw[key]>0?raw[key]:0;
    return {...totals,doctrine:typeof doctrine==='string'&&Object.hasOwn(ArmyEvolution.doctrines,doctrine)?doctrine:''};
  }
  function award(profile,s){
    if(s.challenge||s.scene!=='campaign'||s.mode!=='won'||s.level>profile.stars.length+1||s.level<1||s.level>stages.length)return;
    if(s.rewarded)return s.rewarded;
    const index=s.level-1;
    const crown=crowns[s.level];
    const stars=s.lives>=25&&starGoal(s.level).check(s)?3:s.lives>=15?2:1;
    const previousTier=tier(profile.stars.length);
    const oldScrap=profile.scrap,workshop=Math.min(8,Math.floor(oldScrap/scrapCost));
    const oldGear=profile.gear.slice(),oldRelics=profile.relics.slice(),oldCore=profile.cores.equipped;
    if(index===profile.stars.length){
      s.built=ArmyRealm.buildings.find(b=>b[0]===s.level)?.[1];
      s.firstClear=true;
    }
    profile.stars[index]=Math.max(profile.stars[index]||0,stars);
    profile.collection=[...new Set([...profile.collection,...s.finds])];
    const goal=mission(s.level);
    s.prizes=[];
    ArmyTreasury.bank(profile,s);
    if(s.bestStreak>=2&&!profile.cheers.includes(s.level)){
      profile.cheers.push(s.level);
      profile.scrap++;s.prizes.push('首度连溃 · 工料 +1');
    }
    if(s.drop!=null)s.prizes.push(grant(profile,s.drop));
    s.completed=goal.check(s);
    if(s.completed&&!profile.challenges.includes(s.level)){
      profile.challenges.push(s.level);
      s.prizes.push(grant(profile,goal.id));
      if(goal.relic>=0){
        profile.relics.push(goal.relic);
        s.prizes.push(relics[goal.relic][0]);
      }
    }
    if(s.goldCarts){profile.scrap+=2*s.goldCarts;s.prizes.push('金车 · 工料 +'+2*s.goldCarts);}
    if(s.level===7&&s.pairSecured&&!profile.pincerCleared){
      profile.pincerCleared=true;
      profile.scrap+=2;
      s.prizes.push('夹攻全断 · 工料 +2');
    }
    if(s.sets)ArmyFortunes.award(profile,s);
    if(crown?.[1](s)&&!profile.crowns.includes(s.level)){
      profile.crowns.push(s.level);s.crownAward=true;
      profile.scrap++;s.prizes.push('王冠挑战 · 工料 +1');
    }
    if(s.lastStandCleared&&!profile.assaults.includes(s.level)){
      profile.assaults.push(s.level);profile.scrap++;s.prizes.push('击退强攻 · 工料 +1');
    }
    const progress=bountyProgress(s);
    if(progress&&progress.done===progress.need&&!profile.bounties.includes(s.level)){
      profile.bounties.push(s.level);s.bountyAward=true;
      const {reward,id}=s.bounty;
      if(reward==='gear')s.prizes.push(grant(profile,id));
      else if(reward==='core'&&profile.cores.pieces[id]!==ArmyCores.cost)ArmyCores.grant(profile,s,id,1);
      else{profile.scrap+=2;s.prizes.push('工料 +2');}
    }
    ArmyCores.bank(profile,s);
    if(s.barracks)profile.service={...s.service};
    ArmyRealm.settle(profile,s);
    ArmyEvolution.settle(profile,s);
    if(s.level===stages.length)profile.finale=finaleRecord(s,ArmyEvolution.doctrine(s));
    const currentTier=tier(profile.stars.length);
    const newGear=profile.gear.find(id=>!oldGear.includes(id));
    const newRelic=profile.relics.find(id=>!oldRelics.includes(id));
    const newWorkshop=Math.min(8,Math.floor(profile.scrap/scrapCost));
    s.scrapGain=profile.scrap-oldScrap;
    s.permanentGain=currentTier>previousTier?abilities[currentTier]:
      profile.cores.equipped&&profile.cores.equipped!==oldCore?ArmyCores.list[profile.cores.equipped].slice(0,2).join(' · '):
      newRelic!==undefined?relics[newRelic][0]+' · '+relics[newRelic][1]:
      s.promotions?.length?s.promotions[0]+'已晋升':
      newGear!==undefined?gear[newGear][0]+' · '+Army.mounts[gear[newGear][1]][0]+'部件 +1':
      newWorkshop>workshop?'工坊攻击 +'+newWorkshop+'%':'';
    s.rewarded=stars;
    return stars;
  }
  const scrapCost=4;
  function equip(s,profile){
    if(!profile)return;
    for(const i of profile.gear){
      const id=gear[i][1];s.gear[id]=(s.gear[id]||0)+1;
    }
    s.workshop=Math.min(8,Math.floor(profile.scrap/scrapCost));
    if(profile.relics.includes(0))s.ward+=2;
    if(profile.relics.includes(1))s.charge=Math.min(100,s.charge+25);
    if(profile.relics.includes(2))s.lightning+=6;
    if(profile.relics.includes(3))s.bag.push('horn');
    if(profile.relics.includes(4))s.marks+=5;
    if(profile.relics.includes(5))s.crown=true;
  }
  // Modify individual waves before the simulation, not after a player has
  // chosen a build. 'base' is the hand tuned iron-road encounter.
  const tactics={
    banner:['军旗冲锋','军旗快速召骑 · 重车缓行'],
    siege:['重车强攻','集火可延缓一次投石 · 军旗延后召骑'],
    flank:['佯攻包抄','盾阵掩护 · 精骑先冲'],
    swarm:['密集推进','运兵加快 · 步兵聚集']
  };
  function intel(level,w,tactic,challenge){
    if(!challenge&&level===5&&w===3)return ['巨盾军团','破首领重盾可瓦解护卫 · 红旗召集步兵'];
    if(!challenge&&level===14&&w===3)return tactic==='siege'||tactic==='flank'?
      ['亡灵炮阵','投石先到，落地会催动复生 · 可先拆投石架']:
      ['亡灵护送','复生先开始 · 拆舱可阻止亡兵掩护炮车'];
    if(level===15&&w===3)return tactic==='siege'?
      ['亡灵巨炮','投石架先出手 · 兵舱随后复生']:
      ['亡灵兵舱','兵舱先复生 · 投石随后出手'];
    if(level===20&&w===3){
      if(tactic==='siege')return ['重炮王城','投石架先出手'];
      if(tactic==='swarm')return ['护卫王城','兵舱会派重盾护卫'];
    }
    if(level===7&&w===2&&!challenge)return ['旗车夹攻','夺旗断骑 · 拆舱断步兵 · 先打掉一处，另一处会抢攻'];
    if(!challenge&&level>=12&&level<=14)return ['亡灵军团','拆除复生车兵舱，阻止亡兵再起'];
    if(!challenge&&level===19&&w===3&&tactic==='siege')
      return ['重炮护送','投石先出手 · 外翼精骑随后进场'];
    if(!challenge&&level===18&&w===3&&tactic==='swarm')
      return ['狂暴军团','将领倒下后残兵冲锋 · 留齐射或冰霜截击'];
    if(!challenge&&w===2&&warBanner(level))return ['重骑督战','外翼军旗召重骑 · 留一次冰霜或集火头领'];
    if(tactic==='siege'&&w===2&&(level===8||level===17))
      return ['重车强攻','集火可延缓首次出兵 · 军旗延后召骑'];
    if(level>=12&&tactic==='flank')return ['双翼包抄','精骑先冲 · 另一侧随后增援'];
    if(level>=12&&tactic==='swarm')return ['牧师护送','运兵车快速出兵 · 牧师为步兵回血'];
    if(level>=12&&tactic==='siege')return ['工兵护送','工兵修复部件 · 集火重车打断装填'];
    if(tactic==='banner'&&level>=9)return ['军旗冲锋','急旗调来重骑 · 夺旗、冻住骑队或先打头领'];
    return tactics[tactic];
  }
  function draw(level,seed){
    if(level<7)return [null,null,null,null];
    const list=Object.keys(tactics);
    const first=((seed>>>2)+level)%4;
    return [null,null,list[first],list[(first+1+((seed>>>8)+level)%3)%4]];
  }
  function coordinate(wave,w,tactic,level,troop){
    if(!tactic)return;
    const second=w===2;
    const cart=wave.find(q=>q.kind===(second?'supply':'boss'));
    const flag=wave.find(q=>q.kind==='flag'&&(second||q.at===17));
    if(!cart||!flag)return;
    // Align ring entry, not spawn times. Keep their touch labels apart.
    const arrival=cart.at+(cart.x-(second?381:385))/(second?21:28);
    flag.y=second?191:223;
    const entry=105+Math.sqrt(CitadelConfig.attackRange**2-(flag.y-157)**2);
    flag.at=Math.max(0,arrival-(flag.x-entry)/flag.speed);
    flag.signal=4.7;
    if(tactic==='banner'){
      flag.signal=3.2;flag.elite=true;
      cart.firstRock=6;cart.firstLoad=5;
    }else if(tactic==='siege'){
      flag.signal=9.5;flag.escort=true;
      if(second&&level!==8&&level!==17)cart.kind='siege';
      cart.prepared=true;cart.firstRock=second?1.55:1.85;cart.power*=.83;
      cart.firstLoad=cart.kind==='supply'?1.5:5;cart.stone=level===20?26:level>=16?22:level>=15?18:15;
    }else if(tactic==='flank'){
      const group=wave.find(q=>q.kind==='raid'&&q.at===(second?7:21));
      if(group){group.at=arrival-1.5;group.speed=level>=17?47:41;group.elite=true;}
      flag.signal=5;
    }else{
      cart.firstLoad=1.4;cart.mass=true;
      wave.push(troop(arrival-4,'pack',490,155,4,4,second?39:73,24));
    }
  }
  const warBanner=level=>[9,12,17,19].includes(level);
  function plan(level,w,base,{troop,vehicle,banner},tactic,pairedAssault=false){
    const wave=base.filter(q=>{
      if(level<4&&q.kind==='flag')return false;
      if(level<6&&q.kind==='raid')return false;
      if(level<3&&q.kind==='supply')return false;
      if(level<5&&q.kind==='siege')return false;
      if(level<7&&q.kind==='boss')return false;
      return true;
    });
    const find=kind=>wave.find(q=>q.kind===kind);
    const flank=(at,y,n=3)=>troop(at,'raid',459,y,2,n,104,35);
    const shield=(at,y)=>troop(at,'shield',550,y,3,3,72,19);
    const pack=(at,y)=>troop(at,'pack',623,y,4,5,48,23);
    if(level<3&&w===1)wave.push(troop(2,'foot',570,114,3,3,20,16));
    if(level<3&&w===2)wave.push(pack(3,114));
    if(level<6&&w===2)wave.push(troop(12,'foot',527,177,4,5,45,21));
    if(level<7&&w===3){
      wave.push(vehicle(14,'ram',584,159,2150,815));
      if(level<5)wave.push(vehicle(0,'ram',498,217,1240,588));
      if(level<6)wave.push(pack(8,194));
    }
    if(w===1&&level>3&&level!==7){
      // Give the same 3-wave rhythm a different opening. Never mirror
      // defence range or the placement of the player's controls.
      const wall=find('shield'),cart=find('supply'),foot=find('foot');
      if([4,8,12,16,20].includes(level)){
        wall.x=427;wall.y=121;cart.y=204;foot.y=182;
        if(level>=12){wall.cols=3;wall.hp=46;}
      }else if([6,11,13,19].includes(level)){
        wave.push(troop(8,'raid',519,235,1,4,44,27));
        foot.y=118;wall.y=186;
      }else if([5,10,14,15].includes(level)){
        cart.kind=level===14?'siege':'ram';cart.power=171;cart.hp=284;
        wall.y=170;foot.y=188;
      }else{
        find('flag').at=3;
        find('flag').x=593;
        find('pack').y=122;
      }
    }
    if(pairedAssault&&level>=11&&w===2){
      const carrier=wave.find(q=>q.kind==='supply'||q.kind==='siege');
      if(carrier)carrier.coreCarrier=true;
    }
    switch(level){
      case 1:
        if(w===1)wave.push({...vehicle(1.6,'ram',426,107,440,145),scout:true});
        if(w===3)wave.push(pack(16,106));
        break;
      case 2: if(w!==1)wave.push(shield(7,126));break;
      case 3: if(w===3)wave.push(vehicle(10,'supply',588,102,840,410));break;
      case 4: if(w===2)wave.push(banner(12,527,122,160,20));break;
      case 5:
        if(w===2)wave.push(shield(2,204));
        if(w===3){
          Object.assign(find('ram'),{chief:5,power:1020});
          wave.push({...shield(14,157),escortWall:true});
        }
        break;
      case 6: if(w===3)wave.push(flank(14,93));break;
      case 8: if(w===2)Object.assign(find('ram'),{kind:'supply',power:360,at:2});break;
      case 9: if(w===3)wave.push(banner(9,514,110,250,20));break;
      case 10: if(w===3)Object.assign(find('boss'),{fastHorn:true,hp:3760});break;
      case 11: if(w===2)wave.push(flank(8,91));break;
      case 12: if(w===2)wave.push(shield(0,213));break;
      case 13: if(w===1)wave.push(troop(10,'pack',552,127,3,3,28,22));
        if(w===3)wave.push(flank(12,236));break;
      case 14: if(w===3&&!pairedAssault)Object.assign(find('supply'),{kind:'siege',power:498});break;
      case 15: if(w===3)Object.assign(find('boss'),{hp:4230,power:1260});break;
      case 16: if(w===3)wave.push(vehicle(8,'ram',570,214,950,450));break;
      case 17: if(w===2)Object.assign(find('ram'),{kind:'supply',at:3,power:432});
        if(w===3)wave.push(vehicle(8,'supply',540,208,977,460));break;
      case 18:
        if(w>=2){
          const rear=pack(12,106);
          if(pairedAssault&&w===3&&tactic==='swarm')rear.lastCharge=true;
          wave.push(pack(4,217),rear);
        }
        break;
      case 19: if(w===2)wave.push(flank(11,226));
        if(w===3)wave.push(flank(23,95));break;
      case 20: if(w===2)wave.push(shield(1,185),flank(11,93));
        if(w===3){
          wave.push(flank(23,95,4),banner(25,518,125,310,20));
          Object.assign(find('boss'),{hp:4940,power:1530,fastHorn:true});
        }
    }
    if(w===3&&level>=10&&chiefs[level])find('boss').chief=level;
    if(pairedAssault&&level===7&&w===2){
      const cart=find('supply'),flag=find('flag');
      Object.assign(cart,{x:467,y:112,power:450,firstLoad:4.9,paired:true});
      Object.assign(flag,{x:446,y:210,hp:321,signal:5.2,paired:true});
    }else coordinate(wave,w,tactic,level,troop);
    if(pairedAssault&&level>=9&&w>1&&tactic==='banner'){
      const flag=wave.find(q=>q.kind==='flag'&&q.elite);
      if(flag)flag.heavyCavalry=true;
    }
    if(pairedAssault&&w===2&&warBanner(level)&&tactic!=='banner'){
      const flag=wave.find(q=>q.kind==='flag');
      Object.assign(flag,{at:2,x:482,y:205,signal:level===9?6.3:5.5,elite:true,escort:false,heavyCavalry:true});
    }
    if(pairedAssault&&level>=12&&level<=14&&(w!==1||level===12)){
      const existing=wave.find(q=>q.kind==='supply');
      const cart=existing??vehicle(w===2?1:3,'supply',491,111,770,375);
      if(!existing)wave.push(cart);
      Object.assign(cart,{necromancer:w===1?3:w===2?6:8,firstLoad:w===1?1.4:3.5});
    }
    if(pairedAssault&&w===3&&level===5){
      const captain=wave.find(q=>q.chief===5);
      const flag=find('flag');
      Object.assign(captain,{at:11,x:473,y:112,power:1240,firstRush:2.9});
      Object.assign(flag,{at:11,x:457,y:216,hp:465,signal:3.2,infantryCall:true});
    }
    if(pairedAssault&&level===3&&w===2){
      Object.assign(find('supply'),{firstTransport:true,firstLoad:1.55,y:112,power:610});
      Object.assign(find('pack'),{at:.7,x:495,y:205});
    }
    if(pairedAssault&&level===4&&w===2){
      const flag=wave.find(q=>q.kind==='flag'&&q.at===12);
      Object.assign(flag,{warningBanner:true,infantryCall:true,signal:4.8,hp:240});
    }
    if(pairedAssault&&w===3&&level===14){
      const rockFirst=tactic==='siege'||tactic==='flank';
      const revival=wave.find(q=>q.necromancer);
      const artillery=wave.find(q=>q.kind==='siege'&&q!==revival);
      Object.assign(revival,{at:2,x:rockFirst?482:454,y:104,firstLoad:rockFirst?7.3:2.8,
        necromancer:rockFirst?8:10,linked:true,prepared:false});
      Object.assign(artillery,{at:2,x:468,y:204,prepared:true,firstRock:rockFirst?3.6:7.5,stone:14,linked:true});
    }
    if(pairedAssault&&w===3&&level===19&&tactic==='siege'){
      Object.assign(find('siege'),{x:449,y:203,prepared:true,firstRock:3.2,stone:14});
    }
    if(level===15&&w===3){
      const lord=find('boss');
      if(tactic==='siege')Object.assign(lord,{firstRock:1.85,firstLoad:4.6});
      else Object.assign(lord,{firstRock:6.3,firstLoad:3.8});
      if(pairedAssault)lord.stone=tactic==='siege'?20:15;
    }
    if(level===20&&w===3){
      const king=find('boss');
      if(tactic==='siege'){
        king.firstLoad=5;
        king.firstRock=pairedAssault?1.9:3.6;
        if(pairedAssault)king.stone=29;
        const escort=wave.find(q=>q.kind==='flag'&&q.escort);
        if(pairedAssault&&escort)escort.signal=11;
      }else if(tactic==='swarm'){
        king.firstRock=6.7;king.firstLoad=3.2;
      }
    }
    for(const q of wave){
      const chapter=Math.floor(level/3);
      const scale=stages[level-1][2]*(1+Math.max(0,level-15)*.024)*(1+(w===1 ? .095 : w===2 ? .035 : .008)*chapter);
      q.hp=Math.round(q.hp*scale*(q.kind==='raid'&&w>1&&level>=16?1+(level-15)*.06:1));
      if(q.cart)q.power=Math.round(q.power*scale);
    }
    return wave;
  }
  return {catalog,chapters,chiefs,crowns,starGoal,planBounty,bountyProgress,intel,scrapCost,grant,gear,relics,mission,equip,count,plan,draw,tactics,stages,stageName,forts,abilities,thresholds,tier,key,read,award,settleLoss};
})();
