'use strict';

// Pick from a separate stream so previewing an upgrade never rerolls the battle.
const ArmyEvolution=(()=>{
  function roll(seed,salt){
    let n=(seed^Math.imul(0x9e3779b9,salt))>>>0;
    n=Math.imul(n^(n>>>16),0x7feb352d);
    n=Math.imul(n^(n>>>15),0x846ca68b);
    return (n^(n>>>16))>>>0;
  }
  const traits={
    twin:['双弩','集火每 6 箭追加一箭','chevron'],
    focus:['重弩','集火前 1 秒增伤 20%','pierce'],
    frostbite:['霜花','集火步兵附带减速','frost'],
    burst:['火种','集火每 5 箭附带印记','blast'],
    meteor:['流星','觉醒时追加两次追击','royal-chief'],
    crack:['震荡','拆件时震晕周围步兵','wave'],
    charge:['战歌','击溃一队回复 10 士气','rally'],
    spark:['余烬','每 4 炮留下火焰','blast']
  };
  const bonuses=[['雷鸣','雷弧 +6'],['星陨','追踪 +2'],['冰封','冻结 1 秒'],['王旗','士气 +25']];
  const caps={storm:'雷神王城',royal:'机械王城',frost:'永冻王城',fire:'火龙王城'};
  const doctrines={
    steel:{name:'钢铁王国',parts:['shield','cannon'],hint:'齐射加护盾 · 重炮扩大反击',icon:'siege-chief',color:'#a8dbef'},
    thunder:{name:'雷霆王国',parts:['flag','core'],hint:'齐射蓄雷 · 连锁击穿敌阵',icon:'wave',color:'#cfbaff'},
    conquest:{name:'征服王国',parts:['horn','raid'],hint:'友军接敌 · 半数伤亡可破阵',icon:'rally',color:'#ffe08a'},
    dragon:{name:'巨龙王国',parts:['cannon','core'],hint:'歼敌养龙 · 巨龙喷火清群',icon:'blast',color:'#ffad73'}
  };
  const ascensions={
    steel:['不灭堡垒','重盾回补 · 炮台还击'],
    thunder:['雷神王座','雷链多跳两次 · 集火落雷拆件'],
    conquest:['帝国军团','精锐援军集结 · 反攻破阵补盾'],
    dragon:['远古龙城','巨龙振翼 · 龙焰席卷敌阵']
  };
  const records={
    steel:['护盾吸收',s=>s.absorbed||0],
    thunder:['雷链命中',s=>s.arcHits||0],
    conquest:['单次反攻破阵',s=>s.pushBest||0],
    dragon:['龙焰歼敌',s=>s.flameKills||0]
  };
  const canSpecialize=s=>s.scene==='campaign'&&!s.challenge&&s.level>=7;
  function specialization(style,bonus){
    if(style==='storm')return bonus==='blast'?'dragon':'thunder';
    return style==='frost'?(bonus==='blast'?'conquest':'steel'):null;
  }
  function doctrine(s){
    return canSpecialize(s)&&s.mods.length?specialization(s.style,s.bonus):null;
  }
  function ascensionReady(s){
    if(s.ascended||s.level<11||!s.bonus||s.rank<6)return false;
    if(!s.royalSeal&&(s.peakIntercepts.length<2||!s.preciseIntercept))return false;
    const id=doctrine(s);
    if(!id||id==='dragon'&&s.drake<3||id==='conquest'&&!s.pushWins)return false;
    const tiers=doctrines[id].parts.map(part=>Army.socketTier(s,part));
    return tiers.includes(3)&&tiers.every(tier=>tier+s.royalSeal>=2);
  }
  function peakHint(s,id){
    if(s.ascended)return '';
    if(s.rank<6)return 'Lv.6 开启巅峰进化';
    const tiers=doctrines[id].parts.map(part=>({name:Army.mounts[part][0],tier:Army.socketTier(s,part)}));
    const low=tiers.reduce((a,b)=>a.tier<b.tier?a:b);
    const high=tiers.find(part=>part!==low);
    if(high.tier<3)return high.name+'还差 '+(3-high.tier)+' 阶';
    if(low.tier+s.royalSeal<2)return low.name+'还差 '+(2-low.tier-s.royalSeal)+' 阶';
    if(id==='conquest'&&!s.pushWins)return '还需开门反攻破阵';
    if(id==='dragon'&&s.drake<3)return '还需孵化成年巨龙';
    if(s.royalSeal)return '王印已就绪';
    if(s.peakIntercepts.length<2)return '抢先拆件或夺旗 '+s.peakIntercepts.length+'/2';
    if(!s.preciseIntercept)return '倒计时最后 1.8 秒再完成一次拦截';
    return '巅峰就绪';
  }
  const ascending=(s,id)=>s.ascended===id&&s.ascendUntil>s.clock;
  function readRecords(raw,cleared){
    const entries={};
    for(const id of Object.keys(doctrines)){
      const entry=raw?.[id];
      if(!Number.isInteger(entry?.level)||entry.level<7||entry.level>cleared)continue;
      entries[id]={level:entry.level,peak:entry.peak===true,
        best:Number.isSafeInteger(entry.best)&&entry.best>0?entry.best:0};
    }
    return entries;
  }
  function settle(profile,s){
    const id=doctrine(s);
    if(!id||!s.bonus)return;
    const old=profile.doctrines[id];
    const best=records[id][1](s);
    const peak=s.ascended===id;
    profile.doctrines[id]={level:Math.max(old?.level||0,s.level),peak:peak||old?.peak===true,best:Math.max(old?.best||0,best)};
    if(peak&&!old?.peak)s.routeHighlight='首次完成 · '+ascensions[id][0];
    else if(s.cargoWon)s.routeHighlight=ArmyFortunes.cargo[s.cargoWon][0]+'已截获';
    else if(best>0&&best>(old?.best||0))s.routeHighlight=records[id][0]+' '+best+' · 新纪录';
  }
  function offer(s,w=s.wave){
    const bag=w===1?['twin','focus','frostbite','burst']:['meteor','crack','charge','spark'];
    const n=roll(s.birth,s.level*3+w)%4,other=(n+1+roll(s.birth,w+91)%3)%4;
    const pool=[bag[n],bag[other],...bag.filter((_,i)=>i!==n&&i!==other)];
    return s.refreshed===w&&!s.originalOffer?pool.slice(2):pool.slice(0,2);
  }
  function install(s,id){
    if(s.scene!=='campaign')return;
    const key=offer(s)[Number(id==='frost'||id==='pierce')];
    s.mods.push(key);
    s.notices.unshift({title:traits[key][0]+' · '+Army.forms[s.form][0],detail:traits[key][1],grade:2});
    s.upAt=s.clock;
  }
  function overflow(s){
    while(s.xp>=Army.levels[6]+90*(s.extraRanks+1)){
      const i=roll(s.birth,120+(++s.extraRanks))%4;
      if(i===0)s.lightning+=6;
      if(i===1)s.rockets+=2;
      if(i===2)s.ice=Math.max(s.ice,s.clock+1);
      if(i===3)s.charge=Math.min(100,s.charge+25);
      s.rankGift=bonuses[i].join(' · ');
      s.upAt=s.clock;s.sound='build';
    }
  }
  function rank(s){return s.rank+s.extraRanks;}
  function name(s){
    if(s.ascended)return ascensions[s.ascended][0];
    if(s.bonus&&doctrine(s))return doctrines[doctrine(s)].name;
    if(s.rank>=7&&s.bonus&&s.scene==='campaign')return caps[s.form];
    return s.form?Army.forms[s.form][0]:Army.rankTitle(s);
  }
  return {roll,traits,offer,install,overflow,rank,name,doctrines,canSpecialize,specialization,doctrine,ascensions,ascensionReady,peakHint,ascending,records,readRecords,settle};
})();
