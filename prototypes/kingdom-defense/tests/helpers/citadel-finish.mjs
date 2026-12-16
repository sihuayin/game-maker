import {commandController,applyOrder,commandGear} from './citadel-command.mjs';
export const finishMaps=[6,9,11,14,15,16,17,18,19];
const copy=x=>JSON.parse(JSON.stringify(x));
// Normal player economy, ammunition, drop RNG, growth and capped commands.
// Visible-threat probes run at most once per second, without future arrivals.
export function finishController(M,policy='prompt'){
 let next=0,observed=new Map();
 return s=>{
  if(policy==='idle'||s.phase!=='wave'||s.clock<next||s.command?.remaining)return null;next=s.clock+1;
  const kind=[6,11].includes(s.level)?'shield':[9,16,18].includes(s.level)?'horn':[14,19].includes(s.level)?'cannon':null;if(!kind)return null;
  const parts=M.activeParts(s).filter(({p,m})=>p.kind===kind&&M.withinRange(s,p)&&(kind!=='shield'||m.rush?.phase==='windup'));
  for(const {p}of parts)if(!observed.has(p.id))observed.set(p.id,s.clock);
  const delay=policy==='delay2'?2:policy==='delay5'?5:0,timer=m=>kind==='shield'?m.rush.left:kind==='horn'?m.spawnIn:m.fireIn;
  const chosen=parts.filter(({p})=>s.clock-observed.get(p.id)>=delay).sort((a,b)=>timer(a.m)-timer(b.m))[0];
  return chosen?{lane:chosen.m.lane,focus:kind==='shield'?'hull':kind}:null;
 };
}
export function playEarned(api,profile,policy='campaign',{capture=false,gear,formation='mixed',onWave}={}){
 const {C,M,P}=api,memory=new Map([[P.key,JSON.stringify(profile)]]),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>2);
 let p=store.load(),s=p.active,control=policy==='campaign'?commandController(M):finishController(M,policy),entries=[],trials=[],actions=0,observed=new Set();
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){
   if(gear){const preset=C.loadouts[commandGear(gear,s.level,formation)];for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot])){p=store.equip(s,slot,preset[slot]).profile;s=p.active;}if(C.artilleryCount(p)){p=store.formation(s,formation).profile;s=p.active;}}
   if(capture)entries.push(copy(p));M.begin(s,p);onWave?.(s,p);
  }
  const order=control(s);if(order){if(s.focus!==order.focus){M.focus(s,order.focus);actions++;}if(s.command?.charges&&!s.command.remaining)actions+=Number(M.selectLane(s,order.lane));}
  const phase=s.phase;M.advance(s,.02);
  if(s.showcase&&M.showcaseNotice(s)?.fulfilled&&!observed.has(s.showcase.id)){observed.add(s.showcase.id);trials.push({id:s.showcase.id,wave:s.wave,text:M.showcaseNotice(s).text});}
  if(phase!==s.phase){p=store.save(s);s=p.active;}
 }
 return {profile:p,entries,row:{result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),recruits:s.stats.reinforcements,stones:s.stats.castleHits,leaks:s.stats.leaks,commands:s.stats.commands??0,actions,rockets:s.stats.rocketShots??0,boxes:s.stats.rocketBoxes??0,blast:s.stats.maxBlastKills,cannon:s.stats.maxCannonKills??0,fractures:s.stats.fractures??0,relays:s.stats.relays??0,freezes:s.stats.freezes??0,trials,growth:{attack:p.attack,speed:p.speed,heads:p.heads},losses:copy(M.debrief(s))}};
}
export function earnCampaign(api,gear,seed,{formation='mixed',through=19}={}){
 const {P}=api,memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},store=P.create(storage,()=>seed);let p=store.load();const entries=[],levels=[];
 for(let level=0;level<=through;level++){
  p=store.launch(level);const result=playEarned(api,p,'campaign',{gear,formation,capture:true});p=result.profile;
  if(result.row.result!=='won')throw Error(`${gear}/${formation}/${seed}/map${level+1} ${result.row.result}`);
  memory.set(P.key,JSON.stringify(p));store.load();for(const profile of result.entries)entries.push({level,gear,formation,seed,profile});levels.push({level:level+1,...result.row});
 }
 return {gear,formation,seed,levels,entries,end:p};
}
