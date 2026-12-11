import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {commandController,applyOrder} from './helpers/citadel-command.mjs';
const scope=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),clone=x=>JSON.parse(JSON.stringify(x));
function campaign(level,p,seed=4,focus='hull'){const s=M.create(level,p,'comparison',seed),control=commandController(M);let n=0;while(!['won','lost'].includes(s.phase)&&n++<20000){if(s.phase==='workshop'){M.begin(s,p);M.focus(s,focus);}if(level===19&&focus==='cannon')applyOrder(M,s,control(s));M.advance(s,.02);}return s;}
const comparisons=[];
for(const [build,upgrade]of [['damage',{attack:3,speed:1,heads:1}],['speed',{attack:1,speed:3,heads:1}],['coverage',{attack:1,speed:2,heads:2}]]){
  for(const item of ['none','frost','bomb','breaker']){const p={...P.empty(),...upgrade,weapon:'pierce',core:'none',item},s=campaign(1,p);
    assert.equal(s.phase,'won');assert.equal(s.stats.peakRoads,3);assert.ok(s.stats.runnerKills>0);
    comparisons.push({build,item,spent:[...Array(p.attack)].reduce((n,_,i)=>n+C.cost(i),0)+[...Array(p.speed)].reduce((n,_,i)=>n+C.cost(i),0)+(p.heads>1?C.headCost(1):0),lives:s.lives,seconds:+s.clock.toFixed(2),vehicleImpacts:s.stats.vehicleLeaks,crossfires:s.stats.crossfires});}
}
assert.ok(new Set(comparisons.filter(r=>r.item==='none').map(r=>r.lives)).size>1,'upgrade choices produce different outcomes at similar budgets');
assert.ok(comparisons.find(r=>r.build==='damage'&&r.item==='frost').lives>=comparisons.find(r=>r.build==='damage'&&r.item==='none').lives,'early frost equipment retains opening-stage survivability');
// The earned first-wave profile enters map 6 with three heads; the fourth is
// built during this map. A completed four-head defence can now clear either
// way, while frost protects the actual entry profile from running-squad leaks.
const controlTrial=['none','frost'].map(item=>{const s=campaign(5,{...P.empty(),attack:6,speed:6,heads:3,weapon:'pierce',core:'return',item},4);return {item,heads:3,lives:s.lives,result:s.phase,seconds:+s.clock.toFixed(2)};});
assert.equal(controlTrial[1].result,'won');assert.ok(controlTrial[1].lives>=controlTrial[0].lives+3,'same-entry-growth frost prevents real running-squad losses');
assert.ok(comparisons.find(r=>r.build==='coverage'&&r.item==='breaker').seconds<comparisons.find(r=>r.build==='coverage'&&r.item==='none').seconds,'iron gear changes vehicle time to kill');
const finale=[];for(const item of ['none','frost','bomb','breaker'])for(const focus of ['hull','cannon']){
  const s=campaign(C.levels.length-1,{...P.empty(),heads:4,attack:12,speed:12,weapon:'pierce',core:'return',item,battery:'bows'},2,focus);
  finale.push({item,focus,result:s.phase,lives:s.lives,vehicleImpacts:s.stats.vehicleLeaks,stoneHits:s.stats.castleHits});
}
assert.equal(finale.find(r=>r.item==='none'&&r.focus==='hull').result,'lost','insufficient growth plus unattended stone fire can lose the finale');
assert.equal(finale.find(r=>r.item==='none'&&r.focus==='cannon').result,'won','earned four-mount defence and bounded silencing orders remain viable without a lucky equipment roll');
assert.ok(finale.find(r=>r.item==='breaker'&&r.focus==='hull').lives>0,'earned iron gear provides an alternative hull-destruction solution');
// Same saved seed and arrivals, different new run seeds can vary road order without hidden HP multipliers.
const p={...P.empty(),heads:2};const a=M.create(1,p,'seed',1),b=M.create(1,p,'seed',2);M.begin(a,p);M.begin(b,p);assert.notDeepEqual(clone(a.queue),clone(b.queue));assert.deepEqual([...a.queue].map(q=>q.hp).sort(),[...b.queue].map(q=>q.hp).sort());
const replay=M.restore(clone(a));for(let i=0;i<400;i++){M.advance(a,.02);M.advance(replay,.02);}assert.deepEqual(clone(a),clone(replay));
const opening=campaign(0,{...P.empty(),attack:1});assert.ok(opening.events.find(e=>e.kind==='battery-fired').at>=10&&opening.events.find(e=>e.kind==='battery-fired').at<20,'the first army really marches along its distant approach');
const race=M.create(1,P.empty(),'race');M.spawn(race,{lane:'west',hp:20,type:'runner'});M.spawn(race,{lane:'west',hp:20,type:'foot'});assert.ok(race.enemies[0].speed>race.enemies[1].speed);
// Real impact modifiers, not only descriptive equipment text.
function hit(item,heavy=false){const s=M.create(1,{...P.empty(),item},'hit');let t;if(heavy){M.spawn(s,{lane:'west',hp:100,heavy:true});t=s.enemies[0];}else t=M.makeMachine(s,{lane:'west',type:'ram',hp:100,shield:0,horn:0}).parts[0];M.damage(s,t,30,{kind:'main',shot:1});return 100-t.hp;}
assert.equal(hit('breaker'),48);assert.equal(hit('none'),30);assert.equal(hit('breaker',true),30);assert.equal(hit('none',true),16);

