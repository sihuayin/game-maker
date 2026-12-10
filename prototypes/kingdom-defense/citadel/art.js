'use strict';

const CitadelArt = (() => {
  let assets={},projection=1,groundPatterns=new WeakMap();
  const sceneryCache=new Map();
  function label(c,t,x,y,size=16,color=KINGDOM_UI.cream) {drawKingdomText(c,t,x,y,size/projection,color);}
  function sprite(c,name,x,y,w,h) {const im=assets[name];if(im?.width)c.drawImage(im,x-w/2,y-h/2/projection,w,h/projection);}
  function roadDistance(level,x,y,version){return Math.min(...level.lanes.map(id=>CitadelConfig.routeDistance(CitadelConfig.route(level.home,id,version),{x,y}).distance));}
  function scenery(level,version){
    const key=level.id+':'+version;if(sceneryCache.has(key))return sceneryCache.get(key);
    const trees=[];
    // Decorative placement uses fixed arithmetic, separate from combat RNG.
    // Leave the entire canopy clear of roads and the rotating home weapon.
    for(let i=0;i<95;i++){
      const x=20+(i*179+37)%1000,y=55+(i*113+17)%525,size=48+i%5*6,h=size*1.18,cy=y-h/1.4,r=Math.hypot(size/2,h/1.4);
      if(roadDistance(level,x,cy,version)<r+38||Math.hypot(x-level.home.x,cy-level.home.y)<r+105||trees.some(t=>Math.hypot(t.x-x,t.y-y)<38))continue;
      trees.push({x,y,size,h});
    }
    trees.sort((a,b)=>a.y-b.y);sceneryCache.set(key,trees);return trees;
  }
  function box(c,x,y,w,h,fill,stroke='#344838') {c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,4);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}
  function singleWeapon(c,loadout,x,y,scale,angle,recoil=0) {
    c.save();c.translate(x,y);c.scale(1,1/projection);
    KingdomSiegeArt.weapon(c,{barrel:loadout.weapon==='base'?null:loadout.weapon,core:loadout.core==='none'?null:loadout.core,evolved:CitadelConfig.evolved(loadout)},0,0,scale,Math.atan2(Math.sin(angle)*projection,Math.cos(angle)),recoil);c.restore();
  }
  function weapon(c,loadout,x,y,scale=1,angle=-Math.PI,heads=null,clock=0) {
    const count=loadout.heads??1,mounts=CitadelConfig.mounts(count),factor=count===1?1:count===2?.65:.52;
    mounts.forEach((m,i)=>{const a=heads?.[i].angle??angle+(count===1?0:(i-(count-1)/2)*.34),flash=heads?Math.max(0,1-(clock-heads[i].firedAt)/.16):0;
      singleWeapon(c,loadout,x+m.x*scale/.68,y+m.y*scale/.68,scale*factor,a,flash*.2);
      if(flash>0){c.fillStyle=`rgba(255,224,142,${flash})`;c.beginPath();c.arc(x+m.x*scale/.68+Math.cos(a)*35,y+m.y*scale/.68+Math.sin(a)*35,6*flash,0,Math.PI*2);c.fill();}
    });
  }
  function home(c,s,scale=1,planning=false) {
    c.save();c.translate(s.home.x,s.home.y);
    c.fillStyle='#38503c44';c.beginPath();c.ellipse(0,31,65,25,0,0,Math.PI*2);c.fill();
    sprite(c,'castle',0,20,108,122);
    if(CitadelConfig.evolved(s.loadout))for(const x of [-49,49]){
      c.strokeStyle='#5e4930';c.lineWidth=3;c.beginPath();c.moveTo(x,26);c.lineTo(x,-28);c.stroke();
      c.fillStyle=s.loadout.weapon==='fan'?'#b89649':'#527358';c.beginPath();c.moveTo(x,-28);c.lineTo(x+Math.sign(x)*19,-21);c.lineTo(x,-12);c.closePath();c.fill();
    }
    // The rotating weapon sits on the home keep's upper stone platform.
    c.fillStyle='#a7a384';c.beginPath();c.ellipse(0,-6,s.heads.length>1?59:40,s.heads.length>1?40:22,0,0,Math.PI*2);c.fill();c.strokeStyle='#52604c';c.lineWidth=3;c.stroke();
    if(s.phase==='wave'&&s.cooldown>0){const reload=CitadelConfig.interval(s.loadout.speed,s.heads.length);c.strokeStyle='#ecd8a4';c.lineWidth=4;c.beginPath();c.ellipse(0,-6,62,43,0,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,1-s.cooldown/reload));c.stroke();}
    weapon(c,s.loadout,0,-8,.68*scale,s.angle,s.heads,s.clock+(planning?1:0));
    if(s.loadout.item!=='none') {
      const color=s.loadout.item==='frost'?'#9edbd9':s.loadout.item==='breaker'?'#d7e4e4':KINGDOM_UI.gold;
      drawKingdomGlyph(c,{frost:'frost',breaker:'pierce',bomb:'blast'}[s.loadout.item],-43,59,19,color);
    }
    c.fillStyle='#2b4335';c.fillRect(-36,83,72,6);c.fillStyle='#c7dfa5';c.fillRect(-36,83,72*s.lives/s.maxLives,6);
    label(c,'我的城堡',0,105,15);c.restore();
  }
  function machine(c,m,home) {
    if(m.leaked)return;
    c.save();c.translate(m.x,m.y);c.rotate(m.theta);
    if(m.dead)c.globalAlpha=.45;
    for(const y of [-26,26])for(const x of [-22,22]){c.save();c.translate(x,y);c.rotate(m.d/11);c.fillStyle='#5f4b30';c.beginPath();c.arc(0,0,11,0,Math.PI*2);c.fill();c.strokeStyle='#d1ae6c';c.lineWidth=2;c.stroke();c.beginPath();c.moveTo(-9,0);c.lineTo(9,0);c.moveTo(0,-9);c.lineTo(0,9);c.stroke();c.restore();}
    c.restore();
    for(const p of m.parts) {
      c.save();c.translate(p.x,p.y);c.rotate(p.angle);
      if(p.dead||m.dead){c.globalAlpha=.5;c.rotate(.3);box(c,0,0,p.w*.65,p.h*.5,'#766e4e');c.restore();continue;}
      const fills={hull:CitadelConfig.vehicles[m.type].color,shield:'#b39460',horn:'#8d713e',cannon:'#8a875f'};
      box(c,0,0,p.w,p.h,fills[p.kind]);
      c.strokeStyle='#d2b173';c.lineWidth=3;c.beginPath();
      if(p.kind==='shield'){for(const y of [-p.h*.34,0,p.h*.34]){c.moveTo(-p.w/2,y);c.lineTo(p.w/2,y);}}
      else if(p.kind==='horn'){c.moveTo(-10,-8);c.quadraticCurveTo(12,-3,8,11);c.moveTo(4,10);c.lineTo(14,10);}
      else if(p.kind==='cannon'){c.moveTo(-12,12);c.lineTo(12,-12);c.moveTo(6,-16);c.lineTo(18,-8);}
      else if(m.type==='ram'){c.lineWidth=9;c.moveTo(-30,0);c.lineTo(41,0);}
      else if(m.type==='supply'){c.moveTo(-24,-20);c.lineTo(24,-20);c.lineTo(24,20);c.lineTo(-24,20);c.closePath();c.moveTo(-15,-20);c.lineTo(-15,20);c.moveTo(15,-20);c.lineTo(15,20);}
      else{for(const y of [-16,0,16]){c.moveTo(-26,y);c.lineTo(26,y);}}
      c.stroke();
      // Wooden planks, iron rims and rivets share the kingdom siege palette.
      if(p.kind==='hull'||p.kind==='shield'){
        c.strokeStyle='#57452e';c.lineWidth=1;
        for(const y of [-p.h*.22,p.h*.22]){c.beginPath();c.moveTo(-p.w*.42,y);c.lineTo(p.w*.42,y);c.stroke();}
        c.fillStyle='#d7bb7c';for(const x of [-p.w*.34,p.w*.34])for(const y of [-p.h*.34,p.h*.34]){c.beginPath();c.arc(x,y,2.1,0,Math.PI*2);c.fill();}
      }
      c.restore();
      if(p.kind==='horn'){
        c.strokeStyle=m.spawnIn<.8?'#f4d78f':'#b5c785';c.lineWidth=m.spawnIn<.8?4:2;c.beginPath();c.arc(p.x,p.y,24,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,1-m.spawnIn/m.spawn));c.stroke();
      }
      c.fillStyle='#334b3a';c.fillRect(p.x-19,p.y-p.h/2-10,38,4);c.fillStyle='#e8c276';c.fillRect(p.x-19,p.y-p.h/2-10,38*p.hp/p.maxHp,4);
    }
    if(m.dead)return;
    if(m.slow>0){c.strokeStyle='#a6e1dc';c.lineWidth=3;c.beginPath();c.ellipse(m.x,m.y,63,46,m.theta,0,Math.PI*2);c.stroke();}
    if(m.mark>0){c.fillStyle='#e7b55c';c.strokeStyle='#553f2e';c.lineWidth=3;c.beginPath();c.arc(m.x+20,m.y-42,11,0,Math.PI*2);c.fill();c.stroke();c.strokeStyle='#ffe3a0';c.beginPath();c.moveTo(m.x+24,m.y-52);c.lineTo(m.x+30,m.y-60);c.stroke();}
    if(m.fire&&Math.hypot(m.x-home.x,m.y-home.y)<=m.stop+1e-7){c.strokeStyle='#ecac72';c.lineWidth=4;c.beginPath();c.arc(m.x,m.y,40,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-m.fireIn/m.fire));c.stroke();}
  }
  function visibleEffects(effects,reduced=false){
    const important=new Set(['break','machine-break','explosion','stone-shot','bombard','leak']),cells=new Set(),picked=[],limits={hit:0,frost:0,mark:0,death:0,guard:0,summon:0},max=reduced?12:28;
    const weight=f=>['break','machine-break','bombard','leak'].includes(f.kind)?3:important.has(f.kind)?2:1;
    const ordered=[...effects].sort((a,b)=>weight(b)-weight(a)||(b.kills??0)-(a.kills??0)||b.remaining/b.life-a.remaining/a.life);
    for(const f of ordered){
      const key=`${f.kind}:${Math.round(f.x/55)},${Math.round(f.y/55)}`;if(cells.has(key))continue;
      if(!important.has(f.kind)){if(picked.length>=max-6||(limits[f.kind]??0)>=(reduced?1:3))continue;limits[f.kind]=(limits[f.kind]??0)+1;}
      picked.push(f);cells.add(key);if(picked.length>=max)break;
    }return picked;
  }
  function labelLayout(candidates,visible,blocked=[]){
    const boxes=[];
    for(const entry of candidates){
      const {x,y,w}=entry;
      for(let i=0;i<6;i++){
        const yy=y-i*22,r={x:x-w/2,y:yy-9,w,h:18};
        if(r.x<visible.left||r.x+r.w>visible.right||r.y<visible.top||r.y+r.h>visible.bottom)continue;
        if([...boxes,...blocked].some(b=>r.x<b.x+b.w&&r.x+r.w>b.x&&r.y<b.y+b.h&&r.y+r.h>b.y))continue;
        boxes.push({...entry,...r});break;
      }
      if(boxes.length>=8)break;
    }return boxes;
  }
  function machineLabels(c,s,visible){
    const candidates=[];
    const cars=s.machines.filter(m=>!m.dead).sort((a,b)=>Number(b.parts.some(p=>p.kind===s.focus&&!p.dead))-Number(a.parts.some(p=>p.kind===s.focus&&!p.dead)));
    for(const m of cars){
      for(const p of m.parts.filter(p=>!p.dead&&['horn','cannon'].includes(p.kind)))candidates.push({value:p.name,x:p.x,y:p.y+35,w:60,color:p.kind===s.focus?KINGDOM_UI.gold:KINGDOM_UI.cream});
      for(const p of m.parts.filter(p=>p.dead&&['horn','cannon'].includes(p.kind)))candidates.push({value:p.kind==='horn'?'增援已停':'炮击已停',x:p.x,y:p.y+35,w:72,color:KINGDOM_UI.muted});
      candidates.push({value:m.name,x:m.x,y:m.y-88,w:100,color:KINGDOM_UI.cream});
    }
    for(const r of labelLayout(candidates,visible,[{x:s.home.x-70,y:s.home.y-110,w:140,h:230}]))label(c,r.value,r.x+r.w/2,r.y+9,12,r.color);
  }
  function viewport(rect) {const squash=.7,k=Math.min(rect.w/1040,rect.h/(600*squash));return {x:rect.x+(rect.w-1040*k)/2,y:rect.y+(rect.h-600*k*squash)/2,k,squash};}
  function battle(c,s,rect,{reduced=false,view,planning=false,growthFlash=0,safe=rect}={}) {
    const v=view??viewport(rect),level=CitadelConfig.levels[s.level];
    projection=v.squash;c.save();c.beginPath();c.rect(rect.x,rect.y,rect.w,rect.h);c.clip();c.translate(v.x,v.y);c.scale(v.k,v.k*v.squash);
    const left=(rect.x-v.x)/v.k,top=(rect.y-v.y)/(v.k*v.squash),w=rect.w/v.k,h=rect.h/(v.k*v.squash);
    c.fillStyle=level.color;c.fillRect(left,top,w,h);
    if(assets.ground?.width){if(!groundPatterns.has(c))groundPatterns.set(c,c.createPattern(assets.ground,'repeat'));c.fillStyle=groundPatterns.get(c)??'#3b5934';c.fillRect(left,top,w,h);}
    c.globalAlpha=.06;c.fillStyle=level.color;c.fillRect(left,top,w,h);c.globalAlpha=1;
    if(assets.tree?.width)for(const t of scenery(level,s.routeVersion??1))sprite(c,'tree',t.x,t.y-t.h/(2*projection),t.size,t.h);
    const covering=new Set(planning?[]:s.heads.filter(h=>h.lane&&CitadelModel.targets(s,h.lane).length).map(h=>h.lane));
    for(const lane of s.lanes) {
      const r=CitadelModel.route(s,lane);
      c.lineCap='round';c.lineJoin='round';c.beginPath();r.points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));
      for(const [w,color]of [[66,'#728644'],[58,'#987443'],[50,'#cfac68']]){c.strokeStyle=color;c.lineWidth=w;c.stroke();}
      for(let i=1;i<15;i++){const at=CitadelConfig.sampleRoute(r,r.length*i/15),px=at.x,py=at.y;c.fillStyle=i%2?'#b18c5366':'#ead19766';c.beginPath();c.ellipse(px+(i%3-1)*9,py+(i%5-2)*4,3,1.5,0,0,Math.PI*2);c.fill();}
      const sign=CitadelConfig.sampleRoute(r,CitadelConfig.entryDistance(r,240)),x=sign.x,y=sign.y;
      box(c,x,y,52,28,KINGDOM_UI.wood,KINGDOM_UI.bronze);label(c,CitadelConfig.directions[lane].name,x,y,14,covering.has(lane)?KINGDOM_UI.gold:KINGDOM_UI.cream);
      const threat=planning?null:CitadelModel.threats(s).find(t=>t.lane===lane);
      if(threat?.distance<150){const at=CitadelConfig.sampleRoute(r,r.length-120),px=at.x,py=at.y;label(c,threat.distance<100?'城门告急':'敌军逼近',px,py-35,16,threat.distance<100?'#ffe1a3':'#f9e7b5');}
    }
    c.fillStyle='#efdba510';c.strokeStyle='#f4e2b0a6';c.lineWidth=2;c.setLineDash([8,9]);
    c.beginPath();c.arc(s.home.x,s.home.y,CitadelConfig.attackRange,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);
    if(!view)label(c,'固定射程',s.home.x+CitadelConfig.attackRange*.6,s.home.y-CitadelConfig.attackRange*.65,14,'#f9edcb');
    // Depth order matches feet/vehicle ground positions, keeping rear troops
    // from painting over the front row. Collision and travel stay unchanged.
    const entities=planning?[]:[...s.machines,...s.enemies].sort((a,b)=>a.y-b.y);
    for(const e of entities) {
      if(e.parts){machine(c,e,s.home);continue;}
      c.fillStyle='#233e3444';c.beginPath();c.ellipse(e.x,e.y+7,14,5,0,0,Math.PI*2);c.fill();
      const frame=reduced?0:Math.floor(s.clock*8+Number(e.id.slice(1)))%4;
      const ew=e.heavy?54:44,eh=e.heavy?64:52,top=e.y+8-eh/projection;
      sprite(c,(e.heavy?'heavy':'light')+frame,e.x,e.y+8-eh/(2*projection),ew,eh);
      if(e.type==='runner'){c.strokeStyle='#efd49b';c.lineWidth=2;c.beginPath();c.moveTo(e.x-24,e.y-16);c.lineTo(e.x-36,e.y-16);c.moveTo(e.x-22,e.y-10);c.lineTo(e.x-31,e.y-10);c.stroke();}
      if(e.hp<e.maxHp||e.heavy||e.elite){c.fillStyle='#2f4737';c.fillRect(e.x-18,top-9,36,4);c.fillStyle=e.elite?KINGDOM_UI.gold:'#dbe1a5';c.fillRect(e.x-18,top-9,36*e.hp/e.maxHp,4);}
      if(e.elite){c.fillStyle=KINGDOM_UI.gold;c.beginPath();c.moveTo(e.x,top-20);c.lineTo(e.x+4,top-16);c.lineTo(e.x,top-12);c.lineTo(e.x-4,top-16);c.closePath();c.fill();}
      if(e.slow>0){c.strokeStyle='#a6e1dc';c.lineWidth=3;c.beginPath();c.ellipse(e.x,e.y+4,18,8,0,0,Math.PI*2);c.stroke();}
      if(e.mark>0){c.fillStyle='#e7b55c';c.strokeStyle='#553f2e';c.lineWidth=2;c.beginPath();c.arc(e.x+12,e.y-30,8,0,Math.PI*2);c.fill();c.stroke();c.strokeStyle='#ffe3a0';c.beginPath();c.moveTo(e.x+15,e.y-37);c.lineTo(e.x+19,e.y-43);c.stroke();}
    }
    home(c,s,1,planning);
    if(planning&&growthFlash>0){c.globalAlpha=(reduced?.2:.2+Math.sin(growthFlash*18)*.1)*growthFlash;c.strokeStyle=KINGDOM_UI.gold;c.lineWidth=5;c.beginPath();c.ellipse(s.home.x,s.home.y-6,76+(1-growthFlash)*15,56+(1-growthFlash)*10,0,0,Math.PI*2);c.stroke();c.globalAlpha=1;}
    for(const b of planning?[]:s.bullets) {
      c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.dy,b.dx));c.strokeStyle=b.phase==='back'?'#a9e8df':b.kind==='fragment'?'#eebd76':'#ecdaa3';c.lineWidth=b.kind==='fragment'?2:3;
      c.beginPath();c.moveTo(-17,0);c.lineTo(4,0);c.moveTo(1,-4);c.lineTo(6,0);c.lineTo(1,4);c.stroke();c.restore();
    }
    const textCells=new Set();
    for(const f of planning?[]:visibleEffects(s.effects,reduced)) {
      const cell=`${Math.round(f.x/140)},${Math.round(f.y/90)}`,canLabel=!textCells.has(cell);
      const t=1-f.remaining/f.life;c.globalAlpha=Math.max(0,1-t);
      const color={frost:'#9dddda',mark:'#efbf6b',explosion:'#ffd18a',break:'#edca79','machine-break':'#f9d183','stone-shot':'#c9b386',leak:'#eb8a6b',bombard:'#ea9866',hit:'#f8e8b6',death:'#e1d494',guard:'#d6dfa6',summon:'#dbc894'}[f.kind];
      c.strokeStyle=color;c.fillStyle=color;c.lineWidth=3;
      const radius=f.kind==='explosion'?f.radius*(.2+t*.8):f.kind==='machine-break'?25+t*65:7+t*18;
      c.beginPath();c.arc(f.x,f.y,radius,0,Math.PI*2);c.stroke();
      if(f.kind==='explosion'){c.globalAlpha=(1-t)*.12;c.fill();c.globalAlpha=(1-t)*.7;if(canLabel&&(f.kills??0)>=2){label(c,`一爆${f.kills}杀`,f.x,f.y-34-t*18,20);textCells.add(cell);}}
      if(f.kind==='stone-shot'&&Number.isFinite(f.tx)){c.beginPath();c.moveTo(f.x,f.y);c.quadraticCurveTo((f.x+f.tx)/2,(f.y+f.ty)/2-70,f.tx,f.ty);c.stroke();}
      if(f.kind==='summon'&&canLabel){label(c,'援军出动',f.x,f.y-34-t*12,14);textCells.add(cell);}
      if(f.kind==='break'){if(canLabel){label(c,f.name==='号角'?'断援 · 停止出兵':f.name==='木盾'?'破盾 · 箭路打通':f.name==='投石架'?'废炮 · 停止投石':`${f.name}击毁`,f.x,f.y-33-t*20,16);textCells.add(cell);}c.save();c.translate(f.x,f.y);c.rotate(t*2);for(let i=0;i<(reduced?2:5);i++){const a=i*Math.PI*.4;c.fillRect(Math.cos(a)*t*45,Math.sin(a)*t*45,9,5);}c.restore();}
      if(f.kind==='machine-break'&&canLabel){label(c,'攻城车解体',f.x,f.y-45-t*22,20);textCells.add(cell);}
      c.globalAlpha=1;
    }
    if(!planning)machineLabels(c,s,{left:(safe.x-v.x)/v.k,top:(safe.y-v.y)/(v.k*v.squash),right:(safe.x+safe.w-v.x)/v.k,bottom:(safe.y+safe.h-v.y)/(v.k*v.squash)});
    if(!planning)for(const m of s.machines.filter(m=>!m.dead)){
      const p=m.parts.find(p=>p.kind===s.focus&&!p.dead);if(!p)continue;
      c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.strokeStyle=KINGDOM_UI.gold;c.lineWidth=2;c.setLineDash([5,5]);c.strokeRect(-p.w/2-4,-p.h/2-4,p.w+8,p.h+8);c.setLineDash([]);c.restore();
    }
    if(!view&&s.phase==='approach'){label(c,`第${s.wave}波 · ${level.waves[s.wave-1].title}`,520,540,24);label(c,level.waves[s.wave-1].brief,520,575,17);}
    if(!view&&s.phase==='recovery')label(c,'工匠回收战利品 · 城防成长保留',520,560,22);
    c.restore();projection=1;return v;
  }
  return {setAssets(value){assets=value;groundPatterns=new WeakMap();},battle,weapon,viewport,home,visibleEffects,labelLayout};
})();
