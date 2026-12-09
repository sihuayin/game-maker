const $=selector=>document.querySelector(selector);
const variants={
  current:{label:'现行赏金',rate:.68},
  moderate:{label:'温和收紧',rate:.25},
  reserve:{label:'收紧样本',rate:.206}
};
const choices={
  third:{archer:'合流箭塔 · 60 金',cannon:'合流火炮 · 90 金',save:'留钱'},
  fourth:{both:'开波前两桥都升 · 155 金',north:'先升北桥弩炮 · 80 金',south:'先升南桥喷火 · 75 金',
    timed:'先升南桥，战中凑够再升北桥',save:'暂不投入'},
  fifth:{bow:'开波前补北侧弩炮 · 100 金',gun:'南岸补火炮 · 90 金',arrow:'城堡北侧补箭塔 · 60 金',
    timed:'战中凑够再补弩炮 · 100 金',save:'暂不投入'}
};
const initial={economy:'current',third:'archer',split3:true,fourth:'both',split4:true,fifth:'bow',split5:true,guide:'upgrades'};
const state={...initial};
const guides={
  upgrades:{
    label:'两桥开波前都升',
    text:'用同样的塔和拨闸，对照 155 金的两次升级在第四波开打前能否一起支付。',
    steps:[
      ['现行 · 两桥预升',{}],
      ['温和收紧 · 两桥预升',{economy:'moderate'}],
      ['收紧样本 · 两桥预升',{economy:'reserve'}]
    ]
  },
  reserve:{
    label:'第四波花还是留',
    text:'先升南桥后，比较把 80 金留到末波、战中升北桥、再等末波击杀来补弩炮。',
    steps:[
      ['只升南桥，末波提前补弩炮',{economy:'reserve',fourth:'south'}],
      ['战中升北桥，末波尝试提前补弩炮',{economy:'reserve',fourth:'timed'}],
      ['末波也等击杀凑够再补',{economy:'reserve',fourth:'timed',fifth:'timed'}],
      ['末波改补箭塔',{economy:'reserve',fourth:'timed',fifth:'arrow'}]
    ]
  },
  recover:{
    label:'第四波漏怪',
    text:'第四波暂缓投入并留主力原路。比较收到 63 金固定补给后，北侧补一座箭塔会少漏多少。',
    steps:[
      ['末波继续留钱',{economy:'reserve',fourth:'save',split4:false,fifth:'save',split5:false}],
      ['末波花 60 金补箭塔',{economy:'reserve',fourth:'save',split4:false,fifth:'arrow',split5:false}]
    ]
  }
};
const fourBuilds={both:['south','north'],north:['north'],south:['south'],timed:['south'],save:[]};
const fiveBuilds={bow:['bow'],gun:['gun'],arrow:['arrow'],timed:[],save:[]};

for(const [key,entries] of Object.entries(choices)){
  const select=$('#'+key);
  for(const [value,label] of Object.entries(entries))select.add(new Option(label,value));
  select.addEventListener('change',()=>{state[key]=select.value;paint();});
}
for(const field of ['split3','split4','split5']){
  const check=$('#'+field);
  check.addEventListener('change',()=>{state[field]=check.checked;paint();});
}

function button(text, action, attrs={}) {
  const element=document.createElement('button');
  element.type='button';
  element.textContent=text;
  for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
  element.onclick=action;
  return element;
}
function chooseExample(guide,patch){
  Object.assign(state,initial,{guide},patch);
  paint();
}
function renderGuides(){
  $('#guides').replaceChildren(...Object.entries(guides).map(([key,guide])=>button(guide.label,
    ()=>chooseExample(key,guide.steps[0][1]),{role:'tab','aria-selected':state.guide===key})));
  const guide=guides[state.guide];
  $('#guide-copy').textContent=guide.text;
  $('#guide-steps').replaceChildren(...guide.steps.map(([label,patch])=>button(label,()=>chooseExample(state.guide,patch))));
}
function renderTable(rows) {
  const tbody=$('#ledger');
  tbody.replaceChildren();
  const show=value=>value??'—';
  for(const row of rows){
    const tr=tbody.insertRow();
    const blocked=row.blocked;
    const total=row.spent+(row.later?.cost??0);
    const values=[`第 ${row.wave} 波`,row.start,blocked?'尚差 '+blocked.short:total,blocked?'—':row.bounty,
      blocked?'—':row.supply,blocked?'—':row.clean,blocked?'—':row.coins,
      blocked?'—':`${row.leaks.north} / ${row.leaks.south}`,show(row.lives)];
    values.forEach(value=>{tr.insertCell().textContent=value;});
    if(blocked)tr.cells[2].classList.add('negative');
  }
}
function renderWave(row,number) {
  const card=document.createElement('article');
  const title=document.createElement('h3');
  title.textContent=`第 ${number} 波`;
  card.append(title);
  const add=text=>{
    const line=document.createElement('p');line.textContent=text;card.append(line);
  };
  if(!row) add('等待前序选择完成');
  else if(row.blocked){
    add(`余额 ${row.start} 金 · 所选投入 ${row.blocked.cost} 金 · 还差 ${row.blocked.short} 金`);
    add(row.blocked.actions.join('、'));
  }else{
    const buy=row.planned.length?row.planned.map(item=>item.label).join('、'):'开波前暂无投入';
    add(`${buy} · 波前余 ${row.reserve} 金`);
    if(row.later)add(`${row.later.t.toFixed(2)} 秒 ${row.later.label} · 花 ${row.later.cost} 金`);
    if(row.requestedLater&&!row.later)add('整波余额未攒够所选战中投入');
    const gate=row.turnAt===null?'保留原路':`${row.turnAt.toFixed(2)} 秒拨闸`;
    add(`${gate} · 北漏 ${row.leaks.north} / 南漏 ${row.leaks.south} · ${row.duration.toFixed(2)} 秒结束`);
  }
  return card;
}

function paint(){
  const variant=variants[state.economy];
  $('#economies').replaceChildren(...Object.entries(variants).map(([key,mode])=>button(mode.label,()=>{
    state.economy=key;paint();
  },{'aria-pressed':state.economy===key})));
  const amounts=[12,17,25].map(reward=>Math.round(reward*variant.rate));
  $('#rewards').textContent=`第 2 波起每只轻兵 ${amounts[0]} 金、掠夺者 ${amounts[1]} 金、重甲 ${amounts[2]} 金。第 1 波按现行赏金结算。`;
  for(const key of Object.keys(choices))$('#'+key).value=state[key];
  for(const key of ['split3','split4','split5'])$('#'+key).checked=state[key];

  const timed={...(state.fourth==='timed'?{4:'north'}:{}),...(state.fifth==='timed'?{5:'bow'}:{})};
  const result=MODEL.replay({rate:variant.rate,third:state.third==='save'?null:state.third,thirdSplit:state.split3,
    buypath:[fourBuilds[state.fourth],fiveBuilds[state.fifth]],splits:[state.split4,state.split5],timed});
  const stop=result.rows.at(-1);
  const status=$('#result');
  status.className='result'+(result.blocked?' blocked':result.won?'':' lost');
  status.textContent=result.blocked?`第 ${stop.wave} 波开波前差 ${stop.blocked.short} 金`:
    result.won?`通关 · 城堡余 ${result.lives} 命`:`第 ${stop.wave} 波城堡失守`;
  const fourth=result.rows.find(row=>row.wave===4);
  const fifth=result.rows.find(row=>row.wave===5);
  $('#waves').replaceChildren(renderWave(fourth,4),renderWave(fifth,5));
  renderTable(result.rows);
  renderGuides();
}
paint();
