import {commandController,applyOrder} from './citadel-command.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
// Fixed earned-entry comparisons retain actual ammo/drop RNG and settle each
// wave normally. Orders use visible parts at most once a second.
export function replayFight(api,profile,{policy='cannon',choice='stock'}={}){
 const {C,M,P}=api,mem=new Map([[P.key,JSON.stringify(profile)]]),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>2);let p=store.load(),s=p.active,next=0;const waves=[];
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){
   if(s.refit&&s.wave===1&&!s.refit.selected){const id=choice==='stock'?'stock':s.refit.offer.find(id=>C.refits[id].family===choice);p=store.chooseRefit(s,id).profile;s=p.active;}
   M.begin(s,p);
  }
  if(policy!=='idle'&&s.phase==='wave'&&s.clock>=next&&!s.command?.remaining){next=s.clock+1;
   const parts=M.activeParts(s).filter(({p})=>M.withinRange(s,p)),preferred=policy==='horn'?'horn':policy==='shield'?'shield':'cannon';
   const part=parts.find(({p})=>p.kind===preferred)??parts.find(({p})=>['horn','cannon'].includes(p.kind));
   if(part){M.focus(s,part.p.kind==='shield'?'hull':part.p.kind);if(s.command?.charges)M.selectLane(s,part.m.lane);}
  }
  const phase=s.phase;M.advance(s,.02);
  if(phase==='wave'&&s.phase!=='wave')waves.push({wave:s.wave,lives:s.lives,seconds:+s.waveClock.toFixed(2),recruits:s.stats.reinforcements,stones:s.stats.castleHits});
  if(s.phase!==phase){p=store.save(s);s=p.active;}
 }
 return {profile:p,result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),recruits:s.stats.reinforcements,stones:s.stats.castleHits,rockets:s.stats.rocketShots??0,commands:s.stats.commands??0,losses:copy(M.debrief(s).totals),refit:s.refit?.selected??null,refitHits:s.stats.refitHits??0,waves};
}
