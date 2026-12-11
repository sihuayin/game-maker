// Offline observations use visible parts only, once per second. No lookahead,
// no optimal-play search and no operation added to the player build.
export function expeditionController(M,policy='prompt'){
 let next=0,run,observed=new Map();
 return s=>{
  if(run!==s.runId){run=s.runId;next=0;observed=new Map();}
  if(policy==='idle'||s.phase!=='wave'||!s.command||s.clock<next||s.command.remaining>0||!s.command.charges)return null;
  next=s.clock+1;
  const kind=s.level===16?'horn':'cannon';
  const parts=M.activeParts(s).filter(({p})=>p.kind===kind&&M.withinRange(s,p));
  for(const {p}of parts)if(!observed.has(p.id))observed.set(p.id,s.clock);
  const delay=policy==='delayed'?2:policy==='late'?4:0;
  const ready=parts.filter(({p})=>s.clock-observed.get(p.id)>=delay);
  ready.sort((a,b)=>(kind==='horn'?a.m.spawnIn:a.m.fireIn)-(kind==='horn'?b.m.spawnIn:b.m.fireIn));
  return ready[0]?{lane:ready[0].m.lane,focus:kind}:null;
 };
}
