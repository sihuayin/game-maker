// Design diagnosis for the throwaway HTML prototype. No production rules change.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const sourceUrl=new URL('../ambush-chain-prototype.html',import.meta.url);
const html=await readFile(sourceUrl,'utf8');
const source=html.match(/<script id="ambush-model">([\s\S]*?)<\/script>/)[1];

function model({isolated=false}={}){
 let code=source;
 if(isolated)code=code.replace(
  '!e.dead&&Math.hypot(e.x-x,e.y-y)<=range',
  "!e.dead&&e.d>=320&&((y<253&&e.route==='north')||(y>=253&&e.route==='south'))&&Math.hypot(e.x-x,e.y-y)<=range"
 );
 code=code.replace('const target=candidates[0];if(!target)return false;',
  'const target=candidates[0];if(!target)return false;(s.audit??=[]).push({kind:"shot",at:s.waveClock,slot:t.slot,weapon:t.type,route:target.route,d:target.d});');
 code=code.replace('e.hp=0;e.dead=true;s.coins+=enemies[e.type].coins;',
  '(s.audit??=[]).push({kind:"kill",at:s.waveClock,source:kind,route:e.route,d:e.d});e.hp=0;e.dead=true;s.coins+=enemies[e.type].coins;');
 const world=vm.createContext({});
 vm.runInContext(code+';this.model=AmbushModel;',world);
 return world.model;
}

const current=model();
const baseline=current.create();
current.build(baseline,4,'ice');
current.start(baseline);
current.switchRoute(baseline);
for(let i=0;i<8000&&baseline.phase==='wave';i++)current.advance(baseline,.025);

function replay(M,{split=false,upgrades=true,chain=true}={}){
 const state=structuredClone(baseline);
 state.chain=chain;
 M.choose(state,'spread');
 if(upgrades){M.upgrade(state,3);M.upgrade(state,1);}
 state.audit=[];
 M.start(state);
 for(let i=0;i<8000&&state.phase==='wave';i++){
  if(split&&!state.gateUsed&&M.snapshot(state).locked.north>=2)M.switchRoute(state);
  M.advance(state,.025);
 }
 function count(kind){return state.audit.filter(event=>event.kind===kind).reduce((counts,event)=>{
  const region=event.d<320?'before-fork':event.route;
  const key=`${event.weapon??event.source}:${region}`;
  counts[key]=(counts[key]??0)+1;
  return counts;
 },{});}
 return {split,upgrades,chain,lives:state.lives,leaks:state.waveLeaks,
  seconds:+state.waveClock.toFixed(3),shots:count('shot'),kills:count('kill'),
  firstCannonShots:state.audit.filter(event=>event.kind==='shot'&&event.weapon==='cannon').slice(0,3)};
}

const isolated=model({isolated:true});
const result={date:'2026-12-09',source:'prototypes/kingdom-defense/ambush-chain-prototype.html',
 sourceSha256:createHash('sha256').update(html).digest('hex'),
 method:'Same post-wave-one snapshot; fixed 0.025s model steps; no player-interest inference.',
 current:[replay(current),replay(current,{split:true}),replay(current,{upgrades:false}),
  replay(current,{split:true,upgrades:false}),replay(current,{chain:false}),replay(current,{split:true,chain:false})],
 counterfactual:{note:'Only changes target eligibility in memory: towers may target only after the fork, on their side of the map. This is a causal probe, not an implemented or recommended invisible gameplay restriction.',
  runs:[replay(isolated),replay(isolated,{split:true})]}};
console.log(JSON.stringify(result,null,2));
