// Economy prototype using the existing battle engine and the approved Double Fords waves.
export function createFordsBudget(engine, content, base, opposed) {
  const dt = 1 / 60;
  const splitTimes = [1, null, 11.75, 10.8, 11.35];
  const rules = { tileSize: 60, towers: content.towers, enemies: content.enemies };
  const opening = [[[3,'barracks'],[4,'flame']],[[0,'barracks'],[1,'ballista']]];
  const items = {
    north: { label:'北桥弩炮升二级', slot:1, type:'upgrade', cost:content.towers.ballista.levels[1].upgradeCost },
    south: { label:'南桥喷火升二级', slot:4, type:'upgrade', cost:content.towers.flame.levels[1].upgradeCost },
    bow: { label:'城堡北侧补弩炮', slot:6, type:'ballista', cost:content.towers.ballista.cost },
    gun: { label:'南岸补火炮', slot:5, type:'cannon', cost:content.towers.cannon.cost },
    arrow: { label:'城堡北侧补箭塔', slot:6, type:'archer', cost:content.towers.archer.cost }
  };
  const paths = {
    north: {label:'北桥优先', buypath:[['north'],['bow']], splits:[true,true]},
    south: {label:'南桥优先', buypath:[['south'],['gun']], splits:[false,true]},
    both: {label:'两桥都升', buypath:[['south','north'],['bow']], splits:[true,true]},
    defer: {label:'打到够钱再升第二座', buypath:[['south'],['bow']], splits:[true,true], timed:{4:'north'}},
    saveForBow: {label:'第四波升南桥，留钱补弩炮', buypath:[['south'],['bow']], splits:[true,true]},
    deferBoth: {label:'两波都等击杀后补强', buypath:[['south'],[]], splits:[true,true], timed:{4:'north',5:'bow'}},
    deferArrow: {label:'两桥已升，末波改买箭塔', buypath:[['south'],['arrow']], splits:[true,true], timed:{4:'north'}},
    repair: {label:'漏怪后补北侧箭塔', buypath:[[],['arrow']], splits:[false,false]},
    noRepair: {label:'漏怪后继续留钱', buypath:[[],[]], splits:[false,false]},
    mergeMiss: {label:'合流火炮但第三波错过拨闸', third:'cannon', thirdSplit:false, buypath:[[],[]], splits:[false,false]},
    merge: {label:'合流火炮保留原路', third:'cannon', buypath:[[],[]], splits:[false,false]},
    skipThird: {label:'第三波留钱补南', third:null, buypath:[['south'],['gun']], splits:[false,true]}
  };

  function purchase(game, slot, type) {
    if (type==='upgrade') return engine.upgradeTower(game,game.towers.find(tower=>tower.slot===slot),content.towers);
    if (type==='barracks') return engine.buildBarracks(game,slot,content.barracks);
    return engine.buildTower(game,slot,type,content.towers);
  }

  function replay({ rate=base.killRewardMultiplier, from=2, third='archer', buypath=[[],[]], splits=[false,false], timed={}, thirdSplit=true }={}) {
    const waves=[...base.waves.slice(0,3),...opposed];
    const level={...base,waves};
    const game=engine.createDefenseState(3,{...level,slots:level.slots,cells:[],obstacles:[],waves:waves.length},level);
    const results=[];
    for(let index=0;index<waves.length&&!game.done;index++){
      const wave=index+1;
      const rateThisWave=wave>=from?rate:base.killRewardMultiplier;
      level.killRewardMultiplier=rateThisWave;
      const row={wave,rate:rateThisWave,start:game.coins,livesBefore:game.lives,spent:0,planned:[],kills:0,bounty:0,
        supply:0,clean:0,leaks:{north:0,south:0},coins:game.coins,turnAt:null};
      const lateActions=buypath[index-3]??[];
      const requested=index<2?opening[index].map(([slot,type])=>({slot,type,label:content.towers[type]?.name??'兵营'})):
        index===2?(third?[{slot:2,type:third,label:'合流'+content.towers[third].name}]:[]):lateActions.map(key=>({...items[key],key}));
      // An unaffordable set is rejected before any gold is spent. Individual actions are replayable separately.
      const price=requested.reduce((sum,item)=>sum+(item.cost??content.towers[item.type]?.cost??content.barracks.cost),0);
      if(price>game.coins){
        row.blocked={cost:price,short:price-game.coins,actions:requested.map(item=>item.label)};
        results.push(row);
        return {rows:results,won:false,blocked:true,lives:game.lives};
      }
      for(const {slot,type,label,key} of requested){
        const before=game.coins;
        const result=purchase(game,slot,type);
        if(!result.ok)throw Error(`第 ${wave} 波 ${label} 无法购买：${result.reason}`);
        row.planned.push({label,key,cost:before-game.coins,t:0});
      }
      row.spent=row.start-game.coins;
      row.reserve=game.coins;

      while(game.countdown>dt+1e-7)engine.advanceDefenseGame(game,dt,rules);
      if(!engine.beginDefenseWave(game))throw Error('无法开始回放');
      const turnAt=index===2&&!thirdSplit?null:index<3?splitTimes[index]:splits[index-3]?splitTimes[index]:null;
      const later=timed[wave];
      row.requestedLater=later??null;
      for(let tick=0;game.phase==='wave'&&!game.done;tick++){
        if(tick>9600)throw Error('回放超时');
        const t=tick*dt;
        if(turnAt!==null&&row.turnAt===null&&t+1e-8>=turnAt&&engine.switchDefenseRouteGate(game))row.turnAt=t;
        if(later&&row.later===undefined&&game.coins>=items[later].cost){
          const item=items[later],before=game.coins;
          if(!purchase(game,item.slot,item.type).ok)throw Error('战中补强失败');
          row.later={label:item.label,t,cost:before-game.coins};
        }
        engine.stepDefenseGame(game,dt,rules,event=>{
          if(event.kind==='goal-contact')row.leaks[event.contact.route]++;
          if((event.kind==='hit'||event.kind==='soldier-hit')&&event.hit?.kind==='enemy-defeated'){
            row.bounty+=event.hit.reward;
            row.kills++;
          }
          if(event.kind==='wave-ended'||event.kind==='finished'){
            row.supply=event.baseReward??0;
            row.clean=event.bonus??0;
          }
        });
        row.duration=(tick+1)*dt;
      }
      row.coins=game.coins;
      row.lives=game.lives;
      results.push(row);
    }
    return {rows:results,won:game.done&&game.lives>0,lives:game.lives};
  }

  return { replay, paths, items };
}
