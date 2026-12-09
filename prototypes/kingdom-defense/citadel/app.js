'use strict';

const CitadelApp = (() => {
  function start({document,window,Image:ImageCtor,localStorage,requestAnimationFrame:requestFrame,
    assetPath=file=>`assets/${file}`,onControls=()=>{},now=()=>Date.now(),playtest=false}) {
    const canvas=document.getElementById('game'),ctx=canvas.getContext('2d'),store=CitadelProgress.create(localStorage,now,playtest?CitadelProgress.key+'-playtest':CitadelProgress.key);
    let diagnostics=playtest?CitadelPlaytest.create(localStorage,now):null;
    const measure=()=>window.performance?.now?.()??Date.now();
    let profile,game,screen='loading',ready=false,paused=false,error='',retry,assetAttempt=0;
    let width=0,height=0,insets={},controls=[],pointer,lastTime=null,framePending=false,generation=0,accumulator=0;
    let lastSave=0,lastShotSound=-1,soundOn=true,webAudio,confirmIndex=null,signature='',mapRect,notice='',adBusy=false,mapChapter=0;
    const level=()=>CitadelConfig.levels[game?.level??0];
    const active=()=>screen==='battle'&&!paused&&!error&&!document.hidden&&CitadelModel.live.includes(game?.phase);
    function adopt(p){profile=p;game=p.active;}
    function protect(fn){try{fn();error='';retry=null;return true;}catch(e){error=e.message;paused=true;retry=fn;return false;}}
    function save(){return protect(()=>adopt(store.save(game,!soundOn)));}
    function read(){return protect(()=>{adopt(store.load());soundOn=!profile.muted;if(!game)adopt(store.launch(0));screen=game.phase==='workshop'?'workshop':'battle';paused=CitadelModel.live.includes(game.phase);});}
    function launch(index){protect(()=>{adopt(store.launch(index));screen='workshop';paused=false;notice='';confirmIndex=null;lastTime=null;lastSave=0;lastShotSound=-1;accumulator=0;});}
    function sound(kind){
      if(!soundOn||document.hidden)return;
      if(window.kingdomAudio){window.kingdomAudio.sound(kind);return;}
      try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;webAudio??=new Audio();webAudio.resume?.();
        const [a,b,type,d]=KINGDOM_SOUND_PROFILES[kind]??KINGDOM_SOUND_PROFILES.hit,t=webAudio.currentTime,o=webAudio.createOscillator(),g=webAudio.createGain();
        o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+d);g.gain.setValueAtTime(.07,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(webAudio.destination);o.start();o.stop(t+d);
      }catch{/* Muted or unavailable sound never blocks a local battle. */}
    }
    function music(){window.kingdomAudio?.music(soundOn&&active());}
    function edit(fn){let result;const before=profile;protect(()=>{result=fn();if(result.ok)adopt(result.profile);});if(result?.ok){const upgrade=profile.heads>before.heads||profile.attack>before.attack||profile.speed>before.speed;diagnostics?.event(upgrade?'upgrade':'equip');sound('build');notice=profile.heads>before.heads?`弩头扩建至${profile.heads}座 · 可以分守更多道路`:profile.attack>before.attack?`箭力提升 ${CitadelConfig.power(before.attack)} → ${CitadelConfig.power(profile.attack)}`:profile.speed>before.speed?'装填加快 · 追击快兵更及时':`换装完成 · ${CitadelConfig.items[profile.item].name}`;}}
    function cycle(slot,catalog){const ids=Object.keys(catalog).filter(id=>profile.unlocks.includes(id));const id=ids[(ids.indexOf(profile[slot])+1)%ids.length];edit(()=>store.equip(game,slot,id));}
    function dispatch(id){
      if(adBusy)return;
      if(!ready&&id!=='assets-retry')return;window.kingdomAudio?.unlock();
      if(error&&!['save-retry','backup'].includes(id))return;
      diagnostics?.event('action');
      if(id==='assets-retry'){loadAssets();return;}
      if(id==='save-retry'){const fn=retry;if(fn)protect(fn);if(game&&screen==='loading')screen='workshop';}
      else if(id==='backup'){if(protect(()=>{store.recover();adopt(store.load());soundOn=!profile.muted;})){screen=game.phase==='workshop'?'workshop':'battle';paused=true;}}
      else if(id==='begin'&&screen==='workshop'){
        if(['won','lost'].includes(game.phase))launch(game.level);
        if(CitadelModel.begin(game,profile)){notice='';diagnostics?.event('begin');screen='battle';paused=false;lastTime=null;accumulator=0;save();sound('wave');}
      }
      else if(id==='upgrade:attack'&&screen==='workshop')edit(()=>store.upgrade(game,'attack'));
      else if(id==='upgrade:speed'&&screen==='workshop')edit(()=>store.upgrade(game,'speed'));
      else if(id==='upgrade:heads'&&screen==='workshop')edit(()=>store.upgrade(game,'heads'));
      else if(id.startsWith('weapon:')&&screen==='workshop')edit(()=>store.equip(game,'weapon',id.slice(7)));
      else if(id==='core'&&screen==='workshop')cycle('core',CitadelConfig.cores);
      else if(id==='item'&&screen==='workshop')cycle('item',CitadelConfig.items);
      else if(id==='arsenal'&&screen==='workshop'){screen='arsenal';}
      else if(id==='arsenal-back'&&screen==='arsenal'){screen='workshop';}
      else if(id==='bonus'&&game.phase==='won'&&!adBusy){watchBonus();}
      else if(id==='workshop'&&['won','lost'].includes(game.phase)){screen='workshop';paused=false;}
      else if(id==='next'&&game.phase==='won'&&game.level<CitadelConfig.levels.length-1)launch(game.level+1);
      else if(id==='levels'){if(save()){mapChapter=level().chapter;screen='levels';paused=true;}}
      else if(id.startsWith('chapter:')&&screen==='levels'){const chapter=Number(id.slice(8));if(Number.isInteger(chapter)&&chapter>=0&&chapter<CitadelConfig.chapters.length)mapChapter=chapter;}
      else if(id==='menu-back'){screen=game.phase==='workshop'?'workshop':'battle';}
      else if(id==='playtest-report'&&diagnostics){diagnostics.flush();screen='report';}
      else if(id==='report-back'){screen='levels';}
      else if(id==='trial-reset'&&playtest){screen='trial-reset';}
      else if(id==='trial-reset-cancel'){screen='report';}
      else if(id==='trial-reset-confirm'&&playtest){if(protect(()=>adopt(store.resetTrial()))){diagnostics=CitadelPlaytest.create(localStorage,now,true);diagnostics.event('ready');diagnostics.flush();screen='workshop';paused=false;notice='新试玩已准备，正式存档保留';lastTime=null;lastSave=0;lastShotSound=-1;accumulator=0;}}
      else if(id.startsWith('level:')&&screen==='levels'){
        const index=Number(id.slice(6));if(Number.isInteger(index)&&index>=0&&index<=profile.unlocked){
          if(CitadelModel.live.includes(game.phase)||game.phase==='workshop'&&game.wave>0){confirmIndex=index;screen='confirm';}else launch(index);
        }
      }
      else if(id==='confirm'){launch(confirmIndex);}
      else if(id==='cancel'){screen='levels';confirmIndex=null;}
      else if(id==='pause'&&CitadelModel.live.includes(game.phase)){paused=!paused;accumulator=0;lastTime=null;save();}
      else if(id==='resume'){paused=false;lastTime=null;accumulator=0;}
      else if(id==='sound'){soundOn=!soundOn;save();if(soundOn)sound('build');}
      else if(id.startsWith('lane:')&&screen==='battle'&&!paused){if(CitadelModel.selectLane(game,id.slice(5)))save();}
      else if(id==='focus'&&screen==='battle'&&!paused){CitadelModel.focus(game,{hull:'horn',horn:'cannon',cannon:'hull'}[game.focus]);save();}
      draw();schedule();
    }
    function step(dt){
      const phase=game.phase,shots=game.stats.shots,parts=game.stats.parts,explosions=game.stats.explosions;
      CitadelModel.advance(game,dt);
      diagnostics?.combat(dt);
      for(const name of Object.keys(game.milestones))diagnostics?.event(name);
      if(game.stats.shots>shots&&game.clock-lastShotSound>.1){lastShotSound=game.clock;sound('shoot-archer');}
      if(game.stats.parts>parts||game.stats.explosions>explosions)sound('hit');
      if(game.phase!==phase){save();diagnostics?.flush();if(game.phase==='workshop'){screen='workshop';paused=false;}if(['won','lost'].includes(game.phase)){sound(game.phase==='won'?'win':'lose');diagnostics?.event('result',{level:game.level+1,result:game.phase,lives:game.lives,loadout:game.loadout,milestones:game.milestones,losses:CitadelModel.debrief(game)});}}
      if(game.clock-lastSave>=5){lastSave=game.clock;save();}
    }
    function schedule(){music();if(framePending||!active())return;framePending=true;const token=generation;
      requestFrame(time=>{if(token!==generation)return;framePending=false;if(lastTime!==null)diagnostics?.sample('frame',time-lastTime);const dt=lastTime===null?0:Math.min(.08,Math.max(0,(time-lastTime)/1000));lastTime=time;accumulator+=dt;
        const started=diagnostics?measure():0;while(accumulator>=.02&&active()){step(.02);accumulator-=.02;}diagnostics?.sample('update',measure()-started);if(!active())accumulator=0;const drawing=diagnostics?measure():0;draw();diagnostics?.sample('draw',measure()-drawing);schedule();});
    }
    function rect(x,y,w,h,fill=KINGDOM_UI.paper,stroke=KINGDOM_UI.bronze,r=7){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
    function text(t,x,y,size=14,color=KINGDOM_UI.ink,align='left',bold=false){ctx.font=bold&&size>=20?`700 ${size}px "Songti SC",STSong,"PingFang SC",serif`:`${bold?700:500} ${size}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(String(t),x,y);}
    function fit(t,x,y,w,size=13,color='#6d573f',align='left'){ctx.font=`500 ${size}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;let s=String(t);while(s.length>1&&ctx.measureText(s).width>w)s=s.slice(0,-2)+'…';text(s,x,y,size,color,align);}
    function button(id,label,x,y,w,h=46,{primary=false,selected=false,disabled=false,detail}={}){
      drawKingdomBattlePanel(ctx,x,y,w,h,disabled,primary||selected);
      drawKingdomText(ctx,label,x+w/2,y+h*(detail?.36:.5),14,disabled?KINGDOM_UI.muted:selected?KINGDOM_UI.gold:KINGDOM_UI.cream,'center',w-8);
      if(detail)fit(detail,x+w/2,y+h*.73,w-8,11,KINGDOM_UI.muted,'center');
      controls.push({id,label,x,y,w,h,disabled,selected,detail});
    }
    function panel(w=760,h=360){const top=Math.max(insets.top,insets.capsule?.bottom?insets.capsule.bottom+5:0),pw=Math.min(w,width-insets.left-insets.right-26),ph=Math.min(h,height-top-insets.bottom-20);
      const x=insets.left+(width-insets.left-insets.right-pw)/2,y=top+(height-top-insets.bottom-ph)/2;
      ctx.fillStyle='#101b15c9';ctx.fillRect(0,0,width,height);drawKingdomDialog(ctx,{}, {x,y,w:pw,h:ph});return{x,y,w:pw,h:ph};}
    function header(){
      const x=insets.left+10,y=insets.top+4,right=Math.min(width-insets.right-10,insets.capsule?.left?insets.capsule.left-8:width);
      drawKingdomBattlePanel(ctx,x-4,y,width-insets.left-insets.right-12,45);
      fit(`${playtest?'试玩档 · ':''}第${game.level+1}关 · ${level().name}`,x+5,y+14,right-x-155,15,'#f8edc7');
      text(`第${game.wave}/3波 · 城防 ${game.lives}/${game.maxLives}`,x+5,y+32,11,'#cfdbb5');
      [['levels','关卡'],['sound',soundOn?'音效':'静音'],['pause','暂停']].forEach(([id,label],i)=>button(id,label,right-(3-i)*49,y,44,44,{disabled:id==='pause'&&!CitadelModel.live.includes(game.phase)}));
    }
    function footer(){
      const x=insets.left+10,right=width-insets.right-10,y=height-insets.bottom-81;
      drawKingdomBattlePanel(ctx,x-4,y-4,right-x+8,79);
      const item=CitadelConfig.items[game.loadout.item].name,core=CitadelConfig.cores[game.loadout.core].name;
      const roads=CitadelModel.threats(game).length,heads=game.heads.length,mode=!roads?'待敌':heads<roads?'轮转补防':heads>roads?'余弩齐射':'多路分守';
      fit(`${heads}座弩头 · ${mode} · ${CitadelConfig.weapons[game.loadout.weapon].name} · ${core} · ${item}`,x+2,y+9,right-x-4,12,KINGDOM_UI.cream);
      const ids=['auto',...game.lanes],gap=5,n=ids.length+1,w=(right-x-gap*(n-1))/n;
      ids.forEach((id,i)=>{
        const units=[...game.enemies,...game.machines.filter(m=>!m.dead)].filter(e=>id==='auto'||e.lane===id),cars=units.filter(e=>e.parts).length;
        const inRange=units.some(e=>e.parts?e.parts.some(p=>!p.dead&&CitadelModel.withinRange(game,p)):CitadelModel.withinRange(game,e));
        const assigned=id==='auto'?heads:game.heads.filter(h=>h.lane===id).length;
        const count=units.length-cars,detail=units.length?`${count}兵${cars?`·${cars}车`:''}${inRange?(assigned?`·${assigned}弩`:'·待轮转'):'·接近'}`:id==='auto'?'最近优先':'暂无敌军';
        button(`lane:${id}`,id==='auto'?'自动':CitadelConfig.directions[id].name,x+i*(w+gap),y+26,w,44,{selected:game.priority===id,detail});
      });
      const labels={hull:'拆车架',horn:'断援军',cannon:'废投石'};
      button('focus',labels[game.focus],x+(n-1)*(w+gap),y+26,w,44,{detail:'点按切换'});
    }
    function workshop(){
      const p=panel(800,332),compact=p.h<300,left=Math.max(124,p.w*.26),rx=p.x+left+18,rw=p.w-left-36,cw=(rw-10)/2;
      text('城防工坊',p.x+20,p.y+25,22,KINGDOM_UI.ink,'left',true);
      text(`工料 ${profile.materials}`,p.x+p.w-20,p.y+25,16,'#82662f','right',true);
      const next=level().waves[Math.min(2,game.wave)],msg=game.phase==='won'||game.phase==='lost'?`已获得城防成长保留 · ${level().name}`:`下一波 · ${next.title}：${next.brief}`;
      fit(msg,p.x+20,p.y+49,p.w-40,12);
      const vx=p.x+left*.53;
      CitadelArt.weapon(ctx,profile,vx+14,p.y+(compact?108:116),Math.min(.95,left/175)*(profile.heads>1?.72:1),-Math.PI);
      text(`${profile.heads}座${CitadelConfig.evolved(profile)?'进化弩头':'城防弩头'}`,vx,p.y+(compact?152:164),compact?12:14,KINGDOM_UI.ink,'center',true);
      text(`箭力 ${CitadelConfig.power(profile.attack)}`,vx,p.y+(compact?177:187),13,'#6d573f','center');
      text(`${(1/CitadelConfig.interval(profile.speed,profile.heads)).toFixed(2)} 轮/秒`,vx,p.y+(compact?197:208),13,'#6d573f','center');
      const uw=(rw-12)/3;
      for(const [i,kind]of ['attack','speed'].entries()){
        const rank=profile[kind],isAttack=kind==='attack',cost=CitadelConfig.cost(rank);
        button(`upgrade:${kind}`,isAttack?'提升攻击':'提升攻速',rx+i*(uw+6),p.y+(compact?55:59),uw,compact?44:50,{disabled:rank>=CitadelConfig.maxRank||profile.materials<cost,
          detail:rank>=CitadelConfig.maxRank?`Lv.${rank+1} · 已满级`:isAttack?`${CitadelConfig.power(rank)}→${CitadelConfig.power(rank+1)} · ${cost}工料`:`射速+${rank<6?'16':'5'}% · ${cost}工料`});
      }
      button('upgrade:heads','扩建弩头',rx+2*(uw+6),p.y+(compact?55:59),uw,compact?44:50,{disabled:profile.heads>=4||profile.materials<CitadelConfig.headCost(profile.heads),detail:profile.heads>=4?'4座 · 已满编':`${profile.heads}→${profile.heads+1}座 · ${CitadelConfig.headCost(profile.heads)}工料`});
      if(profile.unlocks.includes('pierce')) {
        for(const [i,id]of ['pierce','fan'].entries())button(`weapon:${id}`,CitadelConfig.weapons[id].name,rx+i*(cw+10),p.y+(compact?105:118),cw,44,{selected:profile.weapon===id});
      }else{
        button('weapon:base','守城单弩',rx,p.y+(compact?105:118),rw,44,{selected:true,detail:'首次缴获后解锁贯穿与散射'});
      }
      button('core','切换箭型',rx,p.y+(compact?155:172),cw,44,{disabled:!profile.unlocks.includes('return'),detail:{none:'普通箭',return:'回旋 · 往返命中',split:'裂箭 · 分出副箭'}[profile.core]});
      button('item','切换道具',rx+cw+10,p.y+(compact?155:172),cw,44,{disabled:!profile.unlocks.includes('frost'),detail:{none:'未装备',frost:'寒霜 · 减速40%',bomb:'殉爆 · 死亡波及',breaker:'铁矢 · 拆车破甲'}[profile.item]});
      if(p.h>=326)fit(notice||'攻击拆甲 · 攻速追快兵 · 扩建分守（弩头越多装填越久）',rx,p.y+249,rw,12);
      const by=p.y+p.h-(compact?50:56);
      button('levels','选择关卡',p.x+20,by,100,44);
      button('arsenal','军械与挑战',p.x+128,by,116,44);
      const label=game.phase==='won'||game.phase==='lost'?'重守本关':`迎击第${game.wave+1}波`;
      button('begin',label,p.x+p.w-192,by,172,44,{primary:true});
    }
    function results(){
      const p=panel(620,320),compact=p.h<290,won=game.phase==='won',outcome=CitadelModel.debrief(game),loss=outcome.totals;
      text(won?'守住了，城防继续成长！':'城堡失守，兵器成长保留',p.x+22,p.y+35,p.w<500?20:24,KINGDOM_UI.ink,'left',true);
      text(`${profile.heads}座弩头 · 攻击 Lv.${profile.attack+1} · 攻速 Lv.${profile.speed+1} · 工料 ${profile.materials}`,p.x+22,p.y+(compact?63:76),compact?12:14);
      text(`击败 ${game.stats.kills}名 · 拆车 ${game.stats.machines}台 · 死亡爆炸 ${game.stats.explosions}次`,p.x+22,p.y+(compact?86:109),compact?12:14);
      if(!notice||!compact)fit(`城防损失：漏兵 ${loss.infantry} · 撞城 ${loss.vehicle} · 投石 ${loss.stone}${outcome.legacy?` · 旧档历史 ${outcome.legacy}`:''}${outcome.worst?` · ${CitadelConfig.directions[outcome.worst.lane].name}最多`:''}`,p.x+22,p.y+(compact?109:140),p.w-44,compact?11:12);
      fit(outcome.advice,p.x+22,p.y+(compact?130:163),p.w-44,compact?11:12);
      const w=(p.w-54)/2,y=p.y+p.h-(compact?102:108);
      const hasNext=game.level<CitadelConfig.levels.length-1;
      button(won&&hasNext?'next':'workshop',won&&hasNext?`工坊 · 前往第${game.level+2}关`:'继续强化',p.x+20,y,w,48,{primary:true});
      button(won&&hasNext?'workshop':'levels',won&&hasNext?'查看永久城防':'选择关卡',p.x+34+w,y,w,48);
      if(!window.kingdomWatchRewardedVideo||profile.bonusClaims.includes(`${game.runId}:bonus`)||!won)text('已获得的攻击、攻速、箭型与道具会保留。',p.x+p.w/2,p.y+p.h-30,12,'#6d573f','center');
      if(window.kingdomWatchRewardedVideo&&!profile.bonusClaims.includes(`${game.runId}:bonus`)&&won)button('bonus',adBusy?'等待视频结果':'看视频 · 额外60工料',p.x+20,p.y+p.h-53,p.w-40,44,{disabled:adBusy});
      if(notice)fit(notice,p.x+22,p.y+(compact?109:185),p.w-44,12,'#92572f');
    }
    async function watchBonus(){
      if(!window.kingdomWatchRewardedVideo||!save())return;
      const runId=game.runId;adBusy=true;paused=true;notice='';draw();
      try{const result=await window.kingdomWatchRewardedVideo();
        if(result==='completed'&&game.runId===runId){protect(()=>{const reward=store.claimBonus(game,`${runId}:bonus`,true);if(reward.ok){adopt(reward.profile);notice='额外获得60工料，已保存';}});}
        else notice=result==='skipped'?'未看完，没有发放额外奖励':'视频暂不可用，可直接继续守城';
      }catch(e){notice=e.message??'视频暂不可用，可直接继续守城';}
      adBusy=false;draw();
    }
    function arsenal(){
      const p=panel(740,332),a=profile.arsenal,row=(p.h-118)/3;
      text('军械与挑战',p.x+20,p.y+25,21,KINGDOM_UI.ink,'left',true);
      fit('战利品35%概率缴获军械；完成挑战必得，不依赖随机。',p.x+20,p.y+50,p.w-40,12);
      CitadelConfig.challenges.forEach((c,i)=>{const y=p.y+72+i*row,done=a.claimed.includes(c.id),got=profile.unlocks.includes(c.item);
        rect(p.x+16,y,p.w-32,row-7,'#f4dfa9',KINGDOM_UI.bronze);
        text(`${c.name} · ${CitadelConfig.items[c.item].name}`,p.x+28,y+17,14,KINGDOM_UI.ink,'left',true);
        const actions={waves:'守住波次',shields:'拆毁木盾',kills:'击败敌军'};
        fit(`${actions[c.field]} ${Math.min(c.goal,a.totals[c.field])}/${c.goal} · ${done?'挑战已完成':got?'已缴获，也可完成挑战':'达成后自动获得'}`,p.x+28,y+36,p.w-56,12);
      });
      button('arsenal-back','返回工坊',p.x+p.w-128,p.y+p.h-50,108,44,{primary:true});
      fit(a.journal[0]??'尚未缴获军械，先守住第一波。',p.x+20,p.y+p.h-25,p.w-168,11);
    }
    function levels(){
      ctx.fillStyle='#1b2a20';ctx.fillRect(0,0,width,height);
      text('城防远征 · 第二模式',insets.left+20,insets.top+29,20,'#f7edc8','left',true);
      const right=Math.min(width-insets.right-20,insets.capsule?.left?insets.capsule.left-8:width);
      button('menu-back','返回',right-80,insets.top+7,80,44);
      const avail=width-insets.left-insets.right-36,cols=avail>=510?3:2,w=Math.min(235,(avail-(cols-1)*12)/cols),h=height<420?58:76;
      const x=insets.left+(width-insets.left-insets.right-cols*w-(cols-1)*12)/2,y=insets.top+112,tabW=(avail-12)/3;
      CitadelConfig.chapters.forEach((name,i)=>button(`chapter:${i}`,`${i+1} ${name}`,insets.left+18+i*(tabW+6),insets.top+57,tabW,44,{selected:i===mapChapter}));
      CitadelConfig.levels.slice(mapChapter*5,mapChapter*5+5).forEach((l,j)=>{const i=mapChapter*5+j;button(`level:${i}`,`${i+1} ${l.name}`,x+j%cols*(w+12),y+Math.floor(j/cols)*(h+12),w,h,{disabled:i>profile.unlocked,
        detail:profile.cleared.includes(i)?`已守住 · 城防${profile.bestLives[i]}/30`:i>profile.unlocked?'通关前关解锁':`${l.lanes.length}路 · ${l.kind==='rush'?'快兵突袭':l.kind==='armor'?'重甲车阵':l.kind==='horn'?'号角增援':l.kind==='siege'||l.kind==='finale'?'投石攻城':'分路来敌'}`});});
      if(diagnostics)button('playtest-report','试玩记录',x+(5%cols)*(w+12),y+Math.floor(5/cols)*(h+12),w,h,{detail:'本机计时与运行记录'});
    }
    function reportPanel(){
      const p=panel(660,310),r=diagnostics.report(),f=r.first,t=v=>v===undefined?'尚未发生':`${v.toFixed(1)}秒`;
      text('本机试玩记录',p.x+20,p.y+26,21,KINGDOM_UI.ink,'left',true);
      const lines=[`首次开火 ${t(f.firstShot)} · 首次消灭 ${t(f.firstKill)}`,`首次升级 ${t(f.upgrade)} · 首次拆车 ${t(f.firstVehicle)}`,`有效战斗 ${r.combatSeconds.toFixed(1)}秒 · 切后台 ${r.backgrounds}次`,
        `帧间隔 P95 ${r.performance.frame.p95??'—'}ms · 绘制 P95 ${r.performance.draw.p95??'—'}ms`,r.results.length?`本次完成 ${r.results.length}场 · 最近城防 ${r.results.at(-1).lives}/30`:'本次尚未完成关卡',r.storageError||'记录仅存本机；帧间隔包含工具或设备调度影响。'];
      lines.forEach((line,i)=>fit(line,p.x+20,p.y+62+i*(p.h<290?23:29),p.w-40,i===5?11:13));
      button('report-back','返回地图',p.x+p.w-132,p.y+p.h-52,112,44,{primary:true});
      button('trial-reset','重新从零试玩',p.x+20,p.y+p.h-52,144,44);
    }
    function resetTrialPanel(){const p=panel(490,218);text('重新从零试玩？',p.x+20,p.y+35,23,KINGDOM_UI.ink,'left',true);fit('当前试玩成长将重新开始，正式存档保留。',p.x+20,p.y+80,p.w-40,13);
      button('trial-reset-confirm','确认重开试玩',p.x+20,p.y+139,(p.w-52)/2,46,{primary:true});button('trial-reset-cancel','返回记录',p.x+32+(p.w-52)/2,p.y+139,(p.w-52)/2,46);}
    function pausePanel(){const p=panel(460,224);text('已暂停，城防进度已保存',p.x+20,p.y+35,21,KINGDOM_UI.ink,'left',true);
      button('resume','继续战斗',p.x+20,p.y+79,p.w-40,46,{primary:true});button('levels','返回地图',p.x+20,p.y+140,p.w-40,44);}
    function confirmPanel(){const p=panel(490,218);text('重新出征？',p.x+20,p.y+35,23,KINGDOM_UI.ink,'left',true);text('从第一波重新出战，永久城防与工料保留。',p.x+20,p.y+80,p.w<450?12:13);
      button('confirm','重新出征',p.x+20,p.y+139,(p.w-52)/2,46,{primary:true});button('cancel','返回',p.x+32+(p.w-52)/2,p.y+139,(p.w-52)/2,46);}
    function errorPanel(){const p=panel(520,226);text('城防进度暂时无法保存',p.x+20,p.y+33,21,KINGDOM_UI.ink,'left',true);fit(error,p.x+20,p.y+81,p.w-40,13,'#9a5d43');
      button('save-retry',game?'重试保存':'重新读取',p.x+20,p.y+145,(p.w-52)/2,46,{primary:true});button('backup','恢复上次备份',p.x+32+(p.w-52)/2,p.y+145,(p.w-52)/2,46);}
    function draw(){
      const r=canvas.getBoundingClientRect(),d=Math.min(3,window.devicePixelRatio||1);width=r.width;height=r.height;
      insets={left:0,right:0,top:0,bottom:0,...window.kingdomInsets?.()};
      if(canvas.width!==Math.round(width*d)||canvas.height!==Math.round(height*d)){canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);}
      ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,width,height);ctx.fillStyle='#3b5934';ctx.fillRect(0,0,width,height);controls=[];
      if(!ready){text(screen==='asset-error'?'资源准备失败':'正在准备城防…',width/2,height/2-20,18,'#fff0c9','center');if(screen==='asset-error')button('assets-retry','重新加载',width/2-76,height/2+16,152,46,{primary:true});}
      else if(screen==='levels')levels();
      else if(screen==='report')reportPanel();
      else if(screen==='trial-reset')resetTrialPanel();
      else if(game){
        mapRect={x:insets.left+4,y:insets.top+51,w:width-insets.left-insets.right-8,h:Math.max(80,height-insets.top-insets.bottom-141)};
        CitadelArt.battle(ctx,game,mapRect,{reduced:!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches});header();footer();
        if(!error){
          if(screen==='confirm'){controls=[];confirmPanel();}
          else if(screen==='workshop'){controls=[];workshop();}
          else if(screen==='arsenal'){controls=[];arsenal();}
          else if(['won','lost'].includes(game.phase)){controls=[];results();}
          else if(paused){controls=[];pausePanel();}
        }
      }
      if(error){controls=[];errorPanel();}
      let summary=error||(game?`第${game.level+1}关 ${level().name}，城防${game.lives}/30，${profile.heads}座弩头，攻击${profile.attack+1}级，攻速${profile.speed+1}级，${screen==='arsenal'?`军械与挑战，${CitadelConfig.challenges.map(c=>`${c.name} ${Math.min(c.goal,profile.arsenal.totals[c.field])}/${c.goal}`).join('，')}`:screen==='workshop'?`城防工坊，工料${profile.materials}，${CitadelConfig.weapons[profile.weapon].name}，${CitadelConfig.cores[profile.core].name}，${CitadelConfig.items[profile.item].name}`:game.phase==='won'?'守城成功':game.phase==='lost'?'城堡失守':paused?'已暂停':`第${game.wave}/3波`}`:'正在准备');
      if(screen==='report'&&diagnostics){const r=diagnostics.report(),first=k=>r.first[k]===undefined?'尚未发生':`${r.first[k].toFixed(1)}秒`;summary=`本机试玩记录，首次开火${first('firstShot')}，首次升级${first('upgrade')}，首次拆车${first('firstVehicle')}，战斗${r.combatSeconds.toFixed(1)}秒，帧间隔P95 ${r.performance.frame.p95??'无样本'}毫秒，绘制P95 ${r.performance.draw.p95??'无样本'}毫秒`;}
      if(playtest)summary='试玩档，'+summary;
      canvas.setAttribute?.('aria-label',summary);
      const next=JSON.stringify([controls,summary]);if(next!==signature){signature=next;onControls(controls.map(c=>({...c})),summary);}
      music();
    }
    function point(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
    canvas.addEventListener('pointerdown',e=>{const p=point(e);pointer={...p,id:e.pointerId,control:[...controls].reverse().find(c=>!c.disabled&&p.x>=c.x&&p.x<=c.x+c.w&&p.y>=c.y&&p.y<=c.y+c.h)?.id};canvas.setPointerCapture?.(e.pointerId);});
    canvas.addEventListener('pointerup',e=>{if(!pointer||pointer.id!==e.pointerId)return;const p=point(e),old=pointer;pointer=null;if(Math.hypot(p.x-old.x,p.y-old.y)>18)return;
      const c=controls.find(c=>c.id===old.control&&!c.disabled&&p.x>=c.x&&p.x<=c.x+c.w&&p.y>=c.y&&p.y<=c.y+c.h);if(c)dispatch(c.id);
      else if(!old.control&&active()&&mapRect){const v=CitadelArt.viewport(mapRect),x=(p.x-v.x)/v.k,y=(p.y-v.y)/(v.k*v.squash);
        if(x<0||x>1040||y<0||y>600)return;
        const lane=game.lanes.map(id=>{const r=CitadelConfig.route(game.home,id),dx=r.end.x-r.start.x,dy=r.end.y-r.start.y,t=Math.max(0,Math.min(1,((x-r.start.x)*dx+(y-r.start.y)*dy)/(dx*dx+dy*dy)));return{id,d:Math.hypot(x-r.start.x-t*dx,y-r.start.y-t*dy)};}).sort((a,b)=>a.d-b.d)[0];
        if(lane&&lane.d<60)dispatch('lane:'+lane.id);
      }
    });
    canvas.addEventListener('pointercancel',()=>{pointer=null;});window.addEventListener('resize',()=>{pointer=null;draw();});
    document.addEventListener('visibilitychange',()=>{generation++;framePending=false;lastTime=null;accumulator=0;pointer=null;
      diagnostics?.event(document.hidden?'hide':'show');
      if(document.hidden){if(CitadelModel.live.includes(game?.phase))paused=true;if(ready&&game&&!error)save();window.kingdomAudio?.close();webAudio?.suspend?.();}
      else{draw();schedule();}});
    async function loadAssets(){const attempt=++assetAttempt;ready=false;screen='loading';draw();try{
      const loaded=await Promise.all(Object.entries(CitadelConfig.assets).map(([name,file])=>new Promise((resolve,reject)=>{const image=new ImageCtor();image.onload=()=>resolve([name,image]);image.onerror=reject;image.src=assetPath(file);})));if(attempt!==assetAttempt)return;
      CitadelArt.setAssets(Object.fromEntries(loaded));ready=true;read();diagnostics?.event('ready');draw();schedule();
    }catch{if(attempt===assetAttempt){screen='asset-error';draw();}}}
    loadAssets();return{dispatch,draw};
  }
  return {start};
})();
