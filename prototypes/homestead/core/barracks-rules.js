// Barracks are part of the shared rule state; presentation only consumes the state.
function buildBarracks(state, slot, spec) {
  if (!state || state.done || state.paused) return {ok:false,reason:'inactive'};
  if (!Number.isInteger(slot) || slot < 0 || slot >= state.l.slots.length) return {ok:false,reason:'invalid-slot'};
  if (state.towers.some(t => t.slot === slot) || state.barracks.some(b => b.slot === slot)) return {ok:false,reason:'occupied'};
  if (state.coins < spec.cost) return {ok:false,reason:'insufficient-coins',cost:spec.cost};
  const [x,y]=state.l.slots[slot];
  const barracks={slot,level:0,rally:{x,y},soldiers:[],pending:[],spec:{...spec}};
  for(let i=0;i<spec.count;i++) barracks.soldiers.push({index:i,x,y,hp:spec.hp,max:spec.hp,cool:0,target:null});
  state.coins-=spec.cost;
  state.barracks.push(barracks);
  const nearest=nearestBarracksRoad(state,{x,y});
  if(nearest && nearest.distance<=spec.rallyRange) barracks.rally=nearest.point;
  return {ok:true,barracks};
}

function nearestBarracksRoad(state,point) {
  let closest=null, distance=Infinity;
  for(const path of state.l.paths ? Object.values(state.l.paths) : [state.l.path]) for(let i=1;i<path.length;i++) {
    const [ax,ay]=path[i-1], [bx,by]=path[i], dx=bx-ax, dy=by-ay, len=dx*dx+dy*dy;
    if(!len) continue;
    const t=Math.max(0,Math.min(1,((point.x-ax)*dx+(point.y-ay)*dy)/len));
    const p={x:ax+t*dx,y:ay+t*dy}, d=Math.hypot(point.x-p.x,point.y-p.y);
    if(d<distance){distance=d;closest=p;}
  }
  return closest ? {point:closest,distance} : null;
}

function setBarracksRally(state,barracks,point,spec) {
  if (!state || state.done || state.paused || !state.barracks.includes(barracks)) return {ok:false,reason:'inactive'};
  const [x,y]=state.l.slots[barracks.slot];
  if (Math.hypot(point.x-x,point.y-y)>spec.rallyRange) return {ok:false,reason:'out-of-range'};
  const nearest=nearestBarracksRoad(state,point);
  if(!nearest || nearest.distance>20 || Math.hypot(nearest.point.x-x,nearest.point.y-y)>spec.rallyRange) return {ok:false,reason:'not-on-reachable-road'};
  const closest=nearest.point;
  const contact=state.levelConfig.goalContact, goal=contact?[contact.x,contact.y]:state.l.path.at(-1), safeDistance=(state.levelConfig.goalRallyExclusion ?? 0);
  if(safeDistance && Math.hypot(closest.x-goal[0],closest.y-goal[1])<safeDistance) return {ok:false,reason:'too-close-to-goal'};
  barracks.rally=closest;
  return {ok:true,point:closest};
}

function removeBarracks(state,barracks) {
  if(!state || state.done || state.paused || !state.barracks.includes(barracks)) return {ok:false,reason:'inactive'};
  for(const soldier of barracks.soldiers) if(soldier.target?.blockedBy===soldier) soldier.target.blockedBy=null;
  state.barracks=state.barracks.filter(b=>b!==barracks);
  return {ok:true};
}

function upgradeBarracks(state,barracks,next) {
  if(!state || state.done || state.paused || !state.barracks.includes(barracks)) return {ok:false,reason:'inactive'};
  if(!next) return {ok:false,reason:'max-level'};
  if(state.coins<next.upgradeCost) return {ok:false,reason:'insufficient-coins',cost:next.upgradeCost};
  state.coins-=next.upgradeCost;
  const fasterRespawn=next.respawnTime<barracks.spec.respawnTime;
  if(fasterRespawn)for(const recruit of barracks.pending) recruit.remaining*=next.respawnTime/barracks.spec.respawnTime;
  barracks.spec={...barracks.spec,...next};
  barracks.level++;
  for(const soldier of barracks.soldiers) soldier.max=barracks.spec.hp;
  return {ok:true,barracks};
}

