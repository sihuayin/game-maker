// Replay controls and the map are painted on the same stage.
const { base, formations, simulate } = MODEL;
const board = document.querySelector('#board');
const ctx = board.getContext('2d');
const colors = { ink:'#f2e8cd', dim:'#bcbaa3', gold:'#efc471', north:'#94d4ec', south:'#c0df8c', raid:'#ff966f' };
const routes = { north:'北', south:'南' };
const names = { archer:'箭', barracks:'兵', cannon:'炮', ballista:'弩', flame:'火' };
const fullNames = { archer:'箭塔', barracks:'兵营', cannon:'火炮', ballista:'弩炮', flame:'喷火' };
const formationOptions = { current:'现行队形', opposed:'双桥夹击', compact:'密队冲锋' };
const planOptions = { merge:'合流火炮', north:'北桥重点', south:'南桥重点', both:'两桥覆盖', lean:'暂缓投资', repair:'漏后补防' };
const guides = [
  { name:'双桥接敌', title:'第 4 波 · 两桥接敌', copy:'看南桥主力与北侧红旗接近桥口。先保留原路，再试一次提早把主力拨到北桥。', plan:'south', wave:0 },
  { name:'重甲过线', title:'第 5 波 · 拨轻兵、留重甲', copy:'北桥用弩炮打重甲，南桥兵营截队，喷火收密集轻兵。等重甲过线再拨闸，观察单次连杀。', plan:'north', wave:1 },
  { name:'固定补给', title:'第 5 波 · 漏怪后补北桥', copy:'第 4 波保留原路，南桥漏 1 名。结算补给 63 金币，下一波花 60 在城堡北侧补箭塔。可切到「暂缓投资」对比。', plan:'repair', wave:1 }
];

const state = {
  formation:'opposed', plan:'north', guide:1, wave:1, choices:['split','keep'], previews:[[],[]],
  speed:1, playing:false, t:0, preview:false, message:'', model:null
};
const cache = new Map();
const hitAreas = [];
let last = 0;

function recompute() {
  const key = JSON.stringify([state.formation,state.plan,state.choices,state.previews]);
  if (!cache.has(key)) {
    if (cache.size >= 24) cache.delete(cache.keys().next().value);
    cache.set(key,simulate(state.formation,state.plan,state.choices,{frames:true,previews:state.previews}));
  }
  state.model=cache.get(key);
  if (state.wave && !state.model.fifth) state.wave=0;
}
function run() { return state.wave ? state.model.fifth : state.model.fourth; }
function reset() {
  state.choices=[state.guide===1 && state.formation!=='current' ? 'split' : 'keep','keep'];
  state.previews=[[],[]]; state.t=0; state.playing=false; state.preview=false; state.message='';
  recompute();
}
function selectGuide(index) {
  Object.assign(state,{guide:index,formation:'opposed',plan:guides[index].plan,wave:guides[index].wave});
  reset();
}
function changeWave(index) {
  if (index===state.wave || (index===1&&!state.model.fifth)) return;
  stopPreview(); state.wave=index; state.t=0; state.playing=false; state.message='';
}
function framesAt(result) {
  const frames=result.replay;
  let i=Math.min(Math.floor((state.t + 1e-7)*10),frames.length-1);
  while (i>0 && frames[i][0]>state.t+1e-7) i--;
  while (i+1<frames.length && frames[i+1][0]<state.t+1e-7) i++;
  return [frames[i],frames[i+1]??frames[i],i];
}
function stopPreview() {
  if (!state.preview) return;
  state.previews[state.wave].at(-1)[1]=state.t;
  state.preview=false;
  recompute();
}
function togglePreview() {
  if (state.preview) return stopPreview();
  const [frame]=framesAt(run());
  if (frame[3]<0) return;
  state.choices[state.wave]='keep';
  state.previews[state.wave].push([state.t,null]); state.preview=true;
  recompute();
}
function confirm() {
  if (!state.preview || framesAt(run())[0][3]<0) return;
  state.choices[state.wave]=state.t;
  state.previews[state.wave].at(-1)[1]=state.t;
  state.preview=false;
  recompute();
  const turn=run().turn;
  state.message=turn?.rejected
    ? '主力已过岔口，拨闸窗口已关闭'
    : `${routes[turn.route]}桥改道 ${turn.movable} · 原桥锁定 ${turn.locked} · 红旗侧袭照常`;
}
function cue(choice, playing = true) {
  stopPreview();
  state.choices[state.wave]=choice;
  state.previews[state.wave]=[];
  state.t=0; state.playing=playing; state.message='';
  recompute();
}
function togglePlay() {
  if (state.t>=run().duration) { state.t=0; state.message=''; }
  state.playing=!state.playing;
}

