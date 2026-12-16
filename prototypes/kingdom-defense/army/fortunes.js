'use strict';

const ArmyFortunes=(()=>{
  const sets=[
    ['皇家骑士','开局士气 +10','gear',[2,4,6]],
    ['巨龙遗产','首次觉醒幼龙助战','legends',['heart','soul','decree']],
    ['雷神遗迹','选雷霆时雷弧 +6','relics',[0,1,2]],
    ['冰雪王国','寒冰城堡冰晶环','pairs',['shards','split','recoil']],
    ['黄金王朝','金车事件概率提升','collection',['guard','flame','rocket','shield','horn']],
    ['远古机械','破甲进化追加追踪','gear',[8,9,10,11]]
  ];
  function owned(p,i){
    const [,,key,ids]=sets[i];
    return ids.filter(id=>p[key].includes(id)).length;
  }
  function complete(p){return sets.flatMap((a,i)=>owned(p,i)===a[3].length?[i]:[]);}
  function award(p,s){
    const gained=complete(p).filter(i=>!s.sets.includes(i));
    if(gained.length)s.unlocked=gained.map(i=>sets[i][0]).join('、');
  }
  const events=[
    ['黄金车队','截获获得工料 +2','coin'],
    ['被围骑士','击破围兵获得援军','rally'],
    ['远古遗迹','抢占后霜冻全军','frost'],
    ['叛乱军旗','击倒使附近军团混乱','wave'],
    ['军械辎重','截获可立刻安装两件标明的部件','blast']
  ];
  const cargo={
    forge:['皇家军械车','补强本流派部件 · 获得王印','blast'],
    relic:['传奇辎重车','传奇碎片或工料 · 获得王印','royal-chief'],
    rescue:['俘虏运输车','救出精锐盾卫和骑兵 · 获得王印','rally'],
    egg:['龙蛋辎重车','孵化巨龙或加快成长 · 获得王印','fire']
  };
  const miracles=[
    ['黄金宝箱','立即连升两级',8],
    ['王国援军','骑士出城反击',10],
    ['时间沙漏','敌军冻结 4 秒',8],
    ['巨龙之蛋','幼龙巡游助战',5],
    ['远古王冠','雷、冰、火共鸣 8 秒',3],
    ['神秘工匠','立即进化至王城',2]
  ];
  function init(s,profile){
    s.sets=profile?complete(profile):[];
    if(s.sets.includes(0))s.charge=Math.min(100,s.charge+10);
    if(s.level<3)return;
    const roll=ArmyEvolution.roll;
    const kind=roll(s.birth,51+s.level)%4;
    s.incident={kind:s.sets.includes(4)&&roll(s.birth,62)%5===0?0:kind,wave:1+(s.event.wave===1?1:0)};
    if(s.challenge&&s.incident.kind===0)s.incident.kind=1;
    if(!s.challenge&&s.level>=9&&s.incident.kind!==0&&roll(s.birth,91+s.level)%100<25){
      const mounts=['shield','cannon','raid','horn'];
      s.incident.kind=4;
      s.incident.mount=mounts[roll(s.birth,112+s.level)%mounts.length];
    }
    let chance=roll(s.birth,501+s.level)%100;
    s.miracle=miracles.findIndex(m=>(chance-=m[2])<0);
  }
  function plan(s){
    if(s.wave===3&&s.level>=11&&s.level!==17&&ArmyEvolution.canSpecialize(s)&&
      ArmyEvolution.roll(s.birth,2201+s.level)%100<24){
      const list=Object.keys(cargo);
      const kind=list[ArmyEvolution.roll(s.birth,2301+s.level)%list.length];
      const route=ArmyEvolution.doctrines[ArmyEvolution.doctrine(s)];
      const mount=route.parts.find(id=>Army.socketTier(s,id)<3)??route.parts[0];
      const v=s.cargoCores;
      const core=v?.needed.includes(v.target)?v.target:v?.needed[0];
      s.queue.push({kind:'courier',royalCargo:kind,at:10.5,x:451,y:101,speed:51,
        stop:326,escape:2.9,hp:139+s.level*16,royalMount:kind==='forge'?mount:undefined,royalCore:kind==='relic'?core:undefined});
    }
    if(s.incident?.wave!==s.wave||s.challenge?.cycle>0)return;
    const kind=s.incident.kind;
    // Never compete with the legendary courier in the same wave.
    s.queue.push({kind:'incident',at:13,x:469,y:s.wave===1?224:101,speed:34,
      stop:329,escape:5,hp:100+s.level*14,incident:true});
  }
  function musterAssault(s){
    s.lastStandAlert=0;
    if(s.wave!==3||s.level<9||s.level%5===0||s.level===17||!ArmyEvolution.canSpecialize(s)||
      s.queue.some(q=>q.royalCargo)||ArmyEvolution.roll(s.birth,3210+s.level)%100>=22)return;
    const force=s.queue.find(q=>q.kind==='pack'&&q.at>=6&&!q.lastCharge);
    if(!force)return;
    Object.assign(force,{at:8,x:417,y:158,rows:5,cols:5,hp:Math.round(force.hp*1.16),muster:2.3,lastStand:true});
    s.lastStandAlert=5;
  }
  function cargoDetail(e){
    if(e.royalMount)return Army.mounts[e.royalMount][0]+' ×2 · 获得王印';
    if(e.royalCargo==='relic')return (e.royalCore?ArmyCores.list[e.royalCore][0]+'碎片':'工料 +2')+' · 获得王印';
    return cargo[e.royalCargo][1];
  }
  function collectCargo(s,e,fx,recover){
    const kind=e.royalCargo;
    s.cargoWon=kind;
    s.royalSeal=1;
    s.incidentsWon=(s.incidentsWon||0)+1;
    if(kind==='forge'){
      recover(s,e,e.royalMount);
      recover(s,e,e.royalMount);
    }else if(kind==='relic'){
      s.cargoCore=e.royalCore;
    }else if(kind==='rescue'){
      ArmyRecruits.royalReinforcements(s,['shield','knight']);
      s.guard=Math.max(s.guard,s.clock)+2.4;
      s.charge=Math.min(100,s.charge+25);
    }
    s.discovery={title:cargo[kind][0]+'已截获',detail:cargoDetail(e),grade:3,at:s.clock};
    fx(s,'rout',e,1,{title:'皇家缴获 · 王印入城'});
    s.sound='win';
  }
  function collect(s,e,fx,recover){
    const k=s.incident.kind;
    if(s.incident.won)return;
    s.incident.won=true;
    s.incidentsWon=(s.incidentsWon||0)+1;
    if(k===0)s.goldCarts=(s.goldCarts||0)+1;
    if(k===1)s.guard=Math.max(s.guard,s.clock)+5;
    if(k===2)s.ice=Math.max(s.ice,s.clock+3.5);
    if(k===3){
      for(const u of s.units)if(!u.cart&&!u.visitor&&Math.hypot(u.x-e.x,u.y-e.y)<168){
        u.stun=s.clock+2.8;u.shaken=s.clock+4;
      }
      ArmyLegion.shock(s,e,'flag');
    }
    if(k===4){
      recover(s,e,s.incident.mount);
      recover(s,e,s.incident.mount);
    }
    const detail=k===0?'通关后工料 +2':k===4?Army.mounts[s.incident.mount][0]+' ×2 飞向城堡':events[k][1];
    s.notices.unshift({title:events[k][0]+' · 成功',detail,grade:2});
    fx(s,'rout',e,1,{title:['黄金入库','骑士获救','冰封战场','敌军混乱','军械缴获'][k]});
    s.sound='win';
  }
  // One optional high roll per run, earned on the first player-directed dismantle.
  function bonus(s,grow,fx){
    if(!(s.miracle>=0)||s.blessed||s.wave===1)return;
    const k=s.miracle;
    s.blessed=true;
    if(k===0||k===5){
      const rank=ArmyEvolution.rank(s),target=k===0?rank+2:Math.max(7,rank+1);
      grow(s,(target<=7?Army.levels[target-1]:Army.levels[6]+(target-7)*90)-s.xp);
    }
    if(k===1)s.guard=Math.max(s.guard,s.clock)+6;
    if(k===2)s.ice=Math.max(s.ice,s.clock+4);
    if(k===3){s.pet=true;s.petAt=s.clock;}
    if(k===4){s.crowned=s.clock+8;s.flame=Math.max(s.flame,s.crowned);}
    const [title,detail]=miracles[k];
    s.notices.unshift({title:'奇遇 · '+title,detail,grade:3});
    fx(s,'awaken',Army.home,1.2,{title});
  }
  return {sets,owned,complete,award,events,cargo,cargoDetail,miracles,init,plan,musterAssault,collect,collectCargo,bonus};
})();