function advanceBarracks(state,dt,positionOf,emit,groups=state.barracks) {
  for(const barracks of groups) {
    const spec=barracks.spec;
    for(let i=barracks.pending.length-1;i>=0;i--){
      barracks.pending[i].remaining-=dt;
      if(barracks.pending[i].remaining<=0){const [x,y]=state.l.slots[barracks.slot];barracks.soldiers.push({index:barracks.pending[i].index,x,y,hp:spec.hp,max:spec.hp,cool:0,target:null});barracks.pending.splice(i,1);}
    }
    for(const soldier of barracks.soldiers){
      let enemy=soldier.target;
      if(enemy && (enemy.remove || enemy.blockedBy!==soldier)){soldier.target=null;enemy=null;}
      soldier.cool=Math.max(0,soldier.cool-dt);
      if(!enemy){
        if(barracks.marchPath){
          soldier.distance=Math.max(0,soldier.distance-spec.speed*dt);
          const p=positionAlongPath(barracks.marchPath,soldier.distance),dx=p.x-soldier.x;
          soldier.moving=soldier.distance>0;
          soldier.x=p.x;soldier.y=p.y+(soldier.index-(spec.count-1)/2)*8;
          if(soldier.moving){soldier.walkTime=(soldier.walkTime||0)+dt;if(Math.abs(dx)>1)soldier.facing=dx<0?-1:1;}
        }else{
        const offset=(soldier.index-(spec.count-1)/2)*14;
        const dx=barracks.rally.x-soldier.x,dy=barracks.rally.y+offset-soldier.y,dist=Math.hypot(dx,dy),move=Math.min(dist,spec.speed*dt);
        soldier.moving=move>0;
        if(dist>0){soldier.x+=dx/dist*move;soldier.y+=dy/dist*move;soldier.walkTime=(soldier.walkTime||0)+dt;if(Math.abs(dx)>1) soldier.facing=dx<0?-1:1;}
        if(dist>spec.blockRange) continue;
        }
        enemy=state.enemies.filter(e=>!e.remove&&!e.blockedBy).map(e=>({e,p:positionOf(e)})).filter(v=>v.p && Math.hypot(v.p.x-soldier.x,v.p.y-soldier.y)<=spec.blockRange).sort((a,b)=>Math.hypot(a.p.x-soldier.x,a.p.y-soldier.y)-Math.hypot(b.p.x-soldier.x,b.p.y-soldier.y))[0]?.e;
        if(enemy){soldier.target=enemy;enemy.blockedBy=soldier;enemy.meleeCool=0;if(barracks.temporary)emit({kind:'support-block',soldier,enemy});}
      }
      if(!enemy) continue;
      soldier.moving=false;
      const enemyPosition=positionOf(enemy);
      if(enemyPosition && Math.abs(enemyPosition.x-soldier.x)>1) {
        soldier.facing=enemyPosition.x<soldier.x?-1:1;
        enemy.facing=-soldier.facing;
      }
      enemy.meleeCool-=dt;
      const enemyAttacks=enemy.meleeCool<=0;
      if(soldier.cool<=0){soldier.cool=spec.attackInterval;const protection=defenseProtectionSnapshot(state,[enemy],positionOf);const hit=resolveCombatHit(state,enemy,{damage:spec.damage,attack:'single'},0,protection.get(enemy));emit({kind:'soldier-hit',soldier,target:enemy,hit});}
      if(enemyAttacks){enemy.meleeCool=enemy.a.attackInterval??1;soldier.hp-=enemy.a.damage??5;emit({kind:'soldier-hurt',soldier,enemy});}
      if(soldier.hp<=0){enemy.blockedBy=null;soldier.target=null;soldier.dead=true;if(!barracks.temporary)barracks.pending.push({index:soldier.index,remaining:spec.respawnTime});emit({kind:'soldier-defeated',soldier});}
      if(enemy.remove){enemy.blockedBy=null;soldier.target=null;}
    }
    barracks.soldiers=barracks.soldiers.filter(s=>!s.dead);
  }
}

// The support squad shares soldier combat, but never occupies a foundation or respawns.
function deployDefenseSupport(state,spec) {
  if (!state || state.done || state.paused || state.phase !== 'wave' || !state.supportCharges || state.support) return {ok:false,reason:'inactive'};
  const routes=state.l.paths??{},pathFor=route=>route===undefined?state.l.path:routes[route];
  const closest=state.enemies.filter(enemy=>!enemy.remove&&pathFor(enemy.route)).sort((a,b)=>(defensePathGeometry(pathFor(a.route)).total-a.d)-(defensePathGeometry(pathFor(b.route)).total-b.d))[0];
  const route=closest?.route??state.queue[0]?.route??state.routeGate?.route;
  const path=pathFor(route)??state.l.path,distance=defensePathGeometry(path).total;
  const [x,y]=path.at(-1),point={x,y};
  const squadSpec={...spec,count:2};
  state.support={temporary:true,marchPath:path,route,rally:point,spec:squadSpec,pending:[],soldiers:Array.from({length:2},(_,index)=>({index,x:point.x,y:point.y,distance,hp:spec.hp,max:spec.hp,cool:0,target:null}))};
  state.supportCharges--;
  return {ok:true,point,route};
}

function advanceDefenseSupport(state,dt,positionOf,emit) {
  const support=state.support;
  advanceBarracks(state,dt,positionOf,emit,[support]);
  if (support.soldiers.some(soldier=>soldier.distance>0||soldier.target)) return;
  for(const soldier of support.soldiers) if(soldier.target?.blockedBy===soldier) soldier.target.blockedBy=null;
  state.support=null;
  emit({kind:'support-ended',reason:support.soldiers.length?'arrived':'defeated',point:support.soldiers[0]??support.rally});
}
