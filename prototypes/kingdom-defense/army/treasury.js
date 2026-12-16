'use strict';

// The encounter has a separate random stream. Chasing it never rerolls
// opponents or ordinary loot, including after a checkpoint restart.
const ArmyTreasury=(()=>{
  const grades=[['普通','#fff6bd'],['稀有','#97e6ff'],['史诗','#edb6ff'],['传奇','#ffdf58']];
  const legends={
    curse:['亡者印记','标记击败后扩散'],
    eye:['雷神之眼','每次连锁多跳两次'],
    heart:['冰龙之心','每隔十秒冻结敌群'],
    decree:['皇家征召令','齐射召唤皇家卫队'],
    soul:['龙王之魂','每波巨龙横扫']
  };
  const events=[
    ['黄金运输车','经验 +18 · 工料 +2','storm','eye'],
    ['宝藏宝箱车','随机城防部件','rocket','curse'],
    ['王国叛将','骑士反击 · 士气 +30','guard','decree'],
    ['魔法祭司','随机元素祝福','horn','heart'],
    ['龙蛋运输车','召唤幼龙','flame','soul']
  ];
  const guarantee=8;
  function draw(seed,level,profile){
    let state=(seed^Math.imul(level,0x9e3779b9))>>>0;
    const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    const wave=level<=2||rand()<.58?1:2;
    const due=level>1&&profile?.pity>=guarantee-1;
    const missing=events.flatMap((e,i)=>profile?.legends.includes(e[3])?[]:[i]);
    const kind=level===1?0:due&&missing.length?missing[Math.floor(rand()*missing.length)]:Math.floor(rand()*events.length);
    const grade=level===1?1:due||rand()<.09?3:kind===1||kind===4||rand()<.31?2:1;
    const choices=ArmyCampaign.gear.flatMap((g,i)=>g[2]<=level?[i]:[]);
    return {kind,grade,wave,due,gear:choices[Math.floor(rand()*choices.length)],
      gift:kind===3?['storm','horn','mark'][Math.floor(rand()*3)]:events[kind][2]};
  }
  function courier(event,level){
    const contested=level>=4;
    const early=event.wave===1;
    // Arrive alongside the first siege engine or the banner. Past the
    // tutorial the player only has time for one early focus order.
    const at=contested?(early?4.6:3.15):(early?8:10.5);
    return {at,kind:'courier',x:459,y:early?229:98,speed:early?45:69,stop:early?351:294,
      escape:contested?(level>=11?2.2:3.5):5,hp:(early?78:160)+level*(contested?23:9)};
  }
  function collect(s){
    const event=s.event;
    s.treasure=true;
    const gift=event.gift;
    s.finds.push(gift);
    if(gift==='storm')s.lightning+=10;
    if(gift==='mark')s.marks+=12;
    if(gift==='horn'||gift==='rocket')s.bag.push(gift);
    if(gift==='guard'){
      s.guard=Math.max(s.clock,s.guard)+4;
      s.charge=Math.min(100,s.charge+30);
    }
    if(gift==='flame')s.dragonAt=s.clock;
    if(event.grade===2)s.charge=Math.min(100,s.charge+25);
    if(event.grade===3){
      s.legend=events[event.kind][3];
      if(s.legend==='curse')s.marks+=20;
      if(s.legend==='heart')s.freezeAt=s.clock;
      if(s.legend==='soul')s.dragonAt=s.clock;
    }
    const item=event.kind===1?ArmyCampaign.gear[event.gear][0]:event.kind===3?Army.loot[gift]:events[event.kind][1];
    return event.grade===3?legends[s.legend]:[item,event.grade===2?'附加士气 +25':events[event.kind][0]+'已截获'];
  }
  function bank(profile,s){
    profile.pairs=[...new Set([...profile.pairs,...s.pairs])];
    if(!s.treasure)return;
    if(s.level>1)profile.pity=s.legend?0:Math.min(guarantee-1,profile.pity+1);
    if(s.event.kind===0){profile.scrap+=2;s.prizes.push('工料 +2');}
    if(s.event.kind===1)s.prizes.push(ArmyCampaign.grant(profile,s.event.gear));
    if(s.legend&&!profile.legends.includes(s.legend)){
      profile.legends.push(s.legend);
      s.prizes.push(legends[s.legend][0]);
    }
  }
  const pairs={
    shards:['极寒爆裂','冰霜＋扩散','击败冰冻敌人飞出碎冰'],
    chain:['雷电印记','雷电＋印记','闪电传递爆裂印记'],
    embers:['烈焰之地','龙焰＋扩散','落点留下燃烧区域'],
    split:['群星追击','追踪＋破甲','命中后分裂追击'],
    recoil:['铁壁反击','巨盾＋投石架','护盾破碎时震退敌军'],
    knights:['皇家骑士团','骑号＋战旗','觉醒时召唤骑士团']
  };
  function discover(s){
    if(s.scene!=='campaign')return;
    const got=k=>s.finds.includes(k);
    const possible={
      shards:(s.style==='frost'||got('horn'))&&s.bonus==='blast',
      chain:(s.style==='storm'||got('storm'))&&(got('mark')||s.form==='fire'),
      embers:(s.form==='fire'||got('flame'))&&s.bonus==='blast',
      split:(got('rocket')||s.installed.core)&&s.bonus==='pierce',
      recoil:s.installed.shield&&s.installed.cannon,
      knights:s.installed.raid&&s.installed.flag
    };
    for(const id of Object.keys(pairs)){
      if(!possible[id]||s.pairs.includes(id))continue;
      s.pairs.push(id);
      const [title,,detail]=pairs[id];
      s.notices.push({title:'组合觉醒 · '+title,detail,grade:2});
    }
  }
  const surges=[
    ['双生之心','双侧副塔协防'],['时光沙漏','周期加速装填'],['王国分身','幻影城堡协防'],
    ['元素融合','冰霜与雷电共鸣'],['龙族契约','幼龙巡游助战']
  ];
  return {guarantee,surges,grades,legends,events,draw,courier,collect,bank,pairs,discover};
})();
