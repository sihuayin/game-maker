'use strict';

const ArmyRecruits=(()=>{
  const types={
    foot:['步兵','拦住前锋'],shield:['盾卫','精锐后首击骑兵可结盾'],knight:['骑兵','突击敌阵'],
    healer:['牧师','恢复友军'],smith:['工匠','加快成长'],guard:['皇家卫队','守卫城门']
  };
  const titles=['新兵','精锐','皇家','统领'];
  const thresholds=[1,3,6,9];
  const grade=n=>n>=9?3:n>=6?2:n>=3?1:0;
  const fighter=a=>a.type!=='healer'&&a.type!=='smith';
  const firstSortie=s=>s.scene==='campaign'&&!s.challenge&&s.level===7&&s.counterattacks===0;
  function init(s,cleared,p){
    s.barracks=cleared>=6&&s.scene==='campaign';
    s.joined=0;s.reserve=[];s.allies=[];s.camp=[];s.assists=0;
    s.service={...p?.service};s.deployed={};s.contacts={};
    s.promotions=[];s.counterattacks=0;s.shieldBlocks=0;s.lastPush=0;s.pushWins=0;
    s.pushBest=0;s.pushContacts={};
  }
  function muster(s){
    s.recruitsThisWave=0;s.nextAlly=s.clock;s.pushUntil=0;
    for(const a of s.allies)rest(s,a);
    s.allies=[];
    for(const a of s.camp)a.ready=s.clock+.3;
  }
  function rest(s,a){
    if(a.hp>0&&!a.ghost&&!a.royal)s.camp.push({type:a.type,hp:a.hp,shieldUsed:a.shieldUsed,ready:s.clock+4});
    // Keep the most experienced survivors, up to one relief squad.
    if(s.camp.length>4){
      s.camp.sort((a,b)=>grade(s.service[b.type])-grade(s.service[a.type])||b.hp-a.hp);
      s.camp.pop();
    }
  }
  function enlist(s,c,men){
    if(!s.barracks||!s.orders||s.reserve.length>=4||s.recruitsThisWave>=3)return;
    const roll=ArmyEvolution.roll(s.birth,300+c.id);
    const commandedPursuit=s.core==='horn'&&c.pursued;
    if(!c.abandoned&&!commandedPursuit&&s.joined&&roll%100>=48)return;
    const officer=s.units.find(e=>e.hp>0&&e.role&&Math.hypot(c.x-e.x,c.y-e.y)<95);
    const type=c.abandoned?'knight':c.wall?'shield':officer?.role==='smith'?'smith':
      officer?.role==='healer'?'healer':['foot','healer','knight','smith','guard'][roll%5];
    const count=Math.min(s.core==='horn'?3:1,men.length,4-s.reserve.length,3-s.recruitsThisWave);
    const recruit=firstSortie(s)&&!s.joined&&!fighter({type})?'foot':type;
    for(let i=0;i<count;i++)register(s,recruit,s.fugitives.find(f=>f.id===men[i].id));
  }
  function register(s,type,fugitive){
    if(fugitive)fugitive.joined=type;
    s.joined++;s.recruitsThisWave++;
    s.reserve.push({type,ready:s.clock+1.1});
    const n=s.service[type]||0;
    s.service[type]=Math.min(9,n+1);
    if(grade(n+1)>grade(n)){
      s.promotions.push(titles[grade(n+1)]+' · '+(type==='guard'?'卫队':types[type][0]));
      s.promotion={type,at:s.clock,title:s.promotions.at(-1)};
      if(type==='shield'&&grade(n+1)===1)s.shieldPromoted=true;
      for(const a of s.allies)if(a.type===type){a.hp++;a.max++;}
    }
    s.enlistment={type,at:s.clock};
  }
  function surrender(s,cart){
    if(!s.barracks||s.reserve.length>=4||s.recruitsThisWave>=3)return false;
    const deserter={id:cart.id,x:cart.x-18,y:cart.y+13,at:s.clock};
    s.fugitives.push(deserter);
    register(s,'foot',deserter);
    return true;
  }
  function counterThreshold(s){
    const friends=s.allies.length+s.reserve.length+s.camp.length;
    return (s.core==='horn'||ArmyEvolution.doctrine(s)==='conquest')&&friends>=2?1:2;
  }
  function musterRetinue(s){
    if(!s.barracks||s.reserve.length>=4)return;
    for(const type of ['shield','knight']){
      if(s.reserve.length>=4)break;
      s.reserve.push({type,ready:s.clock+.4});
    }
  }
  function royalReinforcements(s,types){
    const slots=4-s.reserve.filter(a=>a.royal).length;
    s.reserve.unshift(...types.slice(0,slots).map(type=>({type,royal:true,ready:s.clock})));
  }
  function ready(s){
    return s.barracks&&s.breaks-s.lastPush>=counterThreshold(s)&&
      s.allies.length+s.reserve.length+s.camp.length>0;
  }
  function push(s,fx){
    if(!ready(s))return;
    s.openingSortie=firstSortie(s);
    s.lastPush=s.breaks;s.pushUntil=s.clock+5;s.counterattacks++;s.nextAlly=s.clock;
    for(const a of s.camp)a.ready=s.clock;
    if(s.openingSortie||s.core==='horn'||ArmyEvolution.doctrine(s)==='conquest'||Army.socketTier(s,'horn')===3){
      for(const a of s.reserve)a.ready=s.clock;
    }
    for(const a of s.allies)a.until=s.pushUntil;
    s.pushSquad=Math.min(4,s.allies.length+s.reserve.length+s.camp.length);
    s.pushBreaks=0;
    s.pushContacts={};
    s.pushContact=false;
    fx(s,'advance',Army.home,1.2);
  }
  function dispatch(s,fx,grow){
    if(s.allies.length>=4||s.clock<s.nextAlly)return;
    const fresh=s.reserve[0]?.ready<=s.clock;
    const pool=fresh?s.reserve:s.camp;
    const index=pool.findIndex(a=>a.ready<=s.clock);
    if(index<0)return;
    const counter=s.pushUntil>s.clock;
    const forward=counter&&(s.openingSortie||s.finalPush&&!s.challenge||ArmyEvolution.doctrine(s)==='conquest');
    const near=s.units.some(u=>!u.cart&&!u.visitor&&u.hp>0&&u.x<245);
    if(!near&&!counter&&!(s.rally>s.clock)&&!(s.invasion&&s.time>=17&&s.time<22))return;
    const [{type,hp,ghost,shieldUsed,royal}]=pool.splice(index,1);
    const y=[119,187,154,217][s.assists%4],rank=grade(s.service[type]);
    const max=(type==='shield'?5:3)+rank+(royal?2:0);
    const a={type,at:s.clock,x:forward?183:145,y,homeY:y,until:counter?s.pushUntil:s.clock+3.6,next:s.clock+.3,
      hp:hp??max,max,ghost,shieldUsed,royal,seek:0};
    s.allies.push(a);s.assists++;s.nextAlly=s.clock+(counter ? .13 : .45);
    if(fighter(a))s.deployed[type]=(s.deployed[type]||0)+1;
    if(fresh&&!ghost){
      if(type==='healer')s.lives=Math.min(30,s.lives+2);
      else if(type==='smith')grow(s,5+rank);
      else if(type==='shield')s.ward=Math.min(14,s.ward+2);
    }
    if(!counter)fx(s,'escort',a,.8,{title:ghost?'幽灵援军':types[type][0]+'出城'});
  }
  function eligible(e){
    return e.hp>0&&!e.cart&&!e.visitor&&!e.flag&&!e.role&&e.x<413;
  }
  function nearest(s,a){
    let best,score=Infinity;
    const defendFlanks=s.finalPush&&s.pushUntil>s.clock;
    const focus=s.pushUntil>s.clock&&!defendFlanks?Army.selected(s):null;
    for(const e of s.units){
      if(!eligible(e)||e.leave>s.clock)continue;
      const intercept=s.pushUntil>s.clock&&e.holdTroop ? 68 : 0;
      const coordinated=focus&&e.group===focus.group?32:0;
      const wing=defendFlanks&&e.chargeWing;
      const sameSide=(a.homeY<Army.home.y)===(e.originY<Army.home.y);
      const wingPriority=wing?(s.challenge?100:sameSide?125:65):0;
      const d=Math.abs(e.y-a.y)+Math.abs(e.x-a.x)+e.x*.5-(e.charging?45:0)-wingPriority-intercept-coordinated;
      if(d<score){score=d;best=e;}
    }
    return best;
  }
  function advance(s,fx,grow,hit){
    if(!s.barracks)return;
    dispatch(s,fx,grow);
    const pushing=s.pushUntil>s.clock;
    for(let i=s.allies.length-1;i>=0;i--){
      const a=s.allies[i],rank=grade(s.service[a.type]);
      if(s.clock>=a.until||a.hp<=0){rest(s,a);s.allies.splice(i,1);continue;}
      if(!fighter(a)){
        a.x=Math.min(183,a.x+2);
        if(a.type==='healer'&&s.clock>=a.next){
          a.next=s.clock+1.2;
          const friend=s.allies.find(b=>fighter(b)&&b.hp>0&&b.hp<b.max);
          if(friend){
            friend.hp=Math.min(friend.max,friend.hp+1+Math.floor(rank/2));
            fx(s,'aid',a,.48,{to:{x:friend.x,y:friend.y},color:'#96ffbe'});
          }
        }
        continue;
      }
      if(s.clock>=a.seek){
        a.seek=s.clock+.12;
        a.target=nearest(s,a)?.id;
      }
      const e=a.target&&s.units.find(u=>u.id===a.target&&eligible(u));
      const horse=a.type==='knight',shield=a.type==='shield';
      const dx=(e?Math.min(370,e.x-20):pushing?335:255)-a.x;
      const dy=(e?e.y+(i%2?8:-8):a.homeY)-a.y;
      const k=Math.min(1,(horse?4.8:3.1)*(pushing?1.4:1)/Math.max(1,Math.hypot(dx,dy)));
      a.x+=dx*k;a.y+=dy*k;
      if(!e||s.clock<a.next||!Army.canHit(e)||Math.hypot(e.x-a.x,e.y-a.y)>44)continue;
      if(!a.engaged){
        s.contacts[a.type]=(s.contacts[a.type]||0)+1;a.engaged=true;
      }
      if(pushing)s.pushContacts[e.group]=true;
      if(pushing&&!s.pushContact&&!s.finalPush){
        s.pushContact=true;
        const cohort=s.cohorts[e.group];
        if(cohort&&!cohort.broken&&!e.holdTroop)cohort.shock+=ArmyEvolution.doctrine(s)==='conquest'?38:22;
        fx(s,'rout',e,.8,{title:'反攻接敌 · 阵型动摇'});
      }
      a.next=s.clock+(pushing ? .36 : .62);
      a.hp--;a.strike=s.clock;
      e.stun=Math.max(e.stun||0,s.clock+(shield ? .46 : .13));
      if(shield&&rank&&e.flank&&!a.shieldUsed){
        a.shieldUsed=true;a.braceAt=s.clock;a.hp++;
        e.charging=false;e.x+=18;e.stun=Math.max(e.stun,s.clock+1.4);
        if(e.flagRider){
          e.chargeStopped=true;e.rushAt=0;
          if(!e.heavyCavalry)s.pairedShieldBlocks=(s.pairedShieldBlocks||0)+1;
        }
        s.shieldBlocks++;
        fx(s,'brace',a,.75);
      }
      if(pushing&&s.finalPush&&e.chargeWing&&!e.checked){
        e.checked=true;e.charging=false;e.x+=14;
        if(!s.challenge)e.chargeStopped=true;
        e.stun=Math.max(e.stun,s.clock+(s.challenge ? .62 : 1));
        s.wingIntercepts=(s.wingIntercepts||0)+1;
        s.interceptedWings=(s.interceptedWings||0)|(e.originY<Army.home.y?1:2);
        const conquest=ArmyEvolution.doctrine(s)==='conquest';
        if(conquest&&s.wingIntercepts===1){
          s.ward=Math.min(14,s.ward+8);
          s.rockets+=3;
        }
        fx(s,'hit',e,.55,{title:conquest&&s.wingIntercepts===1?'精锐截骑 · 城炮追击':'友军截击'});
      }
      if(pushing&&e.holdTroop&&!e.braced){
        let caught=0;
        for(const foe of s.units){
          if(!foe.holdTroop||foe.hp<=0||!Army.canHit(foe)||Math.hypot(e.x-foe.x,e.y-foe.y)>72)continue;
          if(!foe.braced)caught++;
          foe.braced=s.clock+1.9;
          foe.stun=Math.max(foe.stun||0,foe.braced);
        }
        s.holdIntercepts=(s.holdIntercepts||0)+caught;
        fx(s,'hit',e,.65,{title:'友军截步 · 城炮扫射'});
      }
      const charge=pushing?(s.ascended==='conquest'?1.72:1.6):1;
      hit(s,e,((horse?23:a.type==='guard'?18:12)+rank*3)*charge*(a.royal?1.45:1));
      fx(s,'hit',e,.18);
    }
  }
  return {init,types,enlist,surrender,advance,ready,push,firstSortie,muster,musterRetinue,royalReinforcements,grade,titles,thresholds,counterThreshold};
})();
