// Offline observations of the real model. None of these controllers or
// measurements run in the player build or scale enemies to player strength.
export const copy=value=>JSON.parse(JSON.stringify(value));
import {commandController,applyOrder,commandGear} from './citadel-command.mjs';
const round=value=>+value.toFixed(2);
export function budget(C,level,wave,seed=2){
  const plan=(C.encounter??C.assault)(level,wave,seed),troops=plan.queue.filter(q=>q.kind!=='vehicle'),cars=plan.queue.filter(q=>q.kind==='vehicle');
  return {level:level+1,wave,version:plan.version,roads:[...C.levels[level].waves[wave-1].lanes],troops:troops.length,
    types:Object.fromEntries(Object.keys(C.troops).map(type=>[type,troops.filter(q=>q.type===type).length])),elites:troops.filter(q=>q.elite).length,
    troopHp:troops.reduce((n,q)=>n+q.hp,0),heavyArmor:[...new Set(troops.filter(q=>q.type==='heavy').map(q=>q.armor??C.troops.heavy.armor))],
    groups:copy(plan.groups),vehicles:cars.map(q=>({lane:q.lane,type:q.type,at:round(q.at),hp:q.hp,shield:q.shield,horn:q.horn,cannonHp:q.cannonHp??0,armor:q.armor??0,fire:q.fire??0,spawn:q.spawn??0,reinforcement:copy(q.reinforcement??null)}))};
}
export function meter(C,M,s){
  const row={wave:s.wave,entry:copy(s.loadout),firstContact:null,firstShot:null,peakMarching:0,peakInRange:0,peakRoads:0,overlapSeconds:0,quietAfterContact:0,vehicleTail:0,firstLane:{},seconds:0},atStart=copy(s.stats);
  let sample=0;
  return {row,sample(s){
    if(s.phase!=='wave')return;
    row.seconds=round(s.waveClock);
    if(s.stats.shots>atStart.shots)row.firstShot??=round(s.waveClock);
    // 100 ms sampling keeps the campaign audit inexpensive and reproducible.
    if(++sample%5)return;
    const threats=M.threats(s),near=s.enemies.filter(e=>!e.dead&&M.withinRange(s,e));
    row.peakMarching=Math.max(row.peakMarching,M.marching(s).total);row.peakInRange=Math.max(row.peakInRange,near.length);row.peakRoads=Math.max(row.peakRoads,threats.length);
    if(threats.length){row.firstContact??=round(s.waveClock);for(const t of threats)row.firstLane[t.lane]??=round(s.waveClock);}
    if(threats.length>=2)row.overlapSeconds+=.1;
    if(row.firstContact!==null&&!threats.length)row.quietAfterContact+=.1;
    if(!s.queue.length&&!s.enemies.length&&s.machines.some(m=>!m.dead))row.vehicleTail+=.1;
  },finish(s){
    for(const key of ['overlapSeconds','quietAfterContact','vehicleTail'])row[key]=round(row[key]);
    Object.assign(row,{seconds:round(s.waveClock),lives:s.lives,stats:Object.fromEntries(['kills','shots','reinforcements','castleHits','leaks','hornBreaks','explosions','damage','fractures','relays','freezes','rocketShots','rocketBursts','rocketBoxes','rocketKills'].map(k=>[k,(s.stats[k]??0)-(atStart[k]??0)])),maxBlastKills:s.stats.maxBlastKills});
    return row;
  }};
}
export function naturalCampaign(api,{gear='siege',seed=2,replayAfter=[],sample=true,stop=19,formation}={}){
  const {C,M,P}=api,memory=new Map(),store=P.create({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},()=>seed);
  let p=store.load();const levels=[],replays=[];
  function fight(level,isReplay=false){
    p=store.launch(level);let s=p.active,observation;const waves=[],growth=[],control=commandController(M);
    for(let n=0;n<22000&&!['won','lost'].includes(s.phase);n++){
      if(s.phase==='workshop'){
        const choice=commandGear(gear,level,formation);for(const slot of ['weapon','core','item'])if(p.unlocks.includes(C.loadouts[choice][slot])){p=store.equip(s,slot,C.loadouts[choice][slot]).profile;s=p.active;}
        if(formation&&C.artilleryCount(p)&&p.battery!==formation){p=store.formation(s,formation).profile;s=p.active;}
        M.begin(s,p);observation=sample?meter(C,M,s):null;
        if(observation){observation.row.materials=p.materials;observation.row.budget=budget(C,level,s.wave,s.seed);}
      }
      applyOrder(M,s,control(s));const previous=s.phase;M.advance(s,.02);observation?.sample(s);
      if(previous==='wave'&&s.phase!=='wave'&&observation)waves.push(observation.finish(s));
      if(s.phase!==previous){const before=copy({attack:p.attack,speed:p.speed,heads:p.heads});p=store.save(s);s=p.active;if(['attack','speed','heads'].some(k=>p[k]>before[k]))growth.push({wave:s.wave,from:before,to:{attack:p.attack,speed:p.speed,heads:p.heads}});}
    }
    const result={level:level+1,replay:isReplay,result:s.phase,lives:s.lives,seconds:round(s.clock),growth,waves,stats:copy(s.stats),unlocks:copy(p.unlocks),end:{attack:p.attack,speed:p.speed,heads:p.heads,materials:p.materials},seed:s.seed,...(formation?{formation}:{}),lesson:p.cannonLesson??null};
    return result;
  }
  for(let level=0;level<=stop;level++){
    const result=fight(level);levels.push(result);if(result.result!=='won')break;
    if(replayAfter.includes(level))for(let i=0;i<2;i++)replays.push(fight(level,true));
  }
  return {gear,seed,controller:'once-per-second visible threat orders; maximum two per wave; free shield gear adjustment',routeVersion:C.routeVersion,encounterVersion:C.encounterVersion??1,levels,replays};
}
