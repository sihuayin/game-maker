'use strict';

const CitadelConfig = (() => {
  // Combat distance is in battlefield coordinates, independent of device size
  // and all permanent attack/speed upgrades.
  const attackRange = 280;
  const vehicles = {
    supply:{name:'运兵辎重车',speed:27,impact:4,stop:0,color:'#9a7847'},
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
  };
  const challenges=[{id:'first-watch',name:'初守城门',field:'waves',goal:1,item:'frost'},
    {id:'shield-breaker',name:'破盾工匠',field:'shields',goal:4,item:'breaker'},
    {id:'crowd-control',name:'清剿卫士',field:'kills',goal:60,item:'bomb'}];
  const troops={foot:{name:'步兵',speed:34,armor:0},runner:{name:'疾跑兵',speed:67,armor:0},heavy:{name:'重甲兵',speed:25,armor:14}};
  const wave = (lanes, count, hp, cart, gap = .7) => ({lanes, count, hp, cart, gap});
  const levels = [
    {id: 'river-keep', name: '河畔老家', home: {x: 780, y: 330}, color: '#819776', lanes: ['west', 'north'],
      detail: '先守西路，再迎北路援兵。缴获用来永久升级城防。',
      waves: [wave(['west'], 10, 32, {lane:'west', hp:130, shield:0, horn:0}), wave(['west','north'], 16, 38, {lane:'north', hp:210, shield:65, horn:45}), wave(['west','north'], 22, 46, {lane:'west', hp:340, shield:110, horn:60})]},
    {id: 'crossroad', name: '十字哨堡', home: {x: 520, y: 310}, color: '#7b9071', lanes: ['west','north','east'],
      detail: '城堡位于中央，弩台旋转迎击三面来敌。',
      waves: [wave(['west','east'], 20, 46, {lane:'west',hp:320,shield:100,horn:65}), wave(['north','east'], 25, 54, {lane:'east',hp:440,shield:170,horn:75}), wave(['west','north','east'], 30, 60, {lane:'north',hp:580,shield:220,horn:85})]},
    {id: 'horn-height', name: '高地号角', home: {x: 360, y: 360}, color: '#92967b', lanes: ['north','east','south'],
      detail: '号角车持续招兵；断援、减速或殉爆都能改变兵群压力。',
      waves: [wave(['north','east'], 24, 62, {lane:'east',hp:480,shield:140,horn:85,spawn:3.8}), wave(['east','south'], 30, 70, {lane:'south',hp:620,shield:220,horn:100,spawn:3.4}), wave(['north','east','south'], 36, 78, {lane:'north',hp:800,shield:270,horn:110,spawn:3})]},
    {id: 'supply-ring', name: '辎重包围', home: {x: 530, y: 300}, color: '#84966e', lanes: ['west','north','east','south'],
      detail: '四路密集护兵，成型弩阵与死亡爆炸一起清场。',
      waves: [wave(['west','east'], 36, 58, {lane:'west',hp:650,shield:180,horn:80},.48), wave(['north','south'], 42, 64, {lane:'south',hp:760,shield:220,horn:90},.45), wave(['west','north','east','south'], 48, 70, {lane:'east',hp:900,shield:260,horn:100},.42)]},
    {id: 'kingdom-ring', name: '王城合围', home: {x: 535, y: 300}, color: '#7e8d76', lanes: ['west','north','east','south'],
      detail: '重甲与投石车从四面接近。带着之前养成的兵器守住王城。',
      waves: [wave(['west','north','east'], 34, 88, {lane:'north',hp:900,shield:320,horn:110,fire:9}), wave(['east','south','west'], 42, 100, {lane:'west',hp:1100,shield:380,horn:125,fire:8}), wave(['west','north','east','south'], 50, 112, {lane:'east',hp:1450,shield:480,horn:140,fire:7})]},
  ];
  // Vehicles share the arrival queue with infantry. They enter on the road;
  // only the first tutorial courier starts partway along its approach.
  levels.forEach((level,index)=>level.waves.forEach((w,waveIndex)=>{
    w.cart.type=w.cart.fire?'siege':w.cart.horn?'supply':'ram';
    w.vehicles=[{at:3,...w.cart}];
    if(index>=1||waveIndex===2){
      const lane=w.lanes.find(lane=>lane!==w.cart.lane)??w.cart.lane;
      w.vehicles.push({at:9,type:'ram',lane,hp:Math.round(w.cart.hp*.42),shield:Math.round(w.cart.shield*.45),horn:0});
    }
    if(index>=3&&waveIndex===2)w.vehicles.push({at:15,type:'supply',lane:w.lanes.at(-1),hp:Math.round(w.cart.hp*.35),shield:0,horn:65,spawn:5});
    w.title=['试探接敌','侧翼突袭','攻城总攻'][waveIndex];
    w.brief=['多路步兵接近，弩头先分守。','快兵夹在盾车后，近敌需要及时处理。','运兵车持续增援，先断援或集中拆车。'][waveIndex];
    w.runnerEvery=index===0?0:waveIndex===0?7:4;
    w.heavyEvery=index<2?9:6;
    w.pressure=index===0?1:1+index*.14+waveIndex*.05;
    w.gap=index===0?w.gap:Math.max(.42,w.gap-.08);
    w.vehicles.forEach(v=>{v.hp=Math.round(v.hp*w.pressure);v.shield=Math.round(v.shield*w.pressure);});
  }));
  levels[1].waves.forEach((w,i)=>{w.title=['双路分守','盾车与快兵','三路攻城'][i];w.brief=['西、东同时接敌，先看弩头如何分守。','北路盾车压阵，东路快兵穿插。','三面运兵车与步兵合围，断援可减少后续压力。'][i];w.count+=i*4;w.runnerEvery=i===0?7:3;w.vehicles.forEach(v=>v.hp=Math.round(v.hp*(1+i*.08)));});
  levels[2].waves.forEach((w,i)=>{w.title=['号角先遣','追击辎重','断援之战'][i];w.brief='号角尚在就会持续出兵；寒霜留车、铁矢拆舱都可应对。';w.vehicles.filter(v=>v.horn).forEach(v=>v.spawn=2.8-i*.3);});
  levels[3].waves.forEach((w,i)=>{w.title=['西东兵潮','南北夹击','四路合围'][i];w.brief='密集步兵与快兵混编，殉爆清群或散射控场。';w.runnerEvery=5;});
  levels[4].waves.forEach((w,i)=>{w.title=['投石阵地','重甲护送','王城决战'][i];w.brief='重甲护送投石车：铁矢拆车、寒霜拖延，或先废投石架。';w.count+=8+i*4;w.hp=Math.round(w.hp*1.2);w.vehicles.forEach(v=>{v.armor=18;v.hp=Math.round(v.hp*(1.25+i*.2));if(v.fire){v.fire=3.8-i*.6;v.stop=235;v.cannonHp=Math.round(v.hp*.6);}});});
  const assets = {
    ground:'ground-valley.png',castle:'castle.png',
    ...Object.fromEntries(Array.from({length:4},(_,i)=>[[`light${i}`,`animation/goblin-walk-${i+1}.png`],[`heavy${i}`,`animation/brute-walk-${i+1}.png`]]).flat()),
  };
  const power = rank => 28 + rank * 12;
  const interval = (rank,heads=1) => +(.86 * Math.pow(.86, rank)*(1+(heads-1)*.12)).toFixed(3);
  const cost = rank => 40 + rank * 25;
  const headCost = count => 110 + (count-1)*120;
  function mounts(count=1) {
    return [null,[[0,0]],[[-26,0],[26,0]],[[-28,12],[0,-28],[28,12]],[[-27,-23],[27,-23],[-27,23],[27,23]]][count].map(([x,y])=>({x,y}));
  }
  const evolved = profile => profile.attack >= 3 && profile.speed >= 2;
  function route(home, id) {
    const start = directions[id];
    return {id, name:start.name, start:{x:start.x,y:start.y}, end:{...home}, length:Math.hypot(home.x-start.x,home.y-start.y)};
  }
  return {version:5,title:'王国边境 · 我的城防',attackRange,vehicles,troops,challenges,directions,weapons,cores,items,levels,assets,power,interval,cost,headCost,mounts,evolved,route};
})();
