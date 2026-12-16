'use strict';

// Formation strength belongs to one cohort, so losing a distant banner
// never empties the whole screen. All state is serializable at wave start.
const ArmyLegion=(()=>{
  function prepare(s){
    s.cohorts={};
    s.fugitives=[];
    if(s.scene!=='campaign')return;
    for(const q of s.queue){
      if(!['pack','shield'].includes(q.kind)||q.x<520||q.cols*q.rows<9)continue;
      const travel=(q.x-428)/q.speed;
      q.muster=Math.min(3.3,travel*.54);
      // Spend the last stretch of the approach forming up on screen.
      q.at+=Math.max(0,travel-q.muster+(s.wave===1?1.5:1));
      q.x=428;
    }
    s.queue.sort((a,b)=>a.at-b.at);
  }
  function enlist(s,q,group){
    if(s.scene!=='campaign'||!['shield','pack','foot'].includes(q.kind)||q.rows*q.cols<9)return;
    s.cohorts[group]={id:group,size:q.rows*q.cols,losses:0,shock:0,lastCharge:q.lastCharge,
      vanguard:q.vanguard,x:q.x,y:q.y,release:s.clock+(q.muster||0),wall:q.kind==='shield'};
  }
  function post(u,c,q,row,col){
    if(!q.muster)return;
    u.station=u.x;
    u.x+=46+col*7+row*4;
    u.from=u.x;
    u.rallyY=u.y+(row%2?1:-1)*13;
    u.y=u.rallyY;
    u.join=c.release-q.muster;
    u.leave=c.release;
    u.originX=u.station;
  }
  function assemble(s,u){
    if(!(s.clock<u.leave))return false;
    const k=Math.min(1,(s.clock-u.join)/(u.leave-u.join)*1.65);
    u.x=u.from+(u.station-u.from)*k;
    u.y=u.rallyY+(u.originY-u.rallyY)*k;
    return true;
  }
  function shock(s,e,kind){
    for(const c of Object.values(s.cohorts)){
      if(c.broken||c.release>s.clock)continue;
      if(kind==='shield'&&e.group===c.id)c.shock+=42;
      else if(Math.hypot(c.x-e.x,c.y-e.y)<(kind==='flag'?165:119))
        c.shock+=kind==='flag'?31:kind==='chain'?19:kind==='leader'?35:18;
    }
  }
  function loss(s,e){
    const c=s.cohorts[e.group];
    if(!c)return;
    c.losses++;
    c.x=e.x;c.y=e.y;
    if(s.combo&&s.combo%10===0)c.shock+=12;
  }
  function resolve(s,fx,grow){
    if(s.scene!=='campaign')return;
    const commander=s.units.some(u=>u.hp>0&&u.chief);
    const conquest=ArmyEvolution.doctrine(s)==='conquest';
    for(const c of Object.values(s.cohorts)){
      if(c.broken||s.clock<c.release)continue;
      const men=s.units.filter(u=>u.group===c.id&&u.hp>0);
      if(!men.length){delete s.cohorts[c.id];continue;}
      c.x=men[0].x;c.y=men[0].y;
      const pushed=(conquest||s.openingSortie)&&s.pushUntil>s.clock&&s.pushContacts[c.id];
      const resolve=100+(c.commanded?17:0)+(commander?12:0)+(men.some(u=>u.inspired)?18:0)
        -Math.min(53,c.shock)-90*c.losses/c.size-(pushed?18:0);
      if(resolve<33&&c.shock>=18&&!c.shaken){
        c.shaken=true;
        for(const u of men){u.shaken=s.clock+1.25;u.stun=s.clock+.32;}
        fx(s,'panic',c,.7);
      }
      const shielded=men.some(u=>u.shield);
      const surrendered=pushed&&!s.pushBreaks&&!shielded&&c.losses>=c.size*.5;
      if(!c.abandoned&&!surrendered&&(resolve>0||c.losses<c.size*.52||shielded))continue;
      c.broken=true;
      for(const u of men){
        if(s.target===u.id)s.target=0;
        u.hp=0;
        s.fugitives.push({id:u.id,x:u.x,y:u.y,at:s.clock});
      }
      ArmyRecruits.enlist(s,c,men);
      if(s.core==='ghost'&&s.barracks&&s.orders&&s.reserve.length<4)
        s.reserve.push({type:'foot',ghost:true,ready:s.clock+.3});
      s.routed+=men.length;
      s.breaks++;
      if(s.pushUntil>s.clock&&s.pushContacts[c.id]){
        s.pushBreaks++;s.pushWins++;
        s.pushBest=Math.max(s.pushBest,s.pushBreaks);
        if(s.pushBreaks===1){
          const morale=conquest?18:10;
          s.charge=Math.min(100,s.charge+morale);
          if(conquest)s.ward=Math.min(14,s.ward+6);
          fx(s,'rout',c,.9,{title:'出城破阵 · 士气 +'+morale+(conquest?' · 盾 +6':'')});
        }
      }
      s.streak=s.clock-s.lastBreak<=5?s.streak+1:1;
      s.lastBreak=s.clock;
      s.bestStreak=Math.max(s.bestStreak,s.streak);
      if(s.streak===3&&s.orders)ArmyRealm.feat(s,'指挥大师',grow);
      shock(s,c,'chain');
      // Retreat is not a kill. Return missed XP plus a small group bonus.
      grow(s,men.length+2);
      s.charge=Math.min(100,s.charge+men.length*2+(s.mods.includes('charge')?10:0)+(s.streak>=2?12:0));
      fx(s,'rout',c,1.15,{title:s.streak>=2?'王国欢呼 · '+s.streak+' 连溃':'溃退 '+men.length+' 人 · 经验 +'+(men.length+2),source:'chain'});
      s.sound='build';
    }
    s.fugitives=s.fugitives.filter(f=>s.clock-f.at<1.35);
  }
  return {prepare,enlist,assemble,post,loss,shock,resolve};
})();
