// Offline controller, never included in the player bundle. It reads visible
// parts and gives at most one order per second, with the real two-order cap.
export function commandController(M){
 let next=0,run;
 return s=>{
  if(run!==s.runId){run=s.runId;next=0;}
  if(s.field&&s.phase==='wave'&&s.wave===3){
   if(s.level===8)M.focus(s,'horn');
   if(s.level===13)M.focus(s,'cannon');
  }
  if(s.phase!=='wave'||!s.command||s.clock<next||s.command.remaining>0||s.command.charges===0)return null;
  next=s.clock+1;
  if(s.assault?.royalVersion){
   if(s.level===10){const used=new Set(s.events.filter(e=>e.kind==='command-started'&&e.wave===s.wave).map(e=>e.lane)),runner=s.enemies.filter(e=>!e.dead&&e.elite&&M.withinRange(s,e)).sort((a,b)=>Number(used.has(a.lane))-Number(used.has(b.lane))||Math.hypot(a.x-s.home.x,a.y-s.home.y)-Math.hypot(b.x-s.home.x,b.y-s.home.y))[0];return runner?{lane:runner.lane,focus:'hull'}:null;}
   const kind=s.level===11?'shield':'horn',parts=M.activeParts(s).filter(({p,m})=>p.kind===kind&&M.withinRange(s,p)&&(kind!=='shield'||m.rush?.phase==='windup'));
   parts.sort((a,b)=>(kind==='shield'?a.m.rush.left:a.m.spawnIn)-(kind==='shield'?b.m.rush.left:b.m.spawnIn));
   return parts[0]?{lane:parts[0].m.lane,focus:kind==='shield'?'hull':kind}:null;
  }
  if(s.level===5&&s.assault?.bridgeVersion){const runner=s.enemies.filter(e=>!e.dead&&e.elite&&M.withinRange(s,e)).sort((a,b)=>Math.hypot(a.x-s.home.x,a.y-s.home.y)-Math.hypot(b.x-s.home.x,b.y-s.home.y))[0];return runner?{lane:runner.lane,focus:'hull'}:null;}
  if(s.assault?.expedition&&s.level===18){
   const parts=M.activeParts(s).filter(({p})=>M.withinRange(s,p));
   const ram=parts.find(({p,m})=>p.kind==='shield'&&m.rush?.phase==='windup');
   const horn=parts.find(({p})=>p.kind==='horn');
   return ram?{lane:ram.m.lane,focus:'hull'}:horn?{lane:horn.m.lane,focus:'horn'}:null;
  }
  const kind=s.level===6?'shield':[2,9,16].includes(s.level)?'horn':'cannon';
  const parts=M.activeParts(s).filter(({p,m})=>p.kind===kind&&M.withinRange(s,p)&&(s.level!==6||m.rush?.phase==='windup'));
  const timer=m=>s.level===6?m.rush.left:[2,9,16].includes(s.level)?m.spawnIn:m.fireIn;
  const chosen=parts.sort((a,b)=>timer(a.m)-timer(b.m))[0];
  return chosen?{lane:chosen.m.lane,focus:kind==='shield'?'hull':kind}:null;
 };
}
export function applyOrder(M,s,order){if(!order)return 0;let actions=0;if(s.focus!==order.focus){M.focus(s,order.focus);actions++;}return actions+Number(M.selectLane(s,order.lane));}
// A deliberately poor shield match may need free preparation as well as
// orders. Keep the preferred route on every other map, including its II trial.
export const commandGear=(gear,level,formation)=>[6,11].includes(level)&&gear==='swarm'||level===14&&gear==='swarm'&&formation==='bows'?'siege':gear;