function box(x,y,w,h,fill,stroke,r=10) {
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=fill; ctx.fill();
  if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=1; ctx.stroke(); }
}
function label(value,x,y,size=15,color=colors.ink,align='left',weight=500) {
  ctx.font=`${weight} ${size}px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`;
  ctx.textAlign=align; ctx.textBaseline='middle'; ctx.fillStyle=color; ctx.fillText(value,x,y);
}
function wrap(value,x,y,maxWidth,size=14,line=19) {
  ctx.font=`500 ${size}px "PingFang SC",sans-serif`;
  let row='';
  for (const char of value) {
    if (ctx.measureText(row+char).width>maxWidth) { label(row,x,y,size,colors.dim); y+=line; row=''; }
    row+=char;
  }
  if (row) label(row,x,y,size,colors.dim);
}
function button(value,x,y,w,h,action,{ active=false, disabled=false }={}) {
  box(x,y,w,h,disabled?'#1e2a22':active?'#405341':'#26382d',active?'#aab780':'#425748',7);
  label(value,x+w/2,y+h/2,14,disabled?'#7e877c':active?'#f6dea2':colors.ink,'center',650);
  if (!disabled) hitAreas.push({x,y,w,h,action});
}
function buttons(items,x,y,w,h,gap=5) {
  const width=(w-gap*(items.length-1))/items.length;
  items.forEach(([caption,callback,style],index)=>button(caption,x+index*(width+gap),y,width,h,callback,style));
}

const px=x=>46+(x+20)*.59;
const py=y=>122+(y-64)*.52;
function routeLine(path) {
  ctx.beginPath();
  path.forEach(([x,y],i)=>i ? ctx.lineTo(px(x),py(y)) : ctx.moveTo(px(x),py(y)));
}
function drawMap(result,frame,next,index) {
  const [frameTime,lives,coins,locked,movable,mainRoute,ready,units]=frame;
  const wave=formations[state.formation][state.wave];
  box(18,106,648,270,'#223629','#48604a',12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(19,107,646,268,11); ctx.clip();
  ctx.beginPath();
  ctx.moveTo(285,96); ctx.bezierCurveTo(340,143,295,201,343,229); ctx.bezierCurveTo(383,257,328,320,396,387);
  ctx.strokeStyle='#284d4c'; ctx.lineWidth=48; ctx.stroke();
  ctx.strokeStyle='#376468'; ctx.lineWidth=34; ctx.stroke();
  ctx.strokeStyle='#4b7373'; ctx.lineWidth=1.5; ctx.stroke();
  for(const [route,path] of Object.entries(base.paths)){
    for (const [width,color] of [[18,'#20291e'],[13,'#9a8259'],[8,'#c5ad7c']]){
      routeLine(path); ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
    }
    if(mainRoute===route||wave.spawns.some(unit=>unit.route===route)){
      ctx.setLineDash(mainRoute===route?[1,10]:[4,8]);routeLine(path);ctx.lineWidth=2;
      ctx.strokeStyle=mainRoute===route?colors[route]:colors.raid;ctx.stroke();ctx.setLineDash([]);
    }
  }
  for (const [route,[x,y]] of Object.entries(base.routeGate.bridges)) {
    box(px(x)-26,py(y)-10,52,20,'#534632','#b19563',3);
    for(let offset=-21;offset<=21;offset+=7){
      ctx.fillStyle='#866c47';ctx.fillRect(px(x)+offset,py(y)-8,2,16);
    }
    label(`${routes[route]}桥`,px(x),py(y)-24,14,colors[route],'center',700);
  }
  const gateX=px(base.paths.north[3][0]),gateY=py(base.paths.north[3][1]);
  ctx.beginPath(); ctx.moveTo(gateX,gateY-17);ctx.lineTo(gateX,gateY+17);
  ctx.strokeStyle=ready?'#fbe094':'#e8c984';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);
  label('岔口线',gateX,gateY+29,13,colors.gold,'center',650);
  box(px(945)-17,py(235)-19,33,33,'#544639','#b49a71',5);
  label('城',px(945),py(235)-3,17,colors.ink,'center',700);

  for (const [slot,[x,y]] of base.slots.entries()) {
    const built=result.towers.find(tower=>tower.slot===slot);
    box(px(x)-12,py(y)-12,24,24,built?'#354c37':'#344137',built?'#c5b58b':'#69765e',5);
    if(built)label(names[built.type],px(x),py(y),15,colors.ink,'center',650);
    if(built?.level>1)label(`↑${built.level}`,px(x)+17,py(y)+3,11,colors.gold);
    if(built?.rally){
      const {x:rx,y:ry}=built.rally;
      ctx.fillStyle=colors.south;ctx.fillRect(px(rx)-3,py(ry)-3,6,6);
    }
  }

  const types=result.arrivals;
  const nextUnits=new Map(next[7].map(unit=>[unit[0],unit]));
  const progress=Math.min(1,Math.max(0,(state.t-frameTime)/Math.max(.001,next[0]-frameTime)));
  for(const [id,x,y,hp,blocked] of units){
    const unit=types[id];
    const [,futureX,futureY]=nextUnits.get(id)??[];
    const screenX=px(x+(futureX===undefined?0:(futureX-x)*progress));
    const screenY=py(y+(futureY===undefined?0:(futureY-y)*progress));
    const radius=unit.type==='brute'?8:unit.type==='raider'?6:4.5;
    const fill=unit.fixed?colors.raid:unit.type==='brute'?'#e2cfb9':'#f6dc8b';
    ctx.beginPath();
    if (unit.type==='brute') ctx.roundRect(screenX-radius,screenY-radius,2*radius,2*radius,3);
    else ctx.arc(screenX,screenY,radius,0,Math.PI*2);
    ctx.fillStyle=fill; ctx.fill();ctx.strokeStyle=blocked?'#f6f0dc':'#3b3125';ctx.lineWidth=blocked?2:1;ctx.stroke();
    if (hp<100) { ctx.fillStyle='#3b2920';ctx.fillRect(screenX-6,screenY-radius-5,12,2);ctx.fillStyle='#a9d777';ctx.fillRect(screenX-6,screenY-radius-5,12*Math.max(0,hp)/100,2); }
    if (unit.fixed) { ctx.fillStyle='#f37054';ctx.fillRect(screenX-1,screenY-radius-8,7,4); }
  }

  for (const sample of result.replay.slice(Math.max(0,index-4),index+1)) {
    const age=state.t-sample[0];
    for (const [type,x,y,count] of sample[8]) {
      ctx.globalAlpha=Math.max(0,1-age/.48);
      ctx.beginPath();ctx.arc(px(x),py(y),4+age*(count>1?37:16),0,Math.PI*2);
      ctx.strokeStyle=type==='flame'?colors.raid:colors.gold;ctx.lineWidth=count>1?3:1.5;ctx.stroke();
      if(count>1) label(`${fullNames[type]} ×${count}`,px(x),py(y)-18-age*12,14,colors.ink,'center',700);
    }
  }
  ctx.globalAlpha=1;
  const arrivalHint=wave.spawns.reduce((tally,unit)=>{
    if(unit.route) tally.raid++;
    else if(unit.enemy==='brute') tally.heavy++;
    else if(unit.enemy==='goblin') tally.light++;
    return tally;
  },{ raid:0,heavy:0,light:0 });
  label(`■ 重甲 ${arrivalHint.heavy}    ● 轻兵 ${arrivalHint.light}    ⚑ 固定侧袭 ${arrivalHint.raid}`,35,350,13,colors.ink);
  label(`金币 ${coins}   ♥ ${lives}`,643,350,14,colors.ink,'right',680);
  if(state.preview){
    box(29,113,313,29,'#26372b','#ccb77a',6);
    const target=mainRoute==='north'?'south':'north';
    label(`0.5× 预览 · 锁定 ${Math.max(0,locked)} · ${movable} 可拨往${routes[target]}桥`,42,128,14,colors.gold);
  }
  ctx.restore();
}

