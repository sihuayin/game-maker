import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
import {assertConvoyBudget} from './helpers/citadel-convoy-budget.mjs';
import {earnCampaign,playEarned,finishMaps} from './helpers/citadel-finish.mjs';
const api=await model(),{C,M,P}=api,copy=x=>JSON.parse(JSON.stringify(x)),scope=vm.createContext({});
for(const f of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`922e2c5a:prototypes/kingdom-defense/citadel/${f}.js`],{encoding:'utf8'}),scope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),runs=[],entries=[],paired=[],legacy=[],replays=[];
for(let level=0;level<20;level++)for(let wave=1;wave<=3;wave++)for(const seed of [1,2,3,4]){
 const a=C.encounter(level,wave,seed),b=old.C.encounter(level,wave,seed);
 if(level===18)assertConvoyBudget(a,b,level,wave);else {if(level===19){assert.equal(a.stoneVersion,1);delete a.stoneVersion;}assert.deepEqual(copy(a),copy(b));}
 const p=P.empty(),s=M.create(level,p,'budget',seed);s.wave=wave-1;M.begin(s,p);assert.ok(M.valid(s));
}
for(const gear of ['siege','swarm','control'])for(const seed of [2,1997]){
 const prior=earnCampaign(old,gear,seed),now=earnCampaign(api,gear,seed);runs.push({version:'old',...prior},{version:'current',...now});entries.push(...prior.entries.filter(e=>e.profile.active.wave===0&&finishMaps.includes(e.level)));
 assert.deepEqual(copy(prior.levels.slice(0,18).map(({trials,...r})=>r)),copy(now.levels.slice(0,18).map(({trials,...r})=>r)),'first18 combat and economy unchanged');
 for(const u of C.armoryUpgrades){const before=now.entries.find(e=>e.level===u.level&&e.profile.active.wave===0).profile,view=copy(before),preview=C.armoryPreview(before,u.level);assert.equal(preview.name,u.name);assert.deepEqual(copy(before),view);assert.equal(C.itemRank(before,u.item),1);assert.equal(C.armoryPreview(now.end,u.level),null);}
 const id=`${C.loadouts[gear].item}-2`;assert.ok(now.levels.flatMap(l=>l.trials).some(t=>t.id===id));
}
for(const entry of entries)for(const policy of ['idle','prompt','delay2','delay5'])paired.push({level:entry.level+1,gear:entry.gear,seed:entry.seed,policy,...playEarned(api,entry.profile,policy).row});
const match=(r,policy)=>paired.find(q=>q.level===r.level&&q.gear===r.gear&&q.seed===r.seed&&q.policy===policy);
for(const level of [10,12,15,17,19,20])assert.ok(paired.some(r=>r.level===level&&r.policy==='prompt'&&(r.lives>match(r,'idle').lives||r.recruits<match(r,'idle').recruits)),'normal ammunition still leaves meaningful decisions');
for(const level of [15,20])assert.ok(paired.some(r=>r.level===level&&r.policy==='idle'&&r.result==='lost'&&match(r,'prompt').result==='won'));
for(const level of [17,19,20])assert.ok(new Set(paired.filter(r=>r.level===level&&r.policy==='prompt'&&r.result==='won').map(r=>r.gear)).size>=2);
assert.ok(paired.some(r=>r.policy==='prompt'&&r.lives<match(r,'idle').lives),'commands are a tradeoff, not a required glowing button');
// Already-earned growth may surpass the original teaching challenges. Keep
// that progress, and direct later goals toward imperfect chapters/final maps.
for(const run of runs.filter(r=>r.version==='current'))for(const goal of C.replayGoals){
 const source=entries.find(e=>e.level===goal.level&&e.gear===run.gear&&e.seed===run.seed),p=copy(source.profile);for(const k of ['attack','speed','heads','cleared','bestLives','unlocked'])p[k]=copy(run.end[k]);p.arsenal.ranks=copy(run.end.arsenal.ranks);M.equip(p.active,p);
 const r=playEarned(api,p,'prompt');replays.push({level:goal.level+1,gear:run.gear,seed:run.seed,value:C.goalValue(r.profile.active,goal),limit:goal.advancedLimit,...r.row});assert.equal(r.row.result,'won');
}
// Real loss -> free equipment -> same-seed retry, retained growth/ammo -> win.
const failed=paired.find(r=>r.level===20&&r.gear==='control'&&r.seed===2&&r.policy==='idle'),entry=entries.find(e=>e.level===19&&e.gear==='control'&&e.seed===2);assert.equal(failed.result,'lost');
const lost=playEarned(api,entry.profile,'idle').profile,mem=new Map([[P.key,JSON.stringify(lost)]]);let refuse=false;
const storage={getItem:k=>mem.get(k)??null,setItem(k,v){if(refuse)throw Error('full');mem.set(k,v);}};let store=P.create(storage,()=>2),p=store.load();const worth={attack:p.attack,speed:p.speed,heads:p.heads,ammo:p.rockets.ammo,seed:p.active.seed};
assert.equal(M.debrief(p.active).dominant,'stone');p=store.equipLoadout(p.active,'siege').profile;const bytes=mem.get(P.key);refuse=true;assert.throws(()=>store.retry(p.active),/保存失败/);assert.equal(mem.get(P.key),bytes);refuse=false;p=store.retry(p.active);store=P.create(storage,()=>2);p=store.load();assert.deepEqual({attack:p.attack,speed:p.speed,heads:p.heads,ammo:p.rockets.ammo,seed:p.active.seed},worth);const retry=playEarned(api,p,'prompt');assert.equal(retry.row.result,'won');
for(const level of [17,18,19])for(const wave of [1,3]){
 const e=runs.find(r=>r.version==='old'&&r.gear==='control'&&r.seed===2).entries.find(e=>e.level===level&&e.profile.active.wave===wave-1),p=e.profile,a=old.M.restore(copy(p.active));old.M.begin(a,p);for(let i=0;i<700;i++)old.M.advance(a,.02);const b=M.restore(copy(a));for(let i=0;i<700;i++){old.M.advance(a,.02);M.advance(b,.02);assert.deepEqual(copy(a),copy(b));}legacy.push({level:level+1,wave,frames:700,exact:true});
}
// Reach the actual cap by earning repeat-wave rewards, never assigning ranks.
const capped=[];
for(const gear of ['siege','control']){
 const earned=runs.find(r=>r.version==='current'&&r.gear===gear&&r.seed===2),memory=new Map([[P.key,JSON.stringify(earned.end)]]),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},store=P.create(storage,()=>2);let p=store.load(),farms=0;
 while(C.nextGrowth(p)&&farms<80){p=store.launch(17);const result=playEarned(api,p,'campaign',{gear});assert.equal(result.row.result,'won');p=result.profile;memory.set(P.key,JSON.stringify(p));store.load();farms++;}
 assert.equal(p.attack,18);assert.equal(p.speed,18);const goals=[];
 for(const goal of C.replayGoals){p=store.launch(goal.level);const result=playEarned(api,p,'prompt');assert.equal(result.row.result,'won');goals.push({id:goal.id,value:C.goalValue(result.profile.active,goal),limit:goal.advancedLimit,lives:result.row.lives});p=result.profile;memory.set(P.key,JSON.stringify(p));store.load();}
 capped.push({gear,earnedRepeats:farms,attack:p.attack,speed:p.speed,goals});
}
// A real map20 stone stays pending when its source is destroyed and across cold start.
const stoneEntry=runs.find(r=>r.version==='old'&&r.gear==='control'&&r.seed===2).entries.find(e=>e.level===19&&e.profile.active.wave===2),source=copy(stoneEntry.profile),stone=M.restore(copy(source.active));M.begin(stone,source);let shot;
for(let i=0;i<8000&&!shot&&M.live.includes(stone.phase);i++){M.advance(stone,.02);if(stone.stones?.length)shot=copy(stone);}
assert.ok(shot);shot.queue=[];shot.enemies=[];shot.bullets=[];shot.blasts=[];for(const m of shot.machines)m.dead=true;const cold=M.restore(copy(shot)),beforeStone=shot.lives,damage=shot.stones.reduce((n,s)=>n+s.damage,0);
for(let i=0;i<40;i++){M.advance(shot,.02);M.advance(cold,.02);assert.deepEqual(copy(shot),copy(cold));}assert.equal(shot.lives,Math.max(0,beforeStone-damage));
for(const key of ['stoneVersion','convoyVersion']){const s=M.create(key==='stoneVersion'?19:18,P.empty(),'bad-marker',2);M.begin(s,P.empty());s.assault[key]=2;assert.equal(M.valid(s),false);}
const out=new URL('../evidence/citadel-expedition-finish-validation-2026-12-11/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('campaigns-and-decisions.json',out),JSON.stringify({baseline:'922e2c5a',method:'240 same-budget plans; 12 earned20 campaigns (6baseline6current); 216 same-entry full-map policies preserve normal ammo/drop and per-wave growth; 18 earned20 replays; real failed free-refit retry. First18 unchanged except read-only feedback. No human/phone or ad claim.',runs:runs.map(({entries,end,...r})=>({...r,end:{attack:end.attack,speed:end.speed,heads:end.heads}})),paired,replays,legacy,capped,retry:{worth,result:retry.row}},null,2)+'\n');
console.log('Citadel expedition finish: normal-ammo decisions, earned II rewards, convoy, real retry and exact legacy continuation passed.');
