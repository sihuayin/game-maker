'use strict';

// A single player-selected heirloom per expedition. Rolls use a separate
// stream so changing the collection target never changes a formation.
const ArmyCores=(()=>{
  const list={
    ghost:['亡灵王冠','破阵后召回一名幽灵步兵','royal-chief',15],
    egg:['巨龙之卵','每歼敌 30 人成长，成年后喷火','blast',15],
    horn:['征服号角','两名友军在场或待命时少破一阵','rally',10],
    thunder:['雷神之锤','连续集火 6 次落雷拆件','wave',10],
    snow:['冰雪之心','冰冻敌兵倒下时冻住邻兵','frost',5],
    gold:['黄金王冠','截获宝藏时提升一档品质','coin',5],
    sand:['时间沙漏','城防首次低至 10 点时冻结 4 秒','timer',20],
    phoenix:['凤凰之羽','抵挡一次致命伤，恢复至 6 点','fire',20]
  };
  const ids=Object.keys(list),cost=4;
  const valid=id=>typeof id==='string'&&Object.hasOwn(list,id);
  function read(raw){
    const vault={target:'',equipped:'',pieces:{}};
    if(!raw)return vault;
    if(raw.manual===true)vault.manual=true;
    for(const key of ids){
      const n=raw.pieces?.[key];
      if(Number.isInteger(n)&&n>0)vault.pieces[key]=Math.min(cost,n);
    }
    if(valid(raw.target)&&vault.pieces[raw.target]!==cost)vault.target=raw.target;
    if(valid(raw.equipped)&&vault.pieces[raw.equipped]===cost)vault.equipped=raw.equipped;
    return vault;
  }
  function select(p,id){
    if(!valid(id))return;
    const v=p.cores,key=v.pieces[id]===cost?'equipped':'target';
    if(key==='equipped')v.manual=true;
    v[key]=v[key]===id?'':id;
  }
  function prepare(s,p){
    if(s.scene!=='campaign'||!p?.cores)return;
    if(s.challenge){
      if(s.challenge.kind==='elite'&&ArmyChallenges.drills[s.level])s.core=p.cores.equipped;
      return;
    }
    const v=p.cores;
    s.core=v.equipped;
    s.wish=v.target;
    delete s.cache;
    if(s.level<5)return;
    const missing=ids.filter(id=>v.pieces[id]!==cost&&(!['horn','ghost'].includes(id)||s.barracks));
    s.cargoCores={target:v.target,needed:missing};
    const roll=ArmyEvolution.roll;
    if(missing.length&&roll(s.birth,800+s.level)%100<18){
      s.cache=missing[roll(s.birth,820+s.level)%missing.length];
    }
  }
  function grant(p,s,id,n){
    const v=p.cores;
    if(!id||v.pieces[id]===cost)return;
    const total=v.pieces[id]=Math.min(cost,(v.pieces[id]||0)+n);
    if(total===cost){
      s.prizes.push(list[id][0]+'成型');
      if(v.target===id)v.target='';
      if(!v.equipped&&!v.manual)v.equipped=id;
    }else s.prizes.push(list[id][0]+' '+total+'/'+cost);
  }
  function bank(p,s){
    if(s.level<5)return;
    const v=p.cores;
    if(s.cache&&s.treasure)grant(p,s,s.cache,cost);
    if(s.cargoWon==='relic'){
      if(s.cargoCore&&v.pieces[s.cargoCore]!==cost)grant(p,s,s.cargoCore,1);
      else{p.scrap+=2;s.prizes.push('工料 +2');}
    }
    const pool=ids.filter(id=>v.pieces[id]!==cost&&(!['horn','ghost'].includes(id)||s.barracks||s.level>=6||s.wish===id));
    const boss=pool.filter(id=>list[id][3]===s.level);
    const goal=s.wish&&pool.includes(s.wish)?s.wish:boss[0]||pool[0];
    if(!goal)return;
    const chief=s.level===list[goal][3];
    if(chief&&s.completed)grant(p,s,goal,cost);
    else if(s.chief||s.treasure||s.completed)grant(p,s,goal,chief?2:1);
  }
  function danger(s,fx){
    if(s.spent)return;
    if(s.core==='sand'&&s.lives>0&&s.lives<=10){
      s.ice=Math.max(s.ice,s.clock+4);s.spent=true;
    }else if(s.core==='phoenix'&&!s.lives){
      s.lives=6;s.spent=true;
    }else return;
    fx(s,'awaken',Army.home,1.2,{title:list[s.core][0]});
  }
  function death(s,e,fx){
    if(s.core==='egg'&&s.kills>0&&s.kills<=90&&s.kills%30===0){
      s.drake=s.kills/30;
      if(s.drake===3){s.pet=true;s.petAt=s.clock;}
      fx(s,'awaken',Army.home,1.2,{title:['','幼龙破壳','龙翼展开','巨龙助战'][s.drake]});
    }
    if(s.core==='snow'&&!e.cart&&!(s.frostPulse>s.clock)&&(s.ice>s.clock||e.chill>s.clock)){
      s.frostPulse=s.clock+1.5;
      for(const u of s.units)if(!u.cart&&!u.visitor&&Army.canHit(u)&&Math.hypot(e.x-u.x,e.y-u.y)<75)
        u.stun=Math.max(u.stun||0,s.clock+.78);
      fx(s,'frost',e,.4);
    }
  }
  return {list,ids,cost,read,select,prepare,bank,grant,danger,death};
})();