// Every challenge is a deterministic acquisition path, even when all rolls miss.
const memory=new Map();let fail=false;const storage={getItem:k=>memory.get(k)??null,setItem(k,v){if(fail)throw new Error('full');memory.set(k,v);}};
let store=P.create(storage,()=>1765267200000),profile=store.load();profile.arsenal.rng=1;
memory.set(P.key,JSON.stringify(profile));store=P.create(storage);profile=store.load();profile=store.launch(0);let s=profile.active;
for(let wave=1;wave<=3;wave++){
  s.wave=wave;s.phase='recovery';s.transition=1;s.stats.kills=wave*25;s.stats.shieldBreaks=wave*2;s.pending={id:`${s.runId}:${wave}`,wave,materials:55};
  const before=store.value();fail=true;assert.throws(()=>store.save(s),/保存失败/);fail=false;assert.deepEqual(clone(store.value()),clone(before),'failed save cannot consume a roll or grant a challenge');
  profile=store.save(s);s=profile.active;const once=clone(profile);profile=store.save(s);s=profile.active;
  assert.equal(profile.materials,once.materials);assert.deepEqual(clone(profile.arsenal),once.arsenal,'repeated checkpoints never reroll loot or recount kills');
}
assert.equal(profile.arsenal.totals.waves,3);assert.equal(profile.arsenal.totals.kills,75);assert.equal(profile.arsenal.totals.shields,6);
assert.ok(['frost','bomb','breaker'].every(id=>profile.unlocks.includes(id)));assert.equal(profile.arsenal.claimed.length,3);
s.phase='workshop';profile=store.save(s);s=profile.active;profile=store.equip(s,'item','breaker').profile;assert.equal(profile.active.loadout.item,'breaker');
store=P.create(storage);profile=store.load();assert.equal(profile.item,'breaker');assert.equal(profile.arsenal.totals.kills,75);

// Video rewards are optional, successful-completion only and idempotent.
s=profile.active;s.phase='won';s.lives=25;profile=store.save(s);s=profile.active;
const worth=p=>p.materials+['attack','speed'].reduce((sum,k)=>sum+Array.from({length:p[k]},(_,i)=>C.cost(i)).reduce((a,b)=>a+b,0),0)+Array.from({length:p.heads-1},(_,i)=>C.headCost(i+1)).reduce((a,b)=>a+b,0);
const cash=profile.materials,budget=worth(profile),id=`${s.runId}:bonus`;assert.equal(store.claimBonus(s,id,false).ok,false);assert.equal(store.claimBonus(s,'wrong',true).ok,false);
fail=true;assert.throws(()=>store.claimBonus(s,id,true),/保存失败/);fail=false;assert.equal(store.value().materials,cash);
profile=store.claimBonus(s,id,true).profile;assert.equal(worth(profile),budget+60);assert.equal(store.claimBonus(s,id,true).ok,false);
store=P.create(storage);profile=store.load();assert.equal(store.claimBonus(profile.active,id,true).ok,false);assert.equal(worth(profile),budget+60);

await writeFile(new URL('../evidence/citadel-campaign-loop-2026-12-09.json',import.meta.url),JSON.stringify({date:'2026-12-09',method:'deterministic campaign comparisons with fixed low investment; isolated inventory, challenge and reward persistence cases; not human win rates',openingFirstVolley:opening.events.find(e=>e.kind==='battery-fired').at,comparisons,controlTrial,finale,checks:['three simultaneous roads','same-growth frost reduces real running-squad losses','fast troops actually move faster','seeded road variation preserves HP budget and exact resume','armor and iron damage modifiers','challenge guaranteed acquisition','wave drops and RNG cannot reroll by saving','failed writes preserve inventory and rewards','cumulative objective counts use wave deltas','optional video reward completion, retry and duplicate rejection']},null,2)+'\n');
console.log('Citadel campaign loop: differentiated waves, investment/equipment outcomes, seeded arrivals, challenges, drops and optional reward persistence passed.');
