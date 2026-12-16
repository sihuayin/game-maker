import assert from 'node:assert/strict';
import {commandController,applyOrder,commandGear} from './citadel-command.mjs';

export function fieldHarness({C,M,P}){
  const key=P.key+'-siege-growth';
  const copy=v=>JSON.parse(JSON.stringify(v));
  const stats=p=>[p.attack,p.speed,p.heads,p.materials];
  function storage(seed,profile){
    const data=new Map(profile?[[key,JSON.stringify(profile)]]:[]);
    let blocked=false;
    const io={getItem:id=>data.get(id)??null,setItem(id,v){if(blocked)throw Error('full');data.set(id,v);}};
    const store=P.create(io,()=>seed,key);
    store.load();
    return {store,data,block:value=>blocked=value,reopen:()=>P.create(io,()=>seed,key)};
  }

  function fight(start,seed,{delay=2,finish='cannon',loot=true,equip=true,autoplay=false,gear,orderPolicy,resetFinalFocus=false,customOpening=false,selectRefit,onTick}={}){
    const {store}=storage(seed,start);
    let p=store.load(),s=p.active,seen=null,salvageWorkshop;
    const orders=[],upgrades=[],parked=new Map(),controller=commandController(M);
    const workshops=[];
    for(let tick=0;tick<24000&&!['won','lost'].includes(s.phase);tick++){
      if(s.phase==='workshop'){
        if(s.field?.salvage&&p.unlocks.includes('breaker')){
          salvageWorkshop??=copy(p);
          if(equip)p=store.equip(s,'item','breaker').profile;
        }
        if(gear&&s.level>2){
          const preset=C.loadouts[commandGear(gear,s.level,'mixed')];
          for(const slot of ['weapon','core','item'])if(p.unlocks.includes(preset[slot]))p=store.equip(p.active,slot,preset[slot]).profile;
        }
        if(selectRefit&&p.active.wave===1&&p.active.refit&&!p.active.refit.selected){
          const chosen=store.chooseRefit(p.active,selectRefit(p.active));
          assert.ok(chosen.ok);p=chosen.profile;
        }
        s=p.active;seen=null;
        if(resetFinalFocus&&s.wave===2)M.focus(s,'hull');
        workshops.push(copy(p));
        assert.ok(M.begin(s,p));p=store.save(s);s=p.active;
      }
      if(!autoplay&&!customOpening&&s.level===2&&s.phase==='wave'&&s.command?.charges){
        const kind=s.wave===2&&loot?'horn':s.wave===3?finish:null;
        const part=M.activeParts(s).find(({p})=>p.kind===kind&&M.withinRange(s,p));
        if(part){
          seen??=s.clock;
          if(s.clock-seen>=delay){
            M.focus(s,kind);
            assert.ok(M.selectLane(s,part.m.lane));
            orders.push({wave:s.wave,kind});
          }
        }
      }else if(!autoplay&&(s.level>2||customOpening))applyOrder(M,s,(orderPolicy??controller)(s));
      for(const m of s.machines){
        if(m.dead||!m.stopD||m.d!==m.stopD)continue;
        const d=parked.get(m.id);
        if(d!==undefined)assert.equal(m.d,d);
        parked.set(m.id,m.d);
      }
      const phase=s.phase,count=s.stats.fieldUpgrades??0;
      M.advance(s,.02);
      onTick?.(s,p);
      if((s.stats.fieldUpgrades??0)!==count)upgrades.push(s.events.findLast(e=>e.kind==='field-upgrade'));
      if(phase!==s.phase||(s.stats.fieldUpgrades??0)!==count){p=store.save(s);s=p.active;}
    }
    return {p,s,orders,upgrades,salvageWorkshop,workshops,parked:parked.size};
  }

  function fitKit(p,seed,id){
    const {store}=storage(seed,p);
    return store.equipLoadout(p.active,id).profile;
  }

  return {copy,stats,storage,fight,fitKit,key};
}
