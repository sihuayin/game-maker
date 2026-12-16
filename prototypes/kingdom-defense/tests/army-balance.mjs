import assert from 'node:assert/strict';
import {Campaign,play} from './helpers/army-simulation.mjs';

// Low bits cover the complete set of ordered pairs in 12 runs per form.
// Keep the high bits varied for loot. No reward videos or purchased gear.
const seeds=Array.from({length:12},(_,i)=>
  Math.floor((Math.imul(i+1,2654435761)>>>16)/3)*3*65536+(i%4)*4+Math.floor(i/4)*256+i%2);
const profile=Campaign.read(null);
const compareOrders=process.argv.includes('--orders');
const keyLevels=[1,3,5,7,10,14,15,19,20];
function orders(level){
  const rows={};
  for(const policy of ['idle','randomSteady','adaptive']){
    const row=rows[policy]={wins:0,lives:0,crowns:0,orders:0,sorties:0,sortiePayoffs:0,runs:0};
    for(const style of ['storm','frost'])for(const bonus of ['blast','pierce'])for(const seed of seeds){
      const {s}=play({level,seed,style,bonus,policy,profile,interval:2.6});
      assert.ok(['won','lost'].includes(s.mode),'battle timed out '+[level,policy,seed]);
      row.runs++;
      row.lives+=s.lives;row.orders+=s.orders;
      if(s.counterattacks)row.sorties++;
      if(s.pushWins||s.holdIntercepts||s.wingIntercepts)row.sortiePayoffs++;
      if(s.mode==='won'){
        row.wins++;
        Campaign.award(structuredClone(profile),s);
        if(s.crownAward)row.crowns++;
      }
    }
    row.lives=+(row.lives/row.runs).toFixed(1);
  }
  assert.equal(rows.idle.wins,0);
  assert.ok(rows.adaptive.lives>rows.randomSteady.lives,'informed orders should preserve the gate at '+level);
  if(level>=19)assert.ok(rows.adaptive.wins>rows.randomSteady.wins,'late wins should depend on orders');
  if(level===7)assert.ok(rows.adaptive.sortiePayoffs>0);
  return rows;
}
function clearForNextLevel(level){
  const {s}=play({profile,level,style:'frost',bonus:'pierce',policy:'adaptive',seed:264527});
  assert.ok(Campaign.award(profile,s),'prior clear '+level);
}
let total=0;
const checks=[];
for(const [scene,level] of [['full',7],...Campaign.stages.map((_,i)=>['campaign',i+1])]){
  if(compareOrders){
    if(scene!=='campaign')continue;
    if(keyLevels.includes(level))console.log(level,JSON.stringify(orders(level)));
    if(level<Campaign.stages.length)clearForNextLevel(level);
    continue;
  }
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
  if(scene==='campaign'&&level<Campaign.stages.length)clearForNextLevel(level);
}
checks.forEach(check=>check());
console.log((compareOrders?keyLevels.length*seeds.length*4*3:total)+' scripted battles passed.');
