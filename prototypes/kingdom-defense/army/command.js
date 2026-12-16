'use strict';

// Specialists have a bounded number of pulses and cannot restore broken parts.
const ArmyCommand=(()=>{
  const roles={
    healer:['牧师','周期治疗周围步兵','#a0f4bb','＋'],
    smith:['工兵','修复受损的战车部件','#ffcd77','工'],
    leader:['将领','击败可瓦解直属军团','#ff936b','将']
  };
  function deploy(s,troop){
    s.invasion=false;s.darkPhase=s.level===20&&s.wave===3?1:0;
    if(s.scene!=='campaign'||s.wave===1)return;
    const w=s.wave,n=s.level;
    const pairedAssault=n===7&&w===2&&!s.challenge;
    const role=pairedAssault?null:
      n===6?'healer':n===7?'smith':n===8?'leader':
      n>8?({siege:'smith',swarm:'healer',flank:'leader',banner:'healer'})[s.tactics[w]]:null;
    if(role){
      const x=w===2?476:493,y=w===2?138:183;
      const tactic=s.tactics[w];
      const cart=s.queue.find(q=>q.prepared||q.mass);
      // The second specialist travels behind the unit it supports.
      if(n>=12&&cart){
        const arrival=cart.at+(cart.x-380)/(w===3?28:21);
        s.queue.push({...troop(Math.max(0,arrival-3.3),role,445,cart.y+48,1,1,95+n*6,21),role,escortRole:true});
      }
      if(n>=12&&tactic==='flank'){
        const raid=s.queue.find(q=>q.elite&&q.kind==='raid');
        if(raid){
          const flank=troop(raid.at+1.8,'raid',458,328-raid.y,1,4,95+n*5,43);
          s.queue.push(flank);
        }
      }
      s.queue.push({...troop(w===2?1:3,role,x,y,1,1,105+n*9,20),role});
    }
    if(n===18&&w===3&&!s.challenge&&s.tactics[w]==='swarm'){
      const rear=s.queue.find(q=>q.lastCharge);
      s.queue.push({...troop(rear.at+6,'leader',486,103,1,1,254,22),role:'leader',furyChief:true});
    }
    if(w!==3||n%5!==0)return;
    // Three cohorts cross the outer ring together just before the chief.
    s.invasion=true;
    for(let i=0;i<3;i++){
      const group=troop(15+i*.25,'pack',428,102+i*58,3,n>=15?4:3,13+n,23);
      s.queue.push({...group,muster:2.4,vanguard:true});
    }
    s.queue.push({...troop(16,'leader',438,153,1,1,130+n*8,21),role:'leader',vanguard:true});
  }
  function respond(s,e,fx){
    if(!e.paired||s.pairedFirst)return;
    s.pairedFirst=e.flag?'flag':'horn';
    const other=s.units.find(u=>u.paired&&u!==e&&u.hp>0);
    if(e.flag&&other&&!other.unloaded&&Army.moduleOf(other)){
      other.spawn=Math.min(other.spawn,1.25);
      fx(s,'rout',other,1.1,{title:'军旗已倒 · 兵舱抢先出兵'});
    }else if(!e.flag&&other&&!other.called){
      other.signal=Math.min(other.signal,1.25);
      fx(s,'rout',other,1.1,{title:'兵舱已毁 · 军旗提前召骑'});
    }
  }
  function update(s,u,fx){
    if(u.escortRole){
      const owner=s.units.find(e=>e.cart&&e.hp>0&&Army.moduleOf(e)&&(e.prepared||e.mass));
      if(owner)u.speed=u.x<owner.x-8?0:21;
      else u.speed=21;
    }
    if(u.role==='leader'){
      if(!u.company){
        const c=Object.values(s.cohorts).filter(c=>!c.broken&&!c.commanded&&
          (u.furyChief?c.lastCharge:!c.lastCharge&&(!u.vanguard||c.vanguard)))
          .sort((a,b)=>Math.abs(a.y-u.y)-Math.abs(b.y-u.y))[0];
        if(c){c.commanded=true;u.company=c.id;}
      }
      return;
    }
    if(!Army.canHit(u)||s.clock<u.pulse||u.uses>=4)return;
    u.pulse=s.clock+.5;
    const repair=u.role==='smith';
    let count=0;
    for(const e of s.units){
      if(e.hp<=0||e.visitor||e.role||e.flag||!!e.cart!==repair||Math.hypot(e.x-u.x,e.y-u.y)>127)continue;
      const target=repair?e.parts.find(p=>p.hp>0&&p.hp<p.max):e;
      if(!target||target.hp===target.max)continue;
      target.hp=Math.min(target.max,target.hp+(repair?Math.ceil(target.max*.15):Math.ceil(target.max*.35)));
      fx(s,'aid',u,.55,{to:{x:e.x,y:e.y},color:roles[u.role][2]});
      if(++count===(repair?1:5))break;
    }
    if(count){u.uses++;u.pulse=s.clock+2.15;}
  }
  function defeat(s,u,fx){
    const c=s.cohorts[u.company];
    if(u.furyChief&&c&&!c.broken){
      c.commanded=false;
      for(const e of s.units)if(e.group===c.id&&e.hp>0)e.furyUntil=s.clock+4;
      fx(s,'rout',u,1.1,{title:'将领倒下 · 残兵冲锋'});
      return;
    }
    if(c&&!c.broken){c.commanded=false;c.abandoned=true;c.shock+=60;}
    ArmyLegion.shock(s,u,'leader');
    fx(s,'rout',u,.95,{title:({healer:'治疗中断',smith:'维修中断',leader:'将领倒下 · 军心动摇'})[u.role]});
  }
  return {roles,deploy,update,defeat,respond};
})();
