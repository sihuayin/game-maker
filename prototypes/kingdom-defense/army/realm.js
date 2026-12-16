'use strict';

const ArmyRealm=(()=>{
  const assaults={6:'骑兵突袭',8:'重装攻城',9:'宝藏争夺',11:'闪电战',13:'持久战',14:'重装攻城',16:'闪电战',17:'宝藏争夺',18:'军团洪潮'};
  function rhythm(s){
    const kind=s.challenge||s.scene!=='campaign'?'':assaults[s.level]||'';
    s.assault=kind;
    s.total=kind==='闪电战'?2:kind==='持久战'?4:3;
  }
  function number(s){
    return s.total===2?Math.max(1,s.wave-1):s.total===4&&s.reinforced?s.wave+1:s.wave;
  }
  function arrange(s,troop){
    if(s.total===2&&s.wave===1){
      s.queue=[];s.prep=true;
      return;
    }
    if(s.total===4&&s.wave===1&&s.reinforced){
      s.queue=[troop(0,'pack',402,114,4,4,64,28),troop(0,'shield',466,198,3,4,92,27),
        troop(2,'raid',440,218,2,4,110,33),troop(3,'flag',471,124,1,1,175,22)];
      s.discovery={title:'第 2 波 · 营地反扑',detail:'顶住这波即可进化',grade:2,at:s.clock};
    }
    if(s.assault==='军团洪潮'&&s.wave<=2){
      s.queue.push(troop(4,'pack',550,125,4,5,32,23));
    }
    if(s.assault==='宝藏争夺'&&s.wave===3){
      s.queue.push({kind:'incident',at:9,x:463,y:116,speed:45,stop:322,escape:3.7,hp:120+s.level*14,incident:true});
      s.incident={kind:0,wave:3};
    }
  }
  const buildings=[
    [2,'工坊','blast',p=>'工料 '+p.scrap+' · 攻击 +'+Math.min(8,Math.floor(p.scrap/ArmyCampaign.scrapCost))+'% · 每 4 件自动强化'],
    [4,'仓库','wave',p=>'常驻部件 '+p.gear.length+'/'+ArmyCampaign.gear.length+' · 重复部件自动化为工料'],
    [6,'兵营','rally',()=>'指挥破阵可收编降兵 · 齐射或敌兵近城时自动出战'],
    [8,'魔法塔','frost',p=>'已发现 '+p.pairs.length+' 种组合 · 战中集齐条件自动生效'],
    [10,'宝库','coin',p=>'传奇收藏 '+p.legends.length+'/'+Object.keys(ArmyTreasury.legends).length+' · 截获宝藏可收集'],
    [15,'龙巢','chevron',()=>'龙翼要塞 · 战斗中自动喷吐龙焰'],
    [20,'王宫','royal-chief',p=>'精英远征 '+p.records.elite.filter(Boolean).length+'/20 · 无尽围城最高 '+p.records.best+' 波']
  ];
  const development=[
    [2,6,12,'木制工棚','铁匠铺','皇家工坊'],
    [4,9,14,'储物棚','物资仓库','皇家仓库'],
    [6,10,15,'营帐','军营','骑士学院'],
    [8,12,17,'法师塔','元素塔','水晶圣塔'],
    [10,14,19,'宝库','黄金宝库','皇家宝库'],
    [15,17,20,'龙蛋','幼龙','成年巨龙'],
    [0,9,20,'木寨','城堡','皇家宫殿']
  ];
  function site(i,n){
    const stages=development[i],rank=n>=stages[2]?3:n>=stages[1]?2:n>=stages[0]?1:0;
    return {rank,name:rank?stages[rank+2]:buildings[i][1],next:rank<3?stages[rank]:0};
  }
  const medals={
    comeback:['绝境领主','城防曾降至 5 点以内仍获胜',s=>s.lowest<=5],
    timing:['神机妙算','一局获得 3 种指挥奖励',s=>s.feats.length>=3],
    hunter:['宝藏猎人','同局截获宝藏并完成事件',s=>s.treasure&&s.incidentsWon>0],
    dragon:['巨龙统帅','带着幼龙或龙魂获胜',s=>s.pet||s.surge===4||s.legend==='soul'],
    army:['万军之敌','单局击溃 60 名敌人',s=>s.routed>=60],
    flag:['夺旗大师','夺旗 3 次且敌军未召骑',s=>s.banners>=3&&!s.calls],
    siege:['战车克星','单局拆下 7 件部件',s=>s.broken>=7],
    perfect:['完美守城','城防全程未受损',s=>s.lowest===30],
    guard:['边境守卫','守住任意一关',()=>true]
  };
  function settle(profile,s){
    const earned=Object.keys(medals).filter(k=>medals[k][2](s));
    s.newMedals=earned.filter(k=>!profile.medals.includes(k));
    profile.medals.push(...s.newMedals);
    s.honor=s.newMedals[0]??earned[0];
  }
  function feat(s,key,grow){
    if(s.scene!=='campaign'||s.feats.includes(key))return;
    s.feats.push(key);
    grow(s,5);s.charge=Math.min(100,s.charge+10);
    s.feat={title:key,at:s.clock};s.sound='win';
  }
  function progress(s){
    const i=s.rank-1,base=Army.levels[i]+s.extraRanks*90;
    const cap=Army.levels[i+1]??base+90;
    const next=s.rank===6&&s.bonus&&ArmyEvolution.doctrine(s)?'皇家觉醒':
      Army.rankTitle({rank:s.rank+1,fort:s.fort,scene:s.scene,bonus:s.bonus,form:s.form});
    return {fraction:Math.min(1,(s.xp-base)/(cap-base)),left:Math.ceil(cap-s.xp),
      next:s.rank===7?'随机祝福':next};
  }
  return {buildings,site,assaults,rhythm,arrange,number,medals,settle,feat,progress};
})();
