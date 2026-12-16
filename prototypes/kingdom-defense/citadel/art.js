'use strict';

const CitadelArt = (() => {
  let assets={},projection=1,groundPatterns=new WeakMap();
  const sceneryCache=new Map(),roadCache=new WeakMap();
  const modArt=id=>CitadelConfig.evolutions[id]??CitadelConfig.refits[id];
  const refitColor=id=>({siege:'#ccd7b6',crowd:'#efbd63',control:'#96e1da'}[modArt(id)?.family]);
  const materials={earth:'#bf9d62',shoulder:'#86673e',verge:'#57703b',stone:'#a2a18a',iron:'#3d493c',gold:'#e3c37d'};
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
  function trace(c,points){c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));}
  function entryFlag(c,r,active){
    const p=r.start,side=Math.cos(CitadelConfig.sampleRoute(r,0).angle)>=0?1:-1;
    c.save();c.translate(Math.max(38,Math.min(1002,p.x-side*30)),p.y);c.scale(1,1/projection);c.translate(0,42);
    c.fillStyle='#263a294d';c.beginPath();c.ellipse(0,0,13,5,0,0,Math.PI*2);c.fill();
    c.strokeStyle='#493d29';c.lineWidth=5;c.beginPath();c.moveTo(0,0);c.lineTo(0,-42);c.stroke();
    c.strokeStyle='#cfb378';c.lineWidth=2;c.beginPath();c.moveTo(-1,0);c.lineTo(-1,-42);c.stroke();
    c.fillStyle=active?'#a94a35':'#786951';c.strokeStyle='#e0bd7b';c.lineWidth=1.8;c.beginPath();
    c.moveTo(0,-39);c.lineTo(side*29,-35);c.lineTo(side*22,-26);c.lineTo(side*29,-18);c.lineTo(0,-21);c.closePath();c.fill();c.stroke();
    drawKingdomGlyph(c,'wave',side*12,-30,11,active?'#ffe5a4':'#d2c49e');
    drawKingdomText(c,`${r.name}入口`,0,17,12,active?'#ffe2a2':KINGDOM_UI.cream);
    c.restore();
  }
  function roadSurface(r){
    if(roadCache.has(r))return roadCache.get(r);
    const tracks=[],details=[];
    for(let d=18,i=0;d<r.length-70;d+=24+i%4*7,i++){
      const a=CitadelConfig.sampleRoute(r,d),b=CitadelConfig.sampleRoute(r,d+8+i%3*5);
      for(const side of [-11+i%3,11-i%3])tracks.push([{x:a.x-Math.sin(a.angle)*side,y:a.y+Math.cos(a.angle)*side},{x:b.x-Math.sin(b.angle)*side,y:b.y+Math.cos(b.angle)*side}]);
    }
    for(let d=22,i=0;d<r.length-85;d+=29,i++){
      const p=CitadelConfig.sampleRoute(r,d),side=(i%2?1:-1)*(i%3?27:17),x=p.x-Math.sin(p.angle)*side,y=p.y+Math.cos(p.angle)*side;
      details.push({x,y,angle:p.angle,size:2+i%3,grass:i%3!==0});
    }
    const result={tracks,details};roadCache.set(r,result);return result;
  }
  function road(c,r){
    const surface=roadSurface(r);c.save();c.lineCap='round';c.lineJoin='round';
    c.save();c.translate(0,3);trace(c,r.points);c.strokeStyle='#263a292e';c.lineWidth=68;c.stroke();c.restore();
    trace(c,r.points);for(const [width,color]of [[64,materials.verge],[57,materials.shoulder],[49,materials.earth],[25,'#dcc18c35']]){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
    c.strokeStyle='#80623b33';c.lineWidth=1.5;c.beginPath();for(const track of surface.tracks){c.moveTo(track[0].x,track[0].y);c.lineTo(track[1].x,track[1].y);}c.stroke();
    for(const p of surface.details){
      c.save();c.translate(p.x,p.y);c.rotate(p.angle);
      if(p.grass){c.strokeStyle='#657e437d';c.lineWidth=1.5;c.beginPath();c.moveTo(-3,2);c.lineTo(-5,-3);c.moveTo(0,3);c.lineTo(1,-4);c.moveTo(3,2);c.lineTo(6,-1);c.stroke();}
      else{c.fillStyle='#7058334d';c.beginPath();c.ellipse(0,1,p.size+1,1.8,0,0,Math.PI*2);c.fill();c.fillStyle='#e8d2a285';c.beginPath();c.ellipse(-1,-1,p.size,1.4,0,0,Math.PI*2);c.fill();}
      c.restore();
    }
    c.restore();
  }
  function healthBars(s){
    const chosen=[],occupied=[];
    const distance=e=>Math.hypot(e.x-s.home.x,e.y-s.home.y);
    const candidates=s.enemies.filter(e=>!e.dead&&(e.hp<e.maxHp||e.heavy||e.elite)).sort((a,b)=>Number(distance(b)<120)-Number(distance(a)<120)||Number(!!b.elite)-Number(!!a.elite)||distance(a)-distance(b));
    for(const e of candidates){const r={x:e.x-17,y:e.y+8-(e.heavy?64:52)/projection-10,w:34,h:6};
      if(occupied.some(b=>r.x<b.x+b.w+2&&r.x+r.w+2>b.x&&r.y<b.y+b.h+2&&r.y+r.h+2>b.y))continue;
      chosen.push(e.id);occupied.push(r);if(chosen.length>=12)break;
    }return chosen;
  }
  // The drum and pennant stay above the crowd even when a rank closes up.
  function officer(c,e,clock,reduced,active){
    const drum=e.support==='drum',edge=drum?'#ffda84':'#a8ecff',ink=drum?'#65291f':'#17344f';
    const pulse=active&&!reduced?(Math.sin(clock*10)+1)/2:0;
    c.save();c.translate(e.x,e.y);c.scale(1,1/projection);
    c.translate(17,-46);
    c.lineWidth=4;c.strokeStyle='#473120';c.beginPath();c.moveTo(-6,34);c.lineTo(-6,-16);c.stroke();
    c.strokeStyle='#f2c472';c.lineWidth=1.6;c.stroke();
    if(active){
      c.globalAlpha=.6-.38*pulse;c.strokeStyle=edge;c.lineWidth=2;
      c.beginPath();c.arc(0,0,15+pulse*7,0,Math.PI*2);c.stroke();c.globalAlpha=1;
    }
    if(e.frozen>0)c.globalAlpha=.5;
    c.fillStyle=drum?'#b53624':'#265996';c.strokeStyle=ink;c.lineWidth=4;
    c.beginPath();
    if(drum){
      c.moveTo(-11,-6);c.lineTo(-11,7);c.quadraticCurveTo(0,14,11,7);c.lineTo(11,-6);c.closePath();
    }else{
      c.moveTo(-12,-9);c.lineTo(0,-13);c.lineTo(12,-9);c.lineTo(10,5);c.lineTo(0,14);c.lineTo(-10,5);c.closePath();
    }
    c.stroke();c.fill();c.strokeStyle=edge;c.lineWidth=1.7;c.stroke();
    if(drum){
      c.beginPath();c.moveTo(-10,-4);c.lineTo(-5,7);c.lineTo(0,-4);c.lineTo(5,7);c.lineTo(10,-4);c.stroke();
      c.fillStyle='#ffe3a4';c.beginPath();c.ellipse(0,-6,11,4,0,0,Math.PI*2);c.fill();c.strokeStyle=ink;c.stroke();
      c.strokeStyle='#ffe6b1';c.lineWidth=2.6;c.beginPath();c.moveTo(-12,-17+pulse*4);c.lineTo(-4,-8+pulse*4);c.moveTo(12,-13-pulse*4);c.lineTo(4,-4-pulse*4);c.stroke();
    }else{
      c.fillStyle='#c9f6ff';c.beginPath();c.moveTo(0,-9);c.lineTo(5,-2);c.lineTo(0,8);c.lineTo(-5,-2);c.closePath();c.fill();
    }
    c.restore();
  }
  function singleWeapon(c,loadout,x,y,scale,angle,recoil=0,clock=0) {
    c.save();c.translate(x,y);c.scale(1,1/projection);
    const a=Math.atan2(Math.sin(angle)*projection,Math.cos(angle)),form=CitadelConfig.appearance(loadout);
    // Strength adds visible mass; rail count still follows the real weapon.
    const size=scale*(1+Math.min(3,loadout.attack)*.025+Math.max(0,Math.min(18,loadout.attack)-3)*.005);
    KingdomSiegeArt.weapon(c,{barrel:loadout.weapon==='base'?null:loadout.weapon,core:loadout.core==='none'?null:loadout.core,evolved:loadout.weapon!=='base'&&CitadelConfig.evolved(loadout)},0,0,size,a,recoil);
    c.scale(size,size);c.rotate(a);c.translate(-recoil*30,0);
    // Broad cheek plates change the silhouette, even at battlefield scale.
    // They are stock armour, never additional barrels or collision geometry.
    if(form.tier){
      for(const sign of [-1,1]){
        c.fillStyle=form.metal;c.strokeStyle=form.edge;c.lineWidth=2.5;c.beginPath();
        c.moveTo(-38,sign*15);c.lineTo(-43-form.tier*2,sign*(25+form.tier*4));
        c.lineTo(13,sign*(26+form.tier*3));c.lineTo(32,sign*19);c.lineTo(14,sign*14);c.closePath();c.fill();c.stroke();
        c.strokeStyle=form.tier===3?'#fff0bf':'#e4e5c6';c.lineWidth=2;c.beginPath();c.moveTo(-32,sign*(24+form.tier*2));c.lineTo(12,sign*(24+form.tier*2));c.stroke();
        for(const x of [-29,8]){c.fillStyle=form.edge;c.beginPath();c.arc(x,sign*(23+form.tier*2),2.5,0,Math.PI*2);c.fill();}
      }
      for(let i=0;i<form.tier;i++){box(c,22+i*18,0,7,19,form.metal,form.edge);}
      if(form.tier>=2){box(c,-25,0,26,32,form.metal,form.edge);drawKingdomGlyph(c,form.tier===3?'rally':'wave',-25,0,19,'#fff0bf');}
    }
    // Ratchet rotation uses actual reload cadence; reduced motion freezes it.
    for(let i=0;i<form.gears;i++){
      c.save();c.translate(-22+i*15,form.tier?40:30);c.rotate(clock/Math.max(.01,CitadelConfig.interval(loadout.speed,loadout.heads))*Math.PI*(i%2?-1:1));
      c.fillStyle=form.metal;c.strokeStyle=form.edge;c.lineWidth=2;c.beginPath();c.arc(0,0,7,0,Math.PI*2);c.fill();c.stroke();
      c.beginPath();c.moveTo(-9,0);c.lineTo(9,0);c.moveTo(0,-9);c.lineTo(0,9);c.stroke();c.restore();
    }
    if(loadout.attack>=15){box(c,-40,0,10,45,form.metal,form.edge);if(loadout.attack>=18)drawKingdomGlyph(c,'rally',-42,-30,23,KINGDOM_UI.gold);}
    c.restore();
  }
  function singleCannon(c,loadout,x,y,scale,angle,recoil=0){
    const form=CitadelConfig.appearance(loadout),cannon=CitadelConfig.cannonForm(loadout),a=Math.atan2(Math.sin(angle)*projection,Math.cos(angle));
    c.save();c.translate(x,y);c.scale(1,1/projection);c.scale(scale*1.28,scale*1.28);
    c.fillStyle='#6f745d';c.strokeStyle='#344838';c.lineWidth=3;c.beginPath();c.ellipse(0,12,39,26,0,0,Math.PI*2);c.fill();c.stroke();
    c.rotate(a);box(c,-8,0,66,53,'#8b683c','#443c2b');
    if(cannon.tier>=1)for(const side of [-1,1])box(c,-10,side*34,74,12,form.metal,form.edge);
    if(cannon.tier>=2){box(c,-38,0,14,65,form.metal,form.edge);for(const side of [-1,1])box(c,-15,side*41,38,8,'#b48f50',form.edge);}
    for(const sign of [-1,1]){box(c,-9,sign*27,64,10,form.metal,form.edge);for(const x of [-32,15]){c.fillStyle='#f2d79a';c.beginPath();c.arc(x,sign*27,3,0,Math.PI*2);c.fill();}}
    c.translate(-recoil*35,0);c.fillStyle='#4a5851';c.strokeStyle='#2b3c33';c.lineWidth=3;c.beginPath();
    c.moveTo(-34,-20);c.lineTo(14,-22);c.lineTo(77,-15);c.lineTo(77,15);c.lineTo(14,22);c.lineTo(-34,20);c.closePath();c.fill();c.stroke();
    c.fillStyle=form.tier===3?'#e0c17d':'#b4bda6';c.fillRect(-26,-22,10,44);c.fillRect(22,-20,9,40);c.fillRect(62,-18,12,36);
    c.strokeStyle='#d3ddbc';c.lineWidth=3;c.beginPath();c.moveTo(-12,-14);c.lineTo(58,-9);c.stroke();
    c.fillStyle='#1d3028';c.beginPath();c.ellipse(78,0,7,16,0,0,Math.PI*2);c.fill();c.strokeStyle=form.metal;c.lineWidth=4;c.stroke();
    drawKingdomGlyph(c,cannon.tier===3?'rally':'blast',-6,0,20,KINGDOM_UI.gold);
    if(cannon.tier===3){c.strokeStyle='#e2c17c';c.lineWidth=3;c.beginPath();c.moveTo(-40,-27);c.lineTo(-40,-65);c.stroke();c.fillStyle='#527358';c.beginPath();c.moveTo(-40,-64);c.lineTo(-12,-57);c.lineTo(-40,-46);c.closePath();c.fill();c.stroke();}
    c.restore();
  }
  function rocket(c,x,y,angle=0,size=1,flame=false){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
    if(flame){c.fillStyle='#dc8f4d';c.beginPath();c.moveTo(-12,-4);c.lineTo(-33,0);c.lineTo(-12,4);c.closePath();c.fill();c.fillStyle='#ffe6a0';c.beginPath();c.moveTo(-12,-2);c.lineTo(-24,0);c.lineTo(-12,2);c.closePath();c.fill();}
    c.fillStyle='#8a633b';c.strokeStyle='#453a2a';c.lineWidth=1.5;c.beginPath();c.moveTo(-11,-3);c.lineTo(-17,-9);c.lineTo(-6,-5);c.lineTo(-6,5);c.lineTo(-17,9);c.lineTo(-11,3);c.closePath();c.fill();c.stroke();
    c.fillStyle='#b4bda6';c.beginPath();c.moveTo(-12,-5);c.lineTo(9,-5);c.lineTo(18,0);c.lineTo(9,5);c.lineTo(-12,5);c.closePath();c.fill();c.stroke();c.fillStyle='#b65e3e';c.fillRect(-3,-5,6,10);c.strokeStyle='#f0d498';c.beginPath();c.moveTo(7,-4);c.lineTo(15,0);c.lineTo(7,4);c.stroke();c.restore();
  }
  function weapon(c,loadout,x,y,scale=1,angle=-Math.PI,heads=null,clock=0,{growth=null,build=1,reduced=false,rocketAmmo=0,refit=null,flow=null}={}) {
    const count=loadout.heads??1,mounts=CitadelConfig.mounts(count),factor=count===1?1:count===2?.65:.52;
    const old=growth?CitadelConfig.mounts(growth.from.heads):mounts,t=reduced?1:Math.max(0,Math.min(1,build)),ease=1-Math.pow(1-t,3);
    mounts.forEach((m,i)=>{const a=heads?.[i].angle??angle+(count===1?0:(i-(count-1)/2)*.34),flash=heads&&!reduced?Math.max(0,1-(clock-heads[i].firedAt)/.16):0;
      const previous=old[i]??m,newHead=growth&&i>=old.length,k=newHead? .55+.45*ease:growth&&!reduced?1+.06*Math.sin(ease*Math.PI):1,xx=x+(previous.x+(m.x-previous.x)*ease)*scale/.68,yy=y+(previous.y+(m.y-previous.y)*ease)*scale/.68-(newHead?(1-ease)*24:0);
      const shown=growth&&t<.3?{...loadout,...growth.from,artillery:loadout.artillery&&CitadelConfig.artilleryCount(growth.from)?1:undefined}:loadout,cannon=CitadelConfig.cannonHead(shown,i);
      c.save();if(newHead)c.globalAlpha=.25+.75*ease;
      if(cannon)singleCannon(c,shown,xx,yy,scale*factor*k,a,flash*.7);
      else singleWeapon(c,shown,xx,yy,scale*factor*k,a,flash*(.18+CitadelConfig.appearance(loadout).bolt*.16),reduced?0:clock);c.restore();
      if(flow){
        const tint=CitadelConfig.schools[flow].color;
        c.save();c.translate(xx,yy);c.rotate(a);
        for(const side of [-1,1]){
          c.save();c.scale(1,side);c.beginPath();c.moveTo(-10,6);
          if(flow==='royal'){c.lineTo(-21,19);c.lineTo(0,14);c.lineTo(9,6);}
          if(flow==='storm'){c.lineTo(7,16);c.lineTo(6,10);c.lineTo(22,13);c.lineTo(3,5);}
          if(flow==='blaze'){c.quadraticCurveTo(-5,17,18,14);c.quadraticCurveTo(7,12,6,5);}
          if(flow==='frost'){c.lineTo(1,17);c.lineTo(16,8);c.lineTo(0,5);}
          c.closePath();c.strokeStyle='#553c2d';c.lineWidth=2;c.fillStyle=tint;c.fill();c.stroke();c.restore();
        }
        c.restore();
      }
      if(refit){c.save();c.translate(xx,yy);c.scale(1,1/projection);box(c,0,9,15,10,refitColor(refit),'#55442d');drawKingdomText(c,modArt(refit).mark,0,9,9,'#30241a');c.restore();}
      if(i===0&&rocketAmmo>0){c.save();c.translate(xx,yy);c.scale(1,1/projection);rocket(c,0,-12,Math.atan2(Math.sin(a)*projection,Math.cos(a)),scale*factor*1.1);c.restore();}
      if(flash>0&&!reduced){const power=CitadelConfig.appearance(loadout).bolt;
        const reach=cannon?scale*factor*1.28*78:35;
        c.save();c.translate(xx+Math.cos(a)*reach,yy+Math.sin(a)*reach);c.rotate(a);c.globalAlpha=flash*.8;c.fillStyle=cannon?'#ffcc7c':'#fff0bf';c.beginPath();c.moveTo(cannon?30:10+power*6,0);c.lineTo(-7,cannon?-12:-3-power*2);c.lineTo(-3,0);c.lineTo(-7,cannon?12:3+power*2);c.closePath();c.fill();c.restore();}
    });
  }
  // The field and the collection use the same silhouette. Side towers
  // are decorative and never add mounts or alter the fixed firing radius.
  function pennant(c,x,y,size,color,glyph,star=false){
    c.save();c.translate(x,y);c.scale(size/32,size/32);
    trace(c,[{x:-12,y:-13},{x:12,y:-13},{x:11,y:8},{x:0,y:16},{x:-11,y:8}]);c.closePath();
    c.fillStyle=color;c.fill();c.lineWidth=2;c.strokeStyle='#523c24';c.stroke();
    c.fillStyle='#35211533';c.fillRect(-9,-11,3,19);
    c.fillStyle='#fff6c535';c.fillRect(7,-11,2,19);
    box(c,0,-13,29,3,'#ffda74','#70502b');
    if(glyph)drawKingdomGlyph(c,glyph,0,-1,18,'#fff0bb');
    if(star){
      c.beginPath();
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5-Math.PI/2,r=i%2?4:8;
        c.lineTo(10+r*Math.cos(a),9+r*Math.sin(a));
      }
      c.closePath();c.strokeStyle='#70451a';c.stroke();c.fillStyle='#ffdc54';c.fill();
    }
    c.restore();
  }
  // The same trophies appear on the map, the victory banner and the gallery.
  function trophy(c,id,x,y,size){
    c.save();c.translate(x,y);c.scale(size/48,size/48);
    const dark='#492b20',edge='#ffd67d';
    if(id==='beast'){
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.beginPath();c.moveTo(4,3);
        c.quadraticCurveTo(18,3,22,-19);c.quadraticCurveTo(27,9,6,15);c.closePath();
        c.fillStyle='#fff0c2';c.fill();c.strokeStyle=dark;c.lineWidth=2.5;c.stroke();
        c.rotate(-.46);box(c,6,10,6,13,'#d29943',dark);c.restore();
      }
      pennant(c,0,7,22,'#a83e29','rank');
    }else if(id==='fortress'){
      pennant(c,0,0,44,'#2b5569',null);
      box(c,0,3,21,14,'#b87938',edge);
      for(const a of [-8,0,8])box(c,a,-7,6,7,'#e8b45d',dark);
      box(c,0,7,7,8,dark,edge);
    }else if(id==='twins'){
      for(const side of [-1,1]){
        c.save();c.rotate(side*.36);box(c,0,0,4,44,edge,dark);
        pennant(c,side*8,-8,26,side<0?'#b43129':'#286fa2','rank');c.restore();
      }
      box(c,0,6,9,7,edge,dark);
    }else if(id==='crown'){
      c.beginPath();c.moveTo(-21,-12);c.lineTo(-9,-5);c.lineTo(0,-20);c.lineTo(9,-5);
      c.lineTo(21,-12);c.lineTo(15,12);c.lineTo(-15,12);c.closePath();c.fillStyle='#efad36';c.fill();
      c.strokeStyle=dark;c.lineWidth=2;c.stroke();box(c,0,12,33,6,edge,dark);
      c.rotate(Math.PI/4);box(c,0,0,13,13,'#292435','#ffedac');box(c,-2,-2,4,4,'#c4b4ef');
    }
    c.restore();
  }
  function regalia(c,earned,field){
    if(earned.includes('beast'))trophy(c,'beast',0,field?10:41,field?30:35);
    for(const side of [-1,1]){
      if(earned.includes('fortress'))trophy(c,'fortress',side*(field?63:55),field?16:6,24);
      if(earned.includes('twins')){
        const x=side*68,y=field?-54:-38;
        box(c,x,y,4,48,'#f1c26c','#56341c');
        pennant(c,x+side*10,y-10,25,side<0?'#ba3528':'#2877ad','rank',true);
      }
    }
    if(earned.includes('crown'))trophy(c,'crown',0,field?-81:-63,43);
  }
  function exhibit(c,category,e,x,y,size){
    c.save();c.translate(x,y);
    if(!e.owned)c.globalAlpha*=.38;
    if(category===0)trophy(c,e.id,0,0,size);
    else if(category===2)pennant(c,0,0,size*.88,e.color,e.glyph);
    else if(category===3){c.scale(size/25,size/25);jewel(c,0,0,e.id,true);}
    else if(category===4&&['foot','runner','heavy','guard','captain','drum','banner','rider'].includes(e.id)){
      sprite(c,['heavy','guard','captain'].includes(e.id)?'heavy0':'light0',0,0,size*.9,size);
      if(e.id!=='foot')pennant(c,size*.27,size*.22,size*.48,'#8b4228',e.glyph);
    }else if(category===4&&e.id==='gold')coffer(c,0,0,'gold',size/42);
    else{
      c.scale(size/48,size/48);
      c.fillStyle=category===1?'#27584f':'#744131';c.strokeStyle='#d79c4b';c.lineWidth=2;
      c.beginPath();c.arc(0,0,21,0,Math.PI*2);c.fill();c.stroke();
      drawKingdomGlyph(c,e.glyph,0,0,27,'#ffdf91');
    }
    c.restore();
  }
  function wings(c,build){
    for(const side of [-1,1]){
      c.save();c.translate(side*45,-15);c.scale(side*(.14+.86*build),1);c.rotate(.5*(1-build));
      const ribs=[[72,-52],[66,-18],[54,9],[34,31]];
      c.beginPath();c.moveTo(0,16);c.lineTo(19,-38);c.lineTo(48,-58);
      for(const [x,y] of ribs){c.lineTo(x,y);c.lineTo(x-21,y+2);}
      c.closePath();c.fillStyle='#a9322b';c.fill();c.lineWidth=5;c.strokeStyle='#613621';c.stroke();
      c.lineWidth=2.5;c.strokeStyle='#ffd578';c.stroke();
      for(const [x,y] of ribs){c.beginPath();c.moveTo(19,-37);c.lineTo(x,y);c.stroke();}
      c.restore();
    }
  }
  function keep(c,tier,flag,field=false,earned=[],{dragon=false,build=1,forge,badges=[]}={}){
    if(!tier&&!flag){sprite(c,'castle',0,20,108,122);return;}
    const gold=tier>=3,trim=gold?'#f4c45b':'#ccbb92',wall=gold?'#bd985b':'#998766';
    c.save();c.translate(0,20);c.scale(1,1/projection);
    if(dragon)wings(c,build);
    if(tier){
      if(tier===4&&!earned.includes('twins'))for(const side of [-1,1]){
        c.save();c.translate(side*59,-45);c.rotate(side*.3);
        box(c,0,-12,4,42,'#f9dc77','#603b1e');
        pennant(c,side*11,-20,22,'#bf3920','rank',true);c.restore();
      }
      box(c,0,30,128,36,wall,'#59412b');
      for(const side of [-1,1]){
        c.save();c.translate(side*(field&&tier>=2?62:55),0);
        if(build<1){c.translate(0,47);c.scale(1,.08+.92*build);c.translate(0,-47);}
        const top=tier===1?17:field?(tier===2?-39:-47):tier===2?-13:-28;
        box(c,0,(top+47)/2,24,47-top,wall,'#513823');
        c.fillStyle='#ffeba942';c.fillRect(-9,top+2,7,43-top);
        for(let i=top+10;i<44;i+=10){c.fillStyle='#61473377';c.fillRect(-11,i,22,1.5);}
        box(c,0,42,28,9,trim,'#573f2a');box(c,0,top+3,29,8,trim,'#614326');
        for(const x of [-10,0,10])box(c,x,top-3,7,8,trim,'#614326');
        if(tier===1)box(c,0,32,11,8,'#536b75','#493b29');
        if(tier>=2){
          box(c,0,top+18,5,13,'#352b21','#634824');
          box(c,0,top+30,26,4,trim,'#654729');
          pennant(c,0,top+41,17,gold?'#a43224':'#36677d','rank');
          if(gold){
            c.beginPath();c.moveTo(-16,top-3);c.lineTo(0,top-29);c.lineTo(16,top-3);c.closePath();
            c.fillStyle=tier===4?'#b4432c':'#287580';c.fill();c.strokeStyle='#523820';c.stroke();
            box(c,0,top-4,31,4,trim);box(c,0,top-29,5,6,'#ffe690');
          }
        }
        c.restore();
      }
    }
    sprite(c,'castle',0,0,108,122*projection);
    if(tier>=3||flag)pennant(c,0,21,27,flag?.color??'#aa3828',flag?.glyph??'royal-chief');
    if(earned.length&&!field)regalia(c,earned,false);
    if(earned.length)for(const [i,id] of Object.keys(CitadelConfig.coreColors).entries()){
      c.save();c.translate((i-1.5)*13,field?27:39);c.rotate(Math.PI/4);
      box(c,0,0,8,8,earned.includes(id)?CitadelConfig.coreColors[id]:'#523a2b','#ffdd80');c.restore();
    }
    if(forge)for(const [i,id] of ['shield','horn','cannon'].entries()){
      if(!forge[id])continue;
      const color=['','#d29969','#d5ecf7','#ffdf73'][forge[id]],x=(i-1)*22;
      box(c,x,field?41:56,20,19,'#553527',color);
      drawKingdomGlyph(c,CitadelConfig.spoilsOfWar[id].glyph,x,field?41:56,15,color);
    }
    for(const id of badges){
      const x=id==='drum'?-48:48,y=field?22:41,d=CitadelConfig.badges[id];
      box(c,x,y,24,22,'#533921',d.color);
      drawKingdomGlyph(c,d.glyph,x,y,18,d.color);
    }
    if(tier===4&&!earned.includes('crown')){
      c.translate(0,field?-73:-55);
      c.beginPath();c.moveTo(-19,-15);c.lineTo(-8,-7);c.lineTo(0,-21);c.lineTo(8,-7);c.lineTo(19,-15);
      c.lineTo(14,0);c.lineTo(-14,0);c.closePath();c.fillStyle='#f3bb42';c.fill();c.strokeStyle='#56341c';c.stroke();
      box(c,0,-2,32,5,'#ffe59d','#7e511b');drawKingdomGlyph(c,'rank',0,-8,10,'#bb3925');
    }
    c.restore();
  }
  function rallyBanner(c,s,reduced){
    const flag=CitadelConfig.standard(s.standard);
    const fury=CitadelModel.raging(s);
    const t=(fury?CitadelConfig.fury:CitadelConfig.rally).duration-(s.morale.until-s.clock);
    if(fury){
      const lift=reduced?1:Math.min(1,t*4,(CitadelConfig.fury.duration-t)*4);
      c.save();c.scale(1,1/projection);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.translate(40+24*lift,0);
        for(let i=0;i<4;i++){
          const x=8*i,h=(46-i*6+(reduced?0:7*Math.sin(13*t+i*5)))*lift;
          c.beginPath();c.moveTo(x-8,14);c.quadraticCurveTo(x-14,-9,x+11,-h);
          c.quadraticCurveTo(x+4,-h*.3,x+8,10);c.closePath();
          c.fillStyle=i%2?'#ffad31':'#ffe577';c.fill();c.lineWidth=2;c.strokeStyle='#d34818';c.stroke();
        }
        box(c,5,8,29,38,'#953821','#542817');
        box(c,5,8,21,30,'#c34c20','#ffdc63');
        drawKingdomGlyph(c,'royal-chief',5,7,19,'#ffed86');
        c.restore();
      }
      c.restore();
    }
    const wave=reduced?0:Math.sin(t*12)*3,lift=reduced?0:Math.max(0,1-t*5)*38;
    c.save();c.translate(0,-63+lift);c.scale(1,1/projection);
    c.strokeStyle='#513720';c.lineWidth=5;c.beginPath();c.moveTo(0,30);c.lineTo(0,-46);c.stroke();
    c.strokeStyle='#fbd573';c.lineWidth=2;c.stroke();
    c.fillStyle='#e8ac37';c.beginPath();c.arc(0,-46,4,0,Math.PI*2);c.fill();
    c.fillStyle=flag?.color??'#ffc443';c.beginPath();c.moveTo(2,-41);c.lineTo(47,-41+wave);
    c.lineTo(37,-28+wave);c.lineTo(47,-15+wave);c.lineTo(2,-15);c.closePath();
    c.strokeStyle='#824520';c.stroke();c.fill();
    drawKingdomGlyph(c,flag?.glyph??'wave',21,-28+wave*.5,18,flag?'#fff5cd':'#883a1b');
    c.restore();
    c.save();c.strokeStyle='#ffda69';c.lineWidth=3;c.beginPath();c.ellipse(0,-4,74,52,0,0,Math.PI*2);c.stroke();
    if(!reduced){
      for(let i=0;i<18;i++){
        const a=i*2.4,k=(t*1.6+i*.37)%1;
        c.globalAlpha=1-k;c.fillStyle=i%2?'#fff1a2':'#ff982f';
        c.fillRect(73*Math.cos(a),52*Math.sin(a)-k*52,3,6);
      }
      if(t<.45){
        const rise=t/.45;
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6,x=70*Math.cos(a),y=49*Math.sin(a)-rise*52;
          const h=(26+i%3*9)*(1+Math.sin(rise*Math.PI));
          c.globalAlpha=(1-rise)*.92;
          c.fillStyle=i%2?'#ff9b26':'#ffe26a';
          c.beginPath();c.moveTo(x-9,y);c.lineTo(x-4,y-h*.55);
          c.lineTo(x+6,y-h);c.lineTo(x+5,y-h*.42);c.lineTo(x+10,y);c.closePath();c.fill();
        }
      }
      if(t<.55){
        c.globalAlpha=1-t/.55;c.lineWidth=5;c.beginPath();c.ellipse(0,0,76+t*175,55+t*112,0,0,Math.PI*2);c.stroke();
      }
    }
    c.restore();
  }
  function home(c,s,scale=1,planning=false,{growthFlash=0,reduced=false,tier=0,jewels=0,earned=[]}={}) {
    c.save();c.translate(s.home.x,s.home.y);
    c.fillStyle='#66724a45';c.beginPath();c.ellipse(0,51,72,37,0,0,Math.PI*2);c.fill();
    c.fillStyle='#a79a7152';c.beginPath();c.ellipse(0,49,65,31,0,0,Math.PI*2);c.fill();
    c.strokeStyle='#62654a55';c.lineWidth=1;for(const y of [35,48,61]){c.beginPath();c.moveTo(-45,y);c.lineTo(45,y);c.stroke();}
    c.fillStyle='#293c3059';c.beginPath();c.ellipse(3,35,61,26,0,0,Math.PI*2);c.fill();
    const installed=s.phase==='wave'&&s.captures?[...new Set([...(s.badges??[]),...s.captures])]:s.badges;
    keep(c,tier,CitadelConfig.standard(s.standard),true,earned,{dragon:s.dragonKeep,forge:s.forge,badges:installed});
    const form=CitadelConfig.appearance(s.loadout);
    if(form.tier>=2){
      for(const x of [-42,42]){box(c,x,52,14,36,form.tier===3?'#c9b075':'#8e9c8c','#536049');}
      box(c,0,51,29,19,form.metal,form.edge);drawKingdomGlyph(c,'wave',0,51,14,'#fff0bf');
    }
    if(tier<2&&CitadelConfig.evolved(s.loadout))for(const x of [-49,49]){
      c.strokeStyle='#5e4930';c.lineWidth=3;c.beginPath();c.moveTo(x,26);c.lineTo(x,-28);c.stroke();
      c.fillStyle=s.loadout.weapon==='fan'?'#b89649':'#527358';c.beginPath();c.moveTo(x,-28);c.lineTo(x+Math.sign(x)*19,-21);c.lineTo(x,-12);c.closePath();c.fill();
    }
    if(!planning&&s.phase==='wave'&&s.haul?.sealUntil>s.clock){
      c.save();c.strokeStyle='#ffdf63';c.lineWidth=3;
      c.beginPath();c.ellipse(0,0,86,58,0,0,Math.PI*2);c.stroke();
      for(let i=0;i<8;i++){const a=i*Math.PI/4+(reduced?0:s.clock);c.save();c.translate(86*Math.cos(a),58*Math.sin(a));c.rotate(Math.PI/4);box(c,0,0,9,9,'#ffce54','#fff2a9');c.restore();}
      c.restore();
    }
    if(!planning&&s.phase==='wave'&&CitadelModel.rallying(s))rallyBanner(c,s,reduced);
    const training=!planning&&s.training;
    const crest=training?.level>=4&&CitadelConfig.schools[CitadelModel.wingSchool(s)];
    const trim=crest?.color??'#ffdb72';
    const fury=CitadelModel.raging(s);
    if(training?.evolution&&crest){
      // Distinct pennants make the school visible before the full wing opens.
      const id=CitadelModel.wingSchool(s),sigil={royal:'rally',blaze:'blast',frost:'frost',storm:'wave'}[id];
      c.save();c.scale(1,1/projection);
      for(const side of [-1,1]){
        c.save();c.translate(side*54,-38);box(c,0,0,22,23,'#453527',trim);
        drawKingdomGlyph(c,sigil,0,0,17,trim);c.restore();
      }
      c.restore();
    }
    if(training?.level===5){
      const k=reduced?1:Math.min(1,(s.clock-training.at)*4);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.translate(43,0);if(fury)c.scale(1.32,1.16);
        for(let i=0;i<4;i++){
          c.beginPath();c.moveTo(0,28-i*12);c.lineTo((33+i*8)*k,18-i*22);c.lineTo(9,9-i*11);c.closePath();
          c.fillStyle=i%2?trim:'#e79e38';c.fill();c.strokeStyle='#744322';c.lineWidth=2;c.stroke();
        }
        c.restore();
      }
    }
    // A raised stone battery carries the shared kingdom weapon artwork.
    const wide=s.heads.length>1,rx=wide?59:40,ry=wide?38:23;
    c.fillStyle='#59614d';c.beginPath();c.ellipse(0,4,rx+2,ry+2,0,0,Math.PI*2);c.fill();
    c.strokeStyle='#414d3c';c.lineWidth=1.2;for(const x of [-36,-12,12,36].filter(x=>Math.abs(x)<rx)){const y=-7+Math.sqrt(1-(x/rx)**2)*ry;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+10);c.stroke();}
    c.fillStyle=materials.stone;c.strokeStyle=materials.iron;c.lineWidth=2.5;c.beginPath();c.ellipse(0,-7,rx,ry,0,0,Math.PI*2);c.fill();c.stroke();
    c.strokeStyle='#d4ceb080';c.lineWidth=2;c.beginPath();c.ellipse(0,-9,rx-5,ry-5,0,Math.PI,Math.PI*2);c.stroke();
    for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*(rx-3),y=-7+Math.sin(a)*(ry-3);c.save();c.translate(x,y);c.rotate(a+Math.PI/2);box(c,0,0,14,8,i<4?'#7e846b':'#b5b39a','#515c49');c.restore();}
    if(s.phase==='wave'&&s.cooldown>0){const reload=CitadelConfig.interval(s.loadout.speed,s.heads.length);c.strokeStyle='#e4c990';c.lineWidth=2.5;c.beginPath();c.ellipse(0,-6,rx+3,ry+5,0,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,1-s.cooldown/reload));c.stroke();}
    const upgrade=!planning&&s.field&&s.effects.findLast(f=>f.kind==='field-upgrade'&&f.from);
    const build=upgrade?Math.min(1,(upgrade.life-upgrade.remaining)/.55):planning&&growthFlash>0&&s.growth?Math.min(1,(1-growthFlash)*3):1;
    weapon(c,s.loadout,0,-8,.68*scale,s.angle,s.heads,s.clock+(planning?1:0),{growth:planning?s.growth:upgrade,build,reduced,rocketAmmo:s.rockets?.ammo??0,flow:CitadelModel.doctrine(s),refit:s.wave>=2?modArt(s.refit?.selected)?s.refit.selected:null:null});
    if(training?.evolution&&s.phase==='wave'){
      const bond=CitadelModel.bond(s);
      if(bond){
        const color=CitadelConfig.schools[bond.school].color;
        c.save();c.translate(0,30);c.scale(1,1/projection);
        box(c,0,0,43,22,'#342b27',color);drawKingdomText(c,bond.name,0,0,13,color);c.restore();
      }
      if(fury){
        const beat=reduced?0:(s.clock-s.field.fury.at)%1;
        c.save();c.strokeStyle='#ffe991';c.lineWidth=4;c.globalAlpha=1-beat;
        c.beginPath();c.ellipse(0,4,65+45*beat,45+20*beat,0,0,Math.PI*2);c.stroke();c.restore();
      }
    }
    if(training&&s.phase==='wave'){
      if(training.level>=3){
        c.save();c.translate(58,8);c.rotate(training.angle??s.angle);
        box(c,0,0,27,26,'#4f3725',trim);box(c,3,0,38,7,'#bd8040','#482c1f');
        c.strokeStyle=trim;c.lineWidth=4;c.beginPath();c.moveTo(0,-19);c.quadraticCurveTo(23,0,0,19);c.stroke();
        box(c,8,0,32,3,trim);c.restore();
      }
    }else if(!planning&&s.phase==='wave'&&s.level>=4&&s.field&&!s.trial){
      c.save();c.translate(0,70);c.scale(1,1/projection);
      box(c,0,0,56,17,'#41321e','#c9a768');
      for(let i=0;i<3;i++){
        c.save();c.translate((i-1)*16,0);c.rotate(Math.PI/4);
        const earned=i<(s.battleRank??0),ready=i===(s.battleRank??0)&&CitadelModel.rankReady(s);
        box(c,0,0,9,9,earned?'#ffd24e':ready?'#70f1de':'#675335',earned?'#fff6b1':'#ac9660');c.restore();
      }
      c.restore();
    }
    if(s.loadout.artillery&&s.phase==='wave'){
      const duration=CitadelConfig.cannonReload(s.loadout),remaining=Math.max(0,(s.cannonReadyAt??0)-s.clock),ready=remaining<=0;
      const mount=CitadelConfig.mounts(s.heads.length)[0];
      c.save();c.translate(mount.x,mount.y-39);c.scale(1,1/projection);
      box(c,0,0,48,12,'#263b2e','#9c8b59');c.fillStyle=ready?'#f8d36f':'#cab885';c.fillRect(-21,-3,42*Math.max(0,1-remaining/duration),6);
      c.restore();
    }
    if(earned.length){
      c.save();c.translate(0,20);c.scale(1,1/projection);regalia(c,earned,true);c.restore();
    }
    if(s.loadout.item!=='none') {
      const color=s.loadout.item==='frost'?'#9edbd9':s.loadout.item==='breaker'?'#d7e4e4':KINGDOM_UI.gold;
      drawKingdomGlyph(c,{frost:'frost',breaker:'pierce',bomb:'blast',splinter:'blast'}[s.loadout.item],-43,59,19,color);
      if(CitadelConfig.itemRank(s.loadout)>1){c.fillStyle=KINGDOM_UI.gold;for(const x of [-48,-41])c.fillRect(x,73,4,4);}
    }
    if(jewels){
      c.save();c.scale(1,1/projection);
      for(let i=0;i<jewels;i++){
        c.save();c.translate((i-(jewels-1)/2)*13,46);c.rotate(Math.PI/4);
        box(c,0,0,9,9,['#6de5ef','#ea6d48','#a9e577'][i],'#58341a');c.fillStyle='#fff7d9';c.fillRect(-3,-3,3,3);c.restore();
      }
      c.restore();
    }
    if(s.standard){
      const flag=CitadelConfig.standard(s.standard);
      c.save();c.scale(1,1/projection);pennant(c,46,43,24,flag.color,flag.glyph);c.restore();
    }
    if((s.rockets?.ammo??0)>0){
      c.save();c.scale(1,1/projection);box(c,6,66,88,22,'#3b3928','#c99343');
      for(let i=0;i<3;i++){c.globalAlpha=i<s.rockets.ammo?1:.22;rocket(c,-18+i*23,66,-Math.PI/2,.38);}
      c.restore();
    }
    c.fillStyle='#233b2d';c.fillRect(-38,82,76,8);c.fillStyle=s.lives<=10?'#dc9a73':'#c7d79b';c.fillRect(-36,84,72*s.lives/s.maxLives,4);
    label(c,`${CitadelConfig.batteryName(s.loadout)} · Lv.${s.loadout.attack+1}`,0,103,13);c.restore();
  }
  function squadBadge(c,e){
    c.save();c.translate(e.x,e.y);c.scale(1,1/projection);
    if(e.squad==='rider'){
      c.fillStyle='#ac6331';c.strokeStyle='#502e20';c.lineWidth=2;
      c.beginPath();c.ellipse(0,-9,21,9,0,0,Math.PI*2);c.fill();c.stroke();
      for(const x of [-13,11])box(c,x,0,5,12,'#8a4927','#502e20');
      trace(c,[{x:9,y:-12},{x:14,y:-33},{x:21,y:-28},{x:29,y:-17},{x:24,y:-14},{x:18,y:-18},{x:18,y:-9}]);
      c.fill();c.stroke();c.fillStyle='#fff4c8';c.fillRect(19,-24,3,3);
      coffer(c,-15,-15,'gold',.72);
    }else if(e.squad==='banner'){
      box(c,-13,-37,4,74,'#9d6033','#4a2b19');
      pennant(c,-13,-64,35,'#b82f28','rally',true);
    }else{
      pennant(c,7,-16,31,'#315676','rank',true);
    }
    c.restore();
  }
  function specialFrame(c,m){
    const beast=m.boss==='beast'||m.boss==='twins',trim='#ffd27a',wood='#503624';
    // Braces stay attached to the wreck when a side pod falls off.
    box(c,-8,beast?-28:0,17,beast?75:136,wood,'#bd874c');
    box(c,0,0,78,70,m.boss==='crown'?'#222032':m.bond==='blue'?'#24658c':beast?'#972f20':'#284d63',wood);
    for(const side of [-1,1]){
      box(c,0,side*32,74,8,'#ae6b36',trim);
      if(beast){
        c.fillStyle='#fff0bd';c.strokeStyle=wood;c.lineWidth=2;c.beginPath();
        c.moveTo(7,side*28);c.quadraticCurveTo(15,side*60,53,side*39);
        c.quadraticCurveTo(26,side*40,25,side*24);c.closePath();c.fill();c.stroke();
      }
    }
  }
  function crest(c,m){
    const rim='#ffd778',dark='#43291e';
    if(m.repair){
      box(c,0,0,46,43,m.repair.charges?'#247653':'#635f47','#d1c686');
      c.fillStyle='#e1ffae';c.fillRect(-14,-8,28,10);c.fillRect(-5,-17,10,28);
      for(let i=0;i<2;i++)box(c,i*15-7.5,16,11,6,i<m.repair.charges?'#fff288':dark,dark);
    }else if(m.boss==='beast'||m.bond){
      c.fillStyle=m.bond==='blue'?'#215d91':'#a63824';c.strokeStyle=rim;c.lineWidth=3;c.beginPath();
      c.moveTo(-26,-21);c.lineTo(10,-21);c.lineTo(33,0);c.lineTo(10,21);c.lineTo(-26,21);c.lineTo(-17,0);c.closePath();c.fill();c.stroke();
      for(const side of [-1,1]){
        c.fillStyle='#fff6a6';c.beginPath();c.moveTo(-12,side*5);c.lineTo(10,side*5);
        c.lineTo(-1,side*15);c.closePath();c.fill();
      }
      box(c,24,0,14,16,dark,rim);
    }else{
      box(c,0,0,52,42,'#365678',rim);
      for(const x of [-18,0,18])box(c,x,-17,11,12,'#a0b7bf',dark);
      box(c,0,6,25,25,dark,rim);
      c.fillStyle='#ce9955';for(const x of [-7,0,7])c.fillRect(x-1,-5,3,20);
    }
  }
  function machine(c,m,home,aimed=new Set(),wanted) {
    if(m.leaked)return;
    c.save();c.translate(m.x,m.y);c.rotate(m.theta);
    if(m.dead)c.globalAlpha=.45;
    c.fillStyle='#253a2e4d';c.beginPath();c.ellipse(3,5,43,34,0,0,Math.PI*2);c.fill();
    if(m.boss&&!m.dead)specialFrame(c,m);
    for(const y of [-26,26])for(const x of [-22,22]){c.save();c.translate(x,y);c.rotate(m.d/11);c.fillStyle='#443c2a';c.beginPath();c.arc(0,0,11,0,Math.PI*2);c.fill();c.strokeStyle='#bfa170';c.lineWidth=2;c.stroke();c.fillStyle='#846642';c.beginPath();c.arc(0,0,7.5,0,Math.PI*2);c.fill();c.strokeStyle='#d1b887';c.lineWidth=1.5;c.beginPath();c.moveTo(-7,0);c.lineTo(7,0);c.moveTo(0,-7);c.lineTo(0,7);c.stroke();c.fillStyle='#473e2c';c.beginPath();c.arc(0,0,2.5,0,Math.PI*2);c.fill();c.restore();}
    c.restore();
    for(const p of m.parts) {
      c.save();c.translate(p.x,p.y);c.rotate(p.angle);
      if(p.dead||m.dead){c.globalAlpha=.55;c.rotate(.3);box(c,0,0,p.w*.65,p.h*.5,'#766e4e');c.strokeStyle='#463e2d';c.lineWidth=3;c.beginPath();c.moveTo(-p.w*.3,-3);c.lineTo(3,5);c.lineTo(p.w*.28,-6);c.stroke();c.restore();continue;}
      if(wanted===p.kind&&!m.gold){
        c.strokeStyle='#fff1a6';c.lineWidth=3;
        for(const i of [-1,1])for(const j of [-1,1]){
          const x=i*(p.w/2+5),y=j*(p.h/2+5);
          c.beginPath();c.moveTo(x-i*9,y);c.lineTo(x,y);c.lineTo(x,y-j*9);c.stroke();
        }
      }
      const fills={hull:CitadelConfig.vehicles[m.type].color,shield:'#b39460',horn:'#8d713e',cannon:'#8a875f'};
      box(c,0,0,p.w,p.h,fills[p.kind]);
      if(p.kind==='hull'&&(p.armor??0)>=18){
        c.strokeStyle=p.armor>=28?'#c2cbd0':'#899894';c.lineWidth=p.armor>=24?4:3;c.strokeRect(-p.w/2+4,-p.h/2+4,p.w-8,p.h-8);
        for(const x of [-p.w/2+7,p.w/2-7])for(const y of [-p.h/2+7,p.h/2-7]){c.fillStyle='#e0d7b7';c.fillRect(x-2,y-2,4,4);}
      }
      c.strokeStyle='#e3ca8e70';c.lineWidth=2;c.beginPath();c.moveTo(-p.w/2+4,-p.h/2+4);c.lineTo(p.w/2-4,-p.h/2+4);c.stroke();
      c.strokeStyle='#d2b173';c.lineWidth=3;c.beginPath();
      if(p.kind==='shield'){for(const y of [-p.h*.34,0,p.h*.34]){c.moveTo(-p.w/2,y);c.lineTo(p.w/2,y);}}
      else if(p.kind==='horn'){c.moveTo(-11,-10);c.quadraticCurveTo(-3,-12,-3,0);c.quadraticCurveTo(0,11,11,10);c.moveTo(10,4);c.lineTo(10,15);c.lineTo(15,12);c.lineTo(15,7);c.closePath();}
      else if(p.kind==='cannon'){c.lineWidth=5;c.moveTo(-12,13);c.lineTo(0,-5);c.lineTo(12,13);c.moveTo(-12,10);c.lineTo(12,10);c.moveTo(-13,12);c.lineTo(10,-12);}
      else if(m.type==='ram'){c.strokeStyle='#d0ad74';c.lineWidth=13;c.moveTo(-27,0);c.lineTo(32,0);}
      else if(m.type==='supply'){c.moveTo(-23,-18);c.lineTo(23,-18);c.lineTo(23,18);c.lineTo(-23,18);c.closePath();c.moveTo(-12,-18);c.lineTo(-12,18);c.moveTo(11,-18);c.lineTo(11,18);}
      else{for(const y of [-16,0,16]){c.moveTo(-26,y);c.lineTo(26,y);}}
      c.stroke();
      if(p.kind==='hull'&&m.flagship){
        // Crimson pennant with a gold crown, bound to the moving frame.
        c.fillStyle=m.boss==='crown'?'#221d32':'#8f3324';c.strokeStyle='#f6cc73';c.lineWidth=2;
        c.beginPath();c.moveTo(23,-18);c.lineTo(-32,-18);c.lineTo(-24,0);c.lineTo(-32,18);c.lineTo(23,18);c.closePath();c.fill();c.stroke();
        c.fillStyle='#ffe098';c.beginPath();c.moveTo(-13,-8);c.lineTo(-6,-2);c.lineTo(0,-12);c.lineTo(6,-2);c.lineTo(13,-8);c.lineTo(10,7);c.lineTo(-10,7);c.closePath();c.fill();c.fillRect(-10,9,20,2);
      }
      if(p.kind==='hull'&&m.type==='supply'){
        c.fillStyle='#b4ad82';c.beginPath();c.roundRect(-19,-16,38,30,6);c.fill();c.strokeStyle='#e1d4a3';c.lineWidth=2;c.beginPath();c.moveTo(-10,-14);c.lineTo(-10,12);c.moveTo(9,-14);c.lineTo(9,12);c.stroke();c.strokeStyle='#5d5034';c.beginPath();c.moveTo(-21,14);c.lineTo(21,14);c.stroke();
      }
      if(p.kind==='hull'&&m.type==='ram'&&!m.repair){c.fillStyle='#677062';c.beginPath();c.moveTo(22,-10);c.lineTo(39,-6);c.lineTo(39,6);c.lineTo(22,10);c.closePath();c.fill();c.strokeStyle='#b8b99a';c.lineWidth=2;c.stroke();}
      if(p.kind==='hull'&&m.exposed>0){
        c.save();c.rotate(Math.PI/4);box(c,0,0,30,30,'#d44712','#fff7a7');box(c,0,0,16,16,'#fff58c','#ffac42');c.restore();
      }
      if(p.kind==='cannon'){c.fillStyle='#b9b298';c.strokeStyle='#4e5548';c.lineWidth=2;c.beginPath();c.arc(10,-12,6,0,Math.PI*2);c.fill();c.stroke();}
      // Wooden planks, iron rims and rivets share the kingdom siege palette.
      if(p.kind==='hull'||p.kind==='shield'){
        c.strokeStyle='#57452e';c.lineWidth=1;
        for(const y of [-p.h*.22,p.h*.22]){c.beginPath();c.moveTo(-p.w*.42,y);c.lineTo(p.w*.42,y);c.stroke();}
        c.fillStyle='#d7bb7c';for(const x of [-p.w*.34,p.w*.34])for(const y of [-p.h*.34,p.h*.34]){c.beginPath();c.arc(x,y,2.1,0,Math.PI*2);c.fill();}
      }
      if(p.kind==='hull'&&(m.repair&&!m.repair.charges||m.boss&&m.boss!=='crown'))crest(c,m);
      if(p.kind==='hull'&&m.squad==='split'){
        c.strokeStyle='#673323';c.lineWidth=6;c.beginPath();c.moveTo(-22,0);c.lineTo(19,0);c.stroke();
        for(const y of [-13,13])pennant(c,0,y,19,'#a73523','rally');
      }
      if(p.kind==='horn'&&m.boss==='fortress'){
        box(c,0,0,38,37,'#344b63','#ffd47f');
        const count=p.name==='主兵舱'?2:1;
        for(let i=0;i<count;i++){
          const x=(i-(count-1)/2)*16;
          box(c,x,3,12,19,'#2f2926','#d3ab74');box(c,x,-4,14,11,'#b53f2c','#f9d49d');
        }
      }
      c.restore();
      if(p.kind==='horn'&&m.spawnArmed!==false){
        c.strokeStyle=m.spawnIn<.8?'#f4d78f':'#b5c785';c.lineWidth=m.spawnIn<.8?4:2;c.beginPath();c.arc(p.x,p.y,24,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,1-m.spawnIn/m.spawn));c.stroke();
      }
      if(p.hp<p.maxHp||aimed.has(p.id)){c.fillStyle='#253b2b';c.fillRect(p.x-20,p.y-p.h/2-11,40,6);c.fillStyle=p.kind==='shield'?'#d6b27d':p.kind==='cannon'?'#dda580':'#dfca8b';c.fillRect(p.x-19,p.y-p.h/2-10,38*p.hp/p.maxHp,4);}
    }
    if(m.dead)return;
    if(m.slow>0){c.strokeStyle='#a6e1dc';c.lineWidth=3;c.beginPath();c.ellipse(m.x,m.y,63,46,m.theta,0,Math.PI*2);c.stroke();}
    if((m.frozen??0)>0){c.strokeStyle='#d2fbf1';c.lineWidth=4;c.beginPath();c.moveTo(m.x-42,m.y-39);c.lineTo(m.x+40,m.y+39);c.moveTo(m.x+42,m.y-39);c.lineTo(m.x-40,m.y+39);c.stroke();}
    if(m.cracked){c.strokeStyle='#4a3d27';c.lineWidth=3;c.beginPath();c.moveTo(m.x-16,m.y-18);c.lineTo(m.x+3,m.y-3);c.lineTo(m.x-5,m.y+6);c.lineTo(m.x+16,m.y+20);c.stroke();}
    if(m.rush?.phase==='windup'){c.strokeStyle='#e9b065';c.lineWidth=4;c.beginPath();c.arc(m.x,m.y,42,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-m.rush.left/m.rush.windup));c.stroke();if(!m.boss)label(c,`蓄势${Math.ceil(m.rush.left)}秒`,m.x,m.y-68,13,'#ffe1a3');}
    if(!m.boss&&m.rush?.phase==='charge')label(c,'冲城',m.x,m.y-68,13,'#ffe1a3');
    if(m.mark>0){c.fillStyle='#e7b55c';c.strokeStyle='#553f2e';c.lineWidth=3;c.beginPath();c.arc(m.x+20,m.y-42,11,0,Math.PI*2);c.fill();c.stroke();c.strokeStyle='#ffe3a0';c.beginPath();c.moveTo(m.x+24,m.y-52);c.lineTo(m.x+30,m.y-60);c.stroke();}
    const parked=m.stopD!==undefined?m.d>=m.stopD-1e-7:Math.hypot(m.x-home.x,m.y-home.y)<=m.stop+1e-7;
    if(m.fire&&parked){c.strokeStyle='#ecac72';c.lineWidth=4;c.beginPath();c.arc(m.x,m.y,40,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-m.fireIn/(m.firstWindup??m.fire)));c.stroke();}
  }
  function jewel(c,x,y,index,lit){
    c.save();c.translate(x,y);c.rotate(Math.PI/4);
    box(c,0,0,15,15,lit?['#62dceb','#ec7850','#b0dc61'][index]:'#4b5041',lit?'#ffdd83':'#9c9072');
    if(lit){c.fillStyle='#fff6ce';c.fillRect(-5,-5,5,5);c.fillStyle='#fff6ce88';c.fillRect(1,1,4,4);}
    c.restore();
  }
  function coffer(c,x,y,id,scale=1){
    const spec=typeof id==='object'?id:id==='gold'?{grade:'稀有',mark:'金',color:'#ffda57'}:CitadelConfig.cargo[id],rare=id==='relic'||spec.grade,color=spec.color;
    c.save();c.translate(x,y);c.scale(scale,scale);
    const wood=id==='gold'?'#a55f1b':id==='seal'?'#ab3721':spec.grade?'#673876':rare?'#83402d':'#5c4332';
    box(c,0,3,34,23,wood,color);
    box(c,0,-9-(rare?5:0),36,9,wood,color);
    for(const side of [-1,1])box(c,side*13,3,3,20,color,'#38271e');
    box(c,0,2,20,20,'#28392f',color);
    drawKingdomText(c,spec.mark,0,2,14,color);
    c.restore();
  }
  function treasure(c,f,t,reduced){
    const spec=CitadelConfig.cargo[f.id],rare=f.id==='relic'||spec.grade,color=spec.color;
    const p=reduced?1:Math.min(1,Math.max(0,(t-.26)/.54)),k=p*p*(3-2*p);
    const x=f.x+(f.tx-f.x)*k,y=f.y+(f.ty-f.y)*k-24-66*Math.sin(Math.PI*p);
    c.save();c.translate(x,y);c.scale(1,1/projection);
    c.globalAlpha=Math.min(1,f.remaining*4);
    if(!reduced){
      c.fillStyle=color;
      for(let i=0;i<3;i++){
        c.globalAlpha=(1-k)*(.14+i*.08);
        c.fillRect(-13+i*4,rare?-106:-70,26-8*i,rare?110:74);
      }
      c.globalAlpha=Math.min(1,f.remaining*4);
      for(let i=0;i<9;i++){
        const a=i*2.4,r=(14+26*Math.sin(Math.PI*t))*(1-k*.8);
        c.fillRect(r*Math.cos(a)-2,r*Math.sin(a)*.8-12*t-2,4,4);
      }
    }
    if(spec.grade){
      c.strokeStyle=color;c.lineWidth=2;
      c.beginPath();c.arc(0,0,reduced?26:24+6*Math.sin(t*Math.PI),0,Math.PI*2);c.stroke();
      drawKingdomText(c,spec.grade+' · '+spec.name,0,-44,16,color);
    }
    coffer(c,0,0,f.id);
    c.restore();
  }
  function shatter(c,f,t){
    c.save();c.translate(f.x,f.y);c.scale(1,1/projection);
    const leap=4*t*(1-t);
    for(let i=0;i<10;i++){
      const a=i*2.4,d=14+(i%3*21+31)*t;
      c.save();c.translate(Math.cos(a)*d,Math.sin(a)*d*.48-leap*(22+i%4*8));
      c.rotate(a+t*(i%2?6:-5));
      if(i<2){
        c.strokeStyle='#4e3622';c.lineWidth=5;c.beginPath();c.arc(0,0,10,0,Math.PI*2);c.stroke();
        c.strokeStyle='#deb46c';c.lineWidth=2;c.beginPath();c.moveTo(-10,0);c.lineTo(10,0);c.moveTo(0,-10);c.lineTo(0,10);c.stroke();
      }else box(c,0,0,10+i,5+i%3,i%2?'#976134':'#827b61','#483925');
      c.restore();
    }
    c.restore();
  }
  function evolutionFlare(c,s,pair,elapsed){
    const t=Math.min(1,elapsed/1.05);
    if(t>=1)return;
    c.save();c.translate(s.home.x,s.home.y-8);c.scale(1,1/projection);
    c.globalAlpha=Math.min(1,(1-t)*2);
    const r=44+48*(1-(1-t)**3);
    c.strokeStyle='#ffcf5c';c.lineWidth=4-2*t;c.beginPath();c.ellipse(0,6,r,r*.39,0,0,Math.PI*2);c.stroke();
    for(let i=0;i<14;i++){
      const angle=i*Math.PI/7,x=Math.cos(angle)*r*.78,y=Math.sin(angle)*r*.34;
      const h=(22+i%3*13)*Math.sin(Math.PI*t);
      c.fillStyle=i%2?'#ffe093':pair.color;
      c.beginPath();c.moveTo(x-4,y);c.lineTo(x+5,y-h);c.lineTo(x+4,y);c.closePath();c.fill();
      c.fillStyle='#fff5c3';c.fillRect(x-2,y-h-t*30,4,4);
    }
    c.restore();
  }
  function visibleEffects(effects,reduced=false){
    const important=new Set(['material-gain','morale-gain','rare-gift','screen-down','ranks-broken','capture','seized','boss-stage','squad-down','repair','gold-result','support-down','encourage','royal','pair-triggered','combo','treasure','cargo-use','arc','ice-ring','standard-guard','supply','tier-moment','flagship-fall','battle-rank','field-upgrade','break','machine-break','explosion','shield-splinters','rush-braked','cannon-blast','rocket-blast','rocket-crate','rocket-launch','rocket-empty','stone-shot','bombard','leak','fracture','relay','freeze']),cells=new Set(),picked=[],limits={hit:0,frost:0,mark:0,death:0,guard:0,summon:0},max=reduced?12:28;
    const weight=f=>['rare-gift','screen-down','ranks-broken','capture','seized','boss-stage','squad-down','repair','gold-result','support-down','encourage','royal','pair-triggered','combo','treasure','cargo-use','arc','ice-ring','standard-guard','supply','tier-moment','flagship-fall','battle-rank','field-upgrade','shield-splinters','rush-braked'].includes(f.kind)?4:['break','machine-break','bombard','leak'].includes(f.kind)?3:important.has(f.kind)?2:1;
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
  function machineLabels(c,s,visible,aims=[]){
    const candidates=[];
    const aimed=new Set(aims.map(a=>a.target.id));
    const cars=s.machines.filter(m=>!m.dead).sort((a,b)=>Number(b.parts.some(p=>aimed.has(p.id)))-Number(a.parts.some(p=>aimed.has(p.id))));
    for(const m of cars){
      for(const p of m.parts){
        if(!['horn','cannon'].includes(p.kind)||m.boss&&m.rush)continue;
        const pod=m.boss==='fortress',side=p.y>m.y?-1:1;
        const live=pod?(p.name==='主兵舱'?'主舱 2兵':'副舱 1兵'):p.name;
        const broken=pod?p.name+'已破':p.kind==='horn'?'增援已停':'炮击已停';
        candidates.push({value:p.dead?broken:live,x:p.x+(pod?side*60:0),y:p.y+(pod?0:35),w:p.dead?72:60,
          color:p.dead?KINGDOM_UI.muted:aimed.has(p.id)?KINGDOM_UI.gold:KINGDOM_UI.cream});
      }
      const gold=m.gold&&s.field.gold;
      if(gold&&gold.state!=='missed'){
        c.save();c.translate(m.x,m.y);c.scale(1,1/projection);
        c.strokeStyle='#ffd24e';c.lineWidth=3;c.beginPath();c.ellipse(0,0,33,23,0,0,Math.PI*2);c.stroke();
        coffer(c,0,-7,'gold',1.08);c.restore();
        const title=gold.state==='coming'?m.name:(gold.state==='marked'?'已锁定 ':'点路夺金 ')+Math.ceil(gold.left)+'秒';
        candidates.unshift({value:title,x:m.x,y:m.y-88,w:108,color:KINGDOM_UI.gold});
      }else if(m.repair)candidates.push({value:s.field.repairFocus===m.id?'修理中断':m.repair.charges?'修理 ×'+m.repair.charges:'修理耗尽',x:m.x,y:m.y-60,w:78,color:'#c6ff9e'});
      else if(m.bond)candidates.push({value:m.bond==='red'?'赤兽':'蓝兽',x:m.x,y:m.y-52,w:50,color:m.bond==='red'?'#ffac7d':'#a3e4ff'});
      else if(!m.boss)candidates.push({value:gold?'空车':m.name,x:m.x,y:m.y-88,w:100,color:KINGDOM_UI.cream});
    }
    // A driver can be partly hidden behind the lead vehicle on a bend.
    for(const m of cars)if(m.repair&&m.repair.charges){
      c.save();c.translate(m.x,m.y);c.scale(.86,.86);crest(c,m);
      if(s.field.repairFocus===m.id){
        c.strokeStyle='#572f22';c.lineWidth=9;c.beginPath();c.moveTo(-20,18);c.lineTo(20,-18);c.stroke();
        c.strokeStyle='#ffaf55';c.lineWidth=5;c.stroke();
      }
      c.restore();
    }
    for(const r of labelLayout(candidates,visible,[{x:s.home.x-70,y:s.home.y-110,w:140,h:230}]))label(c,r.value,r.x+r.w/2,r.y+9,12,r.color);
  }
  function aimMarkers(c,aims){
    const shown=new Set();
    for(const a of [...aims].sort((a,b)=>Number(a.turning)-Number(b.turning))){
      if(a.target.kind&&!shown.has(a.target.id)){
        const p=a.target;shown.add(p.id);c.save();c.translate(p.x,p.y);c.rotate(p.angle);
        c.strokeStyle=KINGDOM_UI.gold;c.lineWidth=2.5;c.setLineDash(a.turning?[4,4]:[]);
        const w=p.w/2+5,h=p.h/2+5,corner=Math.min(9,p.w*.35);c.beginPath();
        for(const x of [-1,1])for(const y of [-1,1]){c.moveTo(x*(w-corner),y*h);c.lineTo(x*w,y*h);c.lineTo(x*w,y*(h-corner));}c.stroke();c.restore();
      }
      if(!a.shield||a.turning||shown.has('shield:'+a.shield.id))continue;
      shown.add('shield:'+a.shield.id);const p=a.shield,color=a.through?KINGDOM_UI.bronze:KINGDOM_UI.danger;
      c.save();c.strokeStyle=color;c.lineWidth=2;c.globalAlpha=.65;c.setLineDash([5,6]);c.beginPath();c.moveTo(a.from.x,a.from.y);c.lineTo(a.intercept.x,a.intercept.y);c.stroke();c.setLineDash([]);c.globalAlpha=1;
      c.translate(p.x,p.y);c.rotate(p.angle);c.lineWidth=3;c.strokeRect(-p.w/2-3,-p.h/2-3,p.w+6,p.h+6);c.restore();
      c.save();c.translate(a.intercept.x,a.intercept.y);c.scale(1,1/projection);drawKingdomGlyph(c,a.through?'pierce':'siege-chief',0,0,17,color);c.restore();
    }
  }
  function marchingLabels(c,s,visible){
    const candidates=[];
    for(const row of CitadelModel.marching(s).lanes){
      if(!row.count)continue;const r=CitadelModel.route(s,row.lane),inside=p=>p.x>=visible.left+55&&p.x<=visible.right-55&&p.y>=visible.top+28&&p.y<=visible.bottom-28;
      if(inside(r.start))continue;
      const at=r.points.find(p=>inside(p)&&Math.hypot(p.x-s.home.x,p.y-s.home.y)>150);
      if(at)candidates.push({value:`${r.name} · 行军${row.count}`,x:at.x,y:at.y-22,w:110,color:'#f5d193'});
    }
    for(const r of labelLayout(candidates,visible,[{x:s.home.x-70,y:s.home.y-110,w:140,h:230}])){
      box(c,r.x+r.w/2,r.y+9,r.w,22,'#493c29','#a98b55');label(c,r.value,r.x+r.w/2,r.y+9,12,r.color);
    }
  }
  function viewport(rect) {const squash=.7,k=Math.min(rect.w/1040,rect.h/(600*squash));return {x:rect.x+(rect.w-1040*k)/2,y:rect.y+(rect.h-600*k*squash)/2,k,squash};}
  function dragon(c,s,reduced,minY){
    const x=CitadelModel.dragonX(s),t=s.clock-s.field.seized.at-.65;
    const y=Math.max(minY,s.home.y-92-14*Math.sin(t*4)),flap=reduced?.5:Math.cos(t*13);
    c.save();
    const radius=CitadelConfig.attackRange;
    c.beginPath();c.arc(s.home.x,s.home.y,radius,0,Math.PI*2);c.clip();
    for(let i=-9;i<=9;i++){
      c.fillStyle=i%2?'#ff611197':'#ffd05f99';
      const dy=i*32;
      c.beginPath();c.moveTo(x+29,s.home.y+dy);c.lineTo(x-80-(reduced?0:32*Math.sin(i+t*9)),s.home.y+dy-17);
      c.lineTo(x+6,s.home.y+dy-32);c.fill();
    }
    c.restore();
    c.save();c.translate(x,y);c.scale(1,1/projection);
    c.strokeStyle='#53281b';c.lineWidth=3;
    for(const side of [-1,1]){
      c.save();c.scale(1,side);c.fillStyle=side===1?'#bf3e25':'#852e20';
      const tip=54+22*flap;
      c.beginPath();c.moveTo(15,0);c.quadraticCurveTo(22,24,-4,tip);c.lineTo(-15,tip-19);
      c.lineTo(-38,tip-17);c.lineTo(-34,tip-33);c.lineTo(-58,10);c.lineTo(-14,1);c.fill();c.stroke();
      c.strokeStyle='#ffb337';c.lineWidth=2;c.beginPath();c.moveTo(9,3);c.lineTo(-15,tip-19);c.lineTo(-4,tip-3);c.stroke();c.restore();
    }
    c.fillStyle='#ce4924';c.beginPath();c.moveTo(-90,9);c.quadraticCurveTo(-40,10,-24,-9);
    c.lineTo(16,-10);c.lineTo(26,-22);c.lineTo(38,-9);c.lineTo(55,-5);c.lineTo(54,6);c.lineTo(12,10);
    c.quadraticCurveTo(-20,6,-90,9);c.fill();c.stroke();
    box(c,32,-4,7,5,'#ffe982');c.restore();
  }
  const sockets={shield:[0,48],horn:[-59,-26],cannon:[0,-48],drum:[-48,22],repair:[48,22]};
  function fitting(c,id,charge){
    const d=CitadelConfig.badges[id]??CitadelConfig.spoilsOfWar[id];
    const trim=d.color??'#ffdc7b';
    box(c,0,0,31,28,'#4e3424',trim);
    box(c,0,0,25,22,'#234763','#937141');
    drawKingdomGlyph(c,d.glyph,0,-1,19,trim);
    if(charge!==undefined)for(let i=0;i<3;i++){
      box(c,(i-1)*9,13,7,5,i<charge?'#ffdf75':'#482f25','#714021');
      if(i+3<charge)box(c,(i-1)*9,19,7,5,'#bfedff','#714021');
    }
  }
  function reinforcements(c,s,reduced,v,safe){
    const a=s.field?.seized;
    if(a?.scorched&&s.clock-a.at<2.26)dragon(c,s,reduced,(safe.y+62-v.y)/(v.k*projection));
    const awake=s.field.awake,school=awake&&s.clock-awake.at<3?CitadelConfig.schools[awake.id]:null;
    const wing=school?awake.at:a?.form!==undefined?a.at:s.crest==='crown'?s.field.crestAt:undefined;
    if(wing!==undefined&&s.clock-wing<3){
      const form=a?.form??3,t=(s.clock-wing)/3,k=reduced?1:Math.min(1,t*9,(1-t)*6);
      c.save();c.translate(s.home.x,s.home.y);c.scale(1,1/projection);
      const hue=school?.color??['#9be6ff','#91f8db','#ffda69','#ffa778'][form];
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.translate(58,6);
        for(let i=0;i<3+form;i++){
          const h=16+i*7;
          c.fillStyle=i%2?hue:'#fff2ba';c.strokeStyle='#693d29';c.lineWidth=2;
          c.beginPath();c.moveTo(0,-i*8);c.lineTo((25+h*.6)*k,-i*8-h*k);c.lineTo(13*k,7-i*8);c.closePath();c.fill();c.stroke();
        }
        pennant(c,7,0,32,'#86352c','rank',true);c.restore();
      }
      if(!reduced)for(let i=0;i<16;i++){
        const theta=i*Math.PI/8,d=65+90*((t*3+i*.38)%1);
        c.fillStyle=hue;c.fillRect(Math.cos(theta)*d,Math.sin(theta)*d*.53-8,4,6);
      }
      c.restore();
    }
    for(const g of [s.field.guard,s.field.rider,s.field.returned,s.field.link?.guard,...(s.field.patrol??[]),s.field.flankGuard,s.field.crestGuard,s.field.eventGuard,s.field.rare?.guard,...(s.field.legend?.guards??[])])if(g&&s.clock-g.at<5){
      for(const side of [-1,0,1]){
        const {x,y}=CitadelModel.guardPosition(s,g,side*22);
        const bob=reduced?0:Math.sin(15*(s.clock-g.at)+side)*1.6;
        c.save();c.translate(x,y);c.scale(1,1/projection);
        c.fillStyle='#122b2260';c.beginPath();c.ellipse(0,5,13,5,0,0,Math.PI*2);c.fill();
        if(g===s.field.rare?.guard||g===s.field.rider){
          c.scale(x<s.home.x?-1:1,1);
          for(const k of [-1,1])box(c,k*9,2+k*bob,5,12,'#533a28');
          c.translate(0,bob);
          box(c,0,-8,30,15,'#bb6d34');box(c,14,-16,9,17,'#95512e');
          box(c,18,-22,14,10,'#e1aa59');box(c,1,-20,17,14,'#a02c20');
          box(c,1,-32,16,13,'#ffe19a');box(c,3,-31,12,4,'#423846');
          pennant(c,-7,-13,22,'#ae3223','rank',true);c.restore();continue;
        }
        for(const k of [-1,1])box(c,k*4,2+k*bob,5,8,'#664428');
        c.translate(0,bob);
        box(c,0,-8,16,17,'#2571a0');box(c,0,-20,16,13,'#a7c7c7');
        box(c,0,-19,13,4,'#303b44');box(c,0,-27,5,7,'#5aeaff');
        pennant(c,4,-5,18,'#2561ad','rank',true);c.restore();
      }
    }
    if(a&&(reduced||s.clock-a.at>=.33)){
      const active=a.wall||s.field.legend?.wall||a.rounds||a.kind==='horn'&&s.clock-a.at<5;
      const [x,y]=sockets[a.kind];
      c.save();c.translate(s.home.x+x,s.home.y+y);c.scale(1,1/projection);
      if(!active){c.globalAlpha=.53;c.scale(.75,.75);}
      else if(!reduced&&s.clock-a.at<.64){
        const k=1+.42*Math.sin(Math.PI*(s.clock-a.at-.33)/.31);c.scale(k,k);
      }
      fitting(c,a.kind,!active?undefined:a.kind==='horn'?Math.ceil((5-s.clock+a.at)*.6):a.rounds);
      c.restore();
    }
    if(a?.wall||s.field.legend?.wall){
      const d=CitadelModel.route(s,a.lane).length-103;
      for(let i=-1;i<=1;i++){
        const pos=CitadelModel.position(s,a.lane,d,i*24);
        c.save();c.translate(pos.x,pos.y);c.scale(1,1/projection);
        box(c,0,-7,25,28,'#6e452d','#503426');
        for(const k of [-1,0,1])box(c,k*8,-8,6,27,'#b57a42','#563a2b');
        for(const k of [-16,1])box(c,0,k,26,5,'#91a9b6','#454341');
        if(!i)drawKingdomGlyph(c,'tower-details',0,-9,18,'#fff1a5');
        c.restore();
      }
    }
    if(a?.kind==='cannon'&&(a.rounds||a.next>s.clock)){
      singleCannon(c,s.loadout,s.home.x,s.home.y-48,.45,a.angle,reduced?0:Math.max(0,1-(s.clock-a.next+.85)*6));
    }
  }
  function experience(c,s){
    c.save();
    for(const p of s.field.sparks){
      const age=(s.clock-p.at)/.46;
      for(let i=0;i<p.count;i++){
        const u=Math.min(1,Math.max(0,(age-.09-i*.045)*1.32)),path=u*u;
        const x=p.x+(s.home.x-p.x)*path+Math.sin(u*Math.PI)*(i-1)*12;
        const y=p.y-12+(s.home.y-p.y)*path-(38+i*9)*Math.sin(u*Math.PI);
        const r=(p.gold?5:3.5)*(1+.25*Math.sin(u*Math.PI));
        c.globalAlpha=Math.min(1,(1-u)*7);
        c.strokeStyle=p.gold?'#ffb030':'#44efc7';c.lineWidth=r;
        c.beginPath();c.moveTo(x-(s.home.x-p.x)*.04*u,y-(s.home.y-p.y)*.04*u);c.lineTo(x,y);c.stroke();
        c.fillStyle=p.gold?'#fff49f':'#ceffed';c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
      }
    }
    c.restore();
  }
  function battle(c,s,rect,{reduced=false,view,planning=false,growthFlash=0,tier=0,jewels=0,earned=[],safe=rect,aims:currentAims}={}) {
    const v=view??viewport(rect),level=CitadelConfig.levels[s.level];
    projection=v.squash;c.save();c.beginPath();c.rect(rect.x,rect.y,rect.w,rect.h);c.clip();c.translate(v.x,v.y);c.scale(v.k,v.k*v.squash);
    const left=(rect.x-v.x)/v.k,top=(rect.y-v.y)/(v.k*v.squash),w=rect.w/v.k,h=rect.h/(v.k*v.squash);
    c.fillStyle=level.color;c.fillRect(left,top,w,h);
    if(assets.ground?.width){if(!groundPatterns.has(c))groundPatterns.set(c,c.createPattern(assets.ground,'repeat'));c.fillStyle=groundPatterns.get(c)??'#3b5934';c.fillRect(left,top,w,h);}
    c.globalAlpha=.17;c.fillStyle='#728450';c.fillRect(left,top,w,h);c.globalAlpha=1;
    if(assets.tree?.width)for(const t of scenery(level,s.routeVersion??1)){c.fillStyle='#263b2d26';c.beginPath();c.ellipse(t.x+4,t.y+1,t.size*.4,8,0,0,Math.PI*2);c.fill();sprite(c,'tree',t.x,t.y-t.h/(2*projection),t.size,t.h);}
    const covering=new Set(planning?[]:s.heads.filter(h=>h.lane&&CitadelModel.targets(s,h.lane).length).map(h=>h.lane));
    const coverageByLane=new Map((planning?[]:CitadelModel.commandCoverage(s)).map(t=>[t.lane,t])),threatByLane=new Map((planning?[]:CitadelModel.threats(s)).map(t=>[t.lane,t]));
    for(const lane of s.lanes) {
      const r=CitadelModel.route(s,lane);
      road(c,r);
      if(s.routeVersion>=5){
        const approaching=planning?level.waves[Math.min(2,s.wave)].lanes.includes(lane):s.queue.some(q=>q.lane===lane)||s.enemies.some(e=>!e.dead&&e.lane===lane)||s.machines.some(m=>!m.dead&&m.lane===lane);
        entryFlag(c,r,approaching);
      }
      else{
      const sign=CitadelConfig.sampleRoute(r,CitadelConfig.entryDistance(r,240)),x=sign.x,y=sign.y;
      c.strokeStyle='#50442f';c.lineWidth=3;c.beginPath();c.moveTo(x,y+8);c.lineTo(x,y+18);c.stroke();
      box(c,x,y-3,48,22,'#493c29',covering.has(lane)?materials.gold:'#98815a');label(c,CitadelConfig.directions[lane].name,x,y-3,12,covering.has(lane)?KINGDOM_UI.gold:KINGDOM_UI.cream);
      }
      const coverage=coverageByLane.get(lane);
      if(coverage){const at=CitadelConfig.sampleRoute(r,CitadelConfig.entryDistance(r,195));label(c,coverage.focused?'集火':`留守${coverage.heads}座`,at.x,at.y-22,13,coverage.focused?KINGDOM_UI.gold:coverage.heads?KINGDOM_UI.cream:KINGDOM_UI.danger);}
      const threat=threatByLane.get(lane);
      if(threat?.distance<150){const at=CitadelConfig.sampleRoute(r,r.length-120),px=at.x,py=at.y;label(c,threat.distance<100?'城门告急':'敌军逼近',px,py-35,16,threat.distance<100?'#ffe1a3':'#f9e7b5');}
    }
    c.fillStyle=planning?'#efdba507':'#efdba503';c.strokeStyle=planning?'#e8dab96b':'#e0d6ad3d';c.lineWidth=1.4;c.setLineDash([5,10]);
    c.beginPath();c.arc(s.home.x,s.home.y,CitadelConfig.attackRange,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);
    if(!view)label(c,'固定射程',s.home.x+CitadelConfig.attackRange*.6,s.home.y-CitadelConfig.attackRange*.65,14,'#f9edcb');
    // Depth order matches feet/vehicle ground positions, keeping rear troops
    // from painting over the front row. Collision and travel stay unchanged.
    const aims=planning?[]:currentAims??CitadelModel.aiming(s),aimed=new Set(aims.flatMap(a=>[a.target.id,...(a.shield?[a.shield.id]:[])]));
    const bars=new Set(healthBars(s)),entities=[{home:true,y:s.home.y+20},...(planning?[]:[...s.machines,...s.enemies])].sort((a,b)=>a.y-b.y);
    const officers=planning||!CitadelModel.supportWave(s)?[]:s.enemies.filter(e=>e.support&&!e.dead);
    const active=officers.filter(e=>CitadelModel.activeSupport(s,e));
    if(!planning&&s.field?.escort)for(const m of s.machines){
      if(!m.repair||m.frozen>0)continue;
      const target=CitadelModel.repairTarget(s,m);if(!target)continue;
      c.save();c.strokeStyle='#aaff88';c.lineWidth=5;c.setLineDash([8,5]);
      c.beginPath();c.moveTo(m.x,m.y);c.lineTo(target.x,target.y);c.stroke();c.restore();
    }
    for(const e of entities) {
      if(e.home){home(c,s,1,planning,{growthFlash,reduced,tier,jewels,earned});continue;}
      if(e.parts){machine(c,e,s.home,aimed,s.field?.wanted);continue;}
      c.fillStyle='#233e3444';c.beginPath();c.ellipse(e.x,e.y+7,14,5,0,0,Math.PI*2);c.fill();
      for(const leader of active)if(CitadelModel.supportedBy(e,leader)){
        const drum=leader.support==='drum';
        c.strokeStyle=drum?'#ffb450':'#99e6ff';c.lineWidth=2.4;
        c.beginPath();c.ellipse(e.x,e.y+6,16,7,0,0,Math.PI*2);c.stroke();
        if(!drum){c.beginPath();c.arc(e.x,e.y-11,19,Math.PI,2*Math.PI);c.stroke();}
      }
      const frame=reduced?0:Math.floor(s.clock*8+Number(e.id.slice(1)))%4;
      const ew=e.heavy?54:44,eh=e.heavy?64:52,top=e.y+8-eh/projection;
      sprite(c,(e.heavy?'heavy':'light')+frame,e.x,e.y+8-eh/(2*projection),ew,eh);
      if(e.heavy&&e.armor>=18){
        c.save();c.translate(e.x,e.y-22/projection);c.scale(1,1/projection);
        const tier=e.armor>=30?3:e.armor>=24?2:1;c.fillStyle=tier===3?'#adb6aa':tier===2?'#89978d':'#7c8a78';c.strokeStyle='#34443d';c.lineWidth=1.2;
        for(const side of [-1,1]){c.beginPath();c.moveTo(side*8,-10);c.lineTo(side*16,-7);c.lineTo(side*15,-1);c.lineTo(side*8,-3);c.closePath();c.fill();c.stroke();}
        if(tier>=2){c.beginPath();c.moveTo(-6,-10);c.lineTo(6,-10);c.lineTo(5,-1);c.lineTo(0,3);c.lineTo(-5,-1);c.closePath();c.fill();c.stroke();}
        if(tier===3){c.strokeStyle='#dfc184';c.lineWidth=1.5;c.beginPath();c.moveTo(-4,-5);c.lineTo(0,-8);c.lineTo(4,-5);c.stroke();}
        c.restore();
      }
      if(e.type==='runner'){c.strokeStyle='#efd49b';c.lineWidth=2;c.beginPath();c.moveTo(e.x-24,e.y-16);c.lineTo(e.x-36,e.y-16);c.moveTo(e.x-22,e.y-10);c.lineTo(e.x-31,e.y-10);c.stroke();}
      if(bars.has(e.id)){c.fillStyle='#283b2c';c.fillRect(e.x-17,top-10,34,6);c.fillStyle=e.elite?materials.gold:'#d3dba5';c.fillRect(e.x-16,top-9,32*e.hp/e.maxHp,4);}
      if(e.elite&&bars.has(e.id)&&(s.field?.rankArmor||CitadelModel.covered(CitadelModel.screenCart(s),e))){
        drawKingdomGlyph(c,'tower-details',e.x-10,top-17,14,'#ffe181');
      }
      if(e.elite&&bars.has(e.id)){c.fillStyle=materials.gold;c.strokeStyle='#5a4b2c';c.lineWidth=1.5;c.beginPath();c.moveTo(e.x,top-20);c.lineTo(e.x+4,top-16);c.lineTo(e.x,top-12);c.lineTo(e.x-4,top-16);c.closePath();c.fill();c.stroke();}
      if(e.slow>0){c.strokeStyle='#a6e1dcb3';c.lineWidth=2;c.beginPath();c.ellipse(e.x,e.y+4,17,7,0,0,Math.PI*2);c.stroke();}
      if((e.frozen??0)>0){c.strokeStyle='#d2fbf1';c.lineWidth=2.5;c.beginPath();c.moveTo(e.x-12,e.y-29);c.lineTo(e.x+12,e.y+2);c.moveTo(e.x+12,e.y-29);c.lineTo(e.x-12,e.y+2);c.stroke();}
      if(e.mark>0){c.fillStyle=e.sigil?'#ff5035':'#e7b55c';c.strokeStyle='#553f2e';c.lineWidth=2;c.beginPath();c.arc(e.x+12,e.y-30,8,0,Math.PI*2);c.fill();c.stroke();c.strokeStyle='#ffe3a0';c.beginPath();c.moveTo(e.x+15,e.y-37);c.lineTo(e.x+19,e.y-43);c.stroke();}
    }
    if(!planning&&s.field?.courier){
      const e=s.enemies.find(e=>e.id===s.field.courier.id&&!e.dead);
      if(e){
        if(CitadelModel.courierCover(s,e)){
          const guard=s.enemies.find(t=>t.id===s.field.courier.escort);
          c.save();c.strokeStyle='#ffe792';c.lineWidth=3;
          c.beginPath();c.moveTo(guard.x,guard.y);c.lineTo(e.x,e.y);c.stroke();
          drawKingdomGlyph(c,'tower-details',guard.x,guard.y-20,17,'#ffdf6e');c.restore();
        }
        c.save();c.translate(e.x,e.y);c.strokeStyle='#ffde65';c.lineWidth=3;
        c.beginPath();c.ellipse(0,2,20,10,0,0,2*Math.PI);c.stroke();
        c.scale(1,1/projection);c.translate(24,0);c.rotate(Math.PI/4);
        box(c,0,0,16,16,'#ffc75a','#623c28');box(c,0,0,8,8,'#fff3a3','#ce882d');c.restore();
      }
    }
    if(!planning&&s.field&&s.wave===3&&CitadelConfig.squads[s.level]){
      for(const e of s.enemies)if(e.squad&&!e.dead)squadBadge(c,e);
      if(s.level===15)for(const m of s.machines)if(!m.dead&&CitadelModel.guardNear(s,m)){
        c.save();c.strokeStyle='#b5ecff';c.lineWidth=3;c.beginPath();c.ellipse(m.x,m.y,57,44,0,0,2*Math.PI);c.stroke();c.restore();
      }
    }
    if(s.field?.formation==='flanks'){
      for(const e of s.enemies)if(!e.dead&&CitadelModel.withinRange(s,e)&&CitadelModel.flankGuard(s,e)){
        drawKingdomGlyph(c,'rank',e.x,e.y-30,15,'#ffcb52');
      }
    }
    if(s.field?.formation==='convoy')for(const m of s.machines){
      if(m.dead)continue;
      if(CitadelModel.convoyArmor(s,m))drawKingdomGlyph(c,'shield',m.x,m.y-48,22,'#afd9ff');
      if(CitadelModel.convoyBoost(s,m)){
        c.save();c.translate(m.x,m.y);c.rotate(m.theta);
        c.strokeStyle='#ffb633';c.lineWidth=5;
        for(const x of [-62,-77]){
          c.beginPath();c.moveTo(x,-14);c.lineTo(x+10,0);c.lineTo(x,14);c.stroke();
        }
        c.restore();
      }
    }
    for(const e of officers)officer(c,e,s.clock,reduced,active.includes(e));
    if(s.phase==='recovery'&&s.lastReward>0){
      const progress=Math.max(0,Math.min(1,1-s.transition/1.4));c.save();
      for(let i=0;i<(reduced?1:6);i++){
        const a=i*Math.PI/3,p=reduced?1:Math.max(0,Math.min(1,progress*1.5-i*.08)),d=100*(1-p);
        const x=s.home.x+Math.cos(a)*d,y=s.home.y-12+Math.sin(a)*d*.6-Math.sin(p*Math.PI)*22;
        c.globalAlpha=reduced?.8:Math.min(1,p*4,Math.max(0,(1-p)*7));drawKingdomGlyph(c,'coin',x,y,13,KINGDOM_UI.gold);
      }c.restore();
    }
    if(planning&&growthFlash>0&&!reduced){
      const t=1-growthFlash;c.save();c.globalAlpha=Math.sin(Math.min(1,t*2)*Math.PI)*.45;c.strokeStyle=KINGDOM_UI.gold;c.lineWidth=3;c.beginPath();c.ellipse(s.home.x,s.home.y-6,69+t*23,40+t*17,0,0,Math.PI*2);c.stroke();
      for(let i=0;i<8;i++){const a=i*Math.PI/4,d=25+t*62;c.globalAlpha=(1-t)*.65;c.fillStyle=i%2?'#dfc07d':'#fff0bf';c.fillRect(s.home.x+Math.cos(a)*d-2,s.home.y-7+Math.sin(a)*d*.6-12*t,4,4);}
      c.restore();
    }
    if(!planning&&s.field)reinforcements(c,s,reduced,v,safe);
    const pair=s.wave>=2&&s.refit?.version===4&&CitadelConfig.pairing(s.loadout,s.refit.selected);
    if(pair&&!reduced&&!planning&&s.phase==='approach')evolutionFlare(c,s,pair,1.7-s.transition);
    for(const b of planning?[]:s.bullets) {
      if(b.rocket){c.save();c.translate(b.x,b.y);c.scale(1,1/projection);rocket(c,0,0,Math.atan2(b.dy*projection,b.dx),.7,!reduced);c.restore();continue;}
      if(b.blueprint==='seeker'){
        c.save();c.translate(b.x,b.y);c.scale(1,1/projection);
        rocket(c,0,0,Math.atan2(b.dy*projection,b.dx),.74,!reduced);c.restore();continue;
      }
      if(b.kind==='royal'||b.kind==='side'){
        c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.dy,b.dx));
        c.fillStyle=b.kind==='side'?CitadelConfig.schools[b.side]?.color??'#95eab8':'#f9a734';c.beginPath();c.moveTo(-34,0);c.lineTo(0,-6);c.lineTo(11,0);c.lineTo(0,6);c.fill();
        c.fillStyle='#fffbd7';c.fillRect(-19,-2,25,4);c.restore();continue;
      }
      if(pair&&b.kind==='main'&&!reduced){
        c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.dy,b.dx));
        c.strokeStyle=pair.color;c.lineWidth=2;c.globalAlpha=.84;
        c.beginPath();
        for(const sign of [-1,1]){
          c.moveTo(-28,sign*7);
          c.lineTo(-17,sign*3);
          c.lineTo(-12,sign*6);
          c.lineTo(-2,sign*2);
        }
        c.stroke();c.restore();
      }
      if(b.shell){
        const lift=reduced?0:Math.sin(Math.min(1,b.travel/Math.max(1,b.flight))*Math.PI)*19;
        c.save();c.fillStyle='#233b2d55';c.beginPath();c.ellipse(b.x,b.y+4,6,3,0,0,Math.PI*2);c.fill();c.translate(b.x,b.y-lift);
        c.strokeStyle=pair?.color??refitColor(b.refit)??'#f2c079';c.lineWidth=3;c.beginPath();c.moveTo(-b.dx*15,-b.dy*15);c.lineTo(0,0);c.stroke();
        c.fillStyle='#38473c';c.strokeStyle='#efdc9e';c.lineWidth=2;c.beginPath();c.arc(0,0,6.5,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#e9d69e';c.beginPath();c.arc(-2,-2,2,0,Math.PI*2);c.fill();c.restore();continue;
      }
      const strength=CitadelConfig.appearance(s.loadout).bolt,small=b.kind==='fragment',size=small?1:1+strength*.35;
      c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.dy,b.dx));c.strokeStyle=pair?.color??refitColor(b.refit)??(b.phase==='back'?'#a9e8df':small?'#eebd76':'#e8d4a6');c.lineWidth=small?1.8:2.3+strength;
      c.beginPath();c.moveTo(-(small?12:15+strength*12),0);c.lineTo(3,0);c.stroke();c.fillStyle=b.phase==='back'?'#c4eee2':s.loadout.item==='breaker'?'#e1efea':'#f6e6bf';c.beginPath();c.moveTo(7*size,0);c.lineTo(0,-3.5*size);c.lineTo(size,0);c.lineTo(0,3.5*size);c.closePath();c.fill();c.restore();
    }
    if(!planning&&s.phase==='wave'&&s.field?.tideUntil>s.clock&&s.field.tideUntil-s.clock<=3){
      c.save();c.strokeStyle='#93e5ff';c.fillStyle='#74caff20';c.lineWidth=3;
      c.beginPath();c.arc(s.home.x,s.home.y,CitadelConfig.attackRange,0,2*Math.PI);c.fill();c.stroke();c.restore();
    }
    if(!planning&&!reduced&&s.phase==='wave'&&s.field?.sparks?.length)experience(c,s);
    const textCells=new Set();
    const topEdge=(safe.y+19-v.y)/(v.k*v.squash);
    const within=(n,min,max)=>Math.max(min,Math.min(max,n));
    for(const f of planning?[]:visibleEffects(s.effects,reduced)) {
      const cell=`${Math.round(f.x/140)},${Math.round(f.y/90)}`,canLabel=!textCells.has(cell);
      const t=1-f.remaining/f.life;c.globalAlpha=Math.max(0,1-t);
      if(f.kind==='screen-down'){
        c.save();c.strokeStyle='#ffe590';c.lineWidth=4*(1-t);
        c.beginPath();c.ellipse(f.x,f.y,18+110*t,10+50*t,0,0,Math.PI*2);c.stroke();c.restore();continue;
      }
      if(f.kind==='ranks-broken'){
        c.save();c.strokeStyle='#ffdf66';c.lineWidth=3;
        c.beginPath();c.arc(f.x,f.y,CitadelConfig.attackRange*(reduced?1:.35+.65*t),0,Math.PI*2);c.stroke();
        for(const e of s.enemies)if(e.elite&&CitadelModel.withinRange(s,e)){
          for(const side of [-1,1]){c.fillStyle='#fff1a2';c.fillRect(e.x+side*(reduced?9:9+16*t),e.y-24,4,7);}
        }
        c.restore();continue;
      }
      if(f.kind==='material-gain'||f.kind==='morale-gain'){
        const gold=f.kind==='material-gain',color=gold?'#ffcf4f':'#6de4ff';
        const p=reduced?1:t*t,x=f.x+(s.home.x-f.x)*p,y=f.y-16+(s.home.y-f.y)*p-(reduced?0:45*Math.sin(Math.PI*t));
        c.save();c.translate(x,y);c.scale(1,1/projection);
        c.globalAlpha=Math.min(1,(1-t)*4);
        c.fillStyle=color+'44';c.beginPath();c.arc(0,0,gold?11:8,0,2*Math.PI);c.fill();
        if(gold){
          drawKingdomGlyph(c,'coin',0,0,14,color);
          if(f.amount>=3)drawKingdomText(c,'+'+f.amount,0,-14,12,'#fff1ab');
        }else{c.rotate(Math.PI/4);box(c,0,0,8,8,color,'#205379');}
        c.restore();continue;
      }
      if(f.kind==='repair'){
        c.save();c.strokeStyle='#c0ff83';c.lineWidth=4;c.beginPath();c.moveTo(f.x,f.y);c.lineTo(f.tx,f.ty);c.stroke();
        const k=reduced?1:Math.min(1,t*3),x=f.x+(f.tx-f.x)*k,y=f.y+(f.ty-f.y)*k;
        c.fillStyle='#eaffc7';c.fillRect(x-10,y-3,20,6);c.fillRect(x-3,y-10,6,20);
        label(c,'车架 +'+f.amount,f.tx,Math.max(topEdge,f.ty-55-(reduced?0:26*t)),17,'#c5ff95');
        c.restore();textCells.add(cell);continue;
      }
      if(f.kind==='seized'||f.kind==='capture'){
        const id=f.kind==='capture'?f.id:s.field.seized.kind,[dx,dy]=sockets[id];
        const age=f.life-f.remaining,p=reduced?1:Math.min(1,age/.33);
        const x=f.x+(s.home.x+dx-f.x)*p,y=f.y+(s.home.y+dy-f.y)*p-58*Math.sin(Math.PI*p);
        if(p<1){
          c.save();c.strokeStyle='#ffe895';c.lineWidth=4;c.beginPath();
          for(let j=0;j<=8;j++){
            const q=Math.max(0,p-(8-j)*.05);
            c.lineTo(f.x+(s.home.x+dx-f.x)*q,f.y+(s.home.y+dy-f.y)*q-58*Math.sin(Math.PI*q));
          }
          c.stroke();c.restore();
        }
        c.save();c.translate(x,y);c.scale(1,1/projection);
        if(p<1){
          c.rotate((1-p)*-.6);
          fitting(c,id);
        }else if(age<.85&&!reduced){
          const r=16+Math.max(0,age-.33)*54;
          c.strokeStyle='#ffe484';c.lineWidth=3;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
          for(let i=0;i<8;i++){c.rotate(Math.PI/4);box(c,r+5,0,8,4,'#fff0a5','#d39639');}
        }
        c.restore();continue;
      }
      if(f.kind==='squad-down'){
        const pad=Math.min(safe.w/2,Math.max(80,f.title.length*9*v.k+8));
        const x=within(f.x,(safe.x+pad-v.x)/v.k,(safe.x+safe.w-pad-v.x)/v.k);
        label(c,f.title,x,Math.max(topEdge+24,f.y-58-(reduced?0:26*t)),17,f.role==='rider'?'#ffda74':'#ffe8c6');
        textCells.add(cell);continue;
      }
      if(f.kind==='boss-stage'){
        if(f.stage==='fall'&&f.boss==='crown')continue;
        const fall=f.stage==='fall',gold=fall?'#fff4ad':'#ffd17d',r=reduced?65:45+t*65;
        c.save();c.translate(f.x,f.y);c.strokeStyle=gold;c.lineWidth=fall?6:3;
        c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();
        if(!reduced)for(let i=0;i<12;i++){
          c.rotate(Math.PI/6);c.fillStyle=i%2?gold:'#ff9244';c.fillRect(r+6,-3,fall?18:9,6);
          if(fall){c.fillStyle=i%2?'#80432d':'#7a7970';c.fillRect(r*.78,-6,14,11);}
        }
        c.restore();
        const title={enter:CitadelConfig.chapterBosses[f.boss].name,camp:'黑冠堡垒驻扎',unlink:f.bond==='red'?'催射中断':'护甲中断',charge:f.boss==='crown'?'黑冠脱甲 · 冲锋盾展开':'冲锋盾展开',halt:'破盾 · 冲锋中止',half:'兵舱破裂 · 援军减少',cut:f.boss==='crown'?'增援停止 · 冲锋蓄势多1秒':'双舱破裂 · 增援停止',fall:'首领击破'}[f.stage];
        const x=within(f.x,(safe.x+82-v.x)/v.k,(safe.x+safe.w-82-v.x)/v.k);
        if(f.stage!=='enter'||!view){
          const y=f.boss==='crown'&&!fall?f.y+67:Math.max(topEdge+44,f.y-80-(reduced?0:t*20));
          label(c,title,x,y,fall?24:18,gold);
        }
        textCells.add(cell);continue;
      }
      if(f.kind==='support-down'){
        const drum=f.support==='drum',color=drum?'#ffdf89':'#bcefff';
        c.strokeStyle=color;c.lineWidth=3;
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3+t,d=reduced?20:12+t*37;
          c.beginPath();c.arc(f.x,f.y-15,d,a,a+.63);c.stroke();
        }
        const x=within(f.x,(safe.x+52-v.x)/v.k,(safe.x+safe.w-52-v.x)/v.k);
        label(c,drum?'战鼓停息':'护卫瓦解',x,Math.max(topEdge+20,f.y-65-t*12),17,color);
        textCells.add(cell);continue;
      }
      if(f.kind==='treasure'){
        treasure(c,{...f,y:Math.max(f.y,topEdge+45),ty:Math.max(f.ty,topEdge+24)},t,reduced);
        if(f.id==='relic'&&jewels>s.haul?.crown&&t>.5){
          const x=within(f.tx,(safe.x+78-v.x)/v.k,(safe.x+safe.w-78-v.x)/v.k);
          const y=Math.max(topEdge+12,f.ty-98);
          c.save();c.translate(x,y);c.scale(1,1/projection);c.globalAlpha=Math.min(1,f.remaining*5);
          jewel(c,-61,0,jewels-1,true);
          drawKingdomText(c,'解锁 · '+CitadelConfig.jewels[jewels-1].name,11,0,17,'#fff19b');c.restore();
        }
        continue;
      }
      if(f.kind==='encourage'){
        label(c,'王冠鼓舞',f.x,f.y-74-(reduced?0:24*t),16,'#ffda64');continue;
      }
      if(f.kind==='royal'){
        c.save();c.translate(f.x,f.y);c.scale(1,1/projection);
        const radius=reduced?68:52+52*t;
        c.strokeStyle='#ffda64';c.lineWidth=3;c.beginPath();c.ellipse(0,0,radius,radius*.46,0,0,Math.PI*2);c.stroke();
        if(f.source==='citadel'&&s.field?.seized?.wingStrike){
          label(c,'龙翼追击',0,-93,19,'#ffda82');
        }else if(f.source==='pursuit'){
          if(!s.effects.some(e=>e.kind==='field-upgrade'))label(c,CitadelConfig.pursuit(s.loadout.attack).title,0,-78,19,'#ffe07b');
        }else if(!['salvo','festival','citadel','debut','school','fury','meteor'].includes(f.source))drawKingdomText(c,f.source==='crown'?'皇家齐射':'余辉追击',0,-85,18,'#ffe07b');
        c.restore();continue;
      }
      if(f.kind==='pair-triggered'){
        if(!pair)continue;
        const x=within(f.x,(safe.x+70-v.x)/v.k,(safe.x+safe.w-70-v.x)/v.k);
        c.save();c.translate(x,Math.max(topEdge,f.y-90-(reduced?0:t*24)));c.scale(1,1/projection);
        c.globalAlpha=Math.min(1,3*f.remaining);
        drawKingdomText(c,pair.name+'！',0,0,21,pair.color);c.restore();
        textCells.add(cell);continue;
      }
      if(f.kind==='rare-gift'&&s.field?.rare){
        const knight=s.field.rare.kind==='knight',color=knight?'#ffdf79':'#ff9873';
        c.save();c.translate(f.x,f.y);c.scale(1,1/projection);
        c.globalAlpha=Math.min(1,f.remaining*3);
        if(!reduced)for(let i=-2;i<=2;i++){
          c.fillStyle=color;c.fillRect(i*16,-30-80*t,3,28*(1-t));
        }
        drawKingdomText(c,knight?'稀有 · 皇家骑士出击':'稀有 · 连锁印记 ×5',0,-93,17,color);
        c.restore();continue;
      }
      if(f.kind==='combo'){
        const cx=within(f.x,(safe.x+78-v.x)/v.k,(safe.x+safe.w-64-v.x)/v.k);
        c.save();c.translate(cx,Math.max(topEdge+(f.title?44:0),f.y-65-(reduced?0:t*26)));c.scale(1,1/projection);
        c.globalAlpha=Math.min(1,f.remaining*3);
        if(f.title){
          const festival=f.count===50;
          if(festival){
            box(c,0,2,160,37,'#8c301c','#ffd576');
            for(const x of [-65,65])coffer(c,x,0,'gold',.7);
          }
          if(!reduced)for(let i=0;i<7;i++){
            const y=-16-t*(20+i%3*11);
            c.fillStyle=i%2?'#ffec92':'#ff9648';c.fillRect((i-3)*14,y,3,7*(1-t));
          }
          drawKingdomText(c,f.title,0,festival?34:24,16,'#fff2b9');
        }
        if(f.count===30)pennant(c,-55,0,36,'#a93321','rally',true);
        drawKingdomText(c,f.count+' 连杀',0,0,17+f.count*.25,f.count===10?'#ffeb9e':'#ffbd46');
        c.restore();textCells.add(cell);continue;
      }
      if(f.kind==='arc'){
        const dx=f.tx-f.x,dy=f.ty-f.y;
        c.save();c.beginPath();c.moveTo(f.x,f.y);
        for(let i=1;i<=5;i++){
          const j=i===5||reduced?0:(i%2?.1:-.1);
          c.lineTo(f.x+dx*i/5-j*dy,f.y+dy*i/5+j*dx);
        }
        c.lineWidth=6;c.strokeStyle=f.storm?'#b168ea':'#408bcb';c.stroke();c.lineWidth=2;c.strokeStyle='#f3ffff';c.stroke();c.restore();continue;
      }
      if(f.kind==='ice-ring'||f.kind==='cargo-use'){
        const item=CitadelConfig.cargo[f.id],radius=f.radius??(f.id==='gem'?CitadelConfig.attackRange:96);
        c.save();c.strokeStyle=item?.color??'#bdffff';c.lineWidth=3;c.beginPath();
        c.arc(f.x,f.y,radius*(reduced?1:Math.min(1,.2+t*1.55)),0,2*Math.PI);c.stroke();
        if(item)label(c,item.name+' · '+item.brief,f.x,f.y-86,15,item.color);
        c.restore();continue;
      }
      if(f.kind==='machine-break'&&f.heavy&&!reduced)shatter(c,f,t);
      if(f.kind==='standard-guard'){
        c.strokeStyle='#d8ed85';c.lineWidth=4;c.beginPath();c.ellipse(f.x,f.y,76,57,0,0,Math.PI*2);c.stroke();
        label(c,(f.rank?'战阶护卫':f.brace?'修理铺':f.wall?'盾墙':f.crest?'舷盾':'坚城旗')+' · 抵挡'+f.blocked,f.x,f.y-79-(reduced?0:t*20),16,'#e5ffad');continue;
      }
      if(f.kind==='tier-moment'||f.kind==='flagship-fall'){
        const boss=f.kind==='flagship-fall',ice=f.metric==='freezes',color=ice?'#bcfaff':boss?'#ffd879':f.metric==='relays'?'#ffb55a':'#fff0bd';
        c.save();c.translate(f.x,f.y);c.scale(1,1/projection);
        c.globalAlpha=Math.min(1,f.remaining*3);c.strokeStyle=color;c.lineWidth=2.5;
        const radius=reduced?37:18+Math.min(1,t*2)*(boss?69:30);
        c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();
        if(!reduced)for(let i=0;i<(boss?14:8);i++){
          const angle=i*2.4,d=radius*(.55+(i%4)*.19),lift=boss?35*Math.sin(t*Math.PI):0;
          c.save();c.translate(d*Math.cos(angle),d*.72*Math.sin(angle)-lift);
          c.rotate(angle+t*4);c.fillStyle=boss&&i%2?'#a34826':color;
          if(boss)c.fillRect(-7,-4,14,8);
          else{c.beginPath();c.moveTo(11,0);c.lineTo(-5,3);c.lineTo(-5,-3);c.closePath();c.fill();}
          c.restore();
        }
        if(boss&&!reduced)for(let i=0;i<3;i++){
          const p=t*2.4-i*.46;if(p<0||p>=1)continue;
          c.globalAlpha=1-p;c.fillStyle=i===1?'#fff4b5':'#f4a044';c.beginPath();c.arc((i-1)*23,i%2?-22:0,12+36*p,0,Math.PI*2);c.fill();
        }
        c.globalAlpha=Math.min(1,f.remaining*4);drawKingdomText(c,boss?(f.crown?'黑冠堡垒解体':'王旗攻城车解体'):f.title,0,boss?-64:-44,boss?20:16,color);
        c.restore();textCells.add(cell);continue;
      }
      if(f.kind==='gold-result'){
        const y=f.y-65-(reduced?0:t*40);
        if(f.prize)coffer(c,f.x,y-34,f.prize,1.16);
        label(c,f.prize?'截获 · '+CitadelConfig.cargo[f.prize].name:'未截获金箱',f.x,y,18,f.prize?KINGDOM_UI.gold:KINGDOM_UI.cream);
        textCells.add(cell);continue;
      }
      if(f.kind==='field-upgrade'||f.kind==='battle-rank'){
        c.save();c.translate(f.x,f.y);
        const rise=reduced?.65:Math.min(1,t*5),fade=Math.max(0,1-t*1.35);
        c.globalAlpha=fade;c.strokeStyle='#ffdd83';c.lineWidth=3;
        c.beginPath();c.ellipse(0,5,42+28*rise,20+8*rise,0,0,Math.PI*2);c.stroke();
        if(f.major){
          if(!reduced){
            c.fillStyle='#fff1a0';c.globalAlpha=.64*fade;
            c.beginPath();c.ellipse(0,-25,22*rise,92*rise,0,0,Math.PI*2);c.fill();
            c.globalAlpha=fade;
          }
          if(!reduced)for(let i=-3;i<=3;i++){
            const h=(1-Math.abs(i)*.17)*118*rise;
            c.fillStyle=i%2?'#ff9b32':'#ffec84';
            c.beginPath();c.moveTo(i*12-8,-12);c.lineTo(i*19,-h-10);c.lineTo(i*12+8,-12);c.fill();
          }
          c.strokeStyle='#fff6c1';c.lineWidth=2;
          c.beginPath();c.ellipse(0,5,52+40*rise,26+12*rise,0,0,Math.PI*2);c.stroke();
          for(const side of [-1,1])for(let i=0;i<4;i++){
            const x=side*(36+20*rise),y=6-8*i;
            c.fillStyle=i%2?'#ffbf38':'#fff0a4';
            c.beginPath();c.moveTo(x,y);
            c.lineTo(x+side*(19+i*7)*rise,y-(10+i*6)*rise);
            c.lineTo(x+side*4,y+7);c.closePath();c.fill();
          }
        }
        if(!reduced)for(let i=-2;i<=2;i++){
          const x=i*19,y=6-Math.abs(i)*5,h=((f.major?101:70)-Math.abs(i)*15)*rise;
          c.fillStyle=i%2?'#ffba60':'#ffdc87';c.beginPath();c.moveTo(x-13,y);
          c.quadraticCurveTo(x-14,y-h*.4,x+i*5,y-h);
          c.quadraticCurveTo(x+8,y-h*.32,x+13,y);c.closePath();c.fill();
          c.fillStyle='#fff1b4';c.beginPath();c.moveTo(x-6,y);c.lineTo(x+2,y-h*.68);c.lineTo(x+7,y);c.closePath();c.fill();
        }
        c.globalAlpha=Math.min(1,f.remaining*4);
        label(c,f.title,0,-75,23,KINGDOM_UI.gold);label(c,f.detail,0,-51,15,KINGDOM_UI.cream);c.restore();
        textCells.add(cell);continue;
      }
      if(f.kind==='horn-shock'){
        c.strokeStyle='#ffec8e';c.lineWidth=5;c.beginPath();c.arc(f.x,f.y,reduced?110:130*t,0,Math.PI*2);c.stroke();continue;
      }
      if(f.kind==='shield-splinters'||f.kind==='rush-braked'){
        const wood=f.kind==='shield-splinters',radius=wood?f.radius:43,spread=reduced?.7:.25+t*.65;
        c.save();c.translate(f.x,f.y);c.strokeStyle=wood?'#e9b974':'#c0f2e5';c.fillStyle=wood?'#f6d39a':'#e2fff7';c.lineWidth=2.5;
        c.beginPath();c.ellipse(0,4,radius*spread,radius*spread*.54,0,0,Math.PI*2);c.stroke();
        for(let i=0;i<(reduced?4:9);i++){
          const a=i*Math.PI*2/9,x=Math.cos(a)*radius*spread,y=Math.sin(a)*radius*spread*.56-12*Math.sin(t*Math.PI);
          c.beginPath();c.moveTo(x+Math.cos(a)*16,y+Math.sin(a)*8);c.lineTo(x-6,y+3);c.lineTo(x-3,y-5);c.closePath();c.fill();
        }
        if(canLabel){label(c,wood?(f.kills?`碎盾击败${f.kills}兵`:'碎盾弹头'):'寒霜断冲',0,-38,18);textCells.add(cell);}
        c.restore();continue;
      }
      if(f.kind==='supply'){
        const k=reduced?1:Math.min(1,t*2),x=f.x+(f.tx-f.x)*k,y=f.y+(f.ty-f.y)*k-24-(reduced?0:54*Math.sin(k*Math.PI));
        const color={gear:'#ffc355',banner:'#ff9364',ice:'#a6f1ff',repair:'#b5eb90'}[f.id];
        c.save();c.translate(x,y);c.scale(1,1/projection);c.globalAlpha=Math.min(1,f.remaining*4);
        box(c,0,0,29,25,'#594431',color);drawKingdomText(c,{gear:'速',banner:'旗',ice:'冰',repair:'修'}[f.id],0,0,16,color);
        c.restore();continue;
      }
      if(f.kind==='rocket-crate'){
        const p=reduced?1:1-Math.pow(1-t,2),x=f.x+(f.tx-f.x)*p,y=f.y+(f.ty-f.y)*p-(reduced?0:Math.sin(t*Math.PI)*35);
        c.save();c.translate(x,y);c.scale(1,1/projection);box(c,0,0,29,23,'#8a633b','#e0c17d');c.strokeStyle='#d6b373';c.lineWidth=2;c.strokeRect(-10,-8,20,16);rocket(c,0,0,-.6,.45);c.restore();label(c,'炼金火箭弹 · 装填×3',f.tx,f.ty-65,16,KINGDOM_UI.gold);continue;
      }
      if(f.kind==='rocket-launch'){
        c.save();c.translate(f.x,f.y);c.scale(1,1/projection);c.strokeStyle='#ffd899';c.lineWidth=3;c.beginPath();c.arc(0,0,reduced?18:12+t*18,0,Math.PI*2);c.stroke();c.restore();
        if(canLabel){label(c,`火箭追加 ${f.ordinal}/3`,s.home.x,s.home.y-90,15,KINGDOM_UI.gold);textCells.add(cell);}continue;
      }
      if(f.kind==='rocket-empty')continue;
      const color={frost:'#9dddda',freeze:'#d2fbf1',fracture:'#f3d196',relay:'#f6ba68',mark:'#efbf6b',explosion:'#ffd18a','cannon-blast':'#ffce83','rocket-blast':'#f6b56d',break:'#edca79','machine-break':'#f9d183','stone-shot':'#c9b386',leak:'#eb8a6b',bombard:'#ea9866',hit:'#f8e8b6',death:'#e1d494',guard:'#d6dfa6',summon:'#dbc894'}[f.kind];
      c.strokeStyle=color;c.fillStyle=color;c.lineWidth=3;
      const radius=['explosion','cannon-blast','rocket-blast'].includes(f.kind)?f.radius*(.2+t*.8):f.kind==='machine-break'?25+t*65:7+t*18;
      if(f.kind==='hit'){c.lineWidth=2;for(let i=0;i<3;i++){const a=i*Math.PI*2/3+f.x*.1;c.beginPath();c.moveTo(f.x+Math.cos(a)*3,f.y+Math.sin(a)*3);c.lineTo(f.x+Math.cos(a)*(6+t*9),f.y+Math.sin(a)*(6+t*9));c.stroke();}}
      else if(f.kind==='death'){c.globalAlpha=(1-t)*.25;c.fillStyle='#cbb486';c.beginPath();c.ellipse(f.x,f.y+3,8+t*12,4+t*5,0,0,Math.PI*2);c.fill();}
      else{c.beginPath();c.arc(f.x,f.y,radius,0,Math.PI*2);c.stroke();}
      if(f.kind==='explosion'){c.globalAlpha=(1-t)*.13;c.fillStyle='#dfac65';c.fill();c.globalAlpha=(1-t)*.6;c.fillStyle='#fff0bd';c.beginPath();c.arc(f.x,f.y,Math.max(0,18*(1-t)),0,Math.PI*2);c.fill();c.globalAlpha=(1-t)*.7;if(canLabel&&(f.kills??0)>=2){label(c,`一爆${f.kills}杀`,f.x,f.y-34-t*18,20);textCells.add(cell);}}
      if(['cannon-blast','rocket-blast'].includes(f.kind)){
        const missile=f.kind==='rocket-blast';c.globalAlpha=(1-t)*.22;c.fillStyle=missile?'#e89b56':'#d7aa69';c.fill();c.globalAlpha=(1-t)*.9;c.fillStyle='#fff0bf';c.beginPath();c.arc(f.x,f.y,Math.max(0,(missile?29:22)*(1-t)),0,Math.PI*2);c.fill();
        if(missile){c.strokeStyle='#ffd899';c.lineWidth=2;c.globalAlpha=(1-t)*.7;c.beginPath();c.arc(f.x,f.y,radius*.72,0,Math.PI*2);c.stroke();}
        if(!reduced)for(let i=0;i<7;i++){const a=i*Math.PI*2/7;c.fillStyle=i%2?'#e8c184':'#ffdf99';c.fillRect(f.x+Math.cos(a)*t*48,f.y+Math.sin(a)*t*48-12*Math.sin(t*Math.PI),4,4);}
        if(canLabel&&(f.kills??0)>=2){label(c,`${f.kind==='rocket-blast'?'火箭':'炮击'}${f.kills}杀`,f.x,f.y-35-t*15,20,KINGDOM_UI.gold);textCells.add(cell);}
      }
      if(f.kind==='stone-shot'&&Number.isFinite(f.tx)){c.beginPath();c.moveTo(f.x,f.y);c.quadraticCurveTo((f.x+f.tx)/2,(f.y+f.ty)/2-70,f.tx,f.ty);c.stroke();if(f.flight){const t=1-f.remaining/f.life,x=f.x+(f.tx-f.x)*t,y=f.y+(f.ty-f.y)*t-140*t*(1-t);c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();}}
      if(f.kind==='summon'&&canLabel){label(c,'援军出动',f.x,f.y-34-t*12,14);textCells.add(cell);}
      if(['fracture','relay','freeze'].includes(f.kind)&&canLabel){label(c,{fracture:'裂损 · 车架重创',relay:'殉爆接力',freeze:'寒霜冻结'}[f.kind],f.x,f.y-35-t*12,14,color);textCells.add(cell);}
      if(f.kind==='break'){if(canLabel&&!f.cabin){
        const pad=Math.min(safe.w/2,(f.order?94:76)*v.k+6);
        const x=s.field?within(f.x,(safe.x+pad-v.x)/v.k,(safe.x+safe.w-pad-v.x)/v.k):f.x;
        label(c,f.order?(f.stoppedRush?'集火破盾 · 冲锋中止':f.name==='号角'?'集火断援':f.name==='投石架'?'集火废炮':f.name==='木盾'?'集火破盾':'集火拆车'):f.name==='号角'?'断援 · 停止出兵':f.name==='木盾'?'破盾 · 箭路打通':f.name==='投石架'?'废炮 · 停止投石':`${f.name}击毁`,x,s.field?Math.max(topEdge,f.y-33-t*20):f.y-33-t*20,16);textCells.add(cell);}c.save();c.translate(f.x,f.y);c.rotate(t*2);for(let i=0;i<(reduced?2:5);i++){const a=i*Math.PI*.4;c.fillRect(Math.cos(a)*t*45,Math.sin(a)*t*45,9,5);}c.restore();}
      if(f.kind==='machine-break'&&canLabel){label(c,'攻城车解体',f.x,f.y-45-t*22,20);textCells.add(cell);}
      c.globalAlpha=1;
    }
    if(s.field)c.globalAlpha=1;
    if(!planning){
      const visible={left:(safe.x-v.x)/v.k,top:(safe.y-v.y)/(v.k*v.squash),right:(safe.x+safe.w-v.x)/v.k,bottom:(safe.y+safe.h-v.y)/(v.k*v.squash)};
      machineLabels(c,s,visible,aims);if(s.routeVersion>=6)marchingLabels(c,s,visible);
    }
    if(!planning)aimMarkers(c,aims);
    if(!view&&s.phase==='approach'){label(c,`第${s.wave}波 · ${level.waves[s.wave-1].title}`,520,540,24);label(c,level.waves[s.wave-1].brief,520,575,17);}
    if(!view&&s.phase==='recovery')label(c,'工匠回收战利品 · 城防成长保留',520,560,22);
    c.restore();projection=1;return v;
  }
  return {setAssets(value){assets=value;groundPatterns=new WeakMap();},battle,weapon,viewport,home,machine,pennant,keep,coffer,jewel,exhibit,trophy,visibleEffects,labelLayout,healthBars};
})();
