'use strict';

const CitadelConfig = (() => {
  // Combat distance is in battlefield coordinates, independent of device size
  // and all permanent attack/speed upgrades.
  const attackRange = 280;
  const routeVersion=6;
  const encounterVersion=2;
  const commandLevels=[6,9,14];
  const commandSpec=(index,field=false)=>index===2||index===4&&field?{version:1,seconds:4,charges:1,...(!field?{training:true}:{})}:commandLevels.includes(index)||[5,10,11,12,16,19].includes(index)||field&&index===18?{version:1,seconds:4,charges:2,...(index===5?{training:true}:{})}:null;
  const legacyRefits={
    hammer:{family:'siege',name:'重锤铁箍',gain:'部件伤害＋40%',cost:'步兵伤害－20%',parts:1.4,infantry:.8,mark:'铁'},
    chisel:{family:'siege',name:'凿盾箭头',gain:'木盾伤害＋65%',cost:'车架伤害－15%',shield:1.65,hull:.85,mark:'凿'},
    shards:{family:'crowd',name:'碎片弹头',gain:'首击溅伤附近2兵',cost:'装填时间＋20%',radius:65,splash:.35,reload:1.2,mark:'散'},
    sparks:{family:'crowd',name:'飞星弹头',gain:'远溅90范围内2兵',cost:'装填时间＋12%',radius:90,splash:.2,reload:1.12,mark:'星'},
    chill:{family:'control',name:'冷凝箭槽',gain:'命中减速1.2秒',cost:'弩炮伤害－12%',slow:1.2,frostExtra:1,power:.88,mark:'霜'},
    resin:{family:'control',name:'黏油箭槽',gain:'命中减速1.8秒',cost:'弩炮伤害－20%',slow:1.8,frostExtra:1.5,power:.8,mark:'油'},
  };
  const previousRefits={
    hammer:{...legacyRefits.hammer,cost:'步兵伤害－10%',infantry:.9},
    chisel:{...legacyRefits.chisel,cost:'车架伤害－8%',hull:.92},
    shards:{...legacyRefits.shards,gain:'首击溅伤附近2兵',cost:'装填时间＋8%',splash:.5,reload:1.08},
    sparks:{...legacyRefits.sparks,cost:'装填时间＋5%',splash:.35,reload:1.05},
    chill:{...legacyRefits.chill,gain:'减速55%，持续1.5秒',cost:'弩炮伤害－6%',slow:1.5,slowFactor:.45,power:.94},
    resin:{...legacyRefits.resin,gain:'减速65%，持续1.8秒',cost:'弩炮伤害－10%',slowFactor:.35,power:.9},
  };
  const refits={...previousRefits,chisel:{...previousRefits.chisel,gain:'木盾伤害＋200%',shield:3}};
  // Field campaigns roll one card per role. Keep older refits and their
  // tradeoffs intact for existing runs and the original ruleset.
  const evolutions={
    thunder:{family:'crowd',name:'雷霆弩箭',mark:'雷',gain:'首击电弧跳向两名敌兵',cost:'各受35%伤害',radius:105,splash:.35,chain:true},
    ember:{family:'crowd',name:'连环爆破',mark:'焰',gain:'首击再爆一次',cost:'近处最多3兵受45%伤害',radius:62,splash:.45,targets:3},
    glacier:{family:'control',name:'冰霜爆破',mark:'冰',gain:'首击扩散冰霜',cost:'附近3兵减速40% · 1.6秒',radius:85,ice:1.6,targets:3},
    bind:{family:'control',name:'缠藤箭',mark:'藤',gain:'命中减速55%',cost:'对步兵和战车持续1.4秒',slow:1.4,slowFactor:.45,frostExtra:.5},
    breach:{family:'siege',name:'碎甲锥',mark:'破',gain:'拆部件增伤22%',cost:'木盾、号角、投石架',component:1.22},
    finish:{family:'siege',name:'裂车重击',mark:'裂',gain:'车架低于半血时',cost:'对车架增伤35%',finish:1.35},
  };
  // A pairing is evaluated against the equipped gear, never stored as a
  // permanent unlock. Swapping equipment between waves can change the match.
  const pairings={
    glacier:{item:'frost',name:'冰裂飞溅',color:'#91e7ff',detail:'冰环击中已减速兵，追加30%伤害'},
    bind:{item:'bomb',name:'藤火连印',color:'#ffbf72',detail:'缠藤命中，附近另1兵挂印'},
    thunder:{item:'frost',name:'霜雷连锁',color:'#8df3ff',detail:'寒霜多跳1兵，冻结多跳2兵'},
    ember:{item:'bomb',name:'双重殉爆',color:'#ff984b',detail:'印记爆炸后追加半威力余爆'},
    breach:{weapon:'pierce',name:'贯穿碎盾',color:'#ffdb72',detail:'破盾时碎片横扫同路步兵'},
    finish:{item:'frost',name:'冰裂重击',color:'#bcacff',detail:'受控车架额外受到20%伤害'},
  };
  function pairHint(id){
    const rule=pairings[id];
    if(!rule)return '';
    return rule.item?items[rule.item].name:weapons[rule.weapon].name;
  }
  function pairing(p,id){
    const rule=pairings[id];
    if(rule&&(rule.item?p.item===rule.item:p.weapon===rule.weapon))return rule;
    return null;
  }
  const refitSpec=(id,version=3)=>(version===1?legacyRefits:version===2?previousRefits:version===4?evolutions:refits)[id]??null;
  function evolutionOffer(index,seed,refreshed=false){
    if(index<2)return null;
    const roll=lootRoll(seed,index+1);
    return [['thunder','ember'],['glacier','bind'],['breach','finish']].map((pair,i)=>pair[((roll>>>i)&1)^(refreshed?1:0)]);
  }
  const cargo={
    haste:{name:'急速齿轮',mark:'速',brief:'装填快35% · 6秒',color:'#ffae50'},
    gem:{name:'冰霜宝石',mark:'冰',brief:'冻住近兵1.3秒',color:'#7de6ff'},
    horn:{name:'王国号角',mark:'令',brief:'补40%士气',color:'#f6d67b'},
    storm:{name:'雷霆核心',mark:'雷',brief:'4次命中连锁3兵',color:'#cfabff',grade:'史诗'},
    salvo:{name:'皇家弹药箱',mark:'箭',brief:'各路追加3箭',color:'#f6b1fc',grade:'史诗'},
    seal:{name:'王国圣印',mark:'圣',brief:'弩炮增伤50% · 5秒',color:'#ffdb66',grade:'传说'},
    timber:{name:'工料箱',mark:'材',brief:'提前收取8工料',color:'#ade6a0'},
    relic:{name:'王冠宝箱',mark:'冠',brief:'王冠碎片＋1',color:'#ffcf55'},
  };
  const pocket=['haste','gem','horn'];
  const rareCargo=['storm','salvo','seal'];
  // Zero-based maps. The timer starts when the leading part enters range.
  const goldConvoys={3:4,10:7,16:4};
  function goldPrize(index,haul,seed){
    const choices=rareCargo.filter(id=>id!==haul.reserve&&id!==haul.drop);
    return choices[lootRoll(seed^0x3cf47d61,index+1)%choices.length];
  }
  const carryable=[...pocket,...rareCargo];
  const jewels=[
    {name:'余辉',effect:'齐射结束追击一箭'},
    {name:'鼓舞',effect:'每关首拆战车加12士气'},
    {name:'皇家齐射',effect:'齐射开始时各路加射两箭'},
  ];
  // Only previously unsearched maps advance the guarantee. Flag awards
  // apply once each, independently of the normal crown and gear rolls.
  function cacheOutlook(p){
    const history=p.arsenal?.caches??[];
    const award=p.arsenal?.standards?.find(id=>!history.some(t=>t.award===id));
    let remaining=4;
    for(let i=history.length-1;i>=0&&!history[i].id&&remaining>1;i--)remaining--;
    return {award,remaining:award?1:remaining,unopened:levels.length-6-history.length};
  }
  function cacheRoll(p,index,seed){
    if(!p.fieldRecords||index<6)return null;
    const history=p.arsenal.caches??[],prior=history.find(t=>t.level===index);
    if(prior)return prior.spent?null:prior;
    const {award,remaining}=cacheOutlook(p);
    const roll=lootRoll(seed^0x63cb1e29,index+1);
    const id=award==='oak'||roll%100<5?'seal':remaining===1||roll%100<25?['storm','salvo'][(roll>>>12)&1]:null;
    return {level:index,id,...(award?{award}:{})};
  }
  // Mechanics use separate salts so taking loot cannot reroll encounters,
  // rocket crates, equipment or the next wave.
  function cargoDraw(seed,wave,pity){
    const roll=lootRoll(seed^0x4572c8a1,wave);
    return wave===1?pocket[roll%3]:pity>=2||roll%100<30?'relic':'timber';
  }
  function relics(p){
    const ledger=p.arsenal?.treasures??[];
    const count=ledger.filter(t=>t.id==='relic').length;
    let pity=0;
    for(let i=ledger.length-1;i>=0&&pity<2&&ledger[i].id==='timber';i--)pity++;
    return {count,rank:Math.min(3,Math.floor(count/2)),pity};
  }
  function refitOffer(index,seed){
    if(!commandLevels.includes(index))return null;
    let x=((seed>>>0)^Math.imul(index+1,0x45d9f3b)^0x6d2b79f5)>>>0;
    const next=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0;};
    return [['hammer','chisel'],['shards','sparks'],['chill','resin']].map(pair=>pair[next()%2]).sort((a,b)=>refits[a].family.localeCompare(refits[b].family));
  }
  const artillery={enabled:true,attack:6,minHeads:2,radius:64,power:3.6,splash:.34,reload:1.8,speed:310};
  const rocket={enabled:true,rounds:3,chance:25,pity:3,power:4.4,splash:.4,radius:78,speed:360,rest:24};
  const rocketStock=seed=>({version:2,ammo:0,rng:(seed>>>0)||0x6d2b79f5,misses:0,boxes:0,rest:0});
  const blueprints={
    twin:{name:'双生连击',glyph:'pierce',line:'追加两枚重矢',role:'集火拆车',school:'royal'},
    fire:{name:'地狱烈焰',glyph:'blast',line:'点燃至多3兵',role:'倒下时殉爆',school:'blaze'},
    meteor:{name:'流星弹雨',glyph:'rally',line:'各路追加1箭',role:'同时守多路',school:'royal'},
    chain:{name:'雷霆连锁',glyph:'wave',line:'跳击至多4兵',role:'优先打近兵',school:'storm'},
    ice:{name:'冰封领域',glyph:'frost',line:'冻住目标与近兵',role:'截停快兵和战车',school:'frost'},
    seeker:{name:'追踪火箭',glyph:'blast',line:'追击最前方目标',role:'不消耗库存',school:'blaze'}
  };
  function blueprintOffer(level,seed){
    const pool=Object.keys(blueprints),offer=[];
    // Sample without replacement using a separate stream from loot.
    for(let i=0;i<3;i++)offer.push(pool.splice(lootRoll(seed^0x16a74937,level*3+i+1)%pool.length,1)[0]);
    return offer;
  }
  const fury={duration:6,goal:100};
  // The three waves share one morale price, even after refits and replays.
  const rally={duration:4,rate:2,part:4,hull:8};
  // Each standard modifies a manual rally only. The ordinary gear slot stays free.
  const standards=[
    {id:'snow',level:5,name:'霜羽旗',glyph:'frost',color:'#70cdde',rule:'单次齐射击败20兵',effect:'范围内冻兵0.8秒',freeze:.8},
    {id:'sun',level:9,name:'破阵旗',glyph:'pierce',color:'#ed8750',rule:'末波集火断援，全关来援≤3',effect:'拆盾、角、炮架增伤35%',power:1.35},
    {id:'oak',level:14,name:'坚城旗',glyph:'tower-details',color:'#a4ce78',rule:'末波集火停掉两路投石',effect:'抵挡一次撞城或投石8点',guard:8},
  ];
  const standard=id=>standards.find(f=>f.id===id);
  const keeps=['边境哨所','石墙堡垒','双塔要塞','王城金堡','加冕王城'];
  const keepTier=p=>p.fieldRecords?Math.min(keeps.length-1,Math.floor(p.cleared.length/5)):0;
  function moraleCost(index){
    const waves=levels[index].waves;
    return Math.round(waves.reduce((sum,w)=>sum+w.count+w.vehicles.length*(rally.part+rally.hull),0)/3*(index===0?.55:.8));
  }
  const spoils={
    gear:{name:'狂热齿轮',brief:'装填加快20%',duration:4},
    ice:{name:'冰霜结晶',brief:'命中减速40%',duration:4},
    banner:{name:'王国战旗',brief:'同路齐射增伤25%',duration:5},
    repair:{name:'修复木箱',brief:'修复城防',duration:0},
  };
  // One independent roll per wave. Same encounter retries keep the draw and
  // never consume the persistent rocket or equipment random sequence.
  function lootRoll(seed,wave){
    let x=(seed^Math.imul(wave,0x9e3779b9))>>>0;
    x=Math.imul(x^(x>>>16),0x7feb352d);
    x=Math.imul(x^(x>>>15),0x846ca68b);
    return (x^(x>>>16))>>>0;
  }
  function expeditionDrop(seed,wave){
    const x=lootRoll(seed,wave);
    return x%100<60?Object.keys(spoils)[(x>>>12)%4]:null;
  }
  const rocketLimit=level=>(level+1)%5===0?2:1;
  const upgradeRocketStock=r=>r.version===1?{...r,version:2,rest:0}:{...r};
  function validRocketStock(r){return !!r&&[1,2].includes(r.version)&&Number.isInteger(r.ammo)&&r.ammo>=0&&r.ammo<=rocket.rounds&&Number.isInteger(r.rng)&&r.rng>0&&r.rng<=4294967295&&Number.isInteger(r.misses)&&r.misses>=0&&r.misses<=rocket.pity&&Number.isSafeInteger(r.boxes)&&r.boxes>=0&&(r.version===1?r.rest===undefined:Number.isFinite(r.rest)&&r.rest>=0&&r.rest<=rocket.rest)&&Object.keys(r).every(k=>['version','ammo','rng','misses','boxes',...(r.version===2?['rest']:[])].includes(k));}
  const artilleryCount=p=>Number(artillery.enabled&&p.attack>=artillery.attack&&(p.heads??1)>=artillery.minHeads);
  const usesArtillery=p=>!!artilleryCount(p)&&p.battery!=='bows';
  const cannonHead=(p,head)=>p.artillery===1&&head===0;
  const batteryName=p=>p.artillery===1?'弩炮阵地':appearance(p).name;
  const formations={bows:{name:'全弩阵',detail:'连续射击 · 贯穿拆车'},mixed:{name:'弩炮阵',detail:'炮击清群 · 弩箭补刀'}};
  function cannonForm(p){const tier=p.attack>=18?3:p.attack>=15?2:p.attack>=10?1:0;return {tier,name:['守城炮','包铁重炮','远征重炮','王旗重炮'][tier]};}
  const cannonReload=p=>+(interval(p.speed,p.heads)*artillery.reload).toFixed(3);
  function cannonLesson(plan){
    const result=JSON.parse(JSON.stringify(plan)),group=result.queue.filter(q=>!q.kind&&!q.elite&&q.type==='foot').slice(0,9);
    if(group.length<3)return null;
    const lane=group[0].lane,at=Math.min(...group.map(q=>q.at));
    group.forEach((q,i)=>{q.lane=lane;q.at=+(at+Math.floor(i/3)*.12).toFixed(3);q.flank=[-12,0,12][i%3];if(q.stage)q.stage='advance';});
    result.groups=result.groups.flatMap(g=>{const units=result.queue.filter(q=>q.stage===g.id);return units.length?[{...g,count:units.length,at:plan.pacingVersion?g.at:Math.min(...units.map(q=>q.at)),lanes:[...new Set(units.map(q=>q.lane))]}]:[];});
    result.queue.sort((a,b)=>a.at-b.at);result.lesson={lane,count:group.length};return result;
  }
  const vehicles = {
    supply:{name:'运兵辎重车',speed:27,impact:4,stop:0,color:'#9a7847',entryWindup:1.5},
    ram:{name:'撞城盾车',speed:30,impact:5,stop:0,color:'#86734f'},
    siege:{name:'投石攻城车',speed:24,impact:5,stop:205,color:'#7d8062'},
  };
  const directions = {
    west: {name: '西路', x: 25, y: 310}, north: {name: '北路', x: 530, y: 22},
    east: {name: '东路', x: 1015, y: 310}, south: {name: '南路', x: 530, y: 578},
  };
  const weapons = {
    base: {name: '守城单弩', detail: '重箭点杀，优先瞄准一个目标'},
    pierce: {name: '长臂贯穿', detail: '箭路贯穿木盾、车架与后排'},
    fan: {name: '三联散射', detail: '三弩分射，覆盖一条路上的多个目标'},
  };
  const cores = {none: {name: '普通箭'}, return: {name: '回旋箭', detail: '重箭折返，回程再次命中'}, split: {name: '裂箭', detail: '命中分出两枚追踪副箭'}};
  const items = {
    none: {name: '未装备'}, frost: {name: '寒霜箭囊', detail: '命中步兵或载具：减速40%，持续2秒'},
    bomb: {name: '殉爆印记', detail: '每轮首名命中敌人挂弹，6秒内击毁会炸伤周围'},
    breaker: {name:'破城铁矢',detail:'对车辆部件伤害+60%，对重甲兵忽略护甲'},
    splinter: {name:'碎盾弹头',detail:'打碎盾板时，木片横扫附近步兵'},
  };
  const shieldSalvage={item:'splinter',level:6,rule:'末波用集火打断一次盾车冲锋并守住'};
  const loadouts={
    siege:{name:'穿盾拆车',weapon:'pierce',core:'return',item:'breaker',detail:'贯穿回旋拆车破甲；密集兵潮需注意漏兵'},
    swarm:{name:'连爆清群',weapon:'fan',core:'split',item:'bomb',detail:'散射裂箭引发殉爆；厚盾重车需要更久'},
    control:{name:'寒霜留敌',weapon:'pierce',core:'return',item:'frost',detail:'减速争取拆解时间；爆发清场较慢'},
  };
  const showcases={
    'heads-2':{kind:'heads',title:'双弩试阵',brief:'多路同时接敌',result:'双路分守已兑现'},
    'heads-3':{kind:'heads',title:'三弩试阵',brief:'多路同时接敌',result:'多路分守已兑现'},
    'heads-4':{kind:'heads',title:'四弩试阵',brief:'多路同时接敌',result:'多路分守已兑现'},
    evolution:{kind:'evolution',title:'弹道试阵',brief:'进化弹道 · 下一波展开',result:'进化弹道已展开'},
    'cannon-1':{kind:'cannon',title:'重炮试阵',brief:'密集步兵 · 试试范围炮击',result:'重炮清群已兑现'},
    'breaker-2':{kind:'breaker',title:'铁矢Ⅱ试阵',brief:'拆下部件 · 首次裂损车架',result:'铁矢Ⅱ · 车架裂损'},
    'bomb-2':{kind:'bomb',title:'殉爆Ⅱ试阵',brief:'密集来敌 · 试试印记接力',result:'殉爆Ⅱ · 印记已接力'},
    'frost-2':{kind:'frost',title:'寒霜Ⅱ试阵',brief:'连续命中 · 试试冻结敌车',result:'寒霜Ⅱ · 敌军已冻结'},
  };
  function showcasePlan(plan,p,home){
    const pending=id=>p.showcases?.[id]==='pending',foot=plan.queue.filter(q=>!q.kind&&!q.elite&&q.type==='foot'),lanes=[...new Set(foot.map(q=>q.lane))];
    const gear=`${p.item}-2`,head=`heads-${p.heads}`;
    const id=itemRank(p)>=2&&pending(gear)?gear:pending(head)&&lanes.length>=Math.min(p.heads,3)?head:pending('evolution')&&['pierce','fan'].includes(p.weapon)?'evolution':pending('cannon-1')&&usesArtillery(p)?'cannon-1':null;
    if(!id)return null;
    const kind=showcases[id].kind,cars=plan.queue.filter(q=>q.kind==='vehicle');
    if(kind==='breaker'&&!cars.some(q=>q.shield||q.horn||q.fire)||kind==='frost'&&!cars.some(q=>q.hp>power(p.attack)*4))return null;
    if((kind==='heads'||kind==='bomb'||kind==='evolution'||kind==='cannon')&&foot.length<3)return null;
    const result=JSON.parse(JSON.stringify(plan)),group=result.queue.filter(q=>!q.kind&&!q.elite&&q.type==='foot').slice(0,kind==='heads'?Math.min(p.heads,lanes.length)*4:9);
    let used=lanes;
    if(kind==='heads'){
      used=lanes.slice(0,p.heads);const travel=lane=>entryDistance(route(home,lane),attackRange)/troops.foot.speed;
      const arrive=Math.max(...used.map(travel))+Math.min(...group.map(q=>q.at));
      const ticks=lane=>Math.ceil(travel(lane)/.02-1e-7)*.02,contact=Math.ceil(arrive/.02)*.02;
      group.forEach((q,i)=>{q.lane=used[i%used.length];q.at=+(contact-ticks(q.lane)+Math.floor(i/used.length)*.4).toFixed(3);});
      for(const q of result.queue.filter(q=>!q.kind&&!q.elite&&!group.includes(q))){const t=entryDistance(route(home,q.lane),attackRange)/troops[q.type].speed;if(q.at+t<contact+.2)q.at=+(contact+.2-t).toFixed(3);}
    }else if(kind==='bomb'||kind==='evolution'||kind==='cannon'){
      used=[group[0].lane];const at=Math.min(...group.map(q=>q.at));
      group.forEach((q,i)=>{q.lane=used[0];q.at=+(at+Math.floor(i/3)*.12).toFixed(3);q.flank=[-12,0,12][i%3];});
      if(kind==='cannon'&&plan.royalVersion){
        const contact=entryDistance(route(home,used[0]),attackRange)/troops.foot.speed+at;
        for(const q of result.queue.filter(q=>!q.kind&&!group.includes(q))){const travel=entryDistance(route(home,q.lane),attackRange)/troops[q.type].speed;if(q.at+travel<contact+3)q.at=+(contact+3-travel).toFixed(3);}
      }
    }else used=[...new Set(cars.map(q=>q.lane))];
    result.groups=result.groups.flatMap(g=>{const units=result.queue.filter(q=>q.stage===g.id);return units.length?[{...g,count:units.length,at:plan.pacingVersion?g.at:Math.min(...units.map(q=>q.at)),lanes:[...new Set(units.map(q=>q.lane))]}]:[];}).sort((a,b)=>a.at-b.at);
    result.queue.sort((a,b)=>a.at-b.at);result.showcase={id,lanes:used,...(['breaker','bomb','frost'].includes(kind)?{feedbackVersion:1}:{})};return result;
  }
  const challenges=[{id:'first-watch',name:'初守城门',field:'waves',goal:1,item:'frost'},
    {id:'shield-breaker',name:'破盾工匠',field:'shields',goal:4,item:'breaker'},
    {id:'crowd-control',name:'清剿卫士',field:'kills',goal:60,item:'bomb'}];
  const replayGoals=[
    {id:'convoy-time',level:6,name:'迅速拆车',metric:'seconds',limit:105,advancedLimit:90,unit:'秒',rule:'守住三波，出兵至清场不超过105秒',hint:'包含远端行军；准备与回收不计入，旧路成绩保留'},
    {id:'cut-supply',level:9,name:'阻断增援',metric:'reinforcements',limit:12,advancedLimit:6,unit:'名',rule:'守住三波，累计来援不超过12名',hint:'先断号角、快速拆车或范围波及，都能减少来援'},
    {id:'silence-stones',level:14,name:'压制投石',metric:'stoneHits',limit:5,advancedLimit:3,unit:'次',rule:'守住三波，投石命中城堡不超过5次',hint:'先废炮或尽快拆车；已发出的威胁仍需处理'},
  ];
  const replayGoal=level=>replayGoals.find(g=>g.level===level);
  const goalValue=(s,g)=>g.metric==='seconds'?Math.round(s.clock*100)/100:g.metric==='reinforcements'?s.stats.reinforcements:s.stats.castleHits;
  const troops={foot:{name:'步兵',speed:34,armor:0},runner:{name:'疾跑兵',speed:67,armor:0},heavy:{name:'重甲兵',speed:25,armor:14}};
  const chapters = ['边境立足','边境反攻','王城决战','远征反攻'];
  const maxRank = 12;
  const expeditionRank=18;
  const armoryUpgrades=[
    {level:14,item:'breaker',rank:2,name:'破城铁矢Ⅱ',detail:'拆毁一个部件，整车首次裂损8%'},
    {level:16,item:'bomb',rank:2,name:'殉爆印记Ⅱ',detail:'爆炸给附近一名步兵传递印记，最多接力一代'},
    {level:18,item:'frost',rank:2,name:'寒霜箭囊Ⅱ',detail:'四次有效首击冻结0.6秒，解冻后4秒免冻'},
  ];
  function guardReward(p,index){const upgrade=armoryUpgrades[0];return index>=13&&index<=14&&!p.cleared.includes(14)?{...upgrade,preview:true}:null;}
  function armoryPreview(p,index){const u=armoryUpgrades.find(u=>index>=u.level-1&&index<=u.level&&!p.cleared.includes(u.level));return u?{...u,preview:true}:null;}
  const battlePattern=(index,seed)=>[14,19].includes(index)?{version:index===19?2:1,id:(seed>>>1)&1}:null;
  const validPattern=(p,index)=>!!p&&[0,1].includes(p.id)&&(p.version===1&&[14,19].includes(index)||p.version===2&&index===19)&&Object.keys(p).every(k=>['version','id'].includes(k));
  function patternPlan(index,wave,plan,pattern){
    if(!pattern||![14,19].includes(index))return plan;
    plan.pattern={...pattern};if(pattern.id===0&&!(pattern.version===2&&wave===3))return plan;
    const level=levels[index],travel=q=>entryDistance(route(level.home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed),arrival=q=>q.at+travel(q),arrive=(q,t)=>{q.at=+Math.max(0,t-travel(q)).toFixed(3);};
    const guns=plan.queue.filter(q=>q.kind&&q.fire),horn=plan.queue.find(q=>q.kind&&q.horn&&!q.fire),first=Math.min(...guns.map(arrival));
    // New post-clear finales let the existing horn contest the first battery.
    // Saved v1 patterns retain their original next-wave arrivals on rematch.
    if(pattern.id===0){if(horn)arrive(horn,first+2);}else{
      if(horn){arrive(horn,first);horn.stage='advance';}
      for(const q of guns){arrive(q,arrival(q)+2);q.stage='escort';}
      for(const q of plan.queue.filter(q=>!q.kind&&q.stage==='escort'))arrive(q,arrival(q)+1);
    }
    const titles=pattern.id===0?['投石压境','号角夹击','破阵清剿']:[horn?'号角抢阵':'前锋接敌','兵炮护送','侧路清剿'];
    plan.groups=plan.groups.map((g,i)=>{const units=plan.queue.filter(q=>q.stage===g.id);return {...g,title:titles[i],at:+Math.min(...units.map(arrival)).toFixed(3),count:units.filter(q=>!q.kind).length,lanes:[...new Set(units.map(q=>q.lane))]};}).sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);return plan;
  }
  const patternName=p=>p?.id===1?'护送抢阵':'炮击先遣';
  function refitContext(id,plan,profile,version=3){
    const r=refitSpec(id,version),cars=plan.queue.filter(q=>q.kind),shield=cars.some(q=>q.shield),horn=cars.some(q=>q.horn),gun=cars.some(q=>q.fire);
    if(r.shield&&cars.some(q=>q.shield&&q.rush))return '只增木盾伤害 · 破盾可止冲锋';
    if(r.family==='siege')return r.shield?(shield?(gun?'只增木盾伤害 · 炮架不受益':horn?'只增木盾伤害 · 号角不受益':'木盾仍挡箭 · 破盾更快'):'本波没有木盾 · 加成用不上'):gun?'部件增伤 · 可加快废炮':horn?'部件增伤 · 可加快断援':'部件增伤 · 可加快拆车';
    if(r.family==='crowd')return profile.weapon==='fan'?'散射再补溅伤 · 留意装填变慢':'首击补两兵 · 木盾会挡溅伤';
    return profile.item==='frost'?'与寒霜叠用 · 延长留敌':'命中留敌 · 伤害略降';
  }
  const itemRank=(p,item=p.item)=>(item===p.item?p.itemTier:undefined)??p.arsenal?.ranks?.[item]??1;
  const itemName=(p,item=p.item)=>items[item].name+(itemRank(p,item)>1?'Ⅱ':'');
  const growthLimit=p=>p.cleared?.includes(14)?expeditionRank:maxRank;
  // First five IDs and geometries stay stable for existing in-flight saves.
  // All encounters reuse the same kingdom images and vector siege parts.
  const plans = [
    ['river-keep','河畔老家',780,330,['west','north'],'intro',10,32,130],
    ['crossroad','十字哨堡',520,310,['west','north','east'],'cross',20,46,320],
    ['horn-height','高地号角',360,360,['north','east','south'],'horn',24,62,480],
    ['supply-ring','辎重包围',530,300,['west','north','east','south'],'swarm',32,70,650],
    ['kingdom-ring','王城合围',535,300,['west','north','east','south'],'breakthrough',30,88,900],
    ['wind-pass','疾风隘口',750,320,['west','north','south'],'rush',32,112,1150],
    ['iron-road','铁盾长道',350,340,['north','east','south'],'armor',30,128,1450],
    ['twin-horns','双号辎重',520,320,['west','north','east'],'horn',38,138,1700],
    ['four-beacons','四面烽火',530,300,['west','north','east','south'],'swarm',48,140,1950],
    ['siege-ridge','断援高地',380,330,['north','east','south'],'relief',40,158,2400],
    ['shadow-march','疾影夹击',760,320,['west','north','south'],'rush',44,178,2750],
    ['iron-convoy','重甲车阵',530,300,['west','north','east','south'],'armor',40,204,3250],
    ['horn-blockade','断援围城',360,340,['north','east','south'],'horn',50,218,3700],
    ['royal-approach','王城前哨',530,300,['west','north','east','south'],'siege',48,238,4200],
    ['last-citadel','最后堡垒',535,300,['west','north','east','south'],'finale',56,270,6400],
    ['shield-sortie','破盾出征',360,340,['north','east','south'],'breakthrough',52,210,4700],
    ['horn-camp','双角营地',520,320,['west','north','east'],'horn',54,230,8000],
    ['blast-slope','连爆长坡',530,300,['west','north','east','south'],'swarm',108,205,3600],
    ['wind-escort','疾风护送',750,320,['west','north','south'],'rush',48,220,4800],
    ['frost-breakout','冰弩破围',530,300,['west','north','east','south'],'siege',62,260,7800],
  ];
  const themes={
    intro:{color:'#819776',titles:['初次接敌','木盾来袭','守住老家'],brief:'城防自动开火，波后回收工料自动提升攻击、攻速与弩头。'},
    cross:{color:'#7b9071',titles:['双路分守','盾车与快兵','三路攻城'],brief:'快兵与盾车分路推进，弩头不足时轮转补防。'},
    horn:{color:'#92967b',titles:['号角先遣','辎重增援','断援之战'],brief:'号角尚在就会持续出兵；断援、控场与拆车都可应对。'},
    swarm:{color:'#84966e',titles:['兵潮试探','侧翼夹击','四路合围'],brief:'密集步兵与快兵混编，殉爆清群或散射控场。'},
    siege:{color:'#7e8d76',titles:['投石阵地','重甲护送','攻城总攻'],brief:'投石车架设后轰城，可优先废炮或集中拆车。'},
    rush:{color:'#8c9b74',titles:['疾跑斥候','错峰突袭','追击之战'],brief:'总攻出现耐打的金标疾跑队；寒霜留敌、集中火力或连爆都可应对。'},
    armor:{color:'#89937d',titles:['盾车先行','铁甲护卫','重车冲城'],brief:'总攻出现耐打的金标重甲队；重箭、贯穿和铁矢适合拆甲。'},
    breakthrough:{color:'#7e8d76',titles:['盾阵接敌','重盾护送','破盾突围'],brief:'厚木盾护送车队推进；盾碎后车架暴露，贯穿与铁矢更擅长突破。'},
    relief:{color:'#92967b',titles:['辎重扎营','双路增援','断援解围'],brief:'辎重在射程内驻扎、每次补入三兵；断号角即停援，也可直接拆车。'},
    finale:{color:'#788a72',titles:['四面压境','断援废炮','最后一战'],brief:'双路投石同时压境，号角持续出兵；可先废炮、断援或拆车。'},
  };
  const legacyLevels=plans.map(([id,name,x,y,lanes,kind,count,hp,vehicleHp],index)=>{
    const chapter=Math.floor(index/5),theme=themes[kind],isFinal=kind==='finale';
    const waves=Array.from({length:3},(_,w)=>{
      const active=kind==='intro'?(w===0?['west']:lanes):lanes.slice(0,w===2?lanes.length:Math.min(lanes.length,2+(['siege','relief'].includes(kind)||isFinal?1:0)));
      const mainLane=active[(w+index)%active.length],hasHorn=['cross','horn','swarm','siege','relief','finale'].includes(kind)&&!(kind==='cross'&&w===0);
      const fire=isFinal?2.2-w*.6:kind==='siege'?(chapter===2?Math.max(2.5,3.6-w*.5):Math.max(3.2,6-chapter*1.05-w*.55)):0;
      const hull=Math.round(vehicleHp*(1+w*.24)),shield=kind==='intro'?(w===0?0:65+w*20):Math.round(hull*(kind==='armor'?.5:.27));
      const vehicles=[{kind:'vehicle',at:3,type:fire?'siege':hasHorn?'supply':'ram',lane:mainLane,hp:hull,shield,horn:hasHorn?Math.round(45+index*8+w*10):0,
        spawn:Math.max(2,4.8-chapter*.7-(kind==='horn'?.9:0)-w*.25),fire,stop:fire?(chapter===2?260:235):0,armor:kind==='armor'||chapter===2?18+chapter*3:0,cannonHp:fire?Math.round(hull*(chapter===2?.62:.48)):0}];
      if(index>=1||w===2)vehicles.push({at:9,type:'ram',lane:active.find(l=>l!==mainLane)??mainLane,hp:Math.round(hull*.45),shield:Math.round(shield*.5),horn:0,armor:kind==='armor'?20:0});
      if((kind==='horn'&&index>=7)||(chapter>=1&&w===2))vehicles.push({at:14,type:'supply',lane:active.at(-1),hp:Math.round(hull*.48),shield:0,horn:65+index*4,spawn:3.5});
      // Opposing batteries create a choice between silencing stone fire and
      // destroying the horn-bearing hull. Existing parts need no new art.
      if(isFinal)vehicles.push({at:3,type:'siege',lane:active.find(l=>l!==mainLane),hp:Math.round(hull*.9),shield,horn:0,fire,stop:260,armor:24,cannonHp:Math.round(hull*.56)});
      for(const v of vehicles){
        if(kind==='horn'&&index>=7&&v.type==='supply'){v.hp=Math.round(v.hp*1.6);v.burst=3;v.spawnIn=3.6;v.spawn=Math.max(2.2,v.spawn-.5);}
        if(chapter===2){v.hp=Math.round(v.hp*(1+(index-9)*.12));if(v.fire)v.cannonHp=Math.round(v.hp*(isFinal?.27:.34));}
      }
      // Chapter tests use the same parts with different threats. Supplies stay
      // in bow range, so disabling a horn and destroying its hull are distinct
      // solutions; neither needs a new item or a precision aiming action.
      if(kind==='breakthrough')for(const v of vehicles){v.hp*=3;v.shield=Math.round(v.hp*.9);v.armor=12;}
      if(kind==='armor')for(const v of vehicles){v.hp*=4;v.shield=Math.round(v.hp*.85);}
      if(kind==='horn'&&index>=7)for(const v of vehicles)if(v.type==='supply'){
        v.stop=225;v.horn=240+w*60;v.hp=Math.round(v.hp*(chapter===2?1.7:2));
        if(chapter===2||w===2)v.reinforcement={type:'runner',hp:Math.round(hp*(1+w*.12))};
      }
      if(kind==='relief'){
        const escorts=vehicles.filter(v=>v.type==='ram');
        const supplies=Array.from({length:w===0?1:2},(_,i)=>({type:'supply',lane:active[(active.indexOf(mainLane)+i)%active.length],hp:Math.round(hull*(i?4.2:5.8)),shield:Math.round(hull*.2),horn:650+w*100,spawn:1.8-w*.2,spawnIn:3.6,burst:3,stop:225,armor:18,reinforcement:{type:'runner',hp:Math.round(hp*(1+w*.12))}}));
        vehicles.splice(0,vehicles.length,...supplies,...escorts);
        for(const v of supplies)v.hp=Math.round(v.hp*.84);
      }
      if(isFinal)for(const v of vehicles)if(v.fire)v.hp=Math.round(v.hp*.85);
      if(index===13)for(const v of vehicles)if(v.fire){v.fire=2.4-w*.6;v.fireIn=.6;v.cannonHp=Math.round(v.hp*.28);}
      if(index>=15){
        const n=index-15,h=1+w*.16,lane=active[(index+w)%active.length],other=active.find(l=>l!==lane);
        const ram=(lane,hp,shield)=>({type:'ram',lane,hp:Math.round(hp*h),shield:Math.round(shield*h),horn:0,armor:18});
        const supply=(lane,hp)=>({type:'supply',lane,hp:Math.round(hp*h),shield:520,horn:850+w*150,spawn:2.4-w*.25,spawnIn:3.6,burst:3,stop:225,armor:18,reinforcement:{type:'runner',hp:Math.round(165*h)}});
        const next=n===0?[ram(lane,4700,2600),ram(other,3000,1600)]:n===1?[supply(lane,8000),supply(other,7000),ram(active.at(-1),2100,700)]:n===2?[ram(lane,3600,700),ram(other,2200,600)]:n===3?[ram(lane,4800,1900),supply(other,6200)]:[
          {type:'siege',lane,hp:Math.round(12500*h),shield:2100,horn:0,fire:1.7-w*.3,stop:260,armor:24,cannonHp:2200+w*250},supply(other,10000),ram(active.at(-1),2500,1000),
        ];
        vehicles.splice(0,vehicles.length,...next);
      }
      const troopCount=count+w*(kind==='swarm'?10:6),density=kind==='rush'?(chapter===1?1.65:1.8):kind==='swarm'&&chapter===1?1.65:1;
      return {lanes:[...active],count:kind==='intro'?[10,16,22][w]:Math.round(troopCount*density),hp:kind==='intro'?[32,38,46][w]:Math.round(hp*(1+w*.12)),
        gap:kind==='swarm'?.42:kind==='rush'?.5:.65,pressure:1,runnerEvery:kind==='intro'?0:kind==='rush'?2:kind==='cross'&&w>0?3:5,
        heavyEvery:kind==='armor'?3:index<2?9:6,vehicles,title:theme.titles[w],brief:theme.brief,cart:vehicles[0]};
    });
    return {id,name,home:{x,y},lanes:[...lanes],chapter,kind,color:theme.color,detail:theme.brief,waves};
  });
  // Fixed chapter templates, calibrated offline against earned growth. Enemy
  // strength never reads the player's current attack, equipment or ad use.
  const defenses=[14,14,14,14,14,18,20,20,22,22,24,26,26,28,30,30,30,32,32,34];
  const chassisArmor=[0,0,0,0,12,18,21,20,21,21,24,26,26,28,28,26,28,28,30,32];
  const defenseName=armor=>armor>=30?'精钢护卫':armor>=24?'钢甲护卫':armor>=18?'铁甲护卫':'重甲兵';
  const levels=encounterVersion===1?legacyLevels:legacyLevels.map((old,index)=>{
    const level=JSON.parse(JSON.stringify(old));
    for(const w of level.waves){
      w.heavyArmor=defenses[index];
      for(const v of w.vehicles){
        if(v.armor>0)v.armor=chassisArmor[index];
        if(v.horn)v.reinforcement={type:'foot',hp:w.hp,armor:0,...v.reinforcement};
      }
    }
    return level;
  });
  const legacyReinforcement=(index,wave)=>({type:'foot',hp:legacyLevels[index].waves[wave-1].hp});
  // A saved queue owns its arrivals. Only newly begun waves use this plan;
  // restarting with the same seed reproduces the same announced formation.
  function assault(index,wave,seed){
    const level=levels[index],spec=level.waves[wave-1],order=[...spec.lanes];
    if(index>0){const shift=(seed+wave*13)%order.length;order.push(...order.splice(0,shift));}
    const variant=index>=5?(seed+wave+index)%2:0;
    const groups=index<2?null:[
      {id:'advance',title:'先遣接敌',at:0,count:Math.max(order.length,Math.floor(spec.count*.18)),gap:Math.min(.5,2.4/Math.max(1,Math.ceil(Math.floor(spec.count*.18)/order.length)-1)),lanes:order},
      {id:'escort',title:['horn','relief'].includes(level.kind)?'辎重增援':'兵车护送',at:4,count:Math.floor(spec.count*.32),gap:Math.min(level.kind==='rush'?.25:.36,4.4/Math.max(1,Math.ceil(Math.floor(spec.count*.32)/order.length)-1)),lanes:variant?[...order].reverse():order},
      {id:'surge',title:level.kind==='swarm'?'兵潮总攻':level.kind==='finale'?'最后总攻':'侧翼总攻',at:10,count:0,gap:level.kind==='swarm'?.24:.32,lanes:variant?order:[...order].reverse()},
    ];
    // Preserve a readable road opening and flank, but keep the selected test
    // maps moving into their climax without repeating long empty intervals.
    const compactMiddle=[5,6,9].includes(index);
    const middle=index>=5&&index<=9;
    if(middle){
      const names={rush:['斥候接敌','侧翼疾跑','快兵合击'],armor:['前锋接敌','重甲护送','车阵冲城'],horn:['号角先遣','侧翼护送','双号夹击'],swarm:['兵潮试探','侧翼集结','四路兵潮'],relief:['辎重扎营','侧翼护送','断援总攻']}[level.kind];
      const middleLanes=[order.slice(0,1),order.slice(1,Math.min(3,order.length)),[...order]];
      groups.forEach((g,i)=>{
        g.title=names[i];g.at=(compactMiddle?[0,5,10.5]:[0,6,13])[i];g.lanes=middleLanes[i];
        const span=i===0?2.4:i===1?3.4:level.kind==='swarm'?2.2:3;
        const size=i===2?spec.count-groups[0].count-groups[1].count:g.count;
        g.gap=Math.min(g.gap,span/Math.max(1,Math.ceil(size/g.lanes.length)-1));
      });
    }
    if(index===11||index===14)groups[2].at=9;
    if(index===15||index===17){groups[1].at=3.5;groups[2].at=8;}
    if(groups)groups[2].count=spec.count-groups[0].count-groups[1].count;
    if(groups&&index>=5&&['rush','armor'].includes(level.kind))groups[2].title=level.kind==='rush'?'金标疾跑突击':'金标重甲冲城';
    const queue=Array.from({length:spec.count},(_,i)=>{
      const heavy=i%spec.heavyEvery===spec.heavyEvery-1,runner=!heavy&&spec.runnerEvery>0&&i%spec.runnerEvery===spec.runnerEvery-1;
      let at=Math.floor(i/order.length)*spec.gap+Math.floor(i/(order.length*7))*2,lane=order[i%order.length],stage;
      if(groups){let j=i;const g=groups.find(g=>{if(j<g.count)return true;j-=g.count;return false;});stage=g.id;at=g.at+Math.floor(j/g.lanes.length)*g.gap;lane=g.lanes[j%g.lanes.length];}
      // Announced final squads stress a different part of the same defence.
      // Seeds rotate roads only; they never change elite count or health.
      const expeditionElite=index===18&&stage==='surge'&&i%9===0;
      const elite=index>=5&&index<15&&stage==='surge'&&['rush','armor'].includes(level.kind)&&(encounterVersion===1||i%2===0)||expeditionElite;
      const themed=encounterVersion>=2&&index>=5&&index<15&&stage==='surge'&&['rush','armor'].includes(level.kind);
      const type=elite||themed?(level.kind==='rush'?'runner':'heavy'):heavy?'heavy':runner?'runner':'foot';
      const health=expeditionElite?4:elite?(level.kind==='rush'?(encounterVersion===1?6.5:5.8)+(wave-1)*.75:2.2*(3.2+(wave-1)*.65)):(type==='heavy'?2.2:type==='runner'?.72:1);
      return {at,lane,hp:Math.round(spec.hp*spec.pressure*health),type,...(encounterVersion>=2?{armor:type==='heavy'?spec.heavyArmor:0}:{}),...(elite?{elite:true}:{}),...(stage?{stage}:{}),flank:groups?(i%2?10:-10):0};
    });
    function vehicleArrival(v,i){
      if(middle){if(level.kind==='armor')return i===0?10.7:5.8;return i===0?3.8:v.type==='supply'?(compactMiddle?10.7:13.2):(compactMiddle?8:9.8);}
      if(level.kind==='finale')return v.fire?9.2:4.2+i*.4;
      if(groups)return i===0||level.kind==='horn'&&v.type==='supply'?4.2+i*.7:10.2+(i-1)*.6;
      return v.at;
    }
    queue.push(...spec.vehicles.map((v,i)=>({...v,kind:'vehicle',lane:variant?order[(order.indexOf(v.lane)+1)%order.length]:v.lane,at:vehicleArrival(v,i)})));
    if(encounterVersion>=2&&index>0&&groups){
      // Equalise the *approach* between lanes. Faster troops depart later to
      // join the main army near the keep; every unit still starts at d=0 and
      // walks the entire real road at its ordinary species speed.
      const travel=lane=>entryDistance(route(level.home,lane),attackRange)/troops.foot.speed;
      for(const group of groups){
        const slowest=Math.max(...group.lanes.map(travel));
        for(const q of queue.filter(q=>q.stage===group.id)){
          q.at+=slowest-travel(q.lane);
          if(index>=5&&group.id==='surge'&&q.type==='runner')q.at+=Math.min(2,Math.max(0,travel(q.lane)*(1-troops.foot.speed/troops.runner.speed)-3));
          q.at=+q.at.toFixed(3);
        }
        group.at=Math.min(...queue.filter(q=>q.stage===group.id).map(q=>q.at));
      }
    }
    return {version:encounterVersion,variant,...(encounterVersion>=2&&commandSpec(index)&&![10,11,12].includes(index)&&(index!==2||wave===2)&&(index!==5||wave===1)&&(![16,19].includes(index)||wave===3)?{command:commandSpec(index)}:{}),groups:groups?.map(({gap,...g})=>({...g,lanes:[...g.lanes]}))??[],queue:queue.sort((a,b)=>a.at-b.at)};
  }
  // Fixed early arrivals and gold-squad health steps never read player power.
  // Every unit walks its full original road at its ordinary species speed.
  function bridgePlan(index,wave,plan){
    if(encounterVersion<2||![3,4,5].includes(index))return plan;
    const level=levels[index],soldiers=plan.queue.filter(q=>!q.kind),cars=plan.queue.filter(q=>q.kind),order=[...new Set(soldiers.map(q=>q.lane))],main=order[0],side=order[1];
    const travel=q=>entryDistance(route(level.home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed);
    const start=Math.max(8,...order.map(lane=>travel({lane,type:'foot'}))),targets=[start,start+4.5,start+(index===5?10.5:9)];
    const counts={advance:0,escort:0,surge:0};let guards=0;
    for(const q of soldiers){
      const k=counts[q.stage]++,stage=['advance','escort','surge'].indexOf(q.stage);
      q.lane=stage===0?main:stage===1?(q.type==='runner'?side:main):order[k%order.length];
      if(index===3&&wave>1&&q.stage==='surge'&&q.type==='runner'&&guards++<2){q.hp=wave===2?1200:2000;q.elite=true;}
      if(index===5&&q.elite)q.hp=Math.round(q.hp*1.4);
      const at=targets[stage]+Math.floor(k/(stage===2?order.length:2))*(stage===2?.16:.25);
      q.at=+Math.max(0,at-travel(q)).toFixed(3);q.flank=[-12,0,12][k%3];
    }
    cars.forEach((q,i)=>{q.stage=i===0?'escort':'surge';q.at=+Math.max(0,targets[i===0?1:2]+.5-travel(q)).toFixed(3);});
    plan.pacingVersion=1;plan.bridgeVersion=1;
    const titles=index===3?['兵潮接敌','侧路疾跑','四路夹击']:index===4?['盾阵接敌','护送入阵','破阵清剿']:['疾跑试探','侧翼疾跑','金标合击'];
    plan.groups=plan.groups.map((g,i)=>{const units=plan.queue.filter(q=>q.stage===g.id);return {...g,title:titles[i],at:+Math.min(...units.map(q=>q.at+travel(q))).toFixed(3),count:units.filter(q=>!q.kind).length,lanes:[...new Set(units.map(q=>q.lane))]};}).sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);return plan;
  }

  // These authored arrivals reuse the whole existing army. Slower escorts
  // depart earlier instead of gaining speed or starting halfway along a road.
  function middlePlan(index,wave,plan){
    if(encounterVersion<2||![7,8,9].includes(index))return plan;
    const level=levels[index],soldiers=plan.queue.filter(q=>!q.kind),cars=plan.queue.filter(q=>q.kind),lanes=[...new Set(soldiers.map(q=>q.lane))];
    const travel=q=>entryDistance(route(level.home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed),arrive=(q,t)=>{q.at=+Math.max(0,t-travel(q)).toFixed(3);};
    const start=Math.max(8,...lanes.map(lane=>travel({lane,type:'foot'}))),targets=[start,start+5,start+(index===9?14:11)],counts={advance:0,escort:0,surge:0};
    for(const q of soldiers){
      const k=counts[q.stage]++,stage=['advance','escort','surge'].indexOf(q.stage);
      q.lane=stage===0?lanes[0]:index===8?stage===1?lanes[0]:lanes[1+k%Math.max(1,lanes.length-1)]:lanes[k%lanes.length];
      arrive(q,targets[stage]+Math.floor(k/(index===8&&stage===1?3:lanes.length))*(stage===0?.4:stage===1?.15:.2));q.flank=[-12,0,12][k%3];
    }
    let horn=0;
    for(const q of cars){q.stage='escort';if(q.horn){
      if(index===7){q.hp=10000;q.horn=1100+(wave-1)*150;q.burst=2;q.spawn=2.5;}
      arrive(q,targets[1]+(index===9?2:0)+horn++*4.2);
    }else arrive(q,targets[1]+2);}
    plan.pacingVersion=1;plan.middleVersion=1;
    const titles=index===7?['前锋接敌','双角护送','追兵清剿']:index===8?['四面试探','主路兵潮','侧翼随后']:['前锋接敌','辎重驻扎','断援总攻'];
    plan.groups=plan.groups.map((g,i)=>{const units=plan.queue.filter(q=>q.stage===g.id);return {...g,title:titles[i],at:+Math.min(...units.map(q=>q.at+travel(q))).toFixed(3),count:units.filter(q=>!q.kind).length,lanes:[...new Set(units.map(q=>q.lane))]};}).sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);return plan;
  }

  function royalPlan(index,wave,plan){
    if(encounterVersion<2||![10,11,12].includes(index))return plan;
    const level=levels[index],soldiers=plan.queue.filter(q=>!q.kind),cars=plan.queue.filter(q=>q.kind),lanes=[...new Set(soldiers.map(q=>q.lane))],main=lanes[0],side=lanes[1];
    const travel=q=>entryDistance(route(level.home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed),arrive=(q,t)=>{q.at=+Math.max(0,t-travel(q)).toFixed(3);};
    const start=Math.max(8,...lanes.map(lane=>travel({lane,type:'foot'}))),targets=[start,start+4.5,start+(index===10?11:index===11?10:12)],counts={advance:0,escort:0,surge:0};let runners=0;
    for(const q of soldiers){
      const k=counts[q.stage]++,stage=['advance','escort','surge'].indexOf(q.stage);
      q.lane=stage===0?main:index===10?stage===1?main:lanes[1+k%(lanes.length-1)]:index===11?stage===1?(q.type==='runner'?side:main):lanes[k%lanes.length]:stage===1?main:lanes[1+k%(lanes.length-1)];
      if(index===10&&q.elite&&wave===3)q.hp=Math.round(q.hp*2.2);
      if(index===12&&stage===2&&q.type==='runner'&&runners++<wave){q.hp=1000+wave*250;q.elite=true;}
      arrive(q,targets[stage]+Math.floor(k/(stage===0||index===10&&stage===1?3:stage===1?2:lanes.length-1))*(stage===0?.25:stage===1?.18:index===10?.14:.22));q.flank=[-12,0,12][k%3];
    }
    let horn=0;
    for(const [i,q]of cars.entries()){
      q.stage='escort';q.lane=i===0?main:side;
      if(index===11&&wave===3&&i===0){q.rush={windup:6,speed:110};q.impact=16;}
      if(index===12&&q.horn){q.lane=horn?side:main;q.hp=horn?19000:32000;q.horn=2200+(wave-1)*250;q.spawnIn=1.6;q.reinforcementLead=100;q.reinforcement={...q.reinforcement,hp:1600+(wave-1)*250,elite:true};arrive(q,targets[1]+horn++*4.5);}
      else arrive(q,targets[1]+(index===10?2:0)+i*2.5);
    }
    plan.pacingVersion=1;plan.royalVersion=1;if(index===10)plan.royalTempoVersion=1;if(wave===3)plan.command=commandSpec(index);
    const titles=index===10?['重炮接敌','主路清群','金标侧袭']:index===11?['前锋接敌','厚盾压境','重甲合围']:['前锋接敌','双角驻扎','侧翼疾跑'];
    plan.groups=plan.groups.map((g,i)=>{const units=plan.queue.filter(q=>q.stage===g.id);return {...g,title:titles[i],at:+Math.min(...units.map(q=>q.at+travel(q))).toFixed(3),count:units.filter(q=>!q.kind).length,lanes:[...new Set(units.map(q=>q.lane))]};}).sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);return plan;
  }

  function expeditionPlan(index,plan,wave){
    if(encounterVersion<2||![16,18,19].includes(index))return plan;
    const level=levels[index],r=lane=>route(level.home,lane),travel=q=>entryDistance(r(q.lane),attackRange)/(q.kind==='vehicle'?vehicles[q.type].speed:troops[q.type].speed);
    const cars=plan.queue.filter(q=>q.kind==='vehicle'),soldiers=plan.queue.filter(q=>q.kind!=='vehicle'),lanes=[...new Set(soldiers.map(q=>q.lane))];
    const arrive=(q,at)=>{q.at=+Math.max(0,at-travel(q)).toFixed(3);};
    const names=index===16?['前锋接敌','双角错峰','清剿营地']:index===18?['疾跑侦察','兵车合击','截住追兵']:['投石压境','号角接援','破阵清剿'];
    const targets=plan.tacticsVersion?(index===16?[8,13.5,22.5]:[8,11,21]):index===18?[11.5,18.8,22]:index===16?[8,14.5,18.5]:[8,13.8,20];
    const counts={advance:0,escort:0,surge:0};
    for(const q of soldiers){
      const k=counts[q.stage]++,stage=['advance','escort','surge'].indexOf(q.stage),time=targets[stage]+Math.floor(k/lanes.length)*.15;
      const opening=q.stage==='advance'?(index===18?q.type==='runner'?11.5+k*.38:q.type==='foot'?15.3+k*.13:18.8+k*.08:8+Math.floor(k/lanes.length)*.45):time;
      arrive(q,opening);
      if(q.stage==='surge'&&!q.elite){q.flank=[-12,0,12][k%3];}
    }
    if(index===16){
      cars.filter(q=>q.horn).forEach((q,i)=>{q.stage='escort';arrive(q,plan.tacticsVersion?13.8+i*4.7:14.8+i*.9);});
      for(const q of cars.filter(q=>!q.horn)){q.stage='escort';arrive(q,16);}
    }else if(index===18){
      for(const q of cars){q.stage='escort';arrive(q,q.horn?19.5:18.8);}
      // One visible recruitment threat and the existing gold runners compete
      // for attention. The seeded army never reads the player's equipment.
      const horn=cars.find(q=>q.horn);
      if(horn){Object.assign(horn,{hp:15000+wave*1000,horn:1700+wave*200,spawnIn:2.4,reinforcementLead:100,reinforcement:{type:'runner',hp:800+wave*100,armor:0,elite:true}});
        const side=lanes.find(lane=>lane!==horn.lane);let k=0;for(const q of soldiers.filter(q=>q.elite)){q.lane=side;arrive(q,21.5+k++*.18);}}
      plan.convoyVersion=1;
    }else{
      let gun=0;for(const q of cars){q.stage=q.horn?'escort':'advance';arrive(q,q.horn?18:q.fire?11.5+(plan.tacticsVersion?gun++*4.2:0):13);}
    }
    plan.pacingVersion=1;
    plan.groups=plan.groups.map((g,i)=>{const units=plan.queue.filter(q=>q.stage===g.id);return {...g,title:names[i],at:+Math.min(...units.map(q=>q.at+travel(q))).toFixed(3),count:units.filter(q=>q.kind!=='vehicle').length,lanes:[...new Set(units.map(q=>q.lane))]};}).sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);
    return plan;
  }
  // Preserve the army; the map14 lesson has a budgeted chassis/first-shot change.
  function siegePlan(index,wave,plan){
    if(encounterVersion<2||![13,14].includes(index))return plan;
    const level=levels[index],soldiers=plan.queue.filter(q=>!q.kind),cars=plan.queue.filter(q=>q.kind),lanes=[...new Set(soldiers.map(q=>q.lane))];
    const travel=q=>entryDistance(route(level.home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed),arrive=(q,t)=>{q.at=+Math.max(0,t-travel(q)).toFixed(3);};
    const start=Math.max(9,...lanes.map(lane=>travel({lane,type:'foot'}))),counts={advance:0,escort:0,surge:0},targets=index===13?[start,start+5,start+11]:[start,start+5,start+(wave===3?16:12)];
    let gun=0;
    for(const q of cars){
      if(q.fire){q.stage='advance';arrive(q,start+1+gun++*(index===13?0:wave===1?4:wave===2?3:3.5));if(index===13){q.fireIn=2.4;q.hp=18000+(wave-1)*1500;}}
      else {q.stage='escort';arrive(q,start+7+(q.horn?2:0));}
    }
    for(const q of soldiers){
      const k=counts[q.stage]++,stage=['advance','escort','surge'].indexOf(q.stage);
      q.lane=stage===0?lanes[0]:stage===1?lanes[k%lanes.length]:lanes[k%lanes.length];
      arrive(q,targets[stage]+Math.floor(k/lanes.length)*(stage===0?.35:stage===1?.2:.15));q.flank=[-12,0,12][k%3];
    }
    plan.pacingVersion=1;plan.siegeVersion=1;
    const titles=index===13?['投石架设','护送接敌','清剿阵地']:['双路投石','护送接援','决战清剿'];
    plan.groups=plan.groups.map((g,i)=>{const units=plan.queue.filter(q=>q.stage===g.id);return {...g,title:titles[i],at:+Math.min(...units.map(q=>q.at+travel(q))).toFixed(3),count:units.filter(q=>!q.kind).length,lanes:[...new Set(units.map(q=>q.lane))]};}).sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);return plan;
  }
  // Fixed command encounters. Pressure is authored in the enemy plan;
  // it never reads a player's equipment, upgrades or advertising history.
  function encounter(index,wave,seed,pattern){
    const plan=assault(index,wave,seed);
    // One forgiving first order. Only a newly begun wave adopts this cart;
    // saved live queues keep their original parts, timing and allocation.
    if(encounterVersion>=2&&index===2&&wave===2){
      plan.openingVersion=1;
      const cart=plan.queue.find(q=>q.kind==='vehicle'&&q.horn);
      Object.assign(cart,{hp:7000,horn:1000,stop:225,spawn:2.4,spawnIn:5,burst:2,reinforcement:{type:'foot',hp:90,armor:0}});
    }
    // Expedition command windows belong to the last wave only. Seeded armies
    // never inspect growth or drops; the same saved queue owns its own rules.
    if(encounterVersion>=2&&[16,19].includes(index)&&wave===3){
      plan.command=commandSpec(index);plan.tacticsVersion=1;
      for(const q of plan.queue.filter(q=>q.kind==='vehicle')){
        if(index===16&&q.horn){q.hp=24000;q.horn=3200;q.reinforcement={type:'runner',hp:3000,armor:0,elite:true};q.spawn=1.6;q.spawnIn=3;q.reinforcementLead=100;}
        if(index===19&&q.horn){q.hp=20000;q.horn=2600;q.spawn=1.8;q.reinforcement={type:'runner',hp:2200,armor:0,elite:true};}
        if(index===19&&(q.fire||q.type==='ram')){q.type='siege';q.hp=42000;q.cannonHp=4200;q.fire=1.4;q.fireIn=1.4;q.stop=260;q.stoneDamage=5;q.horn=0;}
      }
    }
    bridgePlan(index,wave,plan);middlePlan(index,wave,plan);royalPlan(index,wave,plan);expeditionPlan(index,plan,wave);if(!plan.command){if(index===19)plan.stoneVersion=1;return patternPlan(index,wave,siegePlan(index,wave,plan),pattern);}
    for(const q of plan.queue.filter(q=>q.kind==='vehicle')){
      if(index===6&&q.type==='ram'){q.impact=16;q.shield=2500+(wave-1)*450;q.rush={windup:5,speed:110};}
      if(index===9&&q.horn){q.hp=Math.round(q.hp*1.65);q.horn=2100+(wave-1)*250;q.stop=120;q.reinforcement={type:'runner',hp:1800+(wave-1)*120,armor:0,elite:true};q.burst=3;q.spawn=1.8;q.spawnIn=3;q.reinforcementLead=100;}
      if(index===14&&q.fire){q.hp=Math.round(q.hp*1.8);q.stoneDamage=5;q.fire=1.8;q.fireIn=1.8;q.cannonHp=1800+(wave-1)*200;}
    }
    if(index===19)plan.stoneVersion=1;
    return patternPlan(index,wave,siegePlan(index,wave,plan),pattern);
  }
  const firstFieldExpansion=(index,wave)=>index===0&&wave===3;
  const fieldWaveReward=(index,wave)=>firstFieldExpansion(index,wave)?68:48+levels[index].chapter*6;
  const fieldBudget=(index,wave)=>fieldWaveReward(index,wave)+(firstFieldExpansion(index,wave)?100:0);
  const fieldFinal=(index,wave,field)=>!!field&&index===2&&wave===3;
  const fieldRushSpeed=150;
  // Only the two playtest finales get these compositions. All units still
  // start at their flags, so deadlines depend on where they actually meet.
  function fieldPressure(index,plan){
    const home=levels[index].home,cars=plan.queue.filter(q=>q.kind==='vehicle'),soldiers=plan.queue.filter(q=>!q.kind);
    const travel=q=>entryDistance(route(home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed);
    const arrival=q=>q.at+travel(q);
    const arrive=(q,time)=>{q.at=+Math.max(0,time-travel(q)).toFixed(3);};
    const main=cars.reduce((a,b)=>a.hp>b.hp?a:b),contact=Math.min(...soldiers.filter(q=>q.stage==='surge').map(arrival));
    if(index===4){
      Object.assign(main,{boss:'beast',type:'siege',hp:17000,shield:1800,fire:1.45,fireIn:4.2,stop:245,stoneDamage:8,cannonHp:2350,stage:'surge'});
      arrive(main,contact-1.5);
      plan.command=commandSpec(index,true);
    }else{
      const escort=cars.find(q=>q.type==='ram'&&q!==main),side=levels[index].lanes.find(lane=>lane!==main.lane&&lane!==escort.lane);
      Object.assign(main,{hp:15200,shield:21000,impact:30,rush:{windup:6,speed:fieldRushSpeed},stage:'escort'});
      Object.assign(escort,{hp:6000,shield:14500,impact:16,rush:{windup:6,speed:fieldRushSpeed},stage:'escort'});
      arrive(main,contact-1);arrive(escort,contact+2);
      const assault=soldiers.filter(q=>q.stage==='surge');
      const guards=assault.filter(q=>q.elite).slice(0,5);
      guards.forEach((q,i)=>{q.lane=main.lane;arrive(q,contact-4+i*.38);});
      const flank=assault.filter(q=>!q.elite).slice(0,4);
      flank.forEach((q,i)=>{Object.assign(q,{lane:side,type:'runner',hp:1950,armor:0,elite:true});arrive(q,contact+.8+i*.22);});
      flank[0].support='drum';
      plan.pacingVersion=1;
      for(const q of cars)q.stage??='escort';
    }
    const titles=index===4?['盾阵接敌','护卫探路','投石与四路合围']:['重甲接敌','盾车蓄势','侧路快兵夹击'];
    plan.groups=plan.groups.map((g,i)=>{
      const units=plan.queue.filter(q=>q.stage===g.id);
      return {...g,title:titles[i],at:+Math.min(...units.map(arrival)).toFixed(3),lanes:[...new Set(units.map(q=>q.lane))]};
    }).sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);
    plan.fieldPressure=index===6?2:1;
    return plan;
  }
  const supportWaves={
    6:{roles:['drum'],part:'shield',bonus:65},
    11:{roles:['captain'],part:'shield',bonus:50},
    12:{roles:['drum']},
    16:{roles:['captain','drum'],part:'horn',bonus:200}
  };
  const chapterBosses={
    beast:{level:4,name:'铁甲冲城兽',plate:3600,reinforced:16500,impact:16,windup:4},
    fortress:{level:9,name:'千军运输堡',pods:[2,1]},
    twins:{level:14,name:'双生攻城巨兽'},
    crown:{level:19,name:'黑冠战争堡垒',threshold:.32,windup:5,plate:12000,impact:18}
  };
  // First-clear aid never changes a boss, convoy or gold-armour encounter.
  function campaignAid(index,seed){
    if(index<4||goldConvoys[index]||[7,12,17].includes(index)||(index+1)%5===0)return;
    if(lootRoll(seed^0x319f01,index+1)%2)return;
    return replayEvent(index,seed^0x7a25);
  }
  const encounters={
    escort:'骑士出城',winter:'圈内敌军冻结2秒',festival:'各路追射3箭'
  };
  const replayEvent=(index,seed)=>['escort','winter','festival'][lootRoll(seed^0xde7181,index+1)%3];
  const schools={
    storm:{name:'雷霆',color:'#baccff',effect:'跳击'},
    blaze:{name:'烈焰',color:'#ff9953',effect:'引燃'},
    frost:{name:'冰霜',color:'#85f8ff',effect:'冻结'},
    royal:{name:'皇家',color:'#ffe783',effect:'追射'}
  };
  // Kept separate from the legendary effects of an individual captured part.
  const bonds=[
    {ids:['gear','storm'],name:'疾雷',rule:'齐射每3轮跳击3兵',school:'storm'},
    {ids:['ice','bomb'],name:'冰爆',rule:'首轮冻结，阵亡冻住近兵',school:'frost'},
    {ids:['horn','echo'],name:'返阵',rule:'首队离场后再出击',school:'royal'},
    {ids:['dragon','bomb'],name:'传火',rule:'着火倒下再点燃2兵',school:'blaze'},
    {ids:['sand','ice'],name:'寒潮',rule:'危急冻结后留3秒冰域',school:'frost'}
  ];
  function bond(slots){
    return slots?.length===2?bonds.find(b=>b.ids.every(id=>slots.includes(id))):undefined;
  }
  const sockets={
    shield:{name:'盾墙',action:'截停近兵'},
    cannon:{name:'重炮',action:'同路追射'},
    horn:{name:'兵舱',action:'卫队赶援'}
  };
  const charms={
    gear:{name:'飞轮',grade:'精良',glyph:'tower-details',effect:'齐射装填再加快',unit:'%',base:5,step:3},
    ice:{name:'霜铃',grade:'精良',glyph:'frost',effect:'首轮齐射减速近兵',unit:'名',base:3,step:2},
    bomb:{name:'火种',grade:'精良',glyph:'blast',effect:'首轮齐射标记殉爆',unit:'名',base:2,step:1},
    storm:{name:'雷石',grade:'稀有',glyph:'blast',effect:'首轮齐射连击近兵',unit:'名',base:3,step:1},
    horn:{name:'军号',grade:'稀有',glyph:'rally',effect:'首轮齐射卫队出击',unit:'路',base:1,step:1},
    dragon:{name:'龙鳞',grade:'史诗',glyph:'blast',effect:'齐射每隔4秒引燃',unit:'名',base:2,step:1},
    sand:{name:'流沙',grade:'史诗',glyph:'frost',effect:'城防降至10冻结敌军',unit:'秒',base:2,step:1},
    echo:{name:'回响',grade:'史诗',glyph:'rally',effect:'缴获时各路追加',unit:'箭',base:1,step:1}
  };
  const charmPower=(id,rank)=>charms[id].base+(rank-1)*charms[id].step;
  const charmCost=(id,rank)=>rank===3?0:rank?rank*4:({精良:4,稀有:6,史诗:10})[charms[id].grade];
  const validCharms=levels=>!!levels&&typeof levels==='object'&&!Array.isArray(levels)&&
    Object.entries(levels).every(([id,n])=>Object.hasOwn(charms,id)&&[1,2,3].includes(n));
  const bounties={swift:'疾行信使',iron:'铁甲押运',turn:'倒戈斥候'};
  const courierGifts={riders:'骑兵驰援',embers:'火种补给',blizzard:'寒霜阵'};
  const courierGift=(level,seed)=>Object.keys(courierGifts)[lootRoll(seed^0x8924cb,level+1)%3];
  function bounty(level,seed,replay){
    if(level<4||!replay&&((level+1)%5===0||lootRoll(seed^0x598fd,level)%3))return;
    return Object.keys(bounties)[lootRoll(seed^0x59310,level)%3];
  }
  function vaultDrop(s,first){
    const roll=lootRoll(s.seed^0x146d2,s.level+1);
    if(first){
      const fixed={0:'gear',1:'ice',4:'storm',9:'dragon',14:'sand',19:'echo'}[s.level];
      if(fixed)return fixed;
    }
    if(s.field?.seized?.targeted)return ({shield:'sand',cannon:'dragon',horn:'echo'})[s.field.seized.kind];
    if(s.resultMark?.advanced||s.resultMark?.basic)return 'horn';
    if(first||roll%4===0)return ['gear','ice','bomb','storm','horn'][Math.floor(roll/4)%5];
  }
  const legends={
    dragon:{name:'龙焰核心',effect:'3秒内点燃近兵',glyph:'blast'},
    legion:{name:'皇家援军令',effect:'各路卫队出城',glyph:'rally'},
    sand:{name:'时间沙漏',effect:'圈内敌军冻结2秒',glyph:'frost'},
    echo:{name:'复制符文',effect:'再得一份缴获',glyph:'tower-details'}
  };
  const honors={
    silence:{name:'断援高手',rule:'末波拆角且零增援'},
    last:{name:'绝境守城',rule:'未续战，剩1至5城防'},
    streak:{name:'百人连斩',rule:'单次连杀达到100'},
    precise:{name:'精准拆机',rule:'定向缴获指定部件'}
  };
  const legendParts=['cannon','shield','horn','shield','horn','horn','shield','horn','horn','cannon','cannon','shield','horn','shield','horn','cannon'];
  function legendGoal(level){
    const part=legendParts[level-4];
    if(!part)return;
    const id=['dragon','legion','sand','echo'][(level-4)%4];
    const target=({shield:'木盾',horn:'兵舱',cannon:'投石架'})[part];
    return {id,part,target,name:legends[id].name};
  }
  function legendDrop(s){
    const a=s.field?.seized,goal=legendGoal(s.level);
    if(!goal||s.trial||!a||s.wave!==3)return;
    if(a.targeted&&a.kind===goal.part)return goal.id;
    if(!a.targeted&&!blueprints[s.blueprint])return;
    const n=lootRoll(s.seed^0x9cb74327,s.level+1);
    if(n%100<10)return Object.keys(legends)[(n>>>12)%4];
  }
  const doctrines={
    storm:{name:'雷暴',rule:'连杀越高，最多跳击8兵',glyph:'wave'},
    blaze:{name:'燎原',rule:'殉爆向附近两兵传火',glyph:'blast'},
    frost:{name:'冰裂',rule:'冻兵倒下时震冻近兵',glyph:'frost'},
    royal:{name:'王翼',rule:'每拆一件，全路追射',glyph:'rally'}
  };
  const school=id=>({thunder:'storm',ember:'blaze',glacier:'frost',bind:'frost',breach:'royal',finish:'royal'})[id];
  const badges={
    drum:{name:'战鼓',glyph:'wave',color:'#ffbf59'},
    repair:{name:'修理铺',glyph:'tower-details',color:'#a4f68c'}
  };
  const validBadges=a=>Array.isArray(a)&&a.length<=2&&new Set(a).size===a.length&&a.every(id=>Object.hasOwn(badges,id));
  const prizes=[
    {grade:'普通',name:'士气鼓',detail:'补5士气',color:'#ffe4ac'},
    {grade:'稀有',name:'霜晶',detail:'同路冻兵1.5秒',color:'#96e8ff'},
    {grade:'史诗',name:'雷霆',detail:'各路追射4箭',color:'#f8b0ff'},
    {grade:'传奇',name:'赤龙',detail:'龙焰扫过射程',color:'#ffbe55'}
  ];
  // The ledger is keyed by distinct maps. Retrying a failed defence cannot reroll it.
  const dragonIn=history=>Math.max(1,8-(history.length-1-history.findLastIndex(r=>r.grade===3)));
  function prizeRank(history,level,seed,version=2){
    const previous=history.find(r=>r.level===level);
    if(previous)return previous.grade;
    if(history.length-history.findLastIndex(r=>r.grade===3)>=8)return 3;
    const n=lootRoll(seed^0xa54ff53a,level+1)%100;
    if(version===1)return n<60?0:n<87?1:n<98?2:3;
    // Six and seven distinct captures raise the legendary chance to 8% and 18%.
    const bonus=({3:5,2:15})[dragonIn(history)]??0;
    // Promote only common rolls so the rare and epic odds stay intact.
    return n>=97||n<bonus?3:n<55?0:n<83?1:2;
  }
  const citadelForms=['石墙反击','双塔合击','金堡怒涛','王城天威'];
  const spoilsOfWar={
    shield:{name:'临时盾墙',brief:'本路抵挡一次，最多6点',glyph:'tower-details'},
    horn:{name:'王国援军',brief:'出城拦截同路步兵',glyph:'rally'},
    cannon:{name:'攻城重炮',brief:'自动增援3炮',glyph:'blast'}
  };
  const trials={
    elite:{name:'精英重守',stages:[7,12,17],scales:[2.3,1.8,1.4],hint:'金标入圈，留齐射破甲',glyph:'rally'},
    boss:{name:'首领再临',stages:[4,9,14,19],scales:[2.3,2,1.6,1.5],hint:'连续迎战四章首领',glyph:'royal-chief'},
    endless:{name:'无尽兵潮',stages:[12,14,17,19,7,9,16,18],hint:'守住修复3点，敌军渐强',glyph:'wave',loop:true}
  };
  const trialKits=p=>Object.keys(loadouts).filter(id=>['weapon','core','item'].every(k=>p.unlocks.includes(loadouts[id][k])));
  function trialLevel(mode,round){
    if(typeof mode!=='string'||!Object.hasOwn(trials,mode)||!Number.isSafeInteger(round)||round<1)return;
    const t=trials[mode];
    return t.stages[t.loop?(round-1)%t.stages.length:round-1];
  }
  const salvageParts={
    shield:{name:'城门盾徽',from:'破木盾',example:7,upgrade:'挡伤后冻同路兵1秒',master:'冻结2秒并反伤'},
    horn:{name:'卫队号角',from:'拆号角或兵舱',example:10,upgrade:'援军拦截延长0.4秒',master:'援军冲车伤害翻倍'},
    cannon:{name:'金铸炮座',from:'废投石架',example:5,upgrade:'重炮爆炸半径增至88',master:'重炮溅射提高至70%'}
  };
  const forgeRanks=['未收集','入藏','修复','精铸'];
  const validForge=parts=>!!parts&&typeof parts==='object'&&!Array.isArray(parts)&&Object.entries(parts).every(([id,n])=>
    Object.hasOwn(salvageParts,id)&&Number.isInteger(n)&&n>=1&&n<=3);
  const dragonKeep=p=>!!p.fieldRecords&&p.cleared.length===levels.length&&p.arsenal.trophies?.length===4&&
    Object.keys(salvageParts).every(id=>p.arsenal.forge?.[id]===3);
  const coreColors={beast:'#ff8a46',fortress:'#75daff',twins:'#e1a6ff',crown:'#ffe15d'};
  const trophies={
    beast:{name:'冲城兽角',place:'城门象牙角',skill:'破盾震荡 · 同路附近步兵停1秒'},
    fortress:{name:'运输堡舷盾',place:'双塔盾徽',skill:'全关首次撞城或投石抵挡3点'},
    twins:{name:'双生战幡',place:'赤蓝双幡',skill:'每波首次齐射召唤援军'},
    crown:{name:'黑冠王玺',place:'黑金王冠',skill:'每波首次齐射展开王翼 · 各路3箭'}
  };
  // The first page follows the normal campaign. The second shows special escorts.
  const bestiary={
    foot:['步兵','结队推进，密集时适合齐射','wave'],
    runner:['疾跑兵','比步兵快，留意侧路','chevron'],
    heavy:['重甲兵','铁矢能穿透重甲','tower-details'],
    ram:['撞城盾车','冲锋途中破盾可止冲','siege-chief'],
    supply:['运兵辎重车','拆号角阻止后续增援','route-fork'],
    siege:['投石攻城车','驻扎后投石，拆架可停炮','blast'],
    gold:['黄金运输车','在倒数结束前锁定并拆车','coin','第4、11、17关'],
    repair:['修理车','点绿车中断修理','upgrade','第8、11、14关'],
    drum:['战鼓手','加快同路步兵的移动','wave','第7、13、17关'],
    rider:['宝藏骑兵','拦截后获得士气和补给','coin','第8关'],
    banner:['旗手','倒旗后附近步兵停步1秒','rally','第9关'],
    captain:['护卫队长','冻结可暂停同路减伤','rank','第12、17关'],
    split:['分裂运输车','先拆号角可阻止跳车','route-fork','第13关'],
    guard:['重甲护卫','保护附近车架，冻结可中断','tower-details','第16关']
  };
  const validEntries=(list,table)=>Array.isArray(list)&&new Set(list).size===list.length&&
    list.every(id=>typeof id==='string'&&Object.hasOwn(table,id));
  // Reuse a spare ram. It follows its convoy from the actual flag and can
  // only mend a damaged frame, never a destroyed part or its own chassis.
  const repairCart={range:160,charges:2,interval:1.8,first:{7:1.1,10:.4,13:1.1},amount:{7:1250,10:1050,13:3200}};
  function escortRepair(plan,index,lead,cart){
    const travel=q=>entryDistance(route(levels[index].home,q.lane),attackRange)/vehicles[q.type].speed;
    cart.lane=lead.lane;
    cart.repair=true;cart.stop=270;
    if(index===7)Object.assign(cart,{hp:3300,shield:1500});
    cart.at=+Math.max(0,lead.at+travel(lead)+(index===7?1.9:index===10?3.7:2.3)-travel(cart)).toFixed(3);
    const group=plan.groups.find(g=>g.id===cart.stage);
    group.lanes=[...new Set(plan.queue.filter(q=>q.stage===cart.stage).map(q=>q.lane))];
    plan.queue.sort((a,b)=>a.at-b.at);
  }
  function openingEscort(plan,index){
    const level=levels[index],ram=plan.queue.find(q=>q.type==='ram');
    const travel=(q,speed)=>entryDistance(route(level.home,q.lane),attackRange)/speed;
    const contact=ram.at+travel(ram,vehicles.ram.speed);
    ram.screen=true;
    ram.shield=index===1?660:860;
    const escorts=plan.queue.filter(q=>!q.kind&&(index===1?q.type==='runner':q.stage==='surge'&&q.type==='foot'));
    escorts.slice(index===1?-6:-5).forEach((q,i)=>{
      q.lane=ram.lane;
      Object.assign(q,{type:'runner',elite:true,hp:index===1?2450:2050,armor:0,
        at:Math.max(0,contact-.85+i*.14-travel(q,troops.runner.speed))});
    });
    plan.queue.sort((a,b)=>a.at-b.at);
  }
  // Upgrade existing units. Escort arrivals are measured at the range ring,
  // not at the spawn flag, so a bend doesn't separate a guard from its cart.
  const squads={7:'rider',8:'banner',12:'split',15:'guard'};
  function fieldEncounter(index,wave,seed,pattern,field){
    const plan=fieldPlan(index,wave,seed,pattern,field);
    if(!field||wave!==3||!squads[index])return plan;
    const cars=plan.queue.filter(q=>q.kind==='vehicle'),units=plan.queue.filter(q=>!q.kind);
    const travel=q=>entryDistance(route(levels[index].home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed);
    const escort=(e,m,delay)=>{
      e.lane=m.lane;
      e.at=+Math.max(0,m.at+travel(m)+delay-travel(e)).toFixed(3);
    };
    if(index===7){
      const rider=units.find(e=>e.type==='runner'&&e.stage==='escort');
      Object.assign(rider,{squad:'rider',hp:1650});
      escort(rider,cars[0],4.8);
    }else if(index===8){
      const banner=units.find(e=>e.type==='foot'&&e.stage==='escort');
      Object.assign(banner,{squad:'banner',hp:2100});
      escort(banner,cars.find(q=>q.horn),2.8);
      for(const q of cars.filter(q=>q.horn))q.horn=4300;
    }else if(index===12){
      const cart=cars.find(q=>q.horn);
      cart.squad='split';
    }else{
      const guards=units.filter(e=>e.type==='heavy').slice(-4);
      guards.forEach((e,i)=>{
        Object.assign(e,{squad:'guard',hp:3600,armor:28,flank:i%2?14:-14});
        escort(e,cars[Math.floor(i/2)],i%2 ? .2 : -.45);
      });
    }
    for(const group of plan.groups){
      const pack=plan.queue.filter(q=>q.stage===group.id);
      if(!pack.length)continue;
      group.lanes=[...new Set(pack.map(q=>q.lane))];
      if(plan.pacingVersion)group.at=+Math.min(...pack.map(q=>q.at+travel(q))).toFixed(3);
    }
    plan.groups.sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);
    return plan;
  }
  function fieldPlan(index,wave,seed,pattern,field){
    const plan=encounter(index,wave,seed,pattern);
    if(field&&encounterVersion>=2){
      if(wave===3&&[5,8,9,10].includes(index))plan.eliteDamage=3;
      // Only the two dedicated flank attacks have slow resistance. A full
      // freeze still stops them, and the player sees the cap before the wave.
      if(wave===3&&[5,10].includes(index))plan.runnerSlowCap=index===5?20:10;
      // The second group of gold runners follows the first by 1.3 seconds.
      if(index===5&&wave===3){
        const runners=plan.queue.filter(q=>q.elite);
        runners.forEach((q,i)=>{q.hp=2820;if(i>=10)q.at+=1.3;});
        plan.queue.sort((a,b)=>a.at-b.at);
      }
      if(wave===3&&[1,3].includes(index))openingEscort(plan,index);
      if(index===7&&wave===3)escortRepair(plan,index,plan.queue.find(q=>q.horn),plan.queue.find(q=>q.type==='ram'));
      if(index>=15)fieldExpedition(plan,index,wave);
      if(wave===3&&[7,12,17].includes(index)){
        if(index===12)fieldChapterFinal(plan,index);
        return closingRanks(plan,index);
      }
      if(index>=15)return plan;
      if(index===7&&wave===1)return splinterEscort(plan,index);
      if(index===8&&wave===3)return fourRoadSurge(plan,index);
      if(index===9&&wave===3)return reliefFinal(plan,index);
      if(index>=10&&index<=14&&wave===3)return fieldChapterFinal(plan,index);
    }
    if(field&&wave===3&&[4,6].includes(index)&&encounterVersion>=2)return fieldPressure(index,plan);
    if(!fieldFinal(index,wave,field))return plan;
    const [supply,ram]=plan.queue.filter(q=>q.kind==='vehicle'),home=levels[index].home;
    const travel=(q,speed)=>entryDistance(route(home,q.lane),attackRange)/speed;
    const contact=Math.max(supply.at+travel(supply,vehicles.supply.speed),ram.at+travel(ram,vehicles.ram.speed));
    Object.assign(ram,{type:'siege',hp:5800,shield:360,armor:18,fire:1.45,fireIn:3.6,stop:245,stoneDamage:8,cannonHp:540});
    Object.assign(supply,{hp:2850,shield:220,horn:480,armor:10,stop:235,burst:2,spawn:2.8,spawnIn:3.8});
    ram.at=+Math.max(0,contact-travel(ram,vehicles.siege.speed)).toFixed(3);
    supply.at=+Math.max(0,contact+1-travel(supply,vehicles.supply.speed)).toFixed(3);
    plan.queue.sort((a,b)=>a.at-b.at);
    plan.command=commandSpec(index,true);
    return plan;
  }
  // Keep the wave budget and flag entrances. Form squads at the attack
  // circle by accounting for each road's travel time before scheduling spawns.
  function closingRanks(plan,index){
    const level=levels[index],last=plan.groups.find(g=>g.id==='surge');
    const {count,size,hp,title}=({
      7:{count:24,size:6,hp:2580,title:'四队快兵追击'},
      12:{count:36,size:9,hp:3030,title:'号角掩护快兵'},
      17:{count:48,size:8,hp:3000,title:'金标兵潮反扑'},
    })[index];
    const travel=level.lanes.map(lane=>entryDistance(route(level.home,lane),attackRange)/troops.runner.speed);
    const contact=Math.max(last.at,Math.max(...travel)+2,index===17?20:0);
    const ranks=plan.queue.filter(q=>q.type==='foot').slice(-count);
    ranks.forEach((q,i)=>{
      const pack=Math.floor(i/size),road=pack%level.lanes.length;
      const offset=pack*.36+i%size*.08;
      const stagger=index===7?Math.min(3,Math.floor(offset/.42))*.12:0;
      const delay=index===7?(pack?5.7:5.3):index===12?(pack?5.5:5.1):0;
      const at=contact+offset+stagger+delay-travel[road];
      if(index===12&&i===size*2)q.support='drum';
      Object.assign(q,{stage:'surge',lane:level.lanes[road],at:+at.toFixed(3),type:'runner',elite:true,hp,flank:[-12,0,12][i%3]});
    });
    if(index===7){
      // A lone scout precedes the packs. Their foot escort trails them into the ring.
      plan.queue.filter(q=>q.type==='foot'&&!q.squad).slice(-7).forEach((q,i)=>{
        q.stage='surge';
        const walk=entryDistance(route(level.home,q.lane),attackRange)/troops.foot.speed;
        q.at=+Math.max(0,contact+(i?6.7+i*.32:2.6)-walk).toFixed(3);
      });
    }
    plan.eliteDamage=3;
    plan.rankArmor=true;
    last.title=title;
    for(const group of plan.groups){
      const units=plan.queue.filter(q=>q.stage===group.id);
      if(!units.length)continue;
      group.count=units.filter(q=>!q.kind).length;
      group.lanes=[...new Set(units.map(q=>q.lane))];
      group.at=+Math.min(...units.map(q=>q.at+entryDistance(route(level.home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed))).toFixed(3);
    }
    plan.groups.sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);
    return plan;
  }
  function fieldExpedition(plan,index,wave){
    const cars=plan.queue.filter(q=>q.kind==='vehicle'),level=levels[index];
    const travel=q=>entryDistance(route(level.home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed);
    const arrival=q=>q.at+travel(q);
    const arrive=(q,t)=>{q.at=+Math.max(0,t-travel(q)).toFixed(3);};
    const horns=cars.filter(q=>q.horn).sort((a,b)=>arrival(a)-arrival(b));
    const ram=cars.find(q=>q.type==='ram');
    plan.expedition=1;
    if(index===15){
      // Keep both final frames close in strength despite the lighter rear chassis.
      const lead=cars.reduce((a,b)=>a.hp>b.hp?a:b);
      for(const q of cars){
        const frameScale=wave===1?1.65:wave===2?4:q===lead?10.24:16;
        q.hp=Math.round(q.hp*frameScale);
        if(wave===3){q.impact=15;q.hp=Math.round(q.hp*1.68);}
        q.shield=Math.round(q.shield*.8);
      }
    }else if(index===16&&wave===3){
      for(const [i,q] of horns.entries()){
        Object.assign(q,{hp:48000,horn:28000,spawnIn:3.2,spawn:.87,burst:2,stop:204,
          reinforcement:{type:'runner',hp:6000,elite:true}});
        if(i)arrive(q,arrival(horns[0])+4.65);
        const escort=plan.queue.find(e=>e.stage==='escort'&&e.lane===q.lane&&e.type==='foot');
        Object.assign(escort,{support:i?'drum':'captain',hp:3600});
        arrive(escort,arrival(q)+2.2);
      }
      plan.groups.find(g=>g.id==='escort').title='双角错峰 · 金标增援';
    }else if(index===17&&wave===3){
      // Bring the last shield alongside the counterattack for an earned pursuit.
      const rear=cars.reduce((a,b)=>arrival(a)>arrival(b)?a:b);
      arrive(rear,23.3);
      const foot=plan.queue.filter(q=>!q.kind&&q.type==='foot'&&q.stage==='surge');
      const contact=Math.max(...foot.map(travel))+9;
      foot.forEach((q,i)=>{
        const pack=Math.floor(i/6);
        q.lane=level.lanes[pack%level.lanes.length];q.flank=[-12,0,12][i%3];
        arrive(q,contact+pack*.65+Math.floor(i%6/3)*.22);
      });
    }else if(index===18&&wave===3){
      plan.command=commandSpec(index,true);
      Object.assign(ram,{hp:67000,shield:60000,impact:30,rush:{windup:6,speed:fieldRushSpeed}});
      const [horn]=horns;
      Object.assign(horn,{hp:26500,horn:4200,spawnIn:3.6,spawn:1.5,reinforcement:{type:'runner',hp:3600,elite:true}});
      arrive(horn,arrival(ram)+1.2);
      plan.groups.find(g=>g.id==='escort').title='重盾蓄势 · 号角随后';
    }else if(index===19){
      const guns=cars.filter(q=>q.fire).sort((a,b)=>arrival(a)-arrival(b));
      const [lead,side]=guns,[supply]=horns;
      const group=id=>plan.groups.find(g=>g.id===id);
      if(wave<3){
        // Retain three vehicles. The opening has no artillery, and the
        // second wave introduces the supply line before the final siege.
        const contact=arrival(lead);
        Object.assign(lead,{type:'ram',hp:wave===1?10500:21000,shield:wave===1?3100:7600,stop:0,impact:9});
        for(const k of ['fire','fireIn','stoneDamage','cannonHp'])delete lead[k];
        arrive(lead,contact);
        if(wave===1){
          Object.assign(supply,{type:'ram',shield:1700,horn:0,stop:0});
          for(const k of ['spawn','spawnIn','burst','reinforcement'])delete supply[k];
          arrive(supply,contact+5);
        }else{
          Object.assign(supply,{hp:26500,horn:4100,spawnIn:3,spawn:1.75,reinforcementLead:82,
            reinforcement:{type:'runner',hp:2800,elite:true}});
          arrive(supply,contact+2);
        }
        group('advance').title=wave===1?'三路先锋 · 盾阵':'重甲护送';
        group('escort').title=wave===1?'盾车跟进':'侧路号角驻扎';
      }else{
        // The flagship has a separate horn and catapult. Destroying its frame
        // removes both, but launched stones and deployed troops stay live.
        Object.assign(lead,{flagship:true,boss:'crown',hp:82000,shield:4800,cannonHp:15400,fire:1.05,fireIn:3.5,stoneDamage:9,
          horn:3800,spawn:2.4,spawnIn:4.5,burst:2,reinforcementLead:78,reinforcement:{type:'runner',hp:2400,elite:true}});
        Object.assign(side,{hp:48000,cannonHp:9900,fire:1.35,fireIn:3.3,stoneDamage:6});
        group(lead.stage).title='黑冠战争堡垒 · 双路投石';
      }
    }
    if(plan.pacingVersion)for(const g of plan.groups){
      const units=plan.queue.filter(q=>q.stage===g.id);
      g.at=+Math.min(...units.map(arrival)).toFixed(3);
      g.lanes=[...new Set(units.map(q=>q.lane))];
    }
    plan.groups.sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);
    return plan;
  }
  function splinterEscort(plan,index){
    const home=levels[index].home,ram=plan.queue.find(q=>q.type==='ram');
    const travel=(lane,speed)=>entryDistance(route(home,lane),attackRange)/speed;
    const guards=plan.queue.filter(q=>q.stage==='escort'&&q.type==='foot').slice(0,7);
    Object.assign(ram,{hp:4200,shield:1900,armor:16});
    const contact=ram.at+travel(ram.lane,vehicles.ram.speed);
    guards.forEach((q,i)=>{
      q.lane=ram.lane;
      q.at=+Math.max(0,contact+2.5+Math.floor(i/3)*.24-travel(q.lane,troops.foot.speed)).toFixed(3);
      q.flank=[-12,0,12][i%3];
    });
    const stage=plan.groups.find(g=>g.id==='escort');
    stage.title='盾车护送';
    stage.lanes=[...new Set(plan.queue.filter(q=>q.stage===stage.id).map(q=>q.lane))];
    plan.queue.sort((a,b)=>a.at-b.at);
    return plan;
  }
  function reliefFinal(plan,index){
    const home=levels[index].home,horns=plan.queue.filter(q=>q.horn);
    const travel=q=>entryDistance(route(home,q.lane),attackRange)/vehicles.supply.speed;
    horns.sort((a,b)=>a.at+travel(a)-b.at-travel(b));
    const contact=horns[0].at+travel(horns[0]);
    const [lead,rear]=horns;
    Object.assign(lead,{boss:'fortress',hp:51000,shield:9000,horn:15800,stop:205,spawn:1.15,spawnIn:2.65,burst:3,reinforcementLead:95,reinforcement:{type:'runner',hp:4500,armor:0,elite:true}});
    Object.assign(rear,{stop:205,spawn:1.75,spawnIn:2.8,reinforcementLead:75,reinforcement:{type:'foot',hp:500,armor:0}});
    rear.at=+Math.max(0,contact+5-travel(rear)).toFixed(3);
    plan.queue.sort((a,b)=>a.at-b.at);
    plan.fieldRelief=1;
    return plan;
  }
  function fourRoadSurge(plan,index){
    const level=levels[index],stage=plan.groups.find(g=>g.id==='surge');
    const contact=stage.at+.8,squad=plan.queue.filter(q=>q.stage==='surge'&&q.type==='foot');
    squad.forEach((q,i)=>{
      const pack=Math.floor(i/3),lane=level.lanes[pack%level.lanes.length];
      const travel=entryDistance(route(level.home,lane),attackRange)/troops.foot.speed;
      q.lane=lane;q.at=+Math.max(0,contact+Math.floor(pack/level.lanes.length)*.75-travel).toFixed(3);
      q.flank=[-12,0,12][i%3];
    });
    for(const q of plan.queue.filter(q=>q.horn)){
      Object.assign(q,{hp:23500,horn:4800,stop:190,burst:3,spawnIn:3,spawn:1.58,
        reinforcementLead:82,reinforcement:{type:'runner',hp:1900,elite:true}});
    }
    stage.title='四路兵潮';stage.lanes=[...level.lanes];
    plan.queue.sort((a,b)=>a.at-b.at);
    return plan;
  }
  function fieldChapterFinal(plan,index){
    const level=levels[index],cars=plan.queue.filter(q=>q.kind==='vehicle'),soldiers=plan.queue.filter(q=>!q.kind);
    const travel=q=>entryDistance(route(level.home,q.lane),attackRange)/(q.kind?vehicles[q.type].speed:troops[q.type].speed);
    const arrival=q=>q.at+travel(q);
    const arrive=(q,t)=>{q.at=+Math.max(0,t-travel(q)).toFixed(3);};
    const stage=id=>plan.groups.find(g=>g.id===id);
    if(index===10){
      const main=stage('advance').lanes[0],flanks=level.lanes.filter(lane=>lane!==main);
      const contact=stage('escort').at+1.3;
      const runners=soldiers.filter(q=>q.stage==='surge'&&q.elite);
      runners.forEach((q,i)=>{
        const squad=Math.floor(i/11);
        q.lane=flanks[squad%flanks.length];
        q.hp=Math.round(q.hp*1.79);
        arrive(q,contact+squad*4+i%11*.19);
      });
      stage('surge').title='两翼金标快兵';
      const [gold,repair]=cars.filter(q=>q.type==='ram');
      escortRepair(plan,index,gold,repair);
      plan.fieldFlanks=1;
    }else if(index===11){
      const [lead,solo]=cars.filter(q=>q.type==='ram'),contact=stage('escort').at;
      const spare=level.lanes.filter(lane=>lane!==lead.lane&&lane!==solo.lane);
      const supply=cars.find(q=>q.type==='supply');
      supply.lane=spare[0];arrive(supply,contact+7);
      Object.assign(lead,{shield:11800,impact:16});
      Object.assign(solo,{hp:19500,shield:19000,rush:{windup:6,speed:110},impact:30});
      arrive(lead,contact);arrive(solo,contact+5.5);
      const guards=soldiers.filter(q=>q.stage==='escort'&&q.type==='foot');
      guards.forEach((q,i)=>{q.lane=lead.lane;arrive(q,contact+2.8+Math.floor(i/3)*.23);});
      Object.assign(guards[0],{support:'captain',hp:5100});
      for(const q of soldiers.filter(q=>q.lane===solo.lane)){q.lane=spare[1];arrive(q,q.stage==='escort'?contact+3:contact+7.5);}
      stage('escort').title='盾车护卫 · 重车另路';
    }else if(index===12){
      const horns=cars.filter(q=>q.horn),contact=stage('surge').at;
      for(const q of horns)q.reinforcement={type:'foot',hp:300,armor:0};
      soldiers.filter(q=>q.stage==='surge'&&q.type==='foot').forEach((q,i)=>{
        const pack=Math.floor(i/4);
        q.lane=horns[pack%horns.length].lane;arrive(q,contact+Math.floor(pack/2)*.55+i%4*.09);
      });
      stage('surge').title='援兵与护卫成群';
    }else if(index===13){
      const gun=cars.find(q=>q.fire);
      Object.assign(gun,{fireIn:4.5,hp:90000,shield:40000,cannonHp:7800,stoneDamage:10,fire:.66});
      escortRepair(plan,index,gun,cars.find(q=>q.type==='ram'));
      stage('advance').title='投石蓄势 · 看清炮架';
    }else{
      const [lead,rear]=cars.filter(q=>q.fire).sort((a,b)=>arrival(a)-arrival(b));
      const contact=arrival(lead);
      Object.assign(lead,{boss:'twins',bond:'red',hp:56000,shield:18000,fire:1.1,fireIn:3.1,stoneDamage:8,cannonHp:9500});
      Object.assign(rear,{boss:'twins',bond:'blue',hp:31000,fire:1.8,fireIn:3.8,stoneDamage:4,cannonHp:5000});
      arrive(rear,contact+3.3);
      const guards=soldiers.filter(q=>q.stage==='escort');
      guards.forEach((q,i)=>arrive(q,contact+2.7+Math.floor(i/4)*.45+(i%4)*.07));
      stage('advance').title='重投石与侧炮错峰';
      stage('escort').title='重甲护卫逼近';
      plan.fieldBatteries=1;
    }
    for(const g of plan.groups){
      const units=plan.queue.filter(q=>q.stage===g.id);
      g.at=+Math.min(...units.map(arrival)).toFixed(3);
      g.lanes=[...new Set(units.map(q=>q.lane))];
    }
    plan.groups.sort((a,b)=>a.at-b.at);
    plan.queue.sort((a,b)=>a.at-b.at);
    return plan;
  }
  function scout(index,wave,seed,pattern,field){
    const plan=fieldEncounter(index,wave,seed,pattern,field),cars=plan.queue.filter(q=>q.kind==='vehicle'),horns=cars.filter(q=>q.horn),guns=cars.filter(q=>q.fire),rams=cars.filter(q=>q.rush),elite=plan.queue.filter(q=>q.elite),troopCount=plan.queue.filter(q=>q.kind!=='vehicle').length;
    if(field&&wave===3&&[1,3].includes(index)&&encounterVersion>=2)
      return {headline:'快兵伴车冲锋',details:elite.length+'名金标快兵 · '+(index===1?'齐射破盾，护送队停步':'点金车所在路，破盾抢箱')};
    if(field&&wave===3&&[7,12,17].includes(index)){
      const title=plan.groups.find(g=>g.id==='surge').title;
      return {headline:title+' · 金标快兵每名损3城防',details:elite.length+'名金标兵 · 圈内满3人时齐射破甲'};
    }
    if(plan.expedition){
      if(index===19){
        if(wave===1)return {headline:'盾阵先遣 · 步兵集结',details:'密集护卫伴随盾车'};
        if(wave===2)return {headline:'重车护送 · 侧路号角增援',details:directions[horns[0].lane].name+'号角驻扎出兵'};
        const boss=guns.find(q=>q.flagship),other=guns.find(q=>!q.flagship);
        return {headline:pattern?.id===1?'号角抢阵 · 黑冠战争堡垒':'黑冠战争堡垒 · 脱甲冲锋',details:'两次集火 · '+directions[boss.lane].name+'重炮损9／'+directions[other.lane].name+'侧炮损6'};
      }
      if(index===15)return {headline:wave===3?'重甲护卫 · 保护同路车架':'破盾出征 · 重车护送',details:wave===3?'末车加速 · 铁矢、皇家强化或冰冻破甲':'铁矢Ⅱ首次拆下部件会裂损车架'};
      if(index===16&&wave===3)return {headline:'双角错峰 · 金标快兵每名损3城防',details:'战鼓加速 · 护卫减伤 · 集火号角伤害×3'};
      if(index===17)return {headline:'密集兵潮 · 殉爆Ⅱ传递印记',details:troopCount+'兵 · 四路清群'};
      if(index===18&&wave===3)return {headline:'重盾蓄势6秒 · 侧路号角随后',details:'蓄势时非集火减半 · 集火破盾增伤70% · 撞击30'};
    }
    if(fieldFinal(index,wave,field))return {headline:`投石与运兵车驻扎 · 投石每击损${guns[0].stoneDamage}城防`,details:`本波1次集火 · ${troopCount}兵 · ${directions[guns[0].lane].name}投石／${directions[horns[0].lane].name}运兵`};
    if(field&&index===2&&wave===2)return {headline:'集火拆号角 · 缴获破城铁矢',details:`本波1次集火 · ${directions[horns[0].lane].name}号角驻扎出兵`};
    if(field&&index===7&&wave===1)return {headline:'盾车护送密集步兵 · 碎盾可波及护卫',details:`${troopCount}兵 · ${directions[cars.find(q=>q.type==='ram').lane].name}盾车`};
    if(field&&index===5&&wave===3)return {headline:'两批金标快兵 · 减速上限20%',details:'每名损3城防 · 冻结仍能拦住快兵'};
    if(field&&index===8&&wave===3)return {headline:'旗手加速 · 双角第4轮增援变强',details:'金标兵每名损3城防 · 拆号角可停援'};
    if(plan.fieldRelief)return {headline:'千军运输堡 · 双舱增援，金标兵损3城防',details:`本波2次集火 · ${horns.map(q=>directions[q.lane].name).join('／')}号角 · ${troopCount}兵`};
    if(field&&wave===3&&index>=10&&index<=14){
      if(index===10)return {headline:'两翼金标快兵 · 减速上限10%',details:'成队冲刺减伤 · 集火或冰冻破阵'};
      if(index===11)return {headline:'护卫队长减伤 · 另路重车撞击30',details:'集火破盾增伤50% · 碎盾弹头穿透护卫'};
      if(index===13)return {headline:'投石车先架设 · 修理车随后',details:`首发${guns[0].fireIn}秒 · 废投石解除掩护并拖慢装填`};
      const [lead,rear]=guns.sort((a,b)=>b.stoneDamage-a.stoneDamage);
      return {headline:'双生攻城巨兽 · 赤催射，蓝护甲',details:`本波2次集火 · ${directions[lead.lane].name}每击损8 · ${directions[rear.lane].name}每击损4`};
    }
    if(plan.fieldPressure){
      const main=index===4?guns[0]:rams.reduce((a,b)=>a.hp>b.hp?a:b);
      const road=directions[main.lane].name;
      return {headline:index===4?`${road}投石驻扎 · 四路步兵同时推进`:`${road}重盾车领冲 · 侧路金标快兵夹击`,details:index===4?`铁甲冲城兽 · 投石损8 · 破盾停冲`:'战鼓加速 · 两车都冲到城门，第二撞多损4'};
    }
    const headline=plan.siegeVersion?index===13?'投石架设，护送随后':wave===3?'双路炮击，破阵清剿':'双路错峰，留意投石':plan.royalVersion?index===10?'主路清群，金标侧袭':index===11?(wave===3?'盾车蓄势6秒，重甲合围':'厚盾压境，重甲随后'):'双角前投，疾跑侧袭':plan.middleVersion?index===7?'双角错峰，护送随后':index===8?'主路兵潮，侧袭随后':horns.length>1?'双路断援，留意漏兵':'号角驻扎，留意漏兵':plan.bridgeVersion?index===3?(wave>1?'兵潮合围，金标疾跑夹击':'兵潮接敌，侧路随后'):index===4?'厚盾护送，破阵清剿':plan.command?.training?'本波试令，金标疾跑随后':'侧翼疾跑，金标随后':plan.openingVersion?'号角驻扎增援，拆角停止出兵':plan.command?.training?'本波试令，点道路集火':plan.tacticsVersion?index===16?'双角前投金标突击兵':'双路投石，号角随后':plan.pacingVersion?index===16?'双号角错峰增援':index===18?'快兵与护送车合击':'投石先至，号角随后':rams.length?`盾车蓄势${rams[0].rush.windup}秒，破盾停冲`:horns.some(q=>q.reinforcementLead)?'号角前投金标突击兵':guns.length?`${guns.length>1?'双路':'单路'}投石，每击损${guns[0].stoneDamage??2}城防`:horns.length?`${horns.length>1?'多路':'单路'}号角持续增援`:elite.length?`总攻${elite.length}名金标${elite[0].type==='runner'?'疾跑':'重甲'}兵`:plan.queue.some(q=>q.shield)?'木盾护送，步兵同行':'步兵沿路集结';
    const heavy=plan.queue.filter(q=>q.type==='heavy'&&q.armor>=18),defense=heavy.length?`${defenseName(Math.max(...heavy.map(q=>q.armor)))}${heavy.length}名 · `:'';
    return {headline:pattern?`${patternName(pattern)} · ${pattern.id===1?(horns.some(q=>!q.fire)?`增援先到，${guns.length>1?'双炮':'投石'}随后`:`兵群先到，${guns.length>1?'双炮':'投石'}护送`):pattern.version===2&&wave===3?'投石先到，号角夹击':`${guns.length>1?'双炮':'投石'}先到，${horns.length?'留意后援':'兵群随后'}`}`:headline,details:((plan.bridgeVersion||plan.royalVersion)&&elite.length?`${elite.length}名金标${elite[0].type==='heavy'?'重甲':'疾跑'}兵 · `:'')+(plan.tacticsVersion||plan.openingVersion||(plan.bridgeVersion||plan.middleVersion||plan.royalVersion||plan.siegeVersion)&&plan.command?`本波${plan.command.charges}次集火 · `:'')+`${troopCount}兵 · `+defense+cars.map(q=>`${directions[q.lane].name}${q.fire?'投石车':q.horn?'号角车':'盾车'}`).join('／')};
  }
  const assets = {
    ground:'ground-valley.png',castle:'castle-damage-0.png',tree:'tree.png',
    ...Object.fromEntries(Array.from({length:4},(_,i)=>[[`light${i}`,`animation/goblin-walk-${i+1}.png`],[`heavy${i}`,`animation/brute-walk-${i+1}.png`]]).flat()),
  };
  const power = rank => 28 + Math.min(rank,6)*12 + Math.max(0,rank-6)*18;
  const interval = (rank,heads=1) => +(.86 * Math.pow(.86, Math.min(rank,6))*Math.pow(.95,Math.max(0,Math.min(rank,12)-6))*Math.pow(.975,Math.max(0,rank-12))*(1+(heads-1)*.12)).toFixed(3);
  const cost = rank => rank<6?40+rank*25:190+(rank-6)*45;
  const headCost = count => 110 + (count-1)*120;
  const growthPlan=Array.from({length:expeditionRank},(_,i)=>[
    {kind:'attack',rank:i+1},{kind:'speed',rank:i+1},
    ...(i===1?[{kind:'heads',rank:2}]:i===2?[{kind:'heads',rank:3}]:i===5?[{kind:'heads',rank:4}]:[]),
  ]).flat();
  function nextGrowth(profile,limit=growthLimit(profile)){
    const step=growthPlan.find(s=>s.rank<=(s.kind==='heads'?4:limit)&&profile[s.kind]<s.rank);if(!step)return null;
    const rank=profile[step.kind],price=step.kind==='heads'?headCost(rank):cost(rank);
    return {kind:step.kind,rank:rank+1,cost:price,name:{attack:'攻击',speed:'攻速',heads:'弩头'}[step.kind]};
  }
  // Rank is zero-based, the workshop displays attack level = rank + 1.
  const pursuits=[
    {rank:9,title:'破阵追射',detail:'优先路追射1箭',arrows:1,all:false},
    {rank:12,title:'全线追射',detail:'各路追射1箭',arrows:1,all:true},
    {rank:14,title:'双重追射',detail:'各路追射2箭',arrows:2,all:true}
  ];
  const pursuit=rank=>pursuits.findLast(t=>rank>=t.rank);
  function growthOutlook(profile){
    const p={attack:profile.attack,speed:profile.speed,heads:profile.heads,cleared:profile.cleared,battery:profile.battery},next=nextGrowth(p),steps=[];
    if(!next)return {next:null,steps,milestone:null};
    const effect=(before,after,kind)=>artilleryCount(after)>artilleryCount(before)?(after.battery==='bows'?'可选守城炮解锁 · 当前继续全弩':'首门守城炮 · 命中范围轰击'):kind==='attack'?`箭力 ${power(before.attack)} → ${power(after.attack)}`:kind==='speed'?`装填 ${interval(before.speed,before.heads).toFixed(2)} → ${interval(after.speed,after.heads).toFixed(2)}秒`:`弩头 ${before.heads} → ${after.heads}座 · 分守更多道路`;
    let total=0,milestone=null,step;
    while((step=nextGrowth(p))){
      const before={...p};p[step.kind]++;total+=step.cost;
      if(steps.length<3)steps.push({...step,effect:effect(before,p,step.kind)});
      const form=p.attack>before.attack&&usesArtillery(p)&&cannonForm(p).tier>cannonForm(before).tier?cannonForm(p).name:p.attack>before.attack&&(appearance(p).tier>appearance(before).tier||[15,18].includes(p.attack))?appearance(p).name:null;
      const unlock=profile.fieldRecords&&p.attack>before.attack&&pursuits.find(t=>t.rank===p.attack);
      const title=unlock?unlock.title:artilleryCount(p)>artilleryCount(before)?(p.battery==='bows'?'守城炮解锁（可选）':'首门守城炮'):p.heads>before.heads?`第${p.heads}座弩头`:!evolved(before)&&evolved(p)?'弩台进化':form??(!nextGrowth(p)?profile.fieldRecords&&growthLimit(p)<expeditionRank?'本章满级':'城防满级':null);
      if(title){milestone={title,...(unlock?{pursuit:unlock}:{}),remaining:Math.max(0,total-profile.materials),cost:total,profile:{attack:p.attack,speed:p.speed,heads:p.heads}};break;}
    }
    return {next:{...next,effect:steps[0].effect,remaining:Math.max(0,next.cost-profile.materials),materials:Math.min(profile.materials,next.cost)},steps,milestone};
  }
  function mounts(count=1) {
    return [null,[[0,0]],[[-26,0],[26,0]],[[-28,12],[0,-28],[28,12]],[[-27,-23],[27,-23],[-27,23],[27,23]]][count].map(([x,y])=>({x,y}));
  }
  const evolved = profile => profile.attack >= 3 && profile.speed >= 2;
  function appearance(p){
    const tier=p.attack>=10?3:p.attack>=6?2:p.attack>=3?1:0;
    return {tier,name:p.attack>=18?'王旗攻城弩':p.attack>=15?'远征重弩':['守城木弩','铁箍弩台','重装弩台','王国重弩'][tier],metal:['#987145','#a9b5a6','#bac5bb','#dfc07d'][tier],edge:['#665038','#53645d','#425950','#7e6538'][tier],
      bolt:Math.min(1.15,p.attack/maxRank),gears:Math.min(4,Math.ceil(p.speed/5)),sound:p.attack>=6?'shoot-cannon':'shoot-archer'};
  }
  function weaponPattern(p){
    return p.weapon==='fan'?(evolved(p)?'五联散射':'三联散射'):p.weapon==='pierce'?(evolved(p)?'双轨贯穿':'单轨贯穿'):'单发弩';
  }
  function growthReward(g,p,field=!!p.fieldRecords){
    if(!g)return null;const a=g.from,b=g.to,lines=[],expanded=b.heads>a.heads,changed=!evolved(a)&&evolved(b),cannon=artilleryCount(b)>artilleryCount(a),tier=appearance(b).tier>appearance(a).tier||b.attack>=15&&appearance(b).name!==appearance(a).name;
    const unlock=field&&pursuits.findLast(t=>a.attack<t.rank&&b.attack>=t.rank);
    if(unlock)lines.push('齐射拆件 · '+unlock.detail);
    if(cannon)lines.push(p.battery==='bows'?'可选守城炮已解锁 · 当前继续全弩':'首门守城炮 · 范围轰击');
    const cannonTier=!cannon&&usesArtillery({...p,...b})&&cannonForm(b).tier>cannonForm(a).tier;
    if(cannonTier)lines.push(`${cannonForm(b).name} · 炮击${Math.round(power(b.attack)*artillery.power)}`);
    if(expanded)lines.push(`弩头 ${a.heads} → ${b.heads}座`);
    if(changed)lines.push(p.weapon==='fan'?'散射 3 → 5联':p.weapon==='pierce'?'贯穿 1 → 2轨':'弩台进化');
    if(b.attack>a.attack)lines.push(`箭力 ${power(a.attack)} → ${power(b.attack)}`);
    if(b.speed>a.speed)lines.push(`装填 ${interval(a.speed,b.heads).toFixed(2)} → ${interval(b.speed,b.heads).toFixed(2)}秒`);
    if(!lines.length)return null;
    const title=unlock?unlock.title:cannon?(p.battery==='bows'?'守城炮已解锁':'首炮就位'):cannonTier?cannonForm(b).name+'成型':expanded?['','','双弩就位','三弩成阵','四弩齐备'][b.heads]:changed?'弩台进化':tier?appearance(b).name+'成型':b.attack>a.attack?'重箭强化':'装填提速';
    const levels=[];
    if(b.attack>a.attack)levels.push(`攻击 Lv.${a.attack+1} → Lv.${b.attack+1}`);
    if(b.speed>a.speed)levels.push(`攻速 Lv.${a.speed+1} → Lv.${b.speed+1}`);
    const major=!!unlock||cannon||cannonTier||expanded||changed||tier;
    return {title,lines,levels,major,sound:major?'win':'build'};
  }
  function growthSummary(g,p={}){
    if(!g)return null;const a=g.from,b=g.to,lines=[];
    if(artilleryCount(b)>artilleryCount(a))lines.push(p.battery==='bows'?'可选守城炮已解锁 · 当前继续全弩':'首门守城炮就位 · 命中范围轰击');
    if(b.heads>a.heads)lines.push(`新增第${b.heads}座弩头 · 可分守更多道路`);
    if(!evolved(a)&&evolved(b))lines.push(p.weapon?`弩台进化 · ${weaponPattern({...p,...b})}`:'弩台进化 · 贯穿双轨／散射五联');
    if(b.attack>a.attack)lines.push(`箭力提升 ${power(a.attack)} → ${power(b.attack)}`);
    if(b.speed>a.speed)lines.push(`装填加快 ${interval(a.speed,b.heads).toFixed(2)} → ${interval(b.speed,b.heads).toFixed(2)}秒`);
    return lines.length?{title:lines[0],detail:lines.slice(1).join(' · ')||'自动成长已保存，下一波直接生效',major:artilleryCount(b)>artilleryCount(a)||b.heads>a.heads||!evolved(a)&&evolved(b)}:null;
  }
  const routeCache=new Map(),entryCache=new WeakMap();
  function route(home,id,version=routeVersion){
    const key=`${home.x},${home.y}:${id}:${version}`;if(routeCache.has(key))return routeCache.get(key);
    const start=directions[id],distance=Math.hypot(home.x-start.x,home.y-start.y),dx=(start.x-home.x)/distance,dy=(start.y-home.y)/distance;
    const offset=(r,side)=>({x:Math.max(20,Math.min(1020,home.x+dx*r-dy*side)),y:Math.max(22,Math.min(578,home.y+dy*r+dx*side))});
    const bend=Math.min(1,(distance-90)/400);
    let controls=version===1?[{x:start.x,y:start.y},{...home}]:[
      {x:start.x,y:start.y},offset(Math.min(420,distance*.9),-36*bend),offset(Math.min(260,distance*.7),80*bend),
      offset(Math.min(160,distance*.42),-52*bend),offset(90,0),{...home},
    ];
    if(version>=3&&['north','south'].includes(id)){
      const side=home.x<=420?1:home.x>=650?-1:id==='north'?-1:1,vertical=id==='north'?-1:1;
      const point=(x,y)=>({x:Math.max(20,Math.min(1020,x)),y:Math.max(22,Math.min(578,y))});
      const row=home.y+vertical*100;
      // Use the long horizontal axis before turning into the keep from above
      // or below. The final segment retains the road's attack direction.
      controls=[point(side>0?1015:25,row),point(home.x+side*330,row),point(home.x+side*180,row),
        point(home.x+side*60,row),point(home.x,home.y+vertical*85),point(home.x,home.y+vertical*50),{...home}];
    }
    if(version>=4&&id==='west'&&home.x===levels[0].home.x&&home.y===levels[0].home.y){
      // Keep the opening's two roads apart: north stays in the upper band,
      // while west curves through the lower band before entering the keep.
      controls=[{x:start.x,y:home.y+45},...[
        [-600,45],[-430,45],[-330,-20],[-230,45],[-130,45],[-70,0],[0,0],
      ].map(([x,y])=>({x:home.x+x,y:home.y+y}))];
    }
    // Round corners once per route; drawing, touch selection and motion share
    // these samples, with accumulated arc length for constant travel speed.
    let points=controls;
    if(version!==1)for(let pass=0;pass<4;pass++){
      const rounded=[points[0]];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        rounded.push({x:a.x*.75+b.x*.25,y:a.y*.75+b.y*.25},{x:a.x*.25+b.x*.75,y:a.y*.25+b.y*.75});
      }
      rounded.push(points.at(-1));points=rounded;
    }
    let lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
    if(version===5){
      // Compatibility geometry for saved short-v5 battles only. Current roads
      // keep the full distant approach so real armies can accumulate en route.
      const full={points,lengths,length:lengths.at(-1),start:points[0],end:points.at(-1)},d=entryDistance(full,attackRange+65);
      if(d>0){const at=sampleRoute(full,d),i=lengths.findIndex(n=>n>d+1e-7);points=[{x:at.x,y:at.y},...points.slice(i)];lengths=[0,...lengths.slice(i).map(n=>n-d)];}
    }
    const result={id,name:start.name,start:points[0],end:points.at(-1),points,lengths,length:lengths.at(-1)};routeCache.set(key,result);return result;
  }
  function sampleRoute(r,d){
    d=Math.max(0,Math.min(r.length,d));let lo=1,hi=r.points.length-1;
    while(lo<hi){const mid=(lo+hi)>>1;if(r.lengths[mid]<d)lo=mid+1;else hi=mid;}
    const a=r.points[lo-1],b=r.points[lo],span=r.lengths[lo]-r.lengths[lo-1],t=span?(d-r.lengths[lo-1])/span:0;
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,angle:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  function routeDistance(r,p){
    let nearest={distance:Infinity,d:0};
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1))),distance=Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
      if(distance<nearest.distance)nearest={distance,d:r.lengths[i-1]+t*(r.lengths[i]-r.lengths[i-1])};
    }return nearest;
  }
  function entryDistance(r,radius){
    let cache=entryCache.get(r);if(!cache){cache=new Map();entryCache.set(r,cache);}if(cache.has(radius))return cache.get(radius);
    let result=0;
    if(Math.hypot(r.start.x-r.end.x,r.start.y-r.end.y)>radius){
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1],b=r.points[i],x=a.x-r.end.x,y=a.y-r.end.y,dx=b.x-a.x,dy=b.y-a.y,A=dx*dx+dy*dy,B=2*(x*dx+y*dy),D=B*B-4*A*(x*x+y*y-radius*radius);
        if(A<=1e-12||D<0)continue;const t=(-B-Math.sqrt(D))/(2*A);
        if(t>=0&&t<=1){result=r.lengths[i-1]+t*(r.lengths[i]-r.lengths[i-1]);break;}
      }
    }cache.set(radius,result);return result;
  }
  function vehicleEntry(home,id,radius,version=routeVersion){
    const r=route(home,id,version);if(version>=5)return 0;if(version<3)return entryDistance(r,radius);
    // Keep the previous opening distance, including short original entries.
    // A longer visible bend must not add a long wait before enemies engage.
    const old=route(home,id,2),p=sampleRoute(old,entryDistance(old,radius));
    return entryDistance(r,Math.min(radius,Math.hypot(p.x-home.x,p.y-home.y)));
  }
  return {version:5,courierGift,courierGifts,bonds,bond,sockets,charms,charmPower,charmCost,validCharms,vaultDrop,bounty,bounties,trials,trialLevel,trialKits,salvageParts,forgeRanks,validForge,coreColors,dragonKeep,encounters,campaignAid,replayEvent,schools,doctrines,legends,legendGoal,legendDrop,honors,school,badges,validBadges,prizes,dragonIn,prizeRank,citadelForms,spoilsOfWar,pursuits,pursuit,trophies,bestiary,validEntries,squads,supportWaves,chapterBosses,repairCart,title:'王国边境 · 我的城防',attackRange,routeVersion,encounterVersion,commandSpec,evolutions,pairHint,pairing,evolutionOffer,cargo,pocket,rareCargo,goldConvoys,goldPrize,carryable,cacheOutlook,cacheRoll,jewels,cargoDraw,relics,refits,refitSpec,refitOffer,artillery,rocket,rally,blueprints,blueprintOffer,fury,standards,standard,keeps,keepTier,moraleCost,spoils,expeditionDrop,rocketStock,rocketLimit,upgradeRocketStock,validRocketStock,artilleryCount,usesArtillery,cannonHead,batteryName,formations,showcases,showcasePlan,cannonForm,defenseName,cannonReload,cannonLesson,legacyReinforcement,vehicles,troops,challenges,replayGoals,replayGoal,goalValue,chapters,maxRank,expeditionRank,armoryUpgrades,guardReward,armoryPreview,battlePattern,validPattern,patternName,refitContext,itemRank,itemName,growthLimit,directions,weapons,cores,items,loadouts,levels,scout,assets,power,interval,cost,headCost,nextGrowth,growthOutlook,mounts,evolved,appearance,weaponPattern,growthReward,growthSummary,assault,encounter,fieldEncounter,fieldWaveReward,fieldBudget,fieldFinal,fieldRushSpeed,shieldSalvage,firstFieldExpansion,route,sampleRoute,routeDistance,entryDistance,vehicleEntry};
})();
