import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
const source=['citadel/config','army/campaign','army/treasury','army/legion','army/evolution','army/command','army/fortunes','army/challenges','army/recruits','army/realm','army/cores','army/model','army/rewards'].map(file=>readFileSync(new URL('../../'+file+'.js',import.meta.url),'utf8')).join('\n');
export const {A,Campaign,Rewards,T,Challenges,E,C,F,R,U,K}=compileFunction(source+'\nreturn {K:ArmyCores,U:ArmyRecruits,R:ArmyRealm,F:ArmyFortunes,E:ArmyEvolution,C:ArmyCommand,Challenges:ArmyChallenges,T:ArmyTreasury,A:Army,Campaign:ArmyCampaign,Rewards:ArmyRewards};')();

export function play({level=7,scene='campaign',seed=1,style='storm',bonus='blast',policy='command',interval=.65,chiefPart='cannon',decide,profile,challenge,day,limit=190}={}){
  const s=challenge?Challenges.start(profile,challenge,level,seed,day):A.start(scene,seed,level,profile?.stars.length,profile);
  s.mode='play';
  let next=0,token=seed,rank=s.rank;
  const rand=()=>((token=Math.imul(1664525,token)+1013904223>>>0)/4294967296);
  const log=[],times=[],waves=[],phases=[];
  let rallies=0;
  while(s.clock<limit&&['play','choose','camp'].includes(s.mode)){
    if(s.mode==='camp')A.resumeEndless(s,s.lives<=20?'heal':'power');
    if(s.mode==='choose'){
      waves.push([s.wave,Math.round(s.clock),s.lives,Math.round(s.xp)]);
      A.choose(s,s.wave===1?style:bonus);
    }
    if(s.clock>=next&&policy!=='idle'&&s.victoryAt===undefined){
      const a=s.units.filter(A.canHit);
      const cart=a.find(u=>u.cart&&(A.moduleOf(u)||u.seal));
      const flag=a.find(u=>u.flag);
      const rider=a.find(u=>u.flank&&u.x<304&&!(u.stun>s.clock));
      next=s.clock+(policy==='random'?1+rand()*3:interval);
      const tactic=s.tactics[s.wave];
      const adaptive=tactic==='siege'?cart||flag||rider:tactic==='flank'?rider||flag||cart:flag||cart||rider;
      const randomOrder=policy==='random'||policy==='randomSteady'&&adaptive;
      const unit=randomOrder?a[Math.floor(rand()*a.length)]:policy==='skills'?null:
        policy==='hunter'?a.find(u=>u.visitor)||adaptive:policy==='adaptive'?adaptive:policy==='carFirst'?cart||flag||rider:
        policy.startsWith('carts')?cart:policy==='banner'?flag||cart||rider:
        policy==='command'?flag||cart||rider||a.find(u=>u.shield):null;
      const skills=policy!=='carts'&&(a.length>=6||cart||flag||policy==='random');
      const move={
        target:!A.selected(s)||policy==='random'?unit:null,
        part:unit?.kind==='boss'&&unit.parts.some(p=>p.kind===chiefPart&&p.hp>0)?chiefPart:undefined,
        rally:!!skills,
        supply:!!skills
      };
      decide?.(s,move,a);
      if(move.target){
        A.order(s,move.target,move.part);
        log.push((s.clock|0)+move.target.kind);
      }
      const previous=s.rally;
      if(move.rally)A.rally(s);
      if(move.supply)A.use(s);
      if(s.rally>previous)rallies++;
    }
    A.tick(s);
    if(s.darkPhase&&phases.at(-1)!==s.darkPhase)phases.push(s.darkPhase);
    if(s.rank!==rank){rank=s.rank;times.push(s.clock|0);}
  }
  return {s,log,times,waves,phases,rallies};
}
