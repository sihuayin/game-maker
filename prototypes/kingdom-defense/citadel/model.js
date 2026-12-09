'use strict';

// Deterministic battle model. All projectiles, slows and death explosions change
// actual combat state; presentation does not invent hits or cleared enemies.
const CitadelModel = (() => {
  const copy = v => JSON.parse(JSON.stringify(v));
  const live = ['approach','wave','recovery'];
  const stats = () => ({kills:0,leaks:0,castleHits:0,shots:0,parts:0,machines:0,vehicleLeaks:0,guardKills:0,slowed:0,marked:0,explosions:0,blastDamage:0,turns:0,damage:0});
  function create(index, profile, runId, seed=1) {
    const level=CitadelConfig.levels[index];
    if (!level) throw new Error('关卡不存在');
    return {version:2,level:index,runId,seed:seed>>>0,home:{...level.home},lanes:[...level.lanes],
      phase:'workshop',wave:0,lives:30,maxLives:30,clock:0,waveClock:0,transition:0,
      loadout:loadout(profile),priority:'auto',focus:'hull',angle:-Math.PI,aim:-Math.PI,cooldown:0,guardCooldown:0,
      enemies:[],machines:[],bullets:[],queue:[],effects:[],blasts:[],shotMarks:[],events:[],
      nextId:1,stats:stats(),pending:null,settlements:[],lastReward:0};
  }
  function loadout(p) {return {attack:p.attack,speed:p.speed,weapon:p.weapon,core:p.core,item:p.item};}
  function log(s,kind,data={}) {s.events.push({at:+s.clock.toFixed(2),kind,...data});if(s.events.length>200)s.events.shift();}
  function fx(s,kind,x,y,extra={}) {s.effects.push({kind,x,y,life:.5,remaining:.5,...extra});}
  function position(s,lane,d) {const r=CitadelConfig.route(s.home,lane),t=Math.min(1,d/r.length);return{x:r.start.x+(r.end.x-r.start.x)*t,y:r.start.y+(r.end.y-r.start.y)*t};}
  function spawn(s,q) {
    const r=CitadelConfig.route(s.home,q.lane),id='e'+s.nextId++;
    s.enemies.push({id,lane:q.lane,d:q.d??0,hp:q.hp,maxHp:q.hp,speed:q.heavy?25:34,heavy:!!q.heavy,radius:q.heavy?17:12,
      slow:0,mark:0,dead:false,...position(s,q.lane,q.d??0),length:r.length});
  }
  function makeMachine(s,q) {
    const r=CitadelConfig.route(s.home,q.lane),theta=Math.atan2(s.home.y-r.start.y,s.home.x-r.start.x);
    const type=q.type??(q.fire?'siege':q.horn?'supply':'ram'),spec=CitadelConfig.vehicles[type];
    const d=q.d??0,at=position(s,q.lane,d),id='m'+s.nextId++;
    const m={id,type,name:spec.name,lane:q.lane,...at,d,length:r.length,theta,speed:spec.speed,impact:spec.impact,stop:spec.stop,slow:0,mark:0,leaked:false,
      hp:q.hp,maxHp:q.hp,dead:false,fire:q.fire??0,fireIn:q.fire??0,spawn:q.spawn??4.4,spawnIn:2,parts:[]};
    function part(kind,name,a,b,w,h,hp) {m.parts.push({id:id+'-'+kind,kind,name,a,b,x:at.x+Math.cos(theta)*a-Math.sin(theta)*b,y:at.y+Math.sin(theta)*a+Math.cos(theta)*b,angle:theta,w,h,hp,maxHp:hp,dead:false});}
    part('hull','车架',0,0,62,54,q.hp);
    if(q.shield)part('shield','木盾',48,0,12,102,q.shield);
    if(q.horn)part('horn','号角',-8,66,32,32,q.horn);
    if(q.fire)part('cannon','投石架',-10,-66,38,38,Math.round(q.hp*.22));
    s.machines.push(m);log(s,'machine-arrived',{lane:q.lane,id});
    return m;
  }
  function begin(s,p) {
    if(s.phase!=='workshop'||s.wave>=3)return false;
    s.loadout=loadout(p);s.wave++;s.waveClock=0;s.transition=1.7;s.phase='approach';
    s.enemies=[];s.machines=[];s.bullets=[];s.blasts=[];s.effects=[];s.shotMarks=[];s.cooldown=0;s.pending=null;
    const spec=CitadelConfig.levels[s.level].waves[s.wave-1];
    const order=[...spec.lanes];
    if(s.level===3 && (s.seed&1))order.reverse();
    s.queue=Array.from({length:spec.count},(_,i)=>({at:Math.floor(i/order.length)*spec.gap,
      lane:order[i%order.length],hp:spec.hp*(i%9===8?2.2:1),heavy:i%9===8}));
    s.queue.push(...spec.vehicles.map(v=>({kind:'vehicle',...copy(v)})));
    if(s.level===0&&s.wave===1)for(const q of s.queue){const r=CitadelConfig.route(s.home,q.lane);q.d=Math.max(0,r.length-CitadelConfig.attackRange-(q.kind==='vehicle'?110:90));}
    s.queue.sort((a,b)=>a.at-b.at);
    log(s,'wave-start',{wave:s.wave,loadout:copy(s.loadout)});return true;
  }
  function activeParts(s) {return s.machines.filter(m=>!m.dead).flatMap(m=>m.parts.filter(p=>!p.dead).map(p=>({p,m})));}
  function withinRange(s,t) {return Math.hypot(t.x-s.home.x,t.y-s.home.y)<=CitadelConfig.attackRange+1e-7;}
  function selectLane(s,id) {if(!['workshop',...live].includes(s.phase)||!['auto',...s.lanes].includes(id))return false;
    if(s.priority!==id){s.priority=id;s.stats.turns++;log(s,'lane-selected',{lane:id});}return true;}
  function focus(s,id) {if(!['hull','horn','cannon'].includes(id))return false;s.focus=id;return true;}
  function threatLane(s) {
    const present=lane=>s.enemies.some(e=>!e.dead&&e.lane===lane&&withinRange(s,e))||activeParts(s).some(({p,m})=>m.lane===lane&&withinRange(s,p));
    if(s.priority!=='auto'&&present(s.priority))return s.priority;
    const urgent=[...s.enemies.filter(e=>!e.dead&&withinRange(s,e)),...s.machines.filter(m=>!m.dead&&m.parts.some(p=>!p.dead&&withinRange(s,p)))].sort((a,b)=>(a.length-a.d)-(b.length-b.d))[0];
    return urgent?.lane??(s.priority!=='auto'?s.priority:s.lanes[0]);
  }
  function targets(s) {
    const lane=threatLane(s),infantry=s.enemies.filter(e=>!e.dead&&e.lane===lane&&withinRange(s,e)).sort((a,b)=>(a.length-a.d)-(b.length-b.d));
    const parts=s.machines.filter(m=>!m.dead&&m.lane===lane).sort((a,b)=>b.d-a.d).flatMap(m=>m.parts.filter(p=>!p.dead&&withinRange(s,p)));
    const chosen=parts.find(p=>p.kind===s.focus)??parts.find(p=>p.kind==='hull')??parts[0];
    // Immediate infantry pressure can interrupt the chosen structural priority.
    if(infantry[0]&&infantry[0].length-infantry[0].d<160)return [infantry[0],...infantry.slice(1),...parts];
    return chosen?[chosen,...parts.filter(p=>p!==chosen),...infantry]:infantry;
  }
  function projectile(s,angle,power,extra={}) {
    const b={id:s.nextId++,shot:s.nextId,x:s.home.x,y:s.home.y,ox:s.home.x,oy:s.home.y,dx:Math.cos(angle),dy:Math.sin(angle),
      speed:500,power,left:1,max:1,hits:[],kind:'main',phase:'out',travel:0,range:CitadelConfig.attackRange,dead:false,...extra};
    s.bullets.push(b);return b;
  }
  function fire(s) {
    const list=targets(s);if(!list.length)return false;
    const t=list[0],desired=Math.atan2(t.y-s.home.y,t.x-s.home.x);s.aim=desired;
    if(Math.abs(delta(s.angle,desired))>.14)return false;
    const p=s.loadout,evolved=CitadelConfig.evolved(p),power=CitadelConfig.power(p.attack);
    s.stats.shots++;const shot=s.nextId++;
    const count=p.weapon==='fan'?(evolved?5:3):p.weapon==='pierce'&&evolved?2:1;
    for(let i=0;i<count;i++) {
      const target=p.weapon==='fan'?list[i%list.length]:t;
      const a=Math.atan2(target.y-s.home.y,target.x-s.home.x),capacity=p.weapon==='pierce'?(evolved?6:4):1;
      const rail=evolved&&p.weapon==='pierce'?(i*2-1)*7:0,x=s.home.x-Math.sin(a)*rail,y=s.home.y+Math.cos(a)*rail;
      projectile(s,a,power*(p.weapon==='fan'?.67:p.weapon==='pierce'?1.08:1.2),{x,y,ox:x,oy:y,shot,left:capacity,max:capacity,return:p.core==='return',split:p.core==='split'});
    }
    return true;
  }
  function delta(a,b) {return Math.atan2(Math.sin(b-a),Math.cos(b-a));}
  function damage(s,t,power,source={kind:'main'}) {
    if(t.dead)return;
    const actual=Math.min(t.hp,power);t.hp-=actual;s.stats.damage+=actual;
    if(source.kind==='blast')s.stats.blastDamage+=actual;
    const infantry=!t.kind,machine=infantry?null:s.machines.find(m=>m.parts.some(p=>p.id===t.id)),unit=machine??t;
    if(source.kind==='main') {
      if(s.loadout.item==='frost') {unit.slow=2;s.stats.slowed++;fx(s,'frost',unit.x,unit.y);}
      if(s.loadout.item==='bomb'&&!s.shotMarks.includes(source.shot)) {
        s.shotMarks.push(source.shot);if(s.shotMarks.length>120)s.shotMarks.shift();
        unit.mark=6;s.stats.marked++;fx(s,'mark',unit.x,unit.y);
      }
    }
    if(t.kind==='hull')machine.hp=t.hp;
    fx(s,'hit',t.x,t.y,{life:.15,remaining:.15});
    if(t.hp>1e-6)return;
    t.hp=0;t.dead=true;
    if(infantry) {
      s.stats.kills++;if(source.kind==='guard')s.stats.guardKills++;
      fx(s,'death',t.x,t.y);
      if(t.mark>0) {s.blasts.push({x:t.x,y:t.y,at:s.clock+.10,power:55+CitadelConfig.power(s.loadout.attack)*.55});log(s,'marked-death',{id:t.id});}
    } else {
      s.stats.parts++;fx(s,'break',t.x,t.y,{life:.85,remaining:.85,name:t.name});log(s,'part-destroyed',{kind:t.kind});
      const m=machine;
      if(t.kind==='hull') {m.dead=true;m.hp=0;s.stats.machines++;fx(s,'machine-break',m.x,m.y,{life:1.2,remaining:1.2});
        if(m.mark>0){s.blasts.push({x:m.x,y:m.y,at:s.clock+.10,power:55+CitadelConfig.power(s.loadout.attack)*.55});log(s,'marked-vehicle-destroyed',{id:m.id});}}
      else if(t.kind==='cannon')m.fire=0;
    }
  }
  function segment(ax,ay,bx,by,t) {
    if(t.kind) {
      const c=Math.cos(-t.angle),s=Math.sin(-t.angle),x=(ax-t.x)*c-(ay-t.y)*s,y=(ax-t.x)*s+(ay-t.y)*c;
      const dx=(bx-ax)*c-(by-ay)*s,dy=(bx-ax)*s+(by-ay)*c;let lo=0,hi=1;
      for(const [o,d,min,max]of [[x,dx,-t.w/2-2,t.w/2+2],[y,dy,-t.h/2-2,t.h/2+2]]) {
        if(Math.abs(d)<1e-9){if(o<min||o>max)return null;continue;}
        let a=(min-o)/d,b=(max-o)/d;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return null;
      }return lo;
    }
    const dx=bx-ax,dy=by-ay,fx=ax-t.x,fy=ay-t.y,r=t.radius+3,a=dx*dx+dy*dy,c=fx*fx+fy*fy-r*r;
    if(c<=0)return 0;if(a<1e-12)return null;const b=2*(fx*dx+fy*dy),d=b*b-4*a*c;if(d<0)return null;
    const hit=(-b-Math.sqrt(d))/(2*a);return hit>=0&&hit<=1?hit:null;
  }
  function all(s) {return [...activeParts(s).map(x=>x.p),...s.enemies.filter(e=>!e.dead)];}
  function advanceBullets(s,dt) {
    for(const b of [...s.bullets]) {
      if(b.dead)continue;
      if(!withinRange(s,b)){b.dead=true;continue;}
      if(b.target) {const t=all(s).find(t=>t.id===b.target);if(t){const a=Math.atan2(t.y-b.y,t.x-b.x);b.dx=Math.cos(a);b.dy=Math.sin(a);}}
      if(b.phase==='back') {const d=Math.hypot(b.ox-b.x,b.oy-b.y);if(d<b.speed*dt+3){b.dead=true;continue;}b.dx=(b.ox-b.x)/d;b.dy=(b.oy-b.y)/d;}
      let nx=b.x+b.dx*b.speed*dt,ny=b.y+b.dy*b.speed*dt,edge=false;
      if(!withinRange(s,{x:nx,y:ny})) {
        const ax=b.x-s.home.x,ay=b.y-s.home.y,dx=nx-b.x,dy=ny-b.y,A=dx*dx+dy*dy,B=2*(ax*dx+ay*dy),D=B*B-4*A*(ax*ax+ay*ay-CitadelConfig.attackRange**2);
        const ratio=Math.max(0,Math.min(1,(-B+Math.sqrt(Math.max(0,D)))/(2*A)));nx=b.x+dx*ratio;ny=b.y+dy*ratio;edge=true;
      }
      const hits=all(s).filter(t=>withinRange(s,t)&&!b.hits.includes(t.id)).map(t=>({t,hit:segment(b.x,b.y,nx,ny,t)})).filter(x=>x.hit!==null).sort((a,b)=>a.hit-b.hit);
      for(const {t,hit} of hits) {
        if(t.dead||b.left<=0)continue;
        const x=b.x+(nx-b.x)*hit,y=b.y+(ny-b.y)*hit;b.hits.push(t.id);b.left--;
        damage(s,t,b.power,b);
        if(b.split&&!b.didSplit) {
          b.didSplit=true;
          const others=all(s).filter(o=>o.id!==t.id&&withinRange(s,o)&&Math.hypot(o.x-x,o.y-y)<160).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).slice(0,2);
          for(const other of others)projectile(s,Math.atan2(other.y-y,other.x-x),b.power*.42,{x,y,ox:x,oy:y,kind:'fragment',shot:b.shot,target:other.id,hits:[t.id],range:230,speed:390});
        }
        if(b.left===0){b.x=x;b.y=y;break;}
      }
      if(b.left>0){b.x=nx;b.y=ny;}b.travel+=b.speed*dt;
      if(b.left<=0||edge||b.travel>b.range||b.x<0||b.x>1040||b.y<0||b.y>600) {
        if(b.return&&b.phase==='out'){b.phase='back';b.power*=.75;b.left=b.max;b.hits=[];b.travel=0;}else b.dead=true;
      }
    }
    s.bullets=s.bullets.filter(b=>!b.dead);
  }
  function advance(s,dt) {
    if(!live.includes(s.phase)||!Number.isFinite(dt)||dt<=0||dt>.1)return;
    if(s.phase==='approach'||s.phase==='recovery') {s.transition=Math.max(0,s.transition-dt);if(s.transition===0)s.phase=s.phase==='approach'?'wave':s.wave===3?'won':'workshop';return;}
    s.clock+=dt;s.waveClock+=dt;
    s.effects=s.effects.filter(e=>(e.remaining-=dt)>0);
    while(s.queue[0]&&s.queue[0].at<=s.waveClock) {const q=s.queue.shift();q.kind==='vehicle'?makeMachine(s,q):spawn(s,q);}
    for(const m of s.machines.filter(m=>!m.dead)) {
      m.slow=Math.max(0,m.slow-dt);m.mark=Math.max(0,m.mark-dt);
      const stop=m.stop||70;m.d=Math.min(m.length-stop,m.d+m.speed*(m.slow>0?.6:1)*dt);
      Object.assign(m,position(s,m.lane,m.d));
      for(const p of m.parts){p.x=m.x+Math.cos(m.theta)*p.a-Math.sin(m.theta)*p.b;p.y=m.y+Math.sin(m.theta)*p.a+Math.cos(m.theta)*p.b;}
      if(!m.stop&&m.length-m.d<=70+1e-7){m.dead=true;m.leaked=true;s.lives-=m.impact;s.stats.vehicleLeaks++;s.stats.leaks++;fx(s,'leak',s.home.x,s.home.y);log(s,'vehicle-impact',{id:m.id,damage:m.impact});continue;}
      const horn=m.parts.find(p=>p.kind==='horn');
      if(horn&&!horn.dead&&(m.spawnIn-=dt)<=0) {m.spawnIn=m.spawn;spawn(s,{lane:m.lane,d:Math.max(0,m.d-35),hp:CitadelConfig.levels[s.level].waves[s.wave-1].hp});fx(s,'summon',horn.x,horn.y);}
      if(m.fire&&m.length-m.d<=m.stop+1e-7&&(m.fireIn-=dt)<=0) {m.fireIn=m.fire;s.lives-=2;s.stats.castleHits++;fx(s,'bombard',s.home.x,s.home.y);}
    }
    for(const e of s.enemies.filter(e=>!e.dead)) {
      e.slow=Math.max(0,e.slow-dt);e.mark=Math.max(0,e.mark-dt);
      e.d+=e.speed*(e.slow>0?.6:1)*dt;Object.assign(e,position(s,e.lane,e.d));
      if(e.length-e.d<=46){e.dead=true;s.lives-=e.heavy?3:1;s.stats.leaks++;fx(s,'leak',s.home.x,s.home.y);}
    }
    if(s.lives<=0){s.lives=0;s.phase='lost';log(s,'lost');return;}
    const list=targets(s);if(list.length)s.aim=Math.atan2(list[0].y-s.home.y,list[0].x-s.home.x);
    s.angle+=Math.sign(delta(s.angle,s.aim))*Math.min(Math.abs(delta(s.angle,s.aim)),dt*5.2);
    s.cooldown-=dt;if(s.cooldown<=0&&fire(s))s.cooldown=CitadelConfig.interval(s.loadout.speed);
    s.guardCooldown-=dt;
    if(s.guardCooldown<=0) {
      const near=s.enemies.filter(e=>!e.dead&&e.length-e.d<135).sort((a,b)=>(a.length-a.d)-(b.length-b.d)).slice(0,2);
      if(near.length){for(const t of near){damage(s,t,16,{kind:'guard'});fx(s,'guard',t.x,t.y);}s.guardCooldown=.8;}
    }
    advanceBullets(s,dt);
    const due=s.blasts.filter(b=>b.at<=s.clock);s.blasts=s.blasts.filter(b=>b.at>s.clock);
    for(const blast of due) {
      s.stats.explosions++;fx(s,'explosion',blast.x,blast.y,{life:.75,remaining:.75,radius:92});
      for(const t of all(s).filter(t=>Math.hypot(t.x-blast.x,t.y-blast.y)<=92))damage(s,t,blast.power,{kind:'blast'});
    }
    s.enemies=s.enemies.filter(e=>!e.dead);
    if(!s.queue.length&&!s.enemies.length&&!s.machines.some(m=>!m.dead)&&!s.blasts.length) {
      s.pending={id:`${s.runId}:${s.wave}`,wave:s.wave,materials:55+s.stats.machines*5};
      s.phase='recovery';s.transition=1.4;log(s,'wave-won',{wave:s.wave});
    }
  }
  function valid(s) {
    if(s?.version===1){try{return valid(migrate(s));}catch{return false;}}
    if(!s||s.version!==2||!Number.isInteger(s.level)||!CitadelConfig.levels[s.level]||typeof s.runId!=='string'||s.runId.length>100||!['workshop','approach','wave','recovery','won','lost'].includes(s.phase))return false;
    if(!Number.isInteger(s.wave)||s.wave<0||s.wave>3||!Number.isInteger(s.lives)||s.lives<0||s.lives>30||s.maxLives!==30)return false;
    const level=CitadelConfig.levels[s.level];
    if(JSON.stringify(s.home)!==JSON.stringify(level.home)||JSON.stringify(s.lanes)!==JSON.stringify(level.lanes)||!['auto',...s.lanes].includes(s.priority)||!['hull','horn','cannon'].includes(s.focus))return false;
    if(!validLoadout(s.loadout))return false;
    const finite=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e8;
    for(const k of ['clock','waveClock','transition','angle','aim','cooldown','guardCooldown','nextId','lastReward'])if(!finite(s[k]))return false;
    if(!Number.isInteger(s.seed)||s.seed<0||s.seed>4294967295)return false;
    for(const k of Object.keys(stats()))if(!finite(s.stats?.[k])||s.stats[k]<0)return false;
    for(const k of ['enemies','machines','bullets','queue','effects','blasts','shotMarks','events','settlements'])if(!Array.isArray(s[k])||s[k].length>2000)return false;
    for(const e of s.enemies)if(!e||!finite(e.x)||!finite(e.y)||!finite(e.hp)||!finite(e.maxHp)||!finite(e.d)||!finite(e.length)||!finite(e.speed)||!finite(e.radius)||!finite(e.slow)||!finite(e.mark)||!s.lanes.includes(e.lane)||typeof e.id!=='string'||typeof e.dead!=='boolean')return false;
    for(const m of s.machines)if(!m||!finite(m.x)||!finite(m.y)||!finite(m.hp)||!finite(m.maxHp)||!finite(m.fire)||!finite(m.fireIn)||!finite(m.spawn)||!finite(m.spawnIn)||!finite(m.theta)||typeof m.id!=='string'||typeof m.dead!=='boolean'||!s.lanes.includes(m.lane)||!Array.isArray(m.parts)||!m.parts.some(p=>p?.kind==='hull')||m.parts.some(p=>!p||!['hull','shield','horn','cannon'].includes(p.kind)||!finite(p.x)||!finite(p.y)||!finite(p.hp)||!finite(p.maxHp)||!finite(p.angle)||!finite(p.w)||!finite(p.h)||typeof p.dead!=='boolean'||typeof p.id!=='string'))return false;
    for(const m of s.machines)if(!CitadelConfig.vehicles[m.type]||!finite(m.d)||!finite(m.length)||!finite(m.speed)||!finite(m.stop)||!finite(m.impact)||!finite(m.slow)||!finite(m.mark)||typeof m.leaked!=='boolean'||m.parts.some(p=>!finite(p.a)||!finite(p.b)))return false;
    for(const b of s.bullets)if(!b||!finite(b.x)||!finite(b.y)||!finite(b.ox)||!finite(b.oy)||!finite(b.power)||!finite(b.speed)||!finite(b.dx)||!finite(b.dy)||!finite(b.left)||!finite(b.max)||!finite(b.range)||!finite(b.travel)||!Array.isArray(b.hits)||!['out','back'].includes(b.phase))return false;
    for(const q of s.queue)if(!q||!finite(q.at)||!s.lanes.includes(q.lane)||!finite(q.hp)||(q.kind&&q.kind!=='vehicle')||q.d!==undefined&&(!finite(q.d)||q.d<0)||q.fire!==undefined&&(!finite(q.fire)||q.fire<0)||q.spawn!==undefined&&(!finite(q.spawn)||q.spawn<=0)||q.kind==='vehicle'&&(!CitadelConfig.vehicles[q.type]||!finite(q.shield)||!finite(q.horn)))return false;
    for(const f of s.effects)if(!f||!finite(f.x)||!finite(f.y)||!finite(f.life)||!finite(f.remaining)||f.life<=0)return false;
    for(const b of s.blasts)if(!b||!finite(b.x)||!finite(b.y)||!finite(b.at)||!finite(b.power))return false;
    if(s.settlements.some(id=>typeof id!=='string'||!id.startsWith(s.runId+':')))return false;
    if(s.pending&&(!Number.isInteger(s.pending.wave)||s.pending.wave<1||s.pending.wave>3||s.pending.id!==`${s.runId}:${s.pending.wave}`||!Number.isInteger(s.pending.materials)||s.pending.materials<0||s.pending.materials>1000))return false;
    return true;
  }
  function validLoadout(p) {return !!p&&Number.isInteger(p.attack)&&p.attack>=0&&p.attack<=6&&Number.isInteger(p.speed)&&p.speed>=0&&p.speed<=6&&!!CitadelConfig.weapons[p.weapon]&&!!CitadelConfig.cores[p.core]&&!!CitadelConfig.items[p.item];}
  function migrate(value) {
    const s=copy(value);if(s.version!==1)return s;s.version=2;s.stats.vehicleLeaks=0;
    for(const m of s.machines){const type=m.parts.some(p=>p.kind==='cannon')?'siege':m.parts.some(p=>p.kind==='horn')?'supply':'ram',spec=CitadelConfig.vehicles[type];
      Object.assign(m,{type,name:spec.name,d:CitadelConfig.route(s.home,m.lane).length-Math.hypot(m.x-s.home.x,m.y-s.home.y),length:CitadelConfig.route(s.home,m.lane).length,
        speed:spec.speed,impact:spec.impact,stop:spec.stop,slow:0,mark:0,leaked:false});
      for(const p of m.parts){const dx=p.x-m.x,dy=p.y-m.y;p.a=dx*Math.cos(m.theta)+dy*Math.sin(m.theta);p.b=-dx*Math.sin(m.theta)+dy*Math.cos(m.theta);}
      m.hp=m.parts.find(p=>p.kind==='hull').hp;
    }
    for(const q of s.queue)if(q.kind==='machine'){q.kind='vehicle';q.type=q.fire?'siege':q.horn?'supply':'ram';}
    s.bullets=s.bullets.filter(b=>withinRange(s,b));return s;
  }
  function restore(value) {const s=migrate(value);if(!valid(s))throw new Error('战斗存档不完整，原记录已保留');return s;}
  return {create,begin,advance,selectLane,focus,targets,threatLane,activeParts,withinRange,position,damage,segment,spawn,makeMachine,valid,validLoadout,restore,loadout,live};
})();
