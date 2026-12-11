import {commandController} from './citadel-command.mjs';
// Alternative bounded human-like heuristics, all reading visible threats.
// No controller inspects future queues or evaluates hypothetical outcomes.
export function valueController(M,policy='prompt'){
 if(policy==='prompt')return commandController(M);
 let next=0,run,observed=new Map();
 return s=>{
  if(run!==s.runId){run=s.runId;next=0;observed=new Map();}
  if(s.phase!=='wave'||!s.command||s.clock<next||s.command.remaining>0||!s.command.charges)return null;
  next=s.clock+1;
  const kind=s.level===6?'shield':[9,16].includes(s.level)?'horn':'cannon';
  const parts=M.activeParts(s).filter(({p})=>p.kind===kind&&M.withinRange(s,p));
  for(const {p}of parts)if(!observed.has(p.id))observed.set(p.id,s.clock);
  const ready=parts.filter(({p,m})=>policy==='delayed'?s.clock-observed.get(p.id)>=1.2:Math.hypot(m.x-s.home.x,m.y-s.home.y)<190);
  ready.sort((a,b)=>Math.hypot(a.m.x-s.home.x,a.m.y-s.home.y)-Math.hypot(b.m.x-s.home.x,b.m.y-s.home.y));
  return ready[0]?{lane:ready[0].m.lane,focus:kind==='shield'?'hull':kind}:null;
 };
}
