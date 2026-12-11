import {assertConvoyBudget} from './helpers/citadel-convoy-budget.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {assertSiegeBudget} from './helpers/citadel-siege-budget.mjs';
import {model} from './helpers/citadel-simulation.mjs';
import {meter} from './helpers/citadel-balance.mjs';
import {commandController,applyOrder,commandGear} from './helpers/citadel-command.mjs';
import {assertRoyalBudget} from './helpers/citadel-royal-budget.mjs';
import {assertMiddleBudget} from './helpers/citadel-middle-budget.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),scope=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`864e9aa0:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),scope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),entries=[],runs=[],paired=[],legacy=[],showcases=[];
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
 const a=C.encounter(level,wave,seed),b=old.C.encounter(level,wave,seed);
 if(a.stoneVersion){assert.equal(level,19);assert.equal(a.stoneVersion,1);b.stoneVersion=1;}
 if(a.convoyVersion){assertConvoyBudget(a,b,level,wave);continue;}
 if(a.siegeVersion){assertSiegeBudget(a,b,level,wave);continue;}
 if(a.royalVersion){assertRoyalBudget(a,b,level,wave);continue;}
 if(!a.middleVersion){assert.deepEqual(copy(a),copy(b));continue;}
 assertMiddleBudget(a,b,level,wave);assert.deepEqual(copy(a),copy(C.encounter(level,wave,seed)));
 const p=P.empty(),s=M.create(level,p,'middle-budget',seed);s.wave=wave-1;M.begin(s,p);assert.ok(M.valid(s));assert.ok(s.queue.every(q=>q.d===0));
 for(const change of [s=>s.assault.middleVersion=2,s=>delete s.assault.pacingVersion,s=>delete s.assault.middleVersion]){const bad=copy(s);change(bad);assert.equal(M.valid(bad),false);}
}
function campaign(api,gear,seed,version){
 const {C,M,P}=api,mem=new Map(),store=P.create({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},()=>seed);let p=store.load();const levels=[];
 for(let level=0;level<12;level++){
  p=store.launch(level);let s=p.active,obs,trial=false,fulfilled=false;const control=commandController(M),waves=[];
  for(let i=0;i<22000&&!['won','lost'].includes(s.phase);i++){
   if(s.phase==='workshop'){
    const choice=commandGear(gear,level,'mixed');for(const slot of ['weapon','core','item'])if(p.unlocks.includes(C.loadouts[choice][slot])){p=store.equip(s,slot,C.loadouts[choice][slot]).profile;s=p.active;}
    if(C.artilleryCount(p)){p=store.formation(s,'mixed').profile;s=p.active;}
    if(version==='old'&&level>=7)entries.push({level,wave:s.wave+1,gear,seed,profile:copy(p)});
    const milestone=C.growthOutlook(p).milestone;if(milestone?.profile){const snapshot=copy(p);assert.ok(milestone.profile.attack>=p.attack);assert.deepEqual(copy(p),snapshot);}
    M.begin(s,p);obs=meter(C,M,s);assert.ok(M.valid(s));
    if(s.showcase?.id==='cannon-1'){assert.equal(p.showcases['cannon-1'],'pending');assert.ok(p.attack>=10);trial=true;showcases.push({gear,seed,level:level+1,wave:s.wave,phase:'begun',profile:copy(p)});}
   }
   applyOrder(M,s,control(s));const phase=s.phase;M.advance(s,.02);obs.sample(s);
   if(s.showcase?.id==='cannon-1'&&M.showcaseNotice(s)?.fulfilled)fulfilled=true;
   if(phase==='wave'&&s.phase!=='wave')waves.push(obs.finish(s));
   if(phase!==s.phase){p=store.save(s);s=p.active;assert.ok(P.valid(p));}
  }
  assert.equal(s.phase,'won',`${version}/${gear}/${seed}/map${level+1}`);
  levels.push({level:level+1,lives:s.lives,seconds:+s.clock.toFixed(2),growth:{attack:p.attack,speed:p.speed,heads:p.heads},recruits:s.stats.reinforcements,blast:s.stats.maxBlastKills,cannon:s.stats.maxCannonKills??0,trial,fulfilled,waves});
 }
 if(version==='current'){assert.equal(p.showcases['cannon-1'],'done');assert.equal(levels.filter(l=>l.trial).length,1);assert.ok(levels.some(l=>l.trial&&l.fulfilled),'the earned heavy cannon actually produces a >=3-kill shell burst');}
 return {version,gear,seed,levels};
}
for(const gear of ['siege','swarm','control'])for(const seed of [2,1997])for(const [version,a]of [['old',old],['current',api]])runs.push(campaign(a,gear,seed,version));
for(const r of runs.filter(r=>r.version==='current')){const b=runs.find(b=>b.version==='old'&&b.gear===r.gear&&b.seed===r.seed);for(let i=0;i<12;i++)assert.deepEqual(r.levels[i].growth,b.levels[i].growth,'no economic gifts or hidden scaling');assert.ok(r.levels[8].blast>=5||r.levels[8].cannon>=5,'map nine pays off in actual clustered kills');}
function fight(e,{gear=e.gear,policy='hull',noRockets=true,refit='stock',growth}={}){
 const p=copy(e.profile),s=p.active;if(growth)Object.assign(p,growth);for(const key of ['weapon','core','item']){assert.ok(p.unlocks.includes(C.loadouts[gear][key]));p[key]=C.loadouts[gear][key];}
 if(noRockets){delete p.rockets;delete s.rockets;}if(s.refit&&s.wave===1&&!s.refit.selected)assert.ok(M.chooseRefit(s,refit));
 M.begin(s,p);M.focus(s,policy==='horn'?'horn':'hull');const control=commandController(M),obs=meter(C,M,s);let first;const before=s.stats.commands??0;
 for(let i=0;i<12000&&!['recovery','won','lost'].includes(s.phase);i++){
  if(['orders','delayed','late'].includes(policy)){const order=control(s);if(order){first??=s.clock;if(s.clock-first>=({orders:0,delayed:2,late:5}[policy]))applyOrder(M,s,order);}}
  M.advance(s,.02);obs.sample(s);
 }
 assert.ok(M.valid(s));assert.ok(['recovery','won','lost'].includes(s.phase));const r=obs.finish(s);return {phase:s.phase,lives:s.lives,seconds:r.seconds,recruits:r.stats.reinforcements,quiet:r.quietAfterContact,blast:r.maxBlastKills,cannon:s.stats.maxCannonKills??0,commands:(s.stats.commands??0)-before,rockets:r.stats.rocketShots};
}
for(const e of entries.filter(e=>[7,8,9].includes(e.level)&&e.wave===3))for(const policy of e.level===9?['hull','orders','delayed','late']:['hull','horn'])paired.push({level:e.level+1,wave:e.wave,gear:e.gear,seed:e.seed,policy,...fight(e,{policy})});
const matches=(r,policy)=>paired.find(x=>x.level===r.level&&x.gear===r.gear&&x.seed===r.seed&&x.policy===policy);
assert.ok(paired.some(r=>r.level===8&&r.policy==='horn'&&r.recruits<matches(r,'hull').recruits&&r.seconds>matches(r,'hull').seconds),'silencing horns exchanges cleanup time for fewer actual recruits');
assert.ok(paired.some(r=>r.level===10&&r.policy==='orders'&&(r.lives>matches(r,'hull').lives||r.recruits<matches(r,'hull').recruits)),'timely orders matter at the same earned entry strength');
assert.ok(paired.some(r=>r.level===10&&r.policy==='orders'&&(r.lives>matches(r,'late').lives||r.recruits<matches(r,'late').recruits)),'late and timely orders differ');
assert.ok(new Set(paired.filter(r=>r.level===10&&r.policy==='orders'&&r.phase!=='lost').map(r=>r.gear)).size>=2,'two earned equipment routes survive without temporary ammunition');
// Earned growth alone is swapped on the same saved wave and same equipment.
const replays=[];for(const e of entries.filter(e=>e.level===8&&e.wave===3)){const later=runs.find(r=>r.version==='current'&&r.gear===e.gear&&r.seed===e.seed).levels[10].growth;replays.push({gear:e.gear,seed:e.seed,before:fight(e,{}),after:fight(e,{growth:later})});}
assert.ok(replays.some(r=>r.after.seconds<r.before.seconds),'earned heavy-cannon growth has a real fixed-encounter payoff');
// Existing live waves keep their saved arrival, health, ammo and allocation.
for(const level of [7,8,9])for(const wave of [1,3]){const p=entries.find(e=>e.level===level&&e.gear==='control').profile,a=old.M.create(level,p,'middle-legacy',2);a.wave=wave-1;old.M.begin(a,p);for(let i=0;i<650;i++)old.M.advance(a,.02);const b=M.restore(copy(a));for(let i=0;i<700;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({level:level+1,wave,frames:700,exact:true});}
// One earned heavy-cannon checkpoint survives failed/cold writes and does not
// consume a pending trial while the player deliberately retains all bows.
const earned=copy(showcases[0].profile),state=earned.active,original=copy(state),mem=new Map([[P.key,JSON.stringify(earned)]]);let refuse=false;
const storage={getItem:k=>mem.get(k)??null,setItem(k,v){if(refuse)throw Error('full');mem.set(k,v);}};let store=P.create(storage,()=>2),p=store.load();
refuse=true;assert.throws(()=>store.save(state),/保存失败/);refuse=false;assert.equal(store.value().showcases['cannon-1'],'pending');p=store.save(state);assert.equal(p.showcases['cannon-1'],'done');store=P.create(storage,()=>2);p=store.load();assert.deepEqual(copy(p.active),original);
const resumed=M.restore(copy(state));for(let i=0;i<300;i++){M.advance(state,.02);M.advance(resumed,.02);}assert.deepEqual(copy(state),copy(resumed));
const pending={...earned,battery:'bows',showcases:{'cannon-1':'pending'}},bow=M.create(9,pending,'retained-bows');M.begin(bow,pending);assert.notEqual(bow.showcase?.id,'cannon-1');
const out=new URL('../evidence/citadel-middle-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});await writeFile(new URL('mechanics-and-campaigns.json',out),JSON.stringify({method:'Twelve old/current naturally earned twelve-map campaigns, 240 frozen plan comparisons, same saved growth/seed wave comparisons with temporary ammo removed, six earned-growth replays and six exact live legacy continuations. Real cannon burst >=3 kills, failed save/cold resume and retained-bow cases. No gifted progression, ads, human or physical phone claim.',runs,paired,replays,legacy,showcases:showcases.map(({profile,...r})=>r)},null,2)+'\n');
console.log('Citadel middle: distinct horn/cleanup/order tradeoffs, actual heavy-cannon payoff, documented chapter budgets, earned growth and exact saves passed.');
