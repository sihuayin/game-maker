const copy=x=>JSON.parse(JSON.stringify(x));
// One visible-threat observation per second; preserve earned growth/ammo and
// wait for the chosen threat before spending an order on another part.
export function choiceFight({C,M,P},entry,{policy='cannon',choice='stock',finalOnly=false,delay=0,stopWave=4}={}){
 const mem=new Map([[P.key,JSON.stringify(entry)]]),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>2);let p=store.load(),s=p.active,next=0;const waves=[],orders=[],parts=[],seen=new Set(),observed=new Map(),eventKeys=new Set();let shieldCount=0;
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){if(s.wave+1===stopWave)break;if(s.wave===1&&s.refit&&!s.refit.selected){const id=choice==='stock'?'stock':s.refit.offer.includes(choice)?choice:s.refit.offer.find(id=>C.refits[id].family===choice);p=store.chooseRefit(s,id).profile;s=p.active;}M.begin(s,p);}
  if(policy!=='idle'&&s.phase==='wave'&&s.clock>=next&&!s.command?.remaining){next=s.clock+1;const preferred=finalOnly&&s.wave<3?'cannon':policy==='horn'?'horn':policy==='shield'?'shield':'cannon';const visible=M.activeParts(s).filter(({p})=>M.withinRange(s,p));for(const {p}of visible)if(!observed.has(p.id))observed.set(p.id,s.clock);const primary=visible.find(({p,m})=>p.kind===preferred&&s.clock-observed.get(p.id)>=delay&&(preferred!=='shield'||m.rush?.phase==='windup'));if(primary)seen.add(s.wave+preferred);const part=primary??(seen.has(s.wave+preferred)&&visible.find(({p})=>p.kind===(preferred==='horn'?'cannon':'horn')));
   if(part){M.focus(s,part.p.kind==='shield'?'hull':part.p.kind);if(s.command?.charges&&M.selectLane(s,part.m.lane))orders.push({wave:s.wave,time:+s.waveClock.toFixed(2),focus:s.focus,lane:part.m.lane});}}
  const phase=s.phase;M.advance(s,.02);
  if(s.stats.shieldBreaks!==shieldCount||s.machines.some(m=>m.rush?.phase==='charge'&&!eventKeys.has('charge:'+m.id))){
   for(const e of s.events.filter(e=>['part-destroyed','rush-charged','rush-broken'].includes(e.kind))){const key=JSON.stringify(e);if(!eventKeys.has(key)){eventKeys.add(key);parts.push({...copy(e),wave:e.wave??s.wave});}}
   for(const m of s.machines.filter(m=>m.rush?.phase==='charge'))eventKeys.add('charge:'+m.id);shieldCount=s.stats.shieldBreaks;
  }
  if(phase==='wave'&&s.phase!=='wave')waves.push({wave:s.wave,lives:s.lives,seconds:+s.waveClock.toFixed(2),recruits:s.stats.reinforcements,stones:s.stats.castleHits});
  if(s.phase!==phase){p=store.save(s);s=p.active;}
 }
 return {result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),recruits:s.stats.reinforcements,stones:s.stats.castleHits,rockets:s.stats.rocketShots??0,commands:s.stats.commands??0,losses:copy(M.debrief(s).totals),waves,orders,parts,profile:p};
}