function render() {
  hitAreas.length=0;
  ctx.fillStyle='#15221a';ctx.fillRect(0,0,960,528);
  label('双渡口',18,27,26,colors.ink,'left',720);
  label('后两波 · 队形与拨闸对照',112,29,15,colors.gold,'left',640);
  label('规则回放原型',943,29,14,colors.dim,'right');
  buttons(Object.entries(formationOptions).map(([key,value])=>[value,()=>{state.formation=key;reset();},{active:key===state.formation}]),18,54,312,43);
  buttons(['第 4 波','第 5 波'].map((value,index)=>[value,()=>changeWave(index),{active:state.wave===index,disabled:index===1&&!state.model.fifth}]),342,54,175,43);
  buttons(guides.map((guide,index)=>[guide.name,()=>selectGuide(index),{active:state.guide===index}]),677,54,265,43);

  const result=run();
  const [frame,next,index]=framesAt(result);
  drawMap(result,frame,next,index);
  const ended=state.t>=result.duration;
  const locked=frame[3], ready=frame[6], turn=result.turn;
  const confirmed=turn&&!turn.rejected&&state.t+1e-7>=turn.t;
  const routeText=state.message||(confirmed
    ? `${routes[turn.route]}桥改道 ${turn.movable} · 原桥锁定 ${turn.locked}`
    : locked<0 ? '主力过线，拨闸窗口已关闭' : ready ? '重甲已过线 · 轻兵仍可改道'
      : frame[3]>0 ? `岔口已锁定 ${locked} · 还有 ${frame[4]} 可改道`
        : `主力默认走${routes[result.startRoute]}桥 · ${frame[4]} 可改道`);
  label(routeText,21,395,15,ready?colors.gold:colors.dim);
  label(`${state.t.toFixed(1)} / ${result.duration.toFixed(1)} 战斗秒`,663,395,13,colors.ink,'right');
  box(21,409,642,7,'#334638',null,3);
  if(state.t>0) box(21,409,Math.min(642,642*state.t/result.duration),7,colors.gold,null,3);
  hitAreas.push({x:21,y:400,w:650,h:26,action:x=>{
    stopPreview();
    state.playing=false;
    state.t=run().duration*Math.max(0,Math.min(1,(x-21)/642));
    state.message='';
  }});
  buttons([
    [state.playing?'暂停':ended?'再播':'播放',togglePlay,{active:state.playing}],
    [state.speed===1?'速度 1×':'速度 2×',()=>{state.speed=state.speed===1?2:1;},{active:state.speed===2}],
    [state.preview?'结束预览':'预览 0.5×',togglePreview,{active:state.preview,disabled:locked<0&&!state.preview}],
    ['确认拨闸',confirm,{active:state.preview,disabled:!state.preview||locked<0}],
    ['重置本波',()=>cue('keep',false),{}]
  ],18,430,648,54,7);
  buttons([
    ['保留原路',()=>cue('keep'),{}],['提前拨闸',()=>cue('early'),{}],
    ['重甲过线后拨',()=>cue('split'),{disabled:state.formation==='current'}],
    ['轻兵过线后拨',()=>cue('late'),{}]
  ],18,490,648,31,7);

  box(677,106,265,415,'#1d2e23','#48604a',12);
  label(guides[state.guide].title,691,126,16,colors.ink,'left',700);
  wrap(guides[state.guide].copy,691,148,236);
  label('布防对照',691,217,15,colors.dim,'left',650);
  const plans=Object.entries(planOptions);
  for(let row=0;row<2;row++) buttons(plans.slice(row*3,row*3+3).map(([key,value])=>
    [value,()=>{state.plan=key;reset();},{active:key===state.plan}]),690,232+row*43,239,39);
  label(`波前 ${result.budget.before} 金 · 本波花 ${result.budget.spent} 金`,692,335,14,colors.gold);
  const buys=result.budget.list.map(item=>`${fullNames[item.type]} ${item.level>1?`↑${item.level}`:'+建'}`).join(' · ');
  label(buys||'沿用前波布防',692,356,13,colors.dim);
  if(state.wave && state.model.fourth.supply) label(`上一波固定补给 +${state.model.fourth.supply}`,692,378,13,colors.dim);

  box(690,394,239,113,'#26392b','#536b53',8);
  label(ended?'本波战果':'波末可比较',703,414,16,colors.ink,'left',700);
  if(ended){
    label(`北桥漏 ${result.leaks.north}  ·  南桥漏 ${result.leaks.south}  ·  余命 ${result.lives}`,703,440,14,colors.ink);
    label(`0.8 秒内最多 ${result.peak} 击杀`,703,463,14,colors.gold);
    label(result.maxAttack?`${fullNames[result.maxAttack.type]}单次 ${result.maxAttack.count} 杀`:`单次攻击最多 ${result.kills?1:0} 杀`,703,485,14,colors.dim);
  }else{
    label('各桥漏怪 · 城堡余命',703,445,14,colors.dim);
    label('集中击杀 · 单次攻击连杀',703,471,14,colors.dim);
  }
}
function animate(now) {
  let dt=Math.min(.05,(now-last)/1000);
  if(!last)dt=0;
  last=now;
  if(state.playing){
    const result=run();
    state.t=Math.min(result.duration,state.t+dt*(state.preview ? .5 : state.speed));
    if(state.preview&&framesAt(result)[0][3]<0) stopPreview();
    if(state.t>=run().duration) state.playing=false;
    render();
  }
  requestAnimationFrame(animate);
}
board.addEventListener('pointerup', event=>{
  const bounds=board.getBoundingClientRect();
  const rotated=matchMedia('(orientation:portrait) and (pointer:coarse)').matches;
  const x=(rotated?(event.clientY-bounds.top)/bounds.height:(event.clientX-bounds.left)/bounds.width)*960;
  const y=(rotated?(bounds.right-event.clientX)/bounds.width:(event.clientY-bounds.top)/bounds.height)*528;
  const control=hitAreas.find(area=>x>=area.x&&x<=area.x+area.w&&y>=area.y&&y<=area.y+area.h);
  if(control){control.action(x,y);render();}
});
board.addEventListener('keydown',event=>{
  const action={ ' ':togglePlay, p:togglePreview, Enter:confirm, r:reset }[event.key];
  if(action){event.preventDefault();action();render();}
});
reset();
render();
requestAnimationFrame(animate);
