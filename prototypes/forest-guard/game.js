const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const types = {
  seed: { name:'箭塔', cost:60, range:142, damage:14, interval:.52, color:'#e5dc6b', detail:'快速攻击单个敌人' },
  berry: { name:'火炮塔', cost:85, range:128, damage:22, interval:1.05, color:'#ef8767', detail:'命中时对附近敌人造成伤害' },
  ice: { name:'法师塔', cost:75, range:135, damage:8, interval:.8, color:'#a4ebef', detail:'攻击并短暂减速敌人' }
};
const enemyTypes = {
  rabbit: { hp:45, speed:56, reward:10, size:34 },
  fox: { hp:75, speed:73, reward:14, size:38 },
  boar: { hp:170, speed:40, reward:22, size:45 }
};
const levels = [
  { name:'林间小径', chapter:'第一关', subtitle:'在林地的弯道布防，守住通往家园的道路。', path:[[-35,170],[170,170],[230,225],[230,350],[350,400],[490,400],[550,340],[550,190],[680,140],[820,140],[870,230],[870,410],[1030,410]], pads:[[140,260],[280,135],[335,300],[410,480],[480,285],[625,245],[700,70],[748,215],[780,330],[930,325]], trees:[[40,60],[110,40],[225,55],[375,65],[460,80],[570,60],[640,65],[900,65],[970,100],[60,300],[70,385],[130,500],[235,525],[330,555],[545,535],[650,500],[740,535],[920,530],[990,535]], waves:[['rabbit',8],['rabbit',8,'fox',3],['rabbit',6,'fox',5,'boar',2],['fox',8,'boar',5,'rabbit',4]] },
  { name:'幽影山道', chapter:'第二关', subtitle:'幽暗的林地里，更强大的敌人正在接近。', path:[[-30,400],[140,400],[200,345],[200,200],[330,150],[450,150],[510,210],[510,370],[630,425],[760,425],[815,365],[815,205],[1030,205]], pads:[[95,310],[140,485],[280,290],[315,75],[400,250],[470,75],[580,285],[650,340],[710,510],[900,300]], trees:[[40,65],[125,85],[215,65],[540,55],[650,65],[760,70],[900,65],[975,80],[50,525],[220,530],[320,510],[400,550],[510,520],[600,550],[840,525],[940,500]], waves:[['rabbit',10,'fox',2],['rabbit',8,'fox',6],['fox',7,'boar',4,'rabbit',4],['fox',10,'boar',7,'rabbit',4]] }
];
let state, lastTime = 0, selected = -1;
function reset(index) {
  state = {level:index, gold:180, lives:10, wave:0, towers:[], enemies:[], shots:[], queue:[], spawnTimer:0, running:false, paused:false, speed:1, ended:false};
  selected = -1; $('overlay').classList.add('hidden'); $('pause').textContent='Ⅱ'; $('speed').textContent='1×';
  document.querySelectorAll('.level').forEach((b,i)=>b.classList.toggle('active',i===index));
  $('chapter').textContent=`${levels[index].chapter} · ${levels[index].name}`; $('subtitle').textContent=levels[index].subtitle;
  updateUI();
}
function updateUI() {
  $('lives').textContent=state.lives; $('gold').textContent=state.gold; $('wave').textContent=`${state.wave} / ${levels[state.level].waves.length}`;
  $('start').disabled=state.running || state.ended;
  $('start').innerHTML=state.running ? '战斗进行中' : `开始第 ${state.wave+1} 波 <span>➜</span>`;
  $('wave-label').textContent=state.running?'战斗进行中':state.wave?'准备下一波':'整装待发';
  $('wave-description').textContent=state.running?'消灭所有入侵者，守护家园':state.wave?'调整布防，迎接下一波敌人':'建造防御塔，准备迎战第一波';
  $('hint').textContent=selected < 0 ? '点击地图上的空地，建造你的第一座防御塔' : '在右侧工坊选择防御塔或升级';
  const panel=$('selection');
  if(selected<0){panel.innerHTML='<div class="empty-selection"><div class="plus-mark">＋</div><strong>选择一块空地</strong><span>点击地图上的金色标记</span></div>';return;}
  const tower=state.towers.find(t=>t.pad===selected);
  if(!tower){panel.innerHTML=`<div class="selection-content"><h3>建造防御塔</h3>${Object.entries(types).map(([key,t])=>`<button class="build-button" data-build="${key}" ${state.gold<t.cost?'disabled':''}><span>${t.name}</span><b>● ${t.cost}</b></button>`).join('')}</div>`;}
  else {const t=types[tower.type], cost=upgradeCost(tower);panel.innerHTML=`<div class="selection-content"><h3>${t.name} · ${tower.level} 级</h3><p>${t.detail}<br>伤害 ${Math.round(t.damage*(1+(tower.level-1)*.7))} · 射程 ${Math.round(t.range+(tower.level-1)*12)}</p>${tower.level<3?`<button class="build-button" data-upgrade ${state.gold<cost?'disabled':''}><span>升级防御塔</span><b>● ${cost}</b></button>`:'<p>已达到最高等级</p>'}<button class="build-button" data-sell><span>出售防御塔</span><b>+ ${Math.floor(tower.spent*.65)}</b></button></div>`;}
}
function upgradeCost(t){return Math.round(types[t.type].cost*(t.level===1?.8:1.2));}
$('selection').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b||selected<0||state.ended)return;
  let t=state.towers.find(x=>x.pad===selected);
  if(b.dataset.build){const type=b.dataset.build, spec=types[type];if(state.gold<spec.cost)return;state.gold-=spec.cost;state.towers.push({pad:selected,type,level:1,cooldown:0,spent:spec.cost});}
  else if(b.hasAttribute('data-upgrade')&&t&&t.level<3){const cost=upgradeCost(t);if(state.gold<cost)return;state.gold-=cost;t.spent+=cost;t.level++;}
  else if(b.hasAttribute('data-sell')&&t){state.gold+=Math.floor(t.spent*.65);state.towers=state.towers.filter(x=>x!==t);}
  updateUI();
});
canvas.addEventListener('click',e=>{if(state.ended)return;const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*1000/r.width,y=(e.clientY-r.top)*600/r.height;const pads=levels[state.level].pads;let best=-1,dist=42; pads.forEach(([px,py],i)=>{const d=Math.hypot(px-x,py-y);if(d<dist){best=i;dist=d;}});selected=best;updateUI();});
$('start').onclick=()=>{if(state.running||state.ended)return;const wave=levels[state.level].waves[state.wave];if(!wave)return;state.wave++;state.queue=[];for(let i=0;i<wave.length;i+=2)for(let n=0;n<wave[i+1];n++)state.queue.push(wave[i]);state.spawnTimer=0;state.running=true;updateUI();};
$('pause').onclick=()=>{if(state.ended)return;state.paused=!state.paused;$('pause').textContent=state.paused?'▶':'Ⅱ';$('pause').title=state.paused?'继续':'暂停';};
$('speed').onclick=()=>{state.speed=state.speed===1?2:1;$('speed').textContent=`${state.speed}×`;};
document.querySelectorAll('.level').forEach(b=>b.onclick=()=>reset(Number(b.dataset.level)));
$('retry').onclick=()=>reset(state.level);$('next').onclick=()=>reset(state.level===0?1:0);
function finish(win){state.ended=true;state.running=false;$('result-icon').textContent=win?'✦':'✧';$('result-title').textContent=win?'守卫成功！':'家园失守';$('result-text').textContent=win?(state.level===0?'林间小径安全了，新的挑战在幽影山道等着你。':'两片土地都已安全，感谢你的守护！'):'调整建塔位置，再来守护这片土地吧。';$('next').textContent=state.level===0?'前往下一关 →':'返回第一关';$('next').style.display=win?'':'none';$('retry').textContent=win?'再玩一次':'重新挑战';$('overlay').classList.remove('hidden');updateUI();}
function position(enemy){const path=levels[state.level].path;let distance=enemy.distance;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(distance<=length)return {x:a[0]+(b[0]-a[0])*distance/length,y:a[1]+(b[1]-a[1])*distance/length};distance-=length;}return null;}
function update(dt){if(state.paused||state.ended)return;const previous = `${state.gold}:${state.lives}:${state.running}`;dt*=state.speed;if(state.running&&state.queue.length){state.spawnTimer-=dt;if(state.spawnTimer<=0){const type=state.queue.shift(), spec=enemyTypes[type];state.enemies.push({type,hp:spec.hp*(1+state.level*.2),maxHp:spec.hp*(1+state.level*.2),distance:0,slow:0});state.spawnTimer=.72;}}
  for(const e of state.enemies){e.distance+=enemyTypes[e.type].speed*(e.slow>0?.55:1)*dt;e.slow=Math.max(0,e.slow-dt);e.pos=position(e);if(!e.pos){e.dead=true;state.lives--;if(state.lives<=0){state.lives=0;finish(false);}}}
  for(const t of state.towers){t.cooldown-=dt;if(t.cooldown>0)continue;const spec=types[t.type],[x,y]=levels[state.level].pads[t.pad];const target=state.enemies.filter(e=>!e.dead&&e.pos&&Math.hypot(e.pos.x-x,e.pos.y-y)<spec.range+(t.level-1)*12).sort((a,b)=>b.distance-a.distance)[0];if(!target)continue;t.cooldown=spec.interval;const damage=spec.damage*(1+(t.level-1)*.7);target.hp-=damage;if(t.type==='ice')target.slow=1.8;if(t.type==='berry')for(const e of state.enemies){if(e!==target&&!e.dead&&e.pos&&Math.hypot(e.pos.x-target.pos.x,e.pos.y-target.pos.y)<55)e.hp-=damage*.65;}state.shots.push({x,y:y-18,tx:target.pos.x,ty:target.pos.y,color:spec.color,life:.16});}
  for(const e of state.enemies)if(!e.dead&&e.hp<=0){e.dead=true;state.gold+=enemyTypes[e.type].reward;}
  state.enemies=state.enemies.filter(e=>!e.dead);state.shots=state.shots.filter(s=>(s.life-=dt)>0);
  if(state.running&&!state.queue.length&&!state.enemies.length&&!state.ended){state.running=false;state.gold+=35;if(state.wave===levels[state.level].waves.length)finish(true);}
  if(previous !== `${state.gold}:${state.lives}:${state.running}`) updateUI();
}
// Hand-drawn battlefield pieces share a dark ink outline and muted medieval palette.
function polygon(points, fill, stroke='#3c3423', width=2){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}}
function ellipse(x,y,rx,ry,fill,stroke=null,width=2){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
function box(x,y,w,h,fill,stroke='#3c3423',width=2){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.strokeRect(x,y,w,h);}}
function tree(x,y,scale=1,dark=false){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ellipse(0,5,36,12,'#293c1f77');polygon([[-12,1],[-9,-24],[9,-27],[13,1],[5,5],[-1,0],[-7,5]],'#74502b');for(const [a,b,r,c] of [[-19,-34,18,'#4d7525'],[18,-35,19,'#476d20'],[-17,-54,21,'#638c2a'],[13,-57,23,'#668f2b'],[0,-70,22,'#729a32'],[0,-46,23,'#61862a']]){ellipse(a,b,r,r*.82,dark?'#445e29':c,'#344e20',2);ellipse(a-5,b-6,r*.42,r*.25,dark?'#647a35':'#8caf3d');}ctx.restore();}
function castle(x,y){ctx.save();ctx.translate(x,y);ellipse(0,10,62,19,'#29342188');polygon([[-49,0],[-49,-75],[45,-75],[45,0],[27,9],[-29,9]],'#8b8870');polygon([[-49,-75],[-32,-90],[60,-90],[45,-75]],'#c2bca1');polygon([[45,-75],[60,-90],[60,-16],[45,0]],'#706d5c');for(let row=0;row<5;row++)for(let col=0;col<5;col++){let bx=-45+col*18+(row%2)*7,by=-67+row*14;if(bx<35)box(bx,by,15,11,(row+col)%2?'#a29e85':'#b2ad94','#777360',.7);}for(let i=0;i<5;i++)box(-50+i*20,-89,14,15,'#b7b29a','#5c5a4d',2);box(-11,-29,23,32,'#4a3c2c');polygon([[-14,-28],[0,-42],[14,-28]],'#554330');box(-37,-57,13,23,'#315b75');polygon([[-37,-34],[-31,-28],[-24,-34]],'#315b75');box(21,-57,13,23,'#315b75');polygon([[21,-34],[27,-28],[34,-34]],'#315b75');ctx.strokeStyle='#d5c49a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-30,-55);ctx.lineTo(-30,-35);ctx.moveTo(27,-55);ctx.lineTo(27,-35);ctx.stroke();ctx.restore();}
function tower(type,x,y,level){ctx.save();ctx.translate(x,y);ellipse(0,7,30,11,'#312f2080');polygon([[-24,2],[-20,-15],[21,-15],[25,2],[15,9],[-16,9]],'#77715b');for(let i=0;i<4;i++)box(-20+i*11,-10,9,8,i%2?'#aaa48a':'#99927c','#625d4c',.7);
 if(type==='seed'){polygon([[-15,-12],[-12,-48],[12,-48],[17,-12]],'#92744a');for(let i=0;i<4;i++)box(-14+i*8,-26,6,14,'#bb9862','#6d5231',1);box(-18,-50,36,8,'#785536');polygon([[-23,-50],[0,-68],[23,-50]],'#6f3925');polygon([[-19,-53],[0,-66],[17,-53]],'#a85b37');box(-4,-42,8,11,'#382e27');}
 else if(type==='berry'){box(-19,-39,38,26,'#6f5d49');polygon([[-23,-39],[-17,-51],[17,-51],[23,-39]],'#a4987b');ellipse(0,-46,15,8,'#504b42','#292b29');box(-5,-61,10,17,'#494b48','#242725');ellipse(0,-61,5,3,'#777b70');box(-19,-26,38,5,'#4b4033');}
 else{polygon([[-18,-12],[-14,-47],[14,-47],[18,-12]],'#627875');box(-14,-40,28,6,'#9ab2a8');polygon([[-20,-47],[0,-70],[20,-47]],'#315e78');polygon([[-11,-55],[0,-67],[12,-55]],'#498ba0');ellipse(0,-39,6,9,'#8fe0d4','#315c65');}
 if(level>1){ctx.fillStyle='#f8e392';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText('★'.repeat(level-1),0,-76);}ctx.restore();}
function soldier(e,x,y){ctx.save();ctx.translate(x,y);const big=e.type==='boar',fast=e.type==='fox';ctx.scale(big?1.22:1, big?1.22:1);ellipse(0,5,11,4,'#2e322460');polygon([[-8,3],[-7,-11],[7,-11],[8,3]],big?'#55504b':fast?'#6b503c':'#5a633e');box(-7,-5,5,11,'#473c30');box(2,-5,5,11,'#473c30');ellipse(0,-17,8,8,big?'#8b8269':fast?'#ac9a6e':'#98a25f','#383b29');polygon([[-9,-20],[-6,-27],[5,-27],[9,-20]],big?'#514a46':'#5e6549');if(big){box(-12,-14,5,13,'#767266');box(8,-14,5,13,'#767266');}else{ctx.strokeStyle='#55402c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(9,-15);ctx.lineTo(14,-27);ctx.stroke();}ellipse(-3,-18,1.3,1.3,'#dfbd70');ellipse(3,-18,1.3,1.3,'#dfbd70');ctx.restore();}
function draw(){const level=levels[state.level],dark=state.level===1;ctx.fillStyle=dark?'#547135':'#779c3d';ctx.fillRect(0,0,1000,600);
  // Fine-grained ground and irregular foliage echo the illustrated reference.
  for(let i=0;i<4800;i++){const x=(i*617+Math.floor(i/7)*31)%1000,y=(i*373+Math.floor(i/9)*17)%600;ctx.fillStyle=i%5===0?'#a1b54b':i%3===0?'#668b31':'#7da13d';ctx.globalAlpha=.45;ctx.fillRect(x,y,2+i%3,1+i%2);}ctx.globalAlpha=1;
  ctx.lineCap='round';ctx.lineJoin='round';for(const [width,color] of [[98,'#526a2c'],[88,'#a08242'],[79,'#c9aa5c'],[72,'#dfc270']]){ctx.beginPath();level.path.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  for(let seg=1;seg<level.path.length;seg++){const [ax,ay]=level.path[seg-1],[bx,by]=level.path[seg];const length=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/length,ny=(bx-ax)/length;for(let k=0;k<length/10;k++){const p=k/(length/10),off=((k*29+seg*13)%61)-30,x=ax+(bx-ax)*p+nx*off,y=ay+(by-ay)*p+ny*off;ellipse(x,y,1.3+(k%3)*.7,.7+(k%2)*.5,k%3?'#c5a75d':'#f0d991');}}
  for(const [i,[x,y]] of level.trees.entries())tree(x,y+27,.8+(i%3)*.1,dark);
  for(let i=0;i<45;i++){const x=(i*223+72)%1000,y=(i*167+39)%600;ctx.strokeStyle=i%2?'#597e30':'#8bac40';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x-4,y+2);ctx.lineTo(x,y-3);ctx.lineTo(x+3,y+2);ctx.stroke();}
  const end=level.path[level.path.length-1];castle(930,end[1]+35);
  level.pads.forEach(([x,y],i)=>{const t=state.towers.find(t=>t.pad===i);ellipse(x,y+4,29,15,'#54482c','#493b25',2);ellipse(x,y+1,25,12,selected===i?'#f2d781':'#b59b5f','#7c663a',2);if(!t){box(x-4,y-16,8,15,'#c7b99a','#594930',1);polygon([[x-8,y-18],[x+8,y-18],[x+7,y-6],[x-7,y-6]],'#e0cf9d','#6f5b3e',1);ctx.fillStyle='#776446';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText('+',x,y-7);}else tower(t.type,x,y,t.level);});
  if(selected>=0){const t=state.towers.find(t=>t.pad===selected);if(t){const [x,y]=level.pads[selected];ctx.beginPath();ctx.arc(x,y,types[t.type].range+(t.level-1)*12,0,Math.PI*2);ctx.fillStyle='#fff3b018';ctx.fill();ctx.strokeStyle='#fff0a688';ctx.setLineDash([6,6]);ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);}}
  for(const e of state.enemies){if(!e.pos)continue;const {x,y}=e.pos;soldier(e,x,y);ctx.fillStyle='#302e22';ctx.fillRect(x-13,y-36,26,4);ctx.fillStyle=e.slow?'#8ee8f0':'#cf6044';ctx.fillRect(x-13,y-36,26*Math.max(0,e.hp/e.maxHp),4);}
  for(const s of state.shots){ctx.strokeStyle=s.color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(s.x,s.y-20);ctx.lineTo(s.tx,s.ty-10);ctx.stroke();ellipse(s.tx,s.ty-10,4,4,'#fff5c2');}
  if(state.paused&&!state.ended){ctx.fillStyle='#14271988';ctx.fillRect(0,0,1000,600);ctx.textAlign='center';ctx.fillStyle='#fff1bd';ctx.font='bold 38px sans-serif';ctx.fillText('已暂停',500,300);}
}
function frame(time){if(!lastTime)lastTime=time;const dt=Math.min((time-lastTime)/1000,.05);lastTime=time;update(dt);draw();requestAnimationFrame(frame);}
reset(0);requestAnimationFrame(frame);
