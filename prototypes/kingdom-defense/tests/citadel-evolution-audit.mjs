// Run with Node from the kingdom-defense prototype directory. No writes to game storage.
import assert from 'node:assert/strict';
import {api} from './helpers/citadel-earned-scene.mjs';
import {fieldHarness} from './helpers/citadel-field.mjs';
import {commandController} from './helpers/citadel-command.mjs';
const {C,M}=api,{storage,fight,fitKit}=fieldHarness(api);
// Emit one JSON record per stage. For an equipped comparison run with USE_CHARMS=1.
const seeds=process.argv.length>2?process.argv.slice(2).map(Number):[1,2,4,13,66,1997,3,7,23,51,103,317];
const targetGear=['siege','siege','swarm','siege','control'];
function orders(style,seed){
  let rng=seed,ready=0,seen=new Map();
  const early=commandController(M);
  return s=>{
    if(style==='normal'&&!s.assault?.expedition)return early(s);
    if(!s.command?.charges||s.command.remaining||s.phase!=='wave')return;
    if(style==='random'){
      if(s.clock<ready)return;
      const options=M.threats(s),focus=M.focusOptions(s);
      if(!options.length)return;
      const pick=list=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return list[rng%list.length];};
      ready=s.clock+4;
      return {lane:pick(options).lane,focus:pick(focus)};
    }
    const parts=M.activeParts(s).filter(({p})=>M.withinRange(s,p));
    const threats=parts.filter(({p,m})=>s.level===16?p.kind==='horn':s.level===18?
      p.kind==='shield'&&m.rush?.phase==='windup'||p.kind==='horn':p.kind==='cannon');
    threats.sort((a,b)=>(b.m.stoneDamage??b.m.impact)-(a.m.stoneDamage??a.m.impact));
    for(const {p} of threats)if(!seen.has(p.id))seen.set(p.id,s.clock);
    const target=threats.find(({p})=>s.clock-seen.get(p.id)>=1.5);
    if(target)return {lane:target.m.lane,focus:target.p.kind==='shield'?'hull':target.p.kind};
  };
}
for(const seed of seeds){
  let p=storage(seed).store.load();
  for(let i=0;i<20;i++){
    const entry=storage(seed,p).store.launch(i);
    // Apply only earned charms, after generating the common campaign entry.
    const arm=()=>{
      if(!process.env.USE_CHARMS||!entry.arsenal.vault)return;
      const v=entry.arsenal.vault;
      v.slots=['storm','gear','ice'].filter(id=>v.levels[id]).slice(0,2);
    };
    const gear=i>=15?targetGear[i-15]:[6,11].includes(i)?'siege':i===12?'swarm':'control';
    const prepared=i>=15?fitKit(entry,seed,gear):entry;
    const respond=(s,profile)=>{

      if([5,7,10,12,17].includes(i)&&s.wave===3&&s.enemies.filter(e=>!e.dead&&e.elite&&M.withinRange(s,e)).length>=6)M.rally(s);
      if(i!==8)return;
      if(s.wave===3&&M.activeParts(s).some(({p})=>p.kind==='horn'&&M.withinRange(s,p)))M.rally(s);
    };
    const right=fight(prepared,seed,{gear:i<15?gear:undefined,
      onTick:respond,
      orderPolicy:i>=15?orders('normal',seed):undefined});
    assert.equal(right.s.phase,'won',JSON.stringify({seed,level:i+1,lives:right.s.lives,gear}));
    if(i===16)assert.equal(right.p.arsenal.ranks.bomb,2);
    if(i===18)assert.equal(right.p.arsenal.ranks.frost,2);
    if(i===19){assert.ok(right.s.machines.some(m=>m.flagship&&m.dead));}
    arm();
    const row={level:i+1,seed};
    const ranks=[7,12,17].includes(i);
    for(const style of ['tap','planned']){
      const deliberate=style!=='tap';
      let attempt=0,rng=seed^Math.imul(i+1,1009);
      const roll=()=>rng=(Math.imul(rng,1664525)+1013904223)>>>0;
      const selectRefit=s=>s.refit.offer[deliberate?([2,4,6,9,11,13,14,15,16,18,19].includes(i)?2:[5,10].includes(i)?1:0):roll()%3];
      const onTick=s=>{
        if(s.phase==='workshop'&&s.blueprint===null){
          const offer=C.blueprintOffer(i,s.seed);
          const id=deliberate?(offer.find(id=>C.blueprints[id].school===C.school(s.refit.selected))??offer[0]):offer[roll()%3];
          assert.ok(M.chooseBlueprint(s,id));row[style+'Pick']=id;
        }
        if(s.phase!=='wave'||s.clock<attempt)return;
        attempt=s.clock+(deliberate?.4:1+roll()%5);
        if(!deliberate){M.useCargo(s);M.rally(s);return;}
        const pack=s.enemies.filter(e=>!e.dead&&M.withinRange(s,e));
        const urgent=pack.filter(e=>e.elite).length>=3||s.machines.some(m=>!m.dead&&(m.rush?.phase==='windup'||m.d===m.stopD&&m.fire||m.spawnArmed&&m.parts.some(p=>p.kind==='horn'&&!p.dead)));
        if(s.wave===3&&(urgent||pack.length>=6||s.haul?.held==='horn'))M.useCargo(s);
        if(i===15&&deliberate&&s.wave===3&&s.enemies.some(e=>e.squad==='guard'&&!e.dead&&M.withinRange(s,e)))M.rally(s);
        if(ranks&&style==='planned'){
          if(s.wave===3&&M.rankCount(s)>=6&&!s.morale.uses)M.rally(s);
        }else if(urgent||pack.length>=10)M.rally(s);
      };
      const controller=orders(deliberate?'normal':'random',seed);
      const run=fight(entry,seed,{customOpening:!deliberate,selectRefit,onTick,orderPolicy:s=>{
        const order=controller(s);
        if(order&&s.level>=4&&s.wave===3&&!s.field.seized&&M.focusOptions(s).includes(order.focus)){
          M.focus(s,order.focus);
          if(s.field.wanted!==M.spoilKind(order.focus))M.reserveSpoil(s,order.focus);
        }
        return order;
      }}).s;
      row[style+'Target']=run.field.seized?.targeted;
      row[style+'Precise']=run.field.seized?.targeted&&C.legendGoal(i).part===run.field.seized.kind;
      assert.ok(M.valid(run));
      row[style]=run.lives;
      row[style+'Link']=run.field.link?.kind;
      row[style+'Bond']=run.field.bondAt;
      row[style+'Rank']=run.training.level;
      row[style+'Legend']=run.field.legend?.id;
      row[style+'Flow']=M.doctrine(run);
      row[style+'Procs']=run.field.procs??0;
      row[style+'Card']=run.refit?.selected;
      row[style+'Fury']=run.field?.fury?.kills;
      if(style==='planned'){
        if(ranks)row.broken=run.field.rankArmor===false;
        row.card=run.refit?.selected;row.item=run.haul?.used;row.chain=run.stats.bestCombo;
        row.loot=Number(!!(run.haul?.used||run.haul?.held))+Number(!!run.haul?.found)+(run.stats.supplies??0)+(run.stats.rocketBoxes??0);
      }
    }

    console.log(JSON.stringify(row));
    p=right.p;
  }
}
