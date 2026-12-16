import assert from 'node:assert/strict';
import {Campaign,play} from './helpers/army-simulation.mjs';

// Low bits cover the complete set of ordered pairs in 12 runs per form.
// Keep the high bits varied for loot. No reward videos or purchased gear.
const seeds=Array.from({length:12},(_,i)=>
  Math.floor((Math.imul(i+1,2654435761)>>>16)/3)*3*65536+(i%4)*4+Math.floor(i/4)*256+i%2);
const profile=Campaign.read(null);
let total=0;
const checks=[];
for(const [scene,level] of [['full',7],...Campaign.stages.map((_,i)=>['campaign',i+1])]){
  const audit=scene==='full'||level===20;
  const policies=audit?['idle','carts','cartsSkill','random','banner','carFirst','command','adaptive']:['idle','command','adaptive'];
  if(level===20)policies.push('hunter');
  const results={};
  if(level>=7)assert.equal(new Set(seeds.map(seed=>Campaign.draw(level,seed).slice(2).join())).size,12);
  for(const policy of policies){
    let wins=0,perfect=0,runs=0,captured=0;
    const durations=[],byTactic={};
    for(const style of ['storm','frost'])for(const bonus of ['blast','pierce']){
      for(const seed of seeds.slice(0,audit?12:4)){
        const {s}=play({policy,scene,level,seed,style,bonus,profile});
        assert.ok(['won','lost'].includes(s.mode),'battle timed out '+[scene,level,policy,seed]);
        runs++;total++;if(s.treasure)captured++;
        const group=byTactic[s.tactics[3]]??={wins:0,lives:0};
        group.lives+=s.lives;
        if(s.mode==='won'){
          group.wins++;wins++;durations.push(Math.round(s.clock));
          if(s.lives===30)perfect++;
        }
      }
    }
    results[policy]={wins,perfect,runs};
    if(policy==='hunter')results[policy].captured=captured;
    if(wins)results[policy].seconds=[Math.min(...durations),Math.max(...durations)];
    if(audit)results[policy].byTactic=byTactic;
  }
  console.log(scene,level,JSON.stringify(results));
  checks.push(()=>{
    assert.equal(results.idle.wins,0,'idle victory '+level);
    assert.ok(results.adaptive.wins>=results.adaptive.runs*.75,'adaptive play '+level);
    if(audit){
      const byFlag=results.banner.byTactic.banner;
      const byCart=results.carFirst.byTactic.banner;
      assert.ok(byFlag.lives>byCart.lives,'flag rush should reward intercepting the banner');
      assert.ok(results.adaptive.byTactic.siege.lives>results.cartsSkill.byTactic.siege.lives||
        results.adaptive.byTactic.siege.lives>results.banner.byTactic.siege.lives,'heavy assault needs focused orders');
      if(level===20){
        assert.ok(results.hunter.captured>0&&results.hunter.captured<results.hunter.runs,'contested bonus');
        assert.ok(results.adaptive.perfect>results.banner.perfect,'one default order should not dominate');
        // The fast script can fit both orders into the warning window.
        // The slow, same-seed cannon-first comparison is in army-command.
        assert.ok(results.adaptive.byTactic.siege.lives>=results.banner.byTactic.siege.lives);
      }
      assert.ok(results.banner.wins>results.random.wins);
      assert.ok(results.adaptive.perfect>results.cartsSkill.perfect);
    }
  });
  if(scene==='campaign'&&level<20){
    const {s}=play({profile,level,style:'frost',bonus:'pierce',policy:'adaptive',seed:264527});
    assert.ok(Campaign.award(profile,s),'prior clear '+level);
  }
}
checks.forEach(check=>check());
console.log(total+' scripted battles passed.');
