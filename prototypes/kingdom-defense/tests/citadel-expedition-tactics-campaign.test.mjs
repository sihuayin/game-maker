import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {model} from './helpers/citadel-simulation.mjs';
import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';
import {expeditionController} from './helpers/citadel-expedition-tactics.mjs';
import {meter} from './helpers/citadel-balance.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x));
const noDrop=await model((await readFile(new URL('../citadel/config.js',import.meta.url),'utf8')).replace('const rocket={enabled:true','const rocket={enabled:false'));
const campaigns=[],entries=[],paired=[],replays=[];
function campaign(api,gear,formation,seed,noDrops=false){
 const {C,M,P}=api,mem=new Map(),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>seed);let p=store.load();const levels=[];
 for(let level=0;level<20;level++){
  p=store.launch(level);let s=p.active;const control=commandController(M),waves=[];let observation;
  for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
   if(s.phase==='workshop'){
    const preset=C.loadouts[commandGear(gear,level,formation)];for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot])){p=store.equip(s,slot,preset[slot]).profile;s=p.active;}
    if(C.artilleryCount(p)){p=store.formation(s,formation).profile;s=p.active;}
    if(!noDrops&&s.wave===0&&[16,19].includes(level))entries.push({level,gear,formation,seed,profile:copy(p),enemySeed:s.seed});
    M.begin(s,p);observation=meter(C,M,s);
   }
   applyOrder(M,s,control(s));const phase=s.phase;M.advance(s,.02);observation?.sample(s);
   if(phase==='wave'&&s.phase!=='wave')waves.push(observation.finish(s));
   if(s.phase!==phase){p=store.save(s);s=p.active;}
  }
  assert.equal(s.phase,'won',`${gear}/${formation}/${seed}/noDrops=${noDrops}/map${level+1}`);
  if(noDrops)assert.equal(s.stats.rocketShots??0,0);
  levels.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),growth:{attack:p.attack,speed:p.speed,heads:p.heads},commands:s.stats.commands??0,reinforcements:s.stats.reinforcements,stoneHits:s.stats.castleHits,blast:s.stats.maxBlastKills,rocketBoxes:s.stats.rocketBoxes??0,waves});
 }
 return {gear,formation,seed,noDrops,levels,end:copy(p)};
}
for(const gear of ['siege','swarm','control'])for(const formation of ['bows','mixed'])for(const seed of [2,1997])campaigns.push(campaign(api,gear,formation,seed));
for(const gear of ['siege','swarm','control'])for(const formation of ['bows','mixed'])campaigns.push(campaign(noDrop,gear,formation,2,true));
function fight(entry,policy,noRockets=false,growth){
 const p={...copy(entry.profile),...(growth??{})};if(noRockets)delete p.rockets;
 const s=M.create(entry.level,p,'tactical-pair',entry.enemySeed),control=expeditionController(M,policy),waves=[],events=[];let observation,actions=0,releaseKills=0,releaseSeconds=0,relievedAt=null;const initialStock=copy(p.rockets??null);
 for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
  if(s.phase==='workshop'){M.begin(s,p);observation=meter(C,M,s);}
  actions+=applyOrder(M,s,control(s));const phase=s.phase,kills=s.stats.kills;
  if(s.wave===3&&phase==='wave'&&!s.queue.some(q=>q.kind&&(q.horn||q.fire))&&!M.activeParts(s).some(({p})=>['horn','cannon'].includes(p.kind)))relievedAt??=+s.clock.toFixed(2);
  M.advance(s,.02);observation.sample(s);if(relievedAt!==null&&phase==='wave'){releaseKills+=s.stats.kills-kills;releaseSeconds+=.02;}
  if(phase==='wave'&&s.phase!=='wave'){if(s.rockets)p.rockets=copy(s.rockets);waves.push(observation.finish(s));events.push(...s.events.slice(s.events.findLastIndex(e=>e.kind==='wave-start')+1).filter(e=>['part-destroyed','command-started','command-ended','assault-stage'].includes(e.kind)).map(e=>({...copy(e),wave:s.wave})));}
 }
 assert.ok(['won','lost'].includes(s.phase));assert.ok(M.valid(s));assert.ok((s.stats.commands??0)<=2,'at most two commands in the final wave');
 if(noRockets)assert.equal(s.stats.rocketShots??0,0);
 return {relievedAt,releaseKills,releaseSeconds:+releaseSeconds.toFixed(2),initialStock,result:s.phase,lives:s.lives,seconds:+s.clock.toFixed(2),reinforcements:s.stats.reinforcements,stones:s.stats.castleHits,commands:s.stats.commands??0,actions,blast:s.stats.maxBlastKills,rockets:s.stats.rocketShots??0,waves,events};
}
for(const entry of entries)for(const noRockets of [false,true])for(const policy of ['idle','prompt','delayed','late'])paired.push({level:entry.level+1,gear:entry.gear,formation:entry.formation,seed:entry.seed,enemySeed:entry.enemySeed,noRockets,policy,entry:{...copy(M.loadout(entry.profile)),rockets:copy(entry.profile.rockets??null)},...fight(entry,policy,noRockets)});
const match=(r,policy)=>paired.find(x=>x.level===r.level&&x.gear===r.gear&&x.formation===r.formation&&x.seed===r.seed&&x.noRockets===r.noRockets&&x.policy===policy);
for(const level of [17,20]){
 const prompt=paired.filter(r=>r.level===level&&r.policy==='prompt'&&r.noRockets);
 assert.ok(new Set(prompt.filter(r=>r.result==='won').map(r=>r.gear)).size>=2,'at least two solutions without rocket drops');
 assert.ok(prompt.some(r=>r.lives>match(r,'idle').lives||r.reinforcements<match(r,'idle').reinforcements),'visible decisions alter an actual outcome');
 assert.ok(prompt.some(r=>r.lives>match(r,'delayed').lives||r.reinforcements<match(r,'delayed').reinforcements),'a two-second delay can miss a real window');
 assert.ok(prompt.some(r=>r.lives>match(r,'late').lives||r.reinforcements<match(r,'late').reinforcements),'late orders differ from prompt orders');
}
assert.ok(paired.some(r=>r.level===20&&r.policy==='idle'&&r.result==='lost'&&match(r,'prompt').result==='won'),'same-entry final pressure has an actual recoverable unattended loss');
assert.ok(paired.some(r=>r.policy==='prompt'&&r.result==='won'&&r.blast>=3&&r.releaseKills>=3),'successful orders still end in an actual crowd-clearing payoff');
assert.ok(paired.some(r=>r.policy==='prompt'&&r.lives<match(r,'idle').lives),'using an order is not universally optimal');
for(const entry of entries)for(const policy of ['idle','prompt']){
 const run=campaigns.find(r=>!r.noDrops&&r.gear===entry.gear&&r.formation===entry.formation&&r.seed===entry.seed),after={attack:run.end.attack,speed:run.end.speed,heads:run.end.heads};
 const first=match({level:entry.level+1,gear:entry.gear,formation:entry.formation,seed:entry.seed,noRockets:true},policy),grown=fight(entry,policy,true,after);
 replays.push({level:entry.level+1,gear:entry.gear,formation:entry.formation,seed:entry.seed,policy,first:{lives:first.lives,seconds:first.seconds,reinforcements:first.reinforcements,stones:first.stones},grown:{lives:grown.lives,seconds:grown.seconds,reinforcements:grown.reinforcements,stones:grown.stones},growth:after});
}
assert.ok(replays.some(r=>r.grown.lives>r.first.lives||r.grown.seconds<r.first.seconds-1),'earned post-campaign growth pays off on a fixed encounter');
const out=new URL('../evidence/citadel-expedition-tactics-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('campaigns.json',out),JSON.stringify({method:'12 real fresh twenty-map campaigns (three loadouts, both formations, normal/low-loot seeds), plus six adverse twenty-map campaigns with rocket drops disabled only in this offline test. All growth and gear earned, free preparation as documented; max two four-second orders per command wave. No gifts or ads; no human or phone claim.',runs:campaigns.map(({end,...r})=>({...r,end:{attack:end.attack,speed:end.speed,heads:end.heads}}))},null,2)+'\n');
await writeFile(new URL('decisions.json',out),JSON.stringify({method:'192 battles: current earned first-entry attributes/gear/item ranks/encounter seeds frozen. Four once-per-second visible-threat policies; with original ammo/drop stream or without rocket stock as an adverse mechanical fixture. No in-fight growth. Forty-eight same-entry growth replays swap only earned permanent attack/speed/heads.',paired,replays},null,2)+'\n');
console.log('Citadel expedition tactics campaigns: 18 earned twenty-map campaigns, 192 decision/drop comparisons and 48 growth replays passed.');
