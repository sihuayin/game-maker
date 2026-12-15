'use strict';

const CitadelApp = (() => {
  function start({document,window,Image:ImageCtor,localStorage,requestAnimationFrame:requestFrame,
    assetPath=file=>`assets/${file}`,onControls=()=>{},now=()=>Date.now(),playtest=false,siegeGrowth=false,previewKeep=false}) {
    const canvas=document.getElementById('game'),ctx=canvas.getContext('2d'),store=CitadelProgress.create(localStorage,now,CitadelProgress.key+(siegeGrowth?'-siege-growth':playtest?'-playtest':''));
    let diagnostics=playtest?CitadelPlaytest.create(localStorage,now):null;
    const measure=()=>window.performance?.now?.()??Date.now();
    let profile,game,screen='loading',ready=false,paused=false,error='',retry,assetAttempt=0;
    let width=0,height=0,insets={},controls=[],pointer,lastTime=null,framePending=false,generation=0,accumulator=0;
    let lastSave=0,lastShotSound=-1,lastImpactSound=-1,soundOn=true,webAudio,confirmIndex=null,signature='',mapRect,notice='',adBusy=false,mapChapter=0;
    let galleryReturn='flags',galleryTab=0,exhibitIndex=0;
    let compareIndex=0;
    let vaultReturn='growth',charmId='gear';
    let flagsReturn='workshop',bagReturn='workshop';
    let camera,ui,view,shopOpen=false,shopDetails=false,routesOpen=false,speed=1,celebration=0,goalPage=0,goalsReturn='levels',reportDetails=false,feedbackStep=0,feedbackAnswers={};const bonusOffers=new Set();
    const lessonsSeen=new Set();let lessonShown=null;
    const level=()=>CitadelConfig.levels[game?.level??0];
    const equippedPair=()=>game?.refit?.version===4?CitadelConfig.pairing(game.loadout,game.refit.selected):null;
    const blueprintPending=()=>game?.phase==='workshop'&&game.wave===2&&game.blueprint===null;
    const refitPending=()=>blueprintPending()||game?.phase==='workshop'&&game.wave===1&&game.refit&&!game.refit.selected;
    const openingChoice=()=>game?.phase==='workshop'&&game.level===1&&game.wave===0&&!profile.cleared.includes(1)&&['control','swarm'].every(id=>['weapon','core','item'].every(slot=>profile.unlocks.includes(CitadelConfig.loadouts[id][slot])));
    const active=()=>screen==='battle'&&!paused&&!error&&!document.hidden&&CitadelModel.live.includes(game?.phase);
    function adopt(p){const prior=game?.growth,routeVersion=game?.routeVersion;profile=p;game=p.active;if(camera&&game&&routeVersion!==game.routeVersion)camera=CitadelView.create(game.home,game.lanes,game.routeVersion??1);if(game?.growth&&JSON.stringify(prior)!==JSON.stringify(game.growth)){celebration=3;diagnostics?.event('upgrade');}}
    function protect(fn){try{fn();error='';retry=null;return true;}catch(e){error=e.message;paused=true;retry=fn;return false;}}
    function save(){return protect(()=>{const before=profile;adopt(store.save(game,!soundOn,[...lessonsSeen]));if(before&&(profile.attack>before.attack||profile.speed>before.speed||profile.heads>before.heads)){diagnostics?.event('upgrade');notice=`城防自动成长 · 箭力${CitadelConfig.power(profile.attack)} · ${profile.heads}座弩头`;if(game.phase!=='recovery'&&(!game.field||!CitadelModel.live.includes(game.phase)))sound(CitadelConfig.growthReward(game.growth,profile)?.sound??'build');}});}
    function firstLesson(){
      if(error||paused||document.hidden||!['workshop','battle'].includes(screen)||shopOpen||routesOpen||!['workshop','wave'].includes(game.phase))return null;
      if(lessonShown&&lessonShown.runId===game.runId&&lessonShown.phase===game.phase&&game.clock-lessonShown.at<4)return lessonShown;
      lessonShown=null;const next=CitadelProgress.lesson(game,profile,[...lessonsSeen]);if(!next)return null;
      return {...next,at:game.clock,runId:game.runId,phase:game.phase};
    }
    function read(){return protect(()=>{adopt(store.load());soundOn=!profile.muted;if(!game)adopt(store.launch(0));else if(['workshop','won','lost'].includes(game.phase))adopt(store.save(game));camera=CitadelView.create(game.home,game.lanes,game.routeVersion??1);screen=refitPending()?'refit':game.phase==='workshop'?'workshop':'battle';paused=CitadelModel.live.includes(game.phase);});}
    function launch(index,sameEncounter=false){return protect(()=>{adopt(sameEncounter?(game.phase==='won'?store.rematch(game):store.retry(game)):store.launch(index));camera=CitadelView.create(game.home,game.lanes,game.routeVersion??1);screen='workshop';shopOpen=false;routesOpen=false;paused=false;notice=sameEncounter?'原编队重守 · 成长与余弹保留':'';confirmIndex=null;lastTime=null;lastSave=0;lastShotSound=-1;lastImpactSound=-1;accumulator=0;});}
    let trialKit;
    function switchTrial(mode,advance=false){
      protect(()=>{
        const kit=game.trial?.kit??trialKit;
        adopt(mode?store.trial(mode,advance,kit):store.leaveTrial());
        trialKit=kit;
        camera=CitadelView.create(game.home,game.lanes,game.routeVersion??1);
        screen=mode?'battle':'trials';paused=!mode;routesOpen=false;notice='';celebration=0;
        lastTime=null;lastSave=0;lastShotSound=-1;lastImpactSound=-1;accumulator=0;
      });
    }
    function chooseLevel(index){
      if(!Number.isInteger(index)||index<0||index>profile.unlocked)return;
      if(CitadelModel.live.includes(game.phase)||game.phase==='workshop'&&game.wave>0){confirmIndex=index;screen='confirm';}else launch(index);
    }
    function sound(kind){
      if(!soundOn||document.hidden)return;
      if(window.kingdomAudio){window.kingdomAudio.sound(kind);return;}
      try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;webAudio??=new Audio();webAudio.resume?.();
        const [a,b,type,d]=KINGDOM_SOUND_PROFILES[kind]??KINGDOM_SOUND_PROFILES.hit,t=webAudio.currentTime,o=webAudio.createOscillator(),g=webAudio.createGain();
        o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+d);g.gain.setValueAtTime(.07,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(webAudio.destination);o.start();o.stop(t+d);
      }catch{/* Muted or unavailable sound never blocks a local battle. */}
    }
    function music(){window.kingdomAudio?.music(soundOn&&active());}
    function edit(fn){let result;const before=profile;protect(()=>{result=fn();if(result.ok)adopt(result.profile);});if(result?.ok){const upgrade=profile.heads>before.heads||profile.attack>before.attack||profile.speed>before.speed;diagnostics?.event(upgrade?'upgrade':'equip');sound('build');notice=profile.heads>before.heads?`弩头扩建至${profile.heads}座 · 可以分守更多道路`:profile.attack>before.attack?`箭力提升 ${CitadelConfig.power(before.attack)} → ${CitadelConfig.power(profile.attack)}`:profile.speed>before.speed?'装填加快 · 追击快兵更及时':`换装完成 · ${CitadelConfig.itemName(profile)}`;}}
    function cycle(slot,catalog){const ids=Object.keys(catalog).filter(id=>profile.unlocks.includes(id));const id=ids[(ids.indexOf(profile[slot])+1)%ids.length];edit(()=>store.equip(game,slot,id));}
    function dispatch(id){
      if(adBusy)return;
      if(!ready&&id!=='assets-retry')return;window.kingdomAudio?.unlock();
      if(error&&!['save-retry','backup'].includes(id))return;
      diagnostics?.event('action');
      if(id==='assets-retry'){loadAssets();return;}
      if(id==='save-retry'){const fn=retry;if(fn)protect(fn);if(game&&screen==='loading')screen='workshop';}
      else if(id==='backup'){if(protect(()=>{store.recover();adopt(store.load());if(!game)adopt(store.launch(0));else if(['workshop','won','lost'].includes(game.phase))adopt(store.save(game));camera=CitadelView.create(game.home,game.lanes,game.routeVersion??1);shopOpen=false;shopDetails=false;routesOpen=false;soundOn=!profile.muted;})){screen=refitPending()?'refit':game.phase==='workshop'?'workshop':'battle';paused=true;}}
      else if(id==='compare'&&screen==='refit'&&game.training?.evolution)compareIndex=(compareIndex+1)%3;
      else if(id==='bonus-refresh'&&screen==='refit')watchBonus('refresh');
      else if(id==='bonus-shards'&&screen==='battle'&&game.phase==='won'&&!adBusy)watchBonus('shards');
      else if(id==='bonus-polish'&&game.phase==='won'&&!canWatchBonus()&&!canWatchBonus('part'))watchBonus('polish');
      else if(id.startsWith('blueprint:')&&screen==='refit'&&blueprintPending()){
        const choice=id.slice(10);
        protect(()=>{
          const result=store.chooseBlueprint(game,choice);
          if(!result.ok)return;
          compareIndex=0;adopt(result.profile);screen='workshop';sound('build');
          notice=choice==='stock'?'保持原装':'末波进化 · '+CitadelConfig.blueprints[choice].name;
        });
      }
      else if(id==='refit-back'&&screen==='refit'){screen='workshop';}
      else if(id.startsWith('refit:')&&screen==='refit'){
        const choice=id.slice(6);
        protect(()=>{const result=store.chooseRefit(game,choice);adopt(result.profile);if(result.ok){compareIndex=0;notice=choice==='stock'?'保持原装 · 本关不改装':`${CitadelConfig.refitSpec(choice,game.refit?.version).name}已装配 · 本关后两波生效`;screen='workshop';sound('build');}});
      }
      else if(id==='begin'&&(screen==='workshop'||screen==='refit'&&blueprintPending())){
        // Only the explicit original-loadout button on the card panel skips selection.
        if(screen==='workshop'&&refitPending()){screen='refit';draw();return;}
        diagnostics?.count('start');if(game.phase==='lost')diagnostics?.count('retry');
        if(['won','lost'].includes(game.phase)&&!launch(game.level,true)){draw();return;}
        if(game.wave===0&&profile.cleared.includes(game.level))diagnostics?.count('replay-start');
        if(CitadelModel.begin(game,profile)){compareIndex=0;notice='';shopOpen=false;routesOpen=false;diagnostics?.event('begin');screen='battle';paused=false;lastTime=null;accumulator=0;save();sound(equippedPair()?'build':'wave');}
      }
      else if(id==='shop'&&screen==='workshop'){openShop();}
      else if(id==='equipment'&&screen==='workshop'){shopOpen=true;shopDetails=true;}
      else if(id==='field-equip'&&screen==='workshop'&&fieldLoot())edit(()=>store.equip(game,'item',fieldLoot()));
      else if(id==='loadouts'&&screen==='workshop'){screen='loadouts';}
      else if(id==='loadouts-back'&&screen==='loadouts'){screen='workshop';shopOpen=true;shopDetails=true;}
      else if(id==='formation'&&['workshop','loadouts'].includes(screen)){screen='formation';}
      else if(id==='formation-back'&&screen==='formation'){screen='workshop';shopOpen=true;shopDetails=true;}
      else if(id.startsWith('formation:')&&screen==='formation'){const choice=id.slice(10);edit(()=>store.formation(game,choice));notice=`${CitadelConfig.formations[choice]?.name??'阵容'}已就位 · 免费切换，成长保留`;}
      else if(id==='growth'&&screen==='workshop'){screen='growth';}
      else if(id==='vault'&&profile.fieldRecords&&!game.trial&&(screen==='growth'||screen==='battle'&&game.phase==='won')){
        vaultReturn=screen;screen='vault';notice='';
        charmId=game.vaultReward?.id??profile.arsenal.vault?.slots[0]??'gear';
      }
      else if(screen==='vault'&&id==='vault-back')screen=vaultReturn;
      else if(screen==='vault'&&id.startsWith('charm:')&&Object.hasOwn(CitadelConfig.charms,id.slice(6)))charmId=id.slice(6);
      else if(screen==='vault'&&id.startsWith('vault-')){
        protect(()=>{
          const result=store.changeCharm(game,charmId,id.slice(6));
          if(result.ok){adopt(result.profile);sound(id==='vault-forge'?'win':'build');}
        });
      }
      else if(id==='ambitions'&&screen==='growth'&&profile.fieldRecords)screen='ambitions';
      else if(id==='honors'&&screen==='ambitions')screen='honors';
      else if(id==='honors-back'&&screen==='honors')screen='ambitions';
      else if(id==='ambitions-back'&&screen==='ambitions')screen='growth';
      else if(id==='growth-back'&&screen==='growth'){screen='workshop';shopOpen=true;shopDetails=true;}
      else if(id.startsWith('loadout:')&&screen==='loadouts'){const before=profile;edit(()=>store.equipLoadout(game,id.slice(8)));if(profile!==before)diagnostics?.count('preset-switch');}
      else if(id.startsWith('opening:')&&screen==='workshop'&&!shopOpen&&openingChoice()&&['control','swarm'].includes(id.slice(8))){const before=profile;edit(()=>store.equipLoadout(game,id.slice(8)));if(profile!==before){diagnostics?.count('preset-switch');notice=`${CitadelConfig.loadouts[id.slice(8)].name}已装备 · 下一波试试效果`;}}
      else if(id==='shop-close'&&screen==='workshop'){shopOpen=false;shopDetails=false;}
      else if(id==='satchel'&&profile.fieldRecords&&(screen==='workshop'||screen==='battle'&&game.phase==='won')){
        bagReturn=screen;screen='satchel';
      }
      else if(id==='satchel-back'&&screen==='satchel')screen=bagReturn;
      else if((id==='swap-cargo'||id.startsWith('keep:'))&&screen==='satchel'){
        protect(()=>{const result=store.swapReserve(game,id.startsWith('keep:')?id.slice(5):undefined);if(result.ok){adopt(result.profile);sound('build');}});
      }
      else if(id==='cargo'&&active()&&!routesOpen&&CitadelModel.useCargo(game)){
        if(save())sound('shoot-mage');
      }
      else if(id==='rally'&&active()&&!routesOpen&&CitadelModel.rally(game)){
        if(save())sound(CitadelModel.raging(game)?'win':game.field?.promoted===game.clock?'build':'wave');
      }
      else if(id==='routes'){routesOpen=!routesOpen;}
      else if(id==='routes-close'){routesOpen=false;}
      else if(id==='zoom'){camera.manualWave=game.wave;camera.fit=!camera.fit;routesOpen=false;}
      else if(id==='speed'){speed=speed===1?2:1;lastTime=null;accumulator=0;}
      else if(id==='minimap'){CitadelView.center(camera,game.home,ui.frame,ui.safe);}
      else if(id.startsWith('weapon:')&&screen==='workshop')edit(()=>store.equip(game,'weapon',id.slice(7)));
      else if(id==='core'&&screen==='workshop')cycle('core',CitadelConfig.cores);
      else if(id==='item'&&screen==='workshop')cycle('item',CitadelConfig.items);
      else if(id==='flags'&&profile.fieldRecords&&['workshop','levels','campaign','battle','ambitions'].includes(screen)&&
        (screen!=='battle'||['won','lost'].includes(game.phase))){flagsReturn=screen;screen='flags';}
      else if(id==='gallery'&&profile.fieldRecords&&['flags','levels','campaign','battle','ambitions'].includes(screen)&&
        (screen!=='battle'||game.phase==='won')){
        galleryReturn=screen;galleryTab=0;
        const current=game?.masteryReward??game?.trophyReward??profile.arsenal.crest??profile.arsenal.trophies?.at(-1);
        exhibitIndex=Math.max(0,Object.keys(CitadelConfig.trophies).indexOf(current));
        screen='gallery';
      }
      else if(id==='crest'&&screen==='gallery'&&galleryTab===0){
        const e=CitadelProgress.gallery(profile)[0].entries[exhibitIndex];
        if(e.owned)protect(()=>{
          const result=store.equipCrest(game,e.equipped?null:e.id);
          if(result.ok){adopt(result.profile);sound('build');}
        });
      }
      else if(id==='forge'&&screen==='gallery')screen='forge';
      else if(id==='forge-back'&&screen==='forge')screen='gallery';
      else if(id==='gallery-back'&&screen==='gallery')screen=galleryReturn;
      else if(screen==='gallery'&&id.startsWith('shelf:')){
        const index=Number(id.slice(6));
        if(CitadelProgress.gallery(profile)[index]){galleryTab=index;exhibitIndex=0;}
      }
      else if(screen==='gallery'&&id.startsWith('exhibit:')){
        const index=Number(id.slice(8));
        if(CitadelProgress.gallery(profile)[galleryTab].entries[index])exhibitIndex=index;
      }
      else if(id==='flags-back'&&screen==='flags'){screen=flagsReturn;}
      else if(id.startsWith('flag:')&&screen==='flags')visitFlag(id.slice(5));
      else if(id==='arsenal'&&screen==='workshop'){screen='arsenal';}
      else if(id==='arsenal-back'&&screen==='arsenal'){screen='workshop';shopOpen=true;shopDetails=true;}
      else if(id==='goals'&&['levels','workshop'].includes(screen)){
        goalsReturn=screen;goalPage=Math.max(0,CitadelConfig.replayGoals.findIndex(g=>g.level===game.level));screen='goals';
      }
      else if(id==='campaign'&&(['levels','campaign'].includes(screen)||game.phase==='won')){screen='campaign';}
      else if(id==='trials'&&screen==='campaign'&&profile.fieldRecords&&CitadelProgress.campaign(profile).complete)screen='trials';
      else if(id==='trials-back'&&screen==='trials')screen='campaign';
      else if(id==='trial-kit'&&screen==='trials'){
        const kits=[undefined,...CitadelConfig.trialKits(profile)];
        trialKit=kits[(kits.indexOf(trialKit)+1)%kits.length];
      }
      else if(id.startsWith('trial:')&&screen==='trials')switchTrial(id.slice(6));
      else if(id==='trial-next'&&game.trial&&game.phase==='won')switchTrial(game.trial.mode,true);
      else if(id==='trial-restart'&&game.trial&&['won','lost'].includes(game.phase))switchTrial(game.trial.mode);
      else if(id==='trial-leave'&&game.trial)switchTrial();
      else if(id==='campaign-next'&&screen==='campaign'){
        const c=CitadelProgress.campaign(profile);if(c.next!==null)chooseLevel(c.next);else{goalsReturn='campaign';goalPage=Math.max(0,CitadelConfig.replayGoals.findIndex(g=>g.id===c.nextGoal));screen='goals';}
      }
      else if(id==='goals-back'&&screen==='goals'){screen=goalsReturn;}
      else if(id==='goal-prev'&&screen==='goals'){goalPage=(goalPage+CitadelConfig.replayGoals.length-1)%CitadelConfig.replayGoals.length;}
      else if(id==='goal-next'&&screen==='goals'){goalPage=(goalPage+1)%CitadelConfig.replayGoals.length;}
      else if(id==='goal-start'&&screen==='goals'){
        const goal=CitadelConfig.replayGoals[goalPage];
        if(profile.cleared.includes(goal.level)){
          if(CitadelModel.live.includes(game.phase)||game.phase==='workshop'&&game.wave>0){confirmIndex=goal.level;screen='confirm';}
          else launch(goal.level);
        }
      }
      else if(id==='continue-battle'&&screen==='battle'&&canResumeBattle())watchBonus('continue');
      else if((id==='bonus'||id==='bonus-part')&&game.phase==='won'&&!adBusy){watchBonus(id==='bonus-part'?'part':'materials');}
      else if(id==='reward-equip'&&game.phase==='won'){
        const reward=CitadelProgress.resultEquipment(game);if(reward)edit(()=>store.equip(game,'item',reward.item));
      }
      else if(id==='workshop'&&['won','lost'].includes(game.phase)){screen=game.phase==='lost'?'loadouts':'workshop';shopOpen=true;shopDetails=true;paused=false;}
      else if(id==='retry-loadout'&&screen==='loadouts'&&game.phase==='lost'){launch(game.level,true);}
      else if(id==='retry'&&game.phase==='lost'){launch(game.level,true);}
      else if(id==='next'&&game.phase==='won'&&game.level<CitadelConfig.levels.length-1)launch(game.level+1);
      else if(id==='levels'&&game.trial){if(save()){paused=true;routesOpen=false;}}
      else if(id==='levels'){if(save()){mapChapter=level().chapter;screen='levels';paused=true;}}
      else if(id.startsWith('chapter:')&&screen==='levels'){const chapter=Number(id.slice(8));if(Number.isInteger(chapter)&&chapter>=0&&chapter<CitadelConfig.chapters.length)mapChapter=chapter;}
      else if(id==='menu-back'){screen=refitPending()?'refit':game.phase==='workshop'?'workshop':'battle';}
      else if(id==='playtest-report'&&diagnostics){diagnostics.flush();screen='report';reportDetails=false;notice='';}
      else if(id==='report-back'){screen='levels';}
      else if(id==='report-detail'&&screen==='report'){reportDetails=!reportDetails;}
      else if(id==='feedback'&&screen==='report'){screen='feedback';feedbackStep=0;feedbackAnswers={};notice='';}
      else if(id==='feedback-back'&&screen==='feedback'){screen='report';}
      else if(id.startsWith('feedback:')&&screen==='feedback'){
        const q=CitadelPlaytest.questions[feedbackStep],answer=id.slice(9);
        if(q.options.some(([choice])=>choice===answer)){
          feedbackAnswers[q.id]=answer;
          if(feedbackStep<CitadelPlaytest.questions.length-1)feedbackStep++;
          else {const saved=diagnostics.feedback(game.level+1,game.runId,feedbackAnswers);screen='report';reportDetails=true;notice=saved?'试玩感受已存本机':'试玩感受暂存内存，存储恢复后可重试保存';}
        }
      }
      else if(id==='trial-reset'&&playtest){screen='trial-reset';}
      else if(id==='trial-reset-cancel'){screen='report';}
      else if(id==='trial-reset-confirm'&&playtest){if(protect(()=>adopt(store.resetTrial()))){lessonsSeen.clear();lessonShown=null;camera=CitadelView.create(game.home,game.lanes,game.routeVersion??1);shopOpen=false;routesOpen=false;diagnostics=CitadelPlaytest.create(localStorage,now,true);diagnostics.event('ready');if(game.growth)diagnostics.event('upgrade');diagnostics.flush();screen='workshop';paused=false;notice='新试玩已准备，正式存档保留';lastTime=null;lastSave=0;lastShotSound=-1;accumulator=0;}}
      else if(id.startsWith('level:')&&screen==='levels'){
        chooseLevel(Number(id.slice(6)));
      }
      else if(id==='confirm'){launch(confirmIndex);}
      else if(id==='cancel'){screen='levels';confirmIndex=null;}
      else if(id==='pause'&&CitadelModel.live.includes(game.phase)){paused=!paused;accumulator=0;lastTime=null;save();}
      else if(id==='resume'){paused=false;lastTime=null;accumulator=0;}
      else if(id==='sound'){soundOn=!soundOn;save();if(soundOn)sound('build');}
      else if(id==='repair-target'&&active()&&!routesOpen&&CitadelModel.selectRepair(game)){
        save();centerLane(game.priority);
      }
      else if(id.startsWith('lane:')&&screen==='battle'&&!paused){const lane=id.slice(5);if(CitadelModel.selectLane(game,lane)){save();routesOpen=false;centerLane(lane);}}
      else if(id.startsWith('target:')&&screen==='battle'&&routesOpen&&!paused&&CitadelModel.live.includes(game.phase)){
        const target=id.slice(7);if(!(game.command?.remaining>0)&&CitadelModel.focusOptions(game).includes(target)){const changed=JSON.parse(JSON.stringify(game));CitadelModel.focus(changed,target);CitadelModel.reserveSpoil(changed,target);if(protect(()=>adopt(store.save(changed,!soundOn,[...lessonsSeen]))))diagnostics?.count('focus-change');}
      }
      else if(id==='focus'&&screen==='battle'&&!paused&&!(game.command?.remaining>0)){if(CitadelModel.cycleFocus(game)){CitadelModel.reserveSpoil(game,game.focus);save();diagnostics?.count('focus-change');}}
      draw();schedule();
    }
    function step(dt){
      const phase=game.phase,shots=game.stats.shots,parts=game.stats.parts,explosions=game.stats.explosions,cannonShots=game.stats.cannonShots??0,cannonBursts=game.stats.cannonBursts??0,rocketShots=game.stats.rocketShots??0,rocketBursts=game.stats.rocketBursts??0,rocketBoxes=game.stats.rocketBoxes??0,rocketRng=game.rockets?.rng,supplies=game.stats.supplies??0,upgrades=game.stats.fieldUpgrades??0;
      const rank=game.training?.level;
      const lastPulse=game.field?.fury?.salvos,wasRaging=CitadelModel.raging(game);
      const wasOpen=game.field?.seized?.open,priorSeizure=game.field?.seized,gold=game.field?.gold?.state,crate=game.field?.crate,combo=game.field?.combo?.count??0;
      CitadelModel.advance(game,dt);
      const stage=game.effects.findLast(f=>f.kind==='boss-stage'&&f.remaining===f.life);
      if(stage)sound(stage.stage==='fall'?'win':stage.stage==='halt'||stage.stage==='cut'?'build':'wave');
      if(wasRaging&&!CitadelModel.raging(game))sound('build');
      if(game.field?.fury?.salvos>lastPulse)sound(['wave','shoot-mage','win'][lastPulse]);
      const pickup=game.field?.crate&&game.field.crate!==crate;
      const chain=game.field?.combo?.count??0;
      const seized=!priorSeizure&&game.field?.seized;
      if(!wasOpen&&game.field?.seized?.open)sound(game.field.seized.grade>=2?'win':'build');
      else if(seized)sound(game.field.seized.form!==undefined?'win':'build');
      else if(chain>=50&&combo<50)sound('win');
      else if(chain>=35&&combo<35||game.effects.some(f=>f.kind==='squad-down'&&f.remaining===f.life))sound('build');
      else if(chain>=20&&Math.floor(chain/10)>Math.floor(combo/10)&&combo<30)sound(chain>=30?'wave':'shoot-mage');
      diagnostics?.combat(dt);
      for(const name of Object.keys(game.milestones))diagnostics?.event(name);
      if(game.stats.shots>shots&&game.clock-lastShotSound>.1){lastShotSound=game.clock;sound((game.stats.rocketShots??0)>rocketShots||(game.stats.cannonShots??0)>cannonShots?'shoot-cannon':game.loadout.artillery?'shoot-archer':CitadelConfig.appearance(game.loadout).sound);}
      if((game.stats.explosions>explosions||game.stats.parts>parts||(game.stats.cannonBursts??0)>cannonBursts||(game.stats.rocketBursts??0)>rocketBursts)&&game.clock-lastImpactSound>.12){lastImpactSound=game.clock;sound(game.stats.explosions>explosions||(game.stats.rocketBursts??0)>rocketBursts||(game.stats.cannonBursts??0)>cannonBursts?'shoot-cannon':'hit');}
      const fieldUpgrade=(game.stats.fieldUpgrades??0)>upgrades;
      const secured=gold!==game.field?.gold?.state&&game.field?.gold?.state==='caught';
      if(game.training?.level>rank||secured||pickup||fieldUpgrade||(game.stats.supplies??0)>supplies){if(phase===game.phase)save();sound(game.training?.level===5&&rank<5||secured||fieldUpgrade&&game.effects.findLast(f=>f.kind==='field-upgrade')?.major||pickup&&(game.field.crate==='relic'||CitadelConfig.cargo[game.field.crate].grade)?'win':'build');}
      else if(game.rockets?.rng!==rocketRng||(game.stats.rocketShots??0)>rocketShots){save();if((game.stats.rocketBoxes??0)>rocketBoxes)sound('build');}
      else if((seized||!wasOpen&&game.field?.seized?.open||game.effects.some(f=>f.kind==='capture'&&f.remaining===f.life))&&phase===game.phase)save();
      if(game.phase!==phase){const fought={...game.loadout},saved=save();diagnostics?.flush();if(game.phase==='recovery'&&saved)sound('build');if(game.phase==='workshop'){screen=refitPending()?'refit':'workshop';shopOpen=false;routesOpen=false;paused=false;if(saved&&game.growth){celebration=3;sound(CitadelConfig.growthReward(game.growth,profile)?.sound??'build');}}if(['won','lost'].includes(game.phase)){if(saved&&keepReveal())celebration=3;routesOpen=false;sound(game.phase==='won'?'win':'lose');diagnostics?.event('result',{level:game.level+1,result:game.phase,lives:game.lives,loadout:fought,milestones:game.milestones,losses:CitadelModel.debrief(game),combat:{peakEnemies:game.stats.peakEnemies??0,maxBlastKills:game.stats.maxBlastKills??0,reinforcements:game.stats.reinforcements,hornBreaks:game.stats.hornBreaks,stoneHits:game.stats.castleHits}});}}
      if(game.clock-lastSave>=5){lastSave=game.clock;save();}
    }
    function schedule(){music();const animate=celebration>0&&(screen==='workshop'||screen==='battle'&&game?.phase==='won')&&!document.hidden&&!error;if(framePending||!active()&&!animate)return;framePending=true;const token=generation;
      requestFrame(time=>{if(token!==generation)return;framePending=false;if(lastTime!==null&&active())diagnostics?.sample('frame',time-lastTime);const dt=lastTime===null?0:Math.min(.08,Math.max(0,(time-lastTime)/1000));lastTime=time;if(active()){
          const slow=game.effects.some(f=>f.kind==='field-upgrade'&&f.major&&f.remaining>f.life-.08||f.kind==='seized'&&game.field?.seized?.form!==undefined&&f.remaining>1.13||f.kind==='boss-stage'&&f.stage==='fall'&&f.remaining>1.04||f.kind==='flagship-fall'&&f.remaining>1.07||f.kind==='machine-break'&&f.heavy&&f.remaining>1.13)&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
          accumulator+=dt*(CitadelModel.decision(game) ? .45 : speed*(slow?.48:1));
        }celebration=Math.max(0,celebration-dt);
        const started=diagnostics?measure():0;while(active()){const cost=.02/CitadelModel.marchRate(game);if(accumulator+1e-9<cost)break;accumulator=Math.max(0,accumulator-cost);step(.02);}diagnostics?.sample('update',measure()-started);if(!active())accumulator=0;const drawing=diagnostics?measure():0;draw();diagnostics?.sample('draw',measure()-drawing);schedule();});
    }
    function rect(x,y,w,h,fill=KINGDOM_UI.paper,stroke=KINGDOM_UI.bronze,r=7){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
    function text(t,x,y,size=14,color=KINGDOM_UI.ink,align='left',bold=false){ctx.font=bold&&size>=20?`700 ${size}px "Songti SC",STSong,"PingFang SC",serif`:`${bold?700:500} ${size}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(String(t),x,y);}
    function fit(t,x,y,w,size=13,color='#6d573f',align='left'){ctx.font=`500 ${size}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;let s=String(t);while(s.length>1&&ctx.measureText(s).width>w)s=s.slice(0,-2)+'…';text(s,x,y,size,color,align);}
    function button(id,label,x,y,w,h=46,{primary=false,selected=false,disabled=false,lit=false,detail,subdetail}={}){
      drawKingdomBattlePanel(ctx,x,y,w,h,disabled&&!lit,primary||selected||lit);
      drawKingdomText(ctx,label,x+w/2,y+h*(subdetail?.25:detail?.36:.5),14,lit?KINGDOM_UI.cream:disabled?KINGDOM_UI.muted:selected?KINGDOM_UI.gold:KINGDOM_UI.cream,'center',w-8);
      if(detail)fit(detail,x+w/2,y+h*(subdetail?.54:.73),w-8,11,lit?KINGDOM_UI.gold:KINGDOM_UI.muted,'center');
      if(subdetail)fit(subdetail,x+w/2,y+h*.82,w-8,10,KINGDOM_UI.cream,'center');
      controls.push({id,label,x,y,w,h,disabled,selected,detail:subdetail?[detail,subdetail].filter(Boolean).join('；'):detail});
    }
    function panel(w=760,h=360){const top=Math.max(insets.top,insets.capsule?.bottom?insets.capsule.bottom+5:0),pw=Math.min(w,width-insets.left-insets.right-26),ph=Math.min(h,height-top-insets.bottom-20);
      const x=insets.left+(width-insets.left-insets.right-pw)/2,y=top+(height-top-insets.bottom-ph)/2;
      ctx.fillStyle='#101b15c9';ctx.fillRect(0,0,width,height);drawKingdomDialog(ctx,{}, {x,y,w:pw,h:ph});return{x,y,w:pw,h:ph};}
    // Don't let the bottom action buttons cover the keep during its counterattack.
    function frameCounterattack(){
      const a=game.field?.seized;
      if(a?.form===undefined||game.clock-a.at>1||camera.countered||camera.manualWave===game.wave||
        camera.fit||routesOpen||screen!=='battle'||game.phase!=='wave')return;
      camera.countered=true;
      const p=CitadelView.project(view,game.home),r=ui.safe;
      const bottom=r.y+r.h-48;
      if(p.x>=r.x+74&&p.x<=r.x+r.w-74&&p.y<=bottom&&p.y>=r.y+80)return;
      const y=Math.min(bottom,r.y+r.h*.65);
      view=CitadelView.center(camera,{x:game.home.x,y:game.home.y+(r.y+r.h/2-y)/view.k},ui.frame,ui.safe);
    }
    // Frame the first contact once. Keep a player's pan, map or zoom choice.
    function frameEncounter(){
      if(screen!=='battle'||game.phase!=='wave'||game.wave!==3||!game.field||camera.fit||
        camera.manualWave===game.wave||camera.framed===game.wave||routesOpen||game.field.gold)return;
      const m=game.machines.find(m=>!m.dead&&(m.boss&&m.announced||
        m.repair&&m.parts.some(p=>!p.dead&&CitadelModel.withinRange(game,p))));
      if(!m)return;
      camera.framed=game.wave;
      // Put the two vertically stacked pods left of the right-hand buttons.
      const pods=m.boss==='fortress',fraction=pods ? .9 : .54;
      const other=m.bond&&game.machines.find(o=>o.bond&&o!==m&&!o.dead);
      const x=other?(other.x+m.x+game.home.x)/3:game.home.x+(m.x-game.home.x)*fraction;
      // Keep the northern approach beneath the boss bars on short screens.
      const y=other?Math.min(other.y,m.y)+20:m.boss==='crown'?m.y+6:m.y+(m.boss==='beast'?14:pods?-8:Math.max(0,game.home.y-m.y)*.65);
      // The road bounds include wheels but not the space under the HUD.
      const a=camera.arena;
      if(other||m.boss==='crown')a.top=Math.max(0,Math.min(a.top,y-ui.safe.h/(2*view.k)));
      a.bottom=Math.min(CitadelView.world.h,Math.max(a.bottom,y+ui.safe.h/(2*view.k)));
      a.h=a.bottom-a.top;
      view=CitadelView.center(camera,{x,y},ui.frame,ui.safe);
    }
    function centerLane(id){
      let p=game.home;
      if(id!=='auto'){
        const target=game.machines.find(m=>m.bond&&!m.dead&&m.lane===id)??game.machines.find(m=>m.id===game.field?.repairFocus&&!m.dead&&m.lane===id)??game.machines.find(m=>m.gold&&!m.dead&&m.lane===id&&game.field.gold.state==='marked')??[...game.enemies,...game.machines.filter(m=>!m.dead)].filter(e=>e.lane===id).sort((a,b)=>Math.hypot(a.x-game.home.x,a.y-game.home.y)-Math.hypot(b.x-game.home.x,b.y-game.home.y))[0];
        if(game.machines.some(m=>m.boss&&!m.bond&&m.lane===id&&!m.dead)&&camera.framed===game.wave&&!camera.fit&&camera.manualWave!==game.wave)return;
        if(target)p=target;else{const r=CitadelModel.route(game,id);p=CitadelConfig.sampleRoute(r,Math.max(0,r.length-220));}
      }
      CitadelView.center(camera,p,ui.frame,ui.safe);
    }
    function openShop(){shopOpen=true;shopDetails=false;routesOpen=false;CitadelView.center(camera,game.home,ui.frame,ui.safe);}
    function header(){
      const {hud}=ui,r=hud.status;
      drawKingdomBattlePanel(ctx,r.x,r.y,r.w,r.h);
      const cell=r.w/3;
      const inField=game.phase==='wave'?game.field:null;
      [['heart',game.lives],['coin',inField?inField.balance:profile.materials],['wave',`${game.heads.length}/4`]].forEach(([glyph,value],i)=>{
        drawKingdomGlyph(ctx,glyph,r.x+i*cell+11,r.y+r.h/2,13,glyph==='heart'?KINGDOM_UI.danger:KINGDOM_UI.gold);
        drawKingdomText(ctx,value,r.x+i*cell+22,r.y+r.h/2,11,KINGDOM_UI.cream,'left',cell-23);
      });
      for(const b of hud.buttons.filter(b=>!['start','scout'].includes(b.id))){
        if(b.id==='pause'&&profile.fieldRecords&&screen==='workshop'&&game.phase==='workshop'){
          button('satchel','行囊',b.x,b.y,b.w,b.h,{selected:!!CitadelConfig.cargo[game.haul?.held]?.grade});
          continue;
        }
        const label={levels:game.trial?'挑战':'关卡',zoom:camera.fit?'放大':'全图',sound:soundOn?'音效':'静音',speed:`${speed}×`,pause:'暂停'}[b.id];
        button(b.id,label,b.x,b.y,b.w,b.h,{disabled:b.id==='pause'&&!CitadelModel.live.includes(game.phase),detail:b.id==='levels'&&game.trial?'第'+game.trial.round+'场':b.id==='levels'?`${game.level+1}/${CitadelConfig.levels.length}`:undefined});
      }
      const title=hud.title;
      if(title.w>=66){
        const cx=title.x+title.w/2,t=inField&&game.training;
        drawKingdomBattlePanel(ctx,title.x,title.y,title.w,title.h);
        fit(game.trial?trialName():level().name,cx,title.y+11,title.w-10,12,KINGDOM_UI.gold,'center');
        const wave=game.trial?'第'+game.trial.round+'场':'第'+game.wave+'/3波';
        drawKingdomText(ctx,t?wave+'  Lv.'+t.level:wave,cx,title.y+(t?24:27),11,KINGDOM_UI.cream,'center',title.w-6);
        if(t){
          // Remains visible when the camera follows a distant vehicle or the player pans.
          const y=title.y+title.h-6;
          ctx.fillStyle='#765632';ctx.fillRect(title.x+7,y,title.w-14,3);
          ctx.fillStyle=t.level===5?KINGDOM_UI.gold:'#82edba';
          ctx.fillRect(title.x+7,y,(title.w-14)*CitadelModel.trainingBar(t),3);
        }
      }
    }
    function minimap(){
      const map=ui.hud.map;if(!map)return;
      const a=camera.arena,scalePoint=p=>({x:(p.x-a.left)*1000/a.w,y:(p.y-a.top)*550/a.h}),bounds=CitadelView.bounds(view,ui.frame);
      drawKingdomTacticalMap(ctx,{},map,{
        paths:game.lanes.map(id=>{const r=CitadelModel.route(game,id);return r.points.map(p=>{const a=scalePoint(p);return [a.x,a.y];});}),
        routeIds:game.lanes,castle:scalePoint(game.home),castleHit:false,
        camera:{left:(bounds.left-a.left)*1000/a.w,top:(bounds.top-a.top)*550/a.h,right:(bounds.right-a.left)*1000/a.w,bottom:(bounds.bottom-a.top)*550/a.h},
        enemies:[...game.enemies,...game.machines.filter(m=>!m.dead)].map(scalePoint),
      },true);
      if(game.routeVersion>=5){
        const plot=kingdomMapPlot(map);
        for(const lane of game.lanes){const at=scalePoint(CitadelModel.route(game,lane).start),x=plot.x+at.x*plot.w/1000,y=plot.y+at.y*plot.h/550;
          ctx.strokeStyle='#e6c385';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y+2);ctx.lineTo(x,y-6);ctx.stroke();
          ctx.fillStyle='#d58060';ctx.beginPath();ctx.moveTo(x,y-6);ctx.lineTo(x+5,y-4);ctx.lineTo(x,y-2);ctx.closePath();ctx.fill();}
      }
      controls.push({id:'minimap',label:'战场小地图',...map});
    }
    const milestones=new WeakMap();
    function fieldTarget(){
      const gear=game.loadout;
      if(!milestones.has(gear))milestones.set(gear,CitadelConfig.growthOutlook({...profile,...gear,materials:0}).milestone);
      const m=milestones.get(gear);
      return m?m.title+'差'+Math.max(0,m.cost-game.field.balance):'';
    }
    function moraleButton(scout){
      const m=game.morale;
      if(!m||game.phase!=='wave'||routesOpen)return;
      const burst=CitadelModel.rallying(game),ready=CitadelModel.canRally(game);
      const rage=CitadelModel.raging(game),charged=CitadelModel.furyReady(game),power=CitadelModel.furyCharge(game);
      const left=Math.max(0,m.until-game.clock),span=rage||charged?CitadelConfig.fury.duration:CitadelConfig.rally.duration;
      const x=scout.x,y=scout.y-51,w=scout.w,h=46;
      const flag=CitadelConfig.standard(game.standard);
      const pursue=game.field&&game.field.pursuit!=='spent'&&CitadelConfig.pursuit(game.loadout.attack);
      const detail=burst?(pursue?'拆件追射':flag?.name??'加速中')+' · '+Math.ceil(left)+'秒':ready?pursue?'拆件追射 · '+span+'秒':'双倍装填 '+span+'秒':m.points===m.cost?'等待接敌':'士气 '+m.points+'/'+m.cost;
      const label=rage?'王城暴走':game.haul?.crown===3?'皇家齐射':'王国齐射';
      const promote=ready&&CitadelModel.rankReady(game);
      const side=ready&&game.training?.level>=3?(game.command&&!game.command.remaining?'配合集火出副弩':'齐射＋副弩'):'';
      const hint=rage?'击败 '+game.field.fury.kills+'兵 · '+Math.ceil(left)+'秒':charged&&ready?'王城暴走 · 6秒':promote?'齐射升战阶 '+((game.battleRank??0)+1):side||detail;
      button('rally',label,x,y,w,h,{detail:hint,disabled:!ready,selected:ready,lit:burst});
      if(rage){
        const f=game.field.fury,progress=(game.clock-f.at)/CitadelConfig.fury.duration;
        ctx.save();ctx.strokeStyle='#ffa03a';ctx.lineWidth=3;
        ctx.beginPath();ctx.roundRect(x+1,y+1,w-2,h-2,7);ctx.stroke();
        ctx.fillStyle='#ffaa37';ctx.fillRect(x+6,y+3,(w-12)*(1-progress),3);ctx.restore();
      }
      if(power>0){
        ctx.fillStyle='#fd7633';ctx.fillRect(x+8,y+2,(w-16)*power/CitadelConfig.fury.goal,3);
      }
      const progress=burst?left/span:m.points/m.cost;
      ctx.fillStyle='#30271e';ctx.fillRect(x+8,y+h-6,w-16,3);
      ctx.fillStyle=burst?'#ff9a4e':KINGDOM_UI.gold;ctx.fillRect(x+8,y+h-6,(w-16)*progress,3);
      if(ready||burst){
        if(w>=110)drawKingdomGlyph(ctx,'rally',x+14,y+16,14,KINGDOM_UI.gold);
        ctx.strokeStyle=burst?'#f6a036':'#ffdf76';ctx.lineWidth=2;
        ctx.beginPath();ctx.roundRect(x+1,y+1,w-2,h-2,7);ctx.stroke();
      }
    }
    function footer(aims=[]){
      const learning=firstLesson();
      minimap();
      const start=ui.hud.buttons.find(b=>b.id==='start'),scout=ui.hud.buttons.find(b=>b.id==='scout'),preparing=screen==='workshop';
      const options=CitadelModel.focusOptions(game),focus=options.includes(game.focus)?game.focus:'hull',labels={hull:'拆车架',horn:'断援军',cannon:'废投石'};
      const nextPlan=preparing?CitadelConfig.fieldEncounter(game.level,Math.min(3,game.wave+1),game.seed,game.pattern,!!profile.fieldRecords):null,finalOrders=nextPlan&&(nextPlan.tacticsVersion||nextPlan.openingVersion||nextPlan.royalVersion||nextPlan.siegeVersion||profile.fieldRecords)&&nextPlan.command?nextPlan.command.charges:0;
      const vehiclePresent=game.machines.some(m=>!m.dead)||game.queue.some(q=>q.kind==='vehicle');
      button(preparing?'begin':'focus',preparing?(['won','lost'].includes(game.phase)?'重守本关':`迎击第${game.wave+1}波`):vehiclePresent?labels[focus]:'自动迎敌',start.x,start.y,start.w,start.h,{primary:true,disabled:!preparing&&(options.length===1||game.command?.remaining>0),detail:finalOrders?`本波${finalOrders}次集火`:!preparing&&options.length>1?`切换：${labels[options[(options.indexOf(focus)+1)%options.length]]}`:undefined});
      button(preparing?'shop':'routes',preparing?'工坊':game.command?'集火':'道路',scout.x,scout.y,scout.w,scout.h,{selected:preparing?shopOpen:routesOpen,detail:!preparing&&game.command?game.command.remaining>0?`${CitadelConfig.directions[game.command.lane].name} ${Math.ceil(game.command.remaining)}秒`:`余${game.command.charges}次`:undefined});
      if(screen==='battle'&&!paused)moraleButton(scout);
      const held=CitadelConfig.cargo[game.haul?.held],showCargo=held&&screen==='battle'&&game.phase==='wave'&&!routesOpen&&!paused;
      if(showCargo){
        const ready=CitadelModel.canUseCargo(game);
        const detail=ready?held.brief:game.haul.held==='horn'?'等士气消耗':game.haul.held==='gem'?'等待步兵入圈':'等待接敌';
        // Keep the button on the same side throughout a wave, even when panning.
        const anchor=camera.dock.x==='right'&&ui.hud.map?ui.hud.map:start;
        button('cargo',held.name,anchor.x,anchor.y-51,anchor.w,46,{detail,disabled:!ready,selected:ready});
        ctx.fillStyle=held.color;ctx.fillRect(anchor.x+9,anchor.y-11,anchor.w-18,2);
      }
      const map=ui.hud.map,left=map?map.x+map.w+8:(insets.left??0)+12,right=scout.x-8;
      const field=game.phase==='wave'&&CitadelModel.fieldProgress(game),supply=supplyLabel();
      if((field||supply)&&right-left>=100){
        const x=left,y=Math.min(start.y-23,start.y+start.h-54),w=Math.min(214,right-left),flash=game.effects.findLast(f=>f.kind==='field-upgrade');
        drawKingdomBattlePanel(ctx,x,y,w,21,false,!!flash);
        ctx.fillStyle=KINGDOM_UI.gold;if(field&&!supply)ctx.fillRect(x+6,y+17,(w-12)*field.points/field.cost,2);
        const target=field&&!flash&&!supply&&w>=172?fieldTarget():'';
        const caption=target?`工料 ${field.points}/${field.cost} · ${target}`:field?`${field.name} · 工料 ${field.points}/${field.cost}`:'';
        const promotion=flash?.major&&flash.from.attack<game.loadout.attack?'攻击 Lv.'+(game.loadout.attack+1)+' · ':'';
        const message=CitadelModel.decision(game)&&supply?supply:flash?.major?promotion+flash.title:flash?.levels||flash?.title||supply||caption;
        fit(message,x+8,y+9,w-16,11,KINGDOM_UI.gold);
      }
      const cue=CitadelModel.cue(game),cars=game.machines.filter(m=>!m.dead),horns=cars.filter(m=>m.parts.some(p=>p.kind==='horn'&&!p.dead)).length,cannons=cars.filter(m=>m.fire>0).length;
      const stage=cue?`${cue.upcoming?`${cue.seconds}秒后 · `:''}${cue.title}`:'拖动战场 · 小地图定位';
      const lesson=fieldTacticFeedback()||CitadelModel.commandResult(game)?.text||CitadelModel.dismantleNotice(game)?.text,aim=CitadelModel.aimNotice(game,aims),march=game.routeVersion>=6?CitadelModel.marching(game):null;
      const progress=march?.total&&!CitadelModel.threats(game).length?`${CitadelModel.marchRate(game)>1?'行军快进':'远处集结'} · 在途 ${march.total} · 拖动查看`:`${stage}${march?.total?` · 在途${march.total}`:''}${horns?` · ${horns}处增援`:''}${cannons?` · ${cannons}架投石`:''}`;
      const rocketAmmo=game.rockets?.ammo??0,ammoEmpty=game.effects.some(f=>f.kind==='rocket-empty');
      const ammoMessage=rocketAmmo>0?`火箭 ${rocketAmmo}/3`:'火箭已用尽';
      if(right-left>=90){
        const near=CitadelModel.threats(game).find(t=>t.distance<100),urgent=near?`${CitadelConfig.directions[near.lane].name} · 城门告急`:cue?.upcoming?`${cue.seconds}秒后 · ${cue.title}`:'';
        const trial=CitadelModel.showcaseNotice(game),plan=nextPlan?CitadelConfig.showcasePlan(nextPlan,profile,game.home):null,preview=plan?CitadelConfig.showcases[plan.showcase.id]:null;
        const realised=[...game.events].reverse().find(e=>e.kind==='refit-used'&&game.clock-e.at<2.6),refitMessage=realised?`${CitadelConfig.refitSpec(realised.refit,game.refit?.version).name} · 改装已生效`:'',command=CitadelModel.commandNotice(game),message=preparing?(nextPlan?.fieldPressure||nextPlan?.fieldRelief||nextPlan?.expedition&&game.wave===2?scouting().headline:notice||(game.pattern?forecast():'')||(game.previousBattle?CitadelModel.comparison(game,profile).detail:'')||goalText()||(preview?`${preview.title} · ${preview.brief}`:'')||(game.level===5&&game.wave===0?'本波试令 · 点道路集火4秒，随后自动分守':game.level?forecast():'远端旗帜出兵 · 沿长路集结')):(trial?.visible&&trial.fulfilled&&trial.detailVersion&&!near?trial.text:'')||lesson||urgent||CitadelModel.pressureNotice(game)?.text||refitMessage||(command&&(command.active||command.training||command.ended)?command.text:'')||(trial?.visible?trial.text:'')||aim?.text||(command&&CitadelModel.threats(game).length?command.text:'')||progress;
        const firstField=preparing&&profile.fieldRecords&&game.level===0&&game.wave===0;
        const teach=learning&&!firstField&&!near&&!urgent&&(!lesson||lesson===learning.text);if(teach){lessonsSeen.add(learning.id);lessonShown=learning;}
        const salvage=preparing&&nextPlan?.fieldPressure===2&&!profile.unlocks.includes('splinter');
        drawKingdomBattlePanel(ctx,left,start.y+start.h-30,right-left,28);fit(firstField?'命中战车攒工料 · 满额立即升级':salvage?'集火断冲并守住 · 缴获碎盾弹头':teach?learning.text:message,left+8,start.y+start.h-16,right-left-16,11,lesson||teach||firstField||salvage?KINGDOM_UI.gold:urgent||aim?.blocked?KINGDOM_UI.danger:KINGDOM_UI.cream);
      }
      // Ammo has its own compact badge. It never replaces a dismantle result,
      // incoming threat, or the next-wave forecast in the shared message strip.
      if(rocketAmmo>0||ammoEmpty){
        const w=rocketAmmo>0?98:116,x=start.x+start.w-w,y=start.y-(showCargo&&camera.dock.x!=='right'?79:29);
        drawKingdomBattlePanel(ctx,x,y,w,24);drawKingdomGlyph(ctx,'blast',x+13,y+12,13,KINGDOM_UI.gold);
        fit(ammoMessage,x+25,y+12,w-29,11,KINGDOM_UI.gold);
      }
      if(!preparing&&cue&&(cue.upcoming||game.waveClock-cue.at<1.4)&&game.phase==='wave')drawKingdomText(ctx,`${cue.upcoming?`${cue.seconds}秒后 · `:''}${cue.title} · ${cue.lanes.map(id=>CitadelConfig.directions[id].name).join('／')}`,ui.safe.x+ui.safe.w/2,ui.safe.y+18,16,KINGDOM_UI.gold,'center',ui.safe.w-20);
      const coverage=CitadelModel.commandCoverage(game),weakened=coverage.filter(r=>!r.focused),covered=weakened.map(r=>`${CitadelConfig.directions[r.lane].name}${r.heads}座`);
      if(covered.length&&right-left>=120){drawKingdomText(ctx,`集火中 · ${covered.join('／')}留守`,left+4,start.y+12,11,KINGDOM_UI.gold,'left',right-left-8);}
      else if(!preparing&&game.command&&game.phase==='wave'&&!routesOpen&&right-left>=150){const roads=CitadelModel.battleIntel(game).filter(r=>r.facts.some(f=>f.state!=='march'));if(roads.length>1||roads.some(r=>r.facts.some(f=>f.kind==='drum'||f.kind==='captain')))fit(roads.slice(0,2).map(r=>`${CitadelConfig.directions[r.lane].name} ${r.brief}`).join(' · '),left+4,start.y+12,right-left-8,10,KINGDOM_UI.gold);}
      if(game.phase==='approach'||game.phase==='recovery'){
        const goal=flagHint();
        const message=game.trial?trialName()+' · 第'+game.trial.round+'场 · '+level().name:game.phase==='approach'?(goal&&game.wave===3?'守住并夺旗 · '+goal:`第${game.wave}波 · ${level().waves[game.wave-1].title}`):'回收战利品 · 城防成长保留';
        drawKingdomText(ctx,message,ui.safe.x+ui.safe.w/2,ui.safe.y+18,17,KINGDOM_UI.gold,'center',ui.safe.w-20);
      }
      if(game.wave===3&&CitadelConfig.blueprints[game.blueprint]&&game.phase==='approach'){
        const d=CitadelConfig.blueprints[game.blueprint],x=ui.safe.x+ui.safe.w/2,y=ui.safe.y+33;
        drawKingdomBattlePanel(ctx,x-125,y,250,33,false,true);
        const flow=CitadelConfig.doctrines[CitadelModel.doctrine(game)];
        fit(flow?flow.name+' · '+flow.rule:d.name+' · '+d.line,x,y+16,236,13,KINGDOM_UI.gold,'center');
      }else if(game.refit?.selected&&game.refit.selected!=='stock'&&screen==='battle'&&(game.refit.version!==4||game.phase==='approach')){
        const r=CitadelConfig.refitSpec(game.refit.selected,game.refit.version),w=Math.min(238,ui.safe.w),castle=CitadelView.project(view,game.home),x=castle.x>ui.safe.x+ui.safe.w/2?ui.safe.x:ui.safe.x+ui.safe.w-w,y=ui.safe.y+42;
        const pair=equippedPair();
        drawKingdomBattlePanel(ctx,x,y,w,39);
        fit(pair?'组合进化 · '+pair.name:r.name+(game.refit.version===4?' · 本关强化':' · 本关改装'),x+8,y+12,w-16,11,KINGDOM_UI.gold);
        fit(pair?pair.detail:game.refit.version===4?r.gain+' · '+r.cost:r.cost,x+8,y+28,w-16,10,KINGDOM_UI.cream);
      }
      if(preparing&&!shopOpen&&profile.fieldRecords&&right-left>=120){
        const hint=flagHint(),raised=CitadelConfig.standard(game.standard);
        const pair=equippedPair();
        const item=CitadelConfig.cargo[game.haul?.held],saved=CitadelConfig.cargo[profile.arsenal.reserve];
        const carry=item?'行囊 · '+item.name:game.wave===0&&saved?'已存'+saved.name+' · 首波后可换':'';
        const caption=[pair?.name||hint||(raised?'已挂旗 · '+raised.name:''),carry].filter(Boolean).join('  ');
        if(caption)drawKingdomText(ctx,caption,left+5,start.y+11,11,KINGDOM_UI.gold,'left',right-left-10);
      }
      if(screen==='workshop'&&!shopOpen){if(openingChoice())openingCard();else growthCard();}
    }
    function openingCard(){
      const castle=CitadelView.project(view,game.home),sideRoom=Math.max(castle.x-75*view.k-ui.safe.x-8,ui.safe.x+ui.safe.w-castle.x-75*view.k-8);
      const w=Math.min(318,ui.safe.w,sideRoom>=180?sideRoom:ui.safe.w),h=Math.min(172,ui.safe.h),anchor={x:castle.x,y:castle.y-100*view.k};
      const entrances=game.lanes.map(lane=>{const p=CitadelView.project(view,CitadelModel.route(game,lane).start);return {x:p.x-65*view.k,y:p.y-5*view.k,w:105*view.k,h:80*view.k};});
      const {x,y}=kingdomBuildTray(w,h,anchor,ui.safe,[{x:castle.x-75*view.k,y:castle.y-110*view.k,w:150*view.k,h:220*view.k},...entrances],[],[]);
      drawKingdomBattlePanel(ctx,x,y,w,h,false,true);
      drawKingdomText(ctx,'选一套缴获装备',x+12,y+19,16,KINGDOM_UI.gold,'left',w-24);
      fit('免费换装 · 成长保留',x+12,y+40,w-24,11,KINGDOM_UI.cream);
      const cw=(w-30)/2;
      ['control','swarm'].forEach((id,i)=>{
        const preset=CitadelConfig.loadouts[id],cx=x+10+i*(cw+10),selected=['weapon','core','item'].every(slot=>profile[slot]===preset[slot]);
        CitadelArt.weapon(ctx,CitadelModel.loadout({...profile,...preset}),cx+cw/2,y+72,w>=300?.30:.24,0,null,0,{reduced:true});
        button(`opening:${id}`,preset.name,cx,y+94,cw,54,{selected,detail:id==='control'?'减速40%':'击杀连爆'});
      });
      fit('可直接迎击 · 工坊换装',x+12,y+159,w-24,10,KINGDOM_UI.muted);
    }
    function growthCard(){
      const earnedField=fieldLoot();
      if(earnedField){fieldLootCard();return;}
      const reward=game.armoryReward?.[0],upgrade=reward&&CitadelConfig.armoryUpgrades.find(u=>u.item===reward.item),growth=CitadelConfig.growthReward(game.growth,profile),loot=CitadelProgress.lootNotice(game,profile);
      const showLoot=loot&&!upgrade&&!growth?.major&&(!growth||!loot.duplicate),g=showLoot?{title:loot.title,levels:[],lines:[loot.brief,loot.duplicate?'工料已保存 · 跨关保留':loot.detail],major:false}:upgrade?{title:`军械进阶 · ${upgrade.name}`,lines:[upgrade.detail],major:true}:growth;if(!g)return;
      const anchor=CitadelView.project(view,{x:game.home.x,y:game.home.y-100}),castle=CitadelView.project(view,game.home),rows=g.levels?.length||1;
      const sideRoom=Math.max(castle.x-75*view.k-ui.safe.x-8,ui.safe.x+ui.safe.w-castle.x-75*view.k-8);
      const w=Math.min(g.major?352:330,ui.safe.w,sideRoom>=180?sideRoom:ui.safe.w),compare=!upgrade&&g.major&&ui.safe.h>=150+(rows-1)*17&&w>=240;
      const baseHeight=(compare?150:108)+(rows-1)*17,extra=loot&&!showLoot&&ui.safe.h>=baseHeight+18?18:0,h=Math.min(baseHeight+extra,ui.safe.h);
      const entrances=game.routeVersion>=5?game.lanes.map(lane=>{const p=CitadelView.project(view,CitadelModel.route(game,lane).start);return{x:p.x-65*view.k,y:p.y-5*view.k,w:105*view.k,h:80*view.k};}):[];
      const {x,y}=kingdomBuildTray(w,h,anchor,ui.safe,[{x:castle.x-75*view.k,y:castle.y-110*view.k,w:150*view.k,h:220*view.k},...entrances],[],[]);
      drawKingdomBattlePanel(ctx,x,y,w,h,false,true);
      drawKingdomGlyph(ctx,g.major?'rally':'chevron',x+23,y+20,20,KINGDOM_UI.gold);
      drawKingdomText(ctx,g.title,x+42,y+19,16,KINGDOM_UI.gold,'left',w-54);
      const levels=g.levels?.length?g.levels:[!upgrade?g.lines[0]:'永久获得 · 免费装备'];
      levels.forEach((line,i)=>fit(line,x+12,y+43+i*17,w-24,14,KINGDOM_UI.cream));
      const dy=(rows-1)*17;
      if(compare){
        const before=CitadelModel.loadout({...profile,...game.growth.from}),after=CitadelModel.loadout({...profile,...game.growth.to});
        const preview=w>=320?.4:.32,lx=x+w*.23,rx=x+w*.73;
        CitadelArt.weapon(ctx,before,lx,y+78+dy,preview,0,null,0,{reduced:true});
        CitadelArt.weapon(ctx,after,rx,y+78+dy,preview,0,null,0,{reduced:true});
        text('→',x+w/2,y+78+dy,25,KINGDOM_UI.gold,'center',true);
        fit(CitadelConfig.batteryName(before),lx,y+105+dy,w*.45,10,KINGDOM_UI.muted,'center');
        fit(CitadelConfig.batteryName(after),rx,y+105+dy,w*.45,10,KINGDOM_UI.gold,'center');
      }
      const details=upgrade?g.lines:g.lines.filter(line=>g.levels.length||line!==levels[0]);
      const by=(compare?124:68)+dy;
      details.slice(0,2).forEach((line,i)=>fit(line+(i===1&&details.length>2?` · ${details.slice(2).join(' · ')}`:''),x+12,y+by+i*17,w-24,12,KINGDOM_UI.cream));
      if(details.length<2){const reward=CitadelConfig.armoryPreview(profile,game.level),target=game.level>=7&&!g.major&&!showLoot&&!upgrade?CitadelConfig.growthOutlook(profile).milestone:null;fit(showLoot?loot.progress:reward?`守住第${reward.level+1}关 · 永久获得${reward.name}`:target?`目标 · ${target.title} · 差${target.remaining}工料`:upgrade?'已永久保存 · 工坊免费配装':'已永久保存 · 下一波直接生效',x+12,y+(compare?by+17:91+dy),w-24,11,KINGDOM_UI.muted);}
      if(extra)fit(loot.brief,x+12,y+baseHeight+5,w-24,11,KINGDOM_UI.gold);
    }
    function fieldTacticFeedback(){
      if(!game.field)return '';
      const flag=CitadelConfig.standard(game.standard);
      if(game.effects.some(f=>f.kind==='royal'&&f.source==='pursuit'))return '拆件成功 · '+CitadelConfig.pursuit(game.loadout.attack).detail;
      if(CitadelModel.rallying(game)&&game.morale.until-game.clock>3)return flag?flag.name+' · '+flag.effect:'王国齐射 · 全城双倍装填';
      if(game.field.escort&&game.level===13&&!game.field.repairFocus&&game.machines.some(m=>m.fire&&!m.dead))
        return game.focus==='cannon'?'瞄准投石架 · 装填减速30%':'投石架有掩护 · 未瞄准减伤30%';
      if(game.level===5&&CitadelModel.rallying(game)&&!profile.arsenal.standards?.includes('snow')){
        if(CitadelProgress.flagChallenge(game).met)return '霜羽旗 · 已达标，守住即可获得';
        return '霜羽旗 · 本次齐射 '+(game.morale.streak??0)+'/20兵';
      }
      if(game.morale&&game.level<2&&!game.morale.uses){
        if(CitadelModel.canRally(game))return game.wave<3?'士气已满 · 齐射可留到下一波':CitadelModel.furyReady(game)?'王城暴走 · 齐射爆发6秒':'士气已满 · 点王国齐射加速4秒';
        if(game.wave===1&&game.morale.points>0&&game.morale.points<=4)return '击败敌兵、拆掉部件都能积攒士气';
      }
      const flash=game.effects.find(f=>f.kind==='tier-moment'||f.kind==='flagship-fall');
      if(flash)return flash.kind==='tier-moment'?flash.title:'王旗攻城车解体';
      const down=game.effects.findLast(f=>f.kind==='support-down');
      if(down)return down.support==='drum'?'战鼓兵倒下 · 加速解除':'护卫队长倒下 · 减伤解除';
      const event=game.events.findLast(e=>game.clock-e.at<2.5&&['rush-braked','shield-splintered'].includes(e.kind));
      if(!event)return '';
      return event.kind==='rush-braked'?`${CitadelConfig.directions[event.lane].name}寒霜断冲 · 盾车失速`:`碎盾弹头 · 波及${event.hits}兵${event.kills?` · 击败${event.kills}兵`:''}`;
    }
    function visibleRepairCart(){
      return game.machines.find(m=>m.repair?.charges&&!m.dead&&m.parts.some(p=>!p.dead&&CitadelModel.withinRange(game,p)));
    }
    function twinPanels(){
      return ['red','blue'].map(bond=>{
        const m=game.machines.find(o=>o.bond===bond),red=bond==='red';
        const ally=game.machines.find(o=>o.bond&&o.bond!==bond);
        const state=!m?'在途':m.dead?'击破':!m.fire?'已停炮':m.frozen>0?'冻结':CitadelModel.enraged(game,m)?'狂暴快装':!ally||ally.dead?'独战':red?'蓝兽快装':'赤兽减伤';
        const road=m?CitadelConfig.directions[m.lane].name+' ':'';
        return {text:road+(red?'赤兽':'蓝兽')+' · '+state,hp:m&&!m.dead?m.hp/m.maxHp:0,color:red?'#ff9561':'#80d9ff'};
      });
    }
    function squadNotice(){
      if(!game.field||game.wave!==3||!CitadelConfig.squads[game.level])return '';
      const unit=game.enemies.find(e=>e.squad&&!e.dead&&CitadelModel.withinRange(game,e))??
        game.machines.find(m=>m.squad&&!m.dead&&CitadelModel.withinRange(game,m)&&m.parts.some(p=>p.kind==='horn'&&!p.dead));
      if(!unit)return '';
      const msg={rider:'宝藏骑兵 · 士气和补给',banner:'旗手加速 · 倒旗停步1秒',split:'分裂车 · 有号角跳出3兵',guard:'冻住护卫 · 解除车架减伤'};
      return CitadelConfig.directions[unit.lane].name+' '+msg[unit.squad];
    }
    function specialNotice(){
      if(!game.field||game.phase!=='wave')return '';
      const boss=game.machines.find(m=>m.boss&&!m.dead&&m.announced);
      if(boss?.bond)return boss.name+' · '+twinPanels().map(p=>p.text).join(' ／ ');
      if(boss?.boss==='crown'){
        const stage={armor:'1/3',camp:'2/3',rush:'3/3'}[boss.stageName];
        return '黑冠 '+stage+' · '+CitadelModel.bossStatus(boss);
      }
      if(game.training&&boss?.boss==='beast'&&!boss.rush&&!boss.dead)return boss.name+' · 投石护身，第二发前拆架';
      if(game.training&&boss?.boss==='fortress'&&boss.burst===3&&!boss.dead)return boss.name+' · 拆舱减援并破防';
      if(boss)return boss.name+' · '+CitadelModel.bossStatus(boss);
      const cart=visibleRepairCart();
      if(!cart)return squadNotice();
      const mode=game.field.repairFocus===cart.id&&game.priority===cart.lane?'修理中断':game.command?(game.command.remaining?'集火中':game.command.charges?'集火断修':'集火已用完'):'点车断修';
      return CitadelConfig.directions[cart.lane].name+'修理车余'+cart.repair.charges+'次 · '+mode;
    }
    function battleSpecial(){
      if(screen!=='battle'||paused||routesOpen||game.phase!=='wave'||!game.field)return;
      const safe=ui.safe,boss=game.machines.find(m=>m.boss&&m.announced&&!m.dead);
      if(boss){
        const w=Math.min(334,safe.w-16),x=safe.x+(safe.w-w)/2,y=safe.y+1;
        drawKingdomBattlePanel(ctx,x,y,w,33,false,true);
        const crown=boss.boss==='crown';
        const panels=boss.bond?twinPanels():[{text:CitadelConfig.directions[boss.lane].name+' · '+specialNotice(),hp:boss.hp/boss.maxHp,color:crown?{armor:'#f6cf70',camp:'#ff905d',rush:'#ff5850'}[boss.stageName]:'#f09548'}];
        panels.forEach(({text,hp,color},i)=>{
          const span=w/panels.length,left=x+span*i;
          fit(text,left+span/2,y+12,span-14,13,boss.bond?color:KINGDOM_UI.gold,'center');
          ctx.fillStyle='#432e23';ctx.fillRect(left+8,y+23,span-16,5);
          ctx.fillStyle=color;ctx.fillRect(left+8,y+23,(span-16)*hp,5);
          if(crown&&!boss.rush){
            ctx.fillStyle='#fff9cc';ctx.fillRect(left+8+(span-16)*CitadelConfig.chapterBosses.crown.threshold,y+21,2,9);
          }
        });
      }
      // Keep the prize beside the boss meters on small screens, clear of the moving keep.
      const a=game.field.seized;
      if(a&&game.clock-a.at<2.2){
        const prize=CitadelConfig.prizes[a.grade],room=(safe.w-334)/2-6;
        const side=boss&&room>=90,w=side?Math.min(room,116):112;
        const x=side?safe.x+safe.w-w:safe.x+(safe.w-w)/2,y=safe.y+(boss&&!side?37:1);
        if(a.open){
          ctx.save();ctx.fillStyle=prize.color+'55';
          const height=12+a.grade*7;
          for(const dx of [-22,0,22])ctx.fillRect(x+w/2+dx-5,y+30,10,dx?height*.6:height);
          ctx.restore();
          drawKingdomBattlePanel(ctx,x,y,w,33,false,true);
          const bonus=CitadelConfig.legends[game.field.legend?.id];
          fit(bonus&&game.clock-a.at>=1.24?'传奇 · '+bonus.name:prize.grade+' · '+prize.name,x+w/2,y+16,w-8,13,bonus?'#fff09c':prize.color,'center');
        }else{
          ctx.save();ctx.translate(x+w/2,y+17);ctx.fillStyle=prize.color+'55';
          ctx.beginPath();ctx.ellipse(0,0,27,16,0,0,Math.PI*2);ctx.fill();
          CitadelArt.coffer(ctx,0,0,{...prize,mark:['鼓','霜','雷','龙'][a.grade]},.88);ctx.restore();
        }
      }
      const awake=game.field.awake;
      if(awake&&game.clock-awake.at<1.8){
        const d=CitadelConfig.schools[awake.id],w=150,x=safe.x+(safe.w-w)/2;
        const y=safe.y+1+(boss?36:0)+(game.clock-a.at<2.2&&(!boss||safe.w<526)?36:0);
        drawKingdomBattlePanel(ctx,x,y,w,27,false,true);
        fit(d.name+'觉醒 · '+d.effect+awake.count+(awake.id==='royal'?'箭':'个'),x+w/2,y+13,w-8,13,d.color,'center');
      }
      const cart=visibleRepairCart();
      if(!cart)return;
      const p=CitadelView.project(view,cart),x=Math.max(safe.x+24,Math.min(p.x,safe.x+safe.w-24));
      const y=Math.max(safe.y+24,Math.min(p.y,safe.y+safe.h-70));
      const locked=game.field.repairFocus===cart.id&&game.priority===cart.lane;
      const disabled=game.command&&(game.command.remaining>0||!game.command.charges);
      if(Math.hypot(p.x-x,p.y-y)>22){
        drawKingdomBattlePanel(ctx,x-23,y-23,46,46,false,locked);
        drawKingdomText(ctx,'修',x,y-6,19,'#a4f68c');
        drawKingdomText(ctx,'余'+cart.repair.charges+'次',x,y+12,11,KINGDOM_UI.cream);
      }
      controls.unshift({id:'repair-target',label:'锁定修理车并中断修理',x:x-23,y:y-23,w:46,h:46,disabled:!!disabled,draggable:true});
    }
    function convoyEdge(){
      const g=game.field?.gold;
      if(screen!=='battle'||paused||routesOpen||game.phase!=='wave'||g?.state!=='open')return;
      const cart=game.machines.find(m=>m.gold&&!m.dead);
      if(!cart)return;
      const safe=ui.safe,point=CitadelView.project(view,cart);
      const x=Math.max(safe.x+25,Math.min(point.x,safe.x+safe.w-25));
      const y=Math.max(safe.y+25,Math.min(point.y,safe.y+safe.h-71));
      if(Math.hypot(x-point.x,y-point.y)<10)return;
      const disabled=game.command&&(game.command.remaining>0||!game.command.charges);
      drawKingdomBattlePanel(ctx,x-24,y-24,48,48,false,!disabled);
      CitadelArt.coffer(ctx,x,y-5,'gold',.79);
      drawKingdomText(ctx,CitadelConfig.directions[g.lane].name+Math.ceil(g.left)+'秒',x,y+14,10,KINGDOM_UI.gold);
      controls.unshift({id:'lane:'+g.lane,label:goldLabel(),x:x-24,y:y-24,w:48,h:48,disabled:!!disabled,draggable:true});
    }
    function goldLabel(){
      const g=game.field?.gold;
      if(!g||game.phase!=='wave')return '';
      const lane=CitadelConfig.directions[g.lane].name;
      if(g.state==='coming')return lane+'金车 · 入圈点该路夺宝';
      if(g.state==='open'&&game.command?.remaining>0)return lane+'金车 · 其他路集火中';
      if(g.state==='open'&&game.command?.charges===0)return lane+'金车 · 集火已用尽';
      if(g.state==='open')return '点'+lane+(game.command?'集火':'')+'夺金箱 · '+Math.ceil(g.left)+'秒';
      if(g.state==='marked')return lane+'已锁定 · '+Math.ceil(g.left)+'秒内拆车';
      if(game.effects.some(f=>f.kind==='gold-result'))return g.prize?'已截获 · 守住后选带':g.left?'未锁定金车 · 错过金箱':'金箱已运走 · 战车仍需拦截';
      return '';
    }
    const furyReport=f=>'暴走 · 击败'+f.kills+'兵 · 拆'+f.cars+'车';
    function supplyLabel(){
      if(game.wave===2&&game.training?.bounty&&game.phase==='wave'){
        if(game.clock-game.field.caughtAt<1.6)return (CitadelConfig.courierGifts[game.field.gift]??'截获')+' · 胜利再得2碎片';
        const q=game.field.courier,e=q&&game.enemies.find(e=>e.id===q.id&&!e.dead);
        if(e){
          const lane=CitadelConfig.directions[q.lane].name;
          const action=game.command?'集火':'选路';
          if(CitadelModel.courierCover(game,e)&&!CitadelModel.withinRange(game,e))return lane+'护送中 · '+action+'或齐射破防';
          return lane+'金菱 · '+(CitadelModel.withinRange(game,e)?action+'或齐射截获':CitadelConfig.bounties[game.training.bounty]+'接近');
        }
      }
      const aid=game.replayEvent??game.aid;
      if(aid&&game.wave===2&&game.phase==='wave'){
        const at=game.field.eventAt;
        if(at!==undefined&&game.clock-at<1.5)return '援军 · '+CitadelConfig.encounters[aid];
        if(at===undefined&&CitadelModel.canRally(game))return '齐射援助 · '+CitadelConfig.encounters[aid];
      }
      if(CitadelModel.decision(game)==='guard')return '护卫入圈 · 邻近战车减伤45%';
      if(game.field?.formation==='convoy'&&game.machines.some(m=>CitadelModel.convoyBoost(game,m)))return '末车加速 · 减速或齐射可停';
      const down=game.field?.screenDown;
      if(CitadelModel.decision(game)==='gold')return goldLabel();
      if(game.field?.rare&&game.clock-game.field.rare.at<1.45)return game.field.rare.kind==='knight'?'皇家骑士 · 冲锋击退步兵':'连锁印记 · 最多标记5名步兵';
      if(down&&game.clock-down.at<1.35&&down.count)return '盾墙瓦解 · '+down.count+'名护卫停步';
      if(game.field&&game.level===1&&game.wave===3&&CitadelModel.screenCart(game))return '木盾掩护快兵 · 齐射破盾';
      if(game.phase==='wave'&&game.field?.rankArmor){
        const n=CitadelModel.rankCount(game);
        if(n||game.enemies.some(e=>e.elite&&!e.dead&&e.length-e.d<490))return '金甲入圈 '+n+' · 满3人齐射破甲';
      }
      if(game.field?.brokenAt!==undefined&&game.clock-game.field.brokenAt<1.8)return '金甲击破 · 后队一并失去护甲';
      const gold=goldLabel();if(gold)return gold;
      if(game.field?.formation==='flanks'&&game.enemies.some(e=>!e.dead&&CitadelModel.withinRange(game,e)&&CitadelModel.flankGuard(game,e)))return '侧翼冲刺 · 集火或冰冻破阵';
      const f=game.field?.fury;
      if(game.field?.link&&game.clock-game.field.link.at<1.8){
        const bonus=CitadelConfig.sockets[game.field.link.kind];
        return bonus.name+'联动 · '+bonus.action;
      }
      if(game.field?.bondAt!==undefined&&game.clock-game.field.bondAt<1.2)return '宝物联动 · '+CitadelModel.bond(game).name;
      if(f&&game.clock-f.at<8)return (CitadelModel.raging(game)?'':'结束 · ')+furyReport(f);
      const item=game.field?.legend;
      if(item&&game.clock-item.at<2.2&&game.clock-item.at>.55){
        const d=CitadelConfig.legends[item.id];return d.name+' · '+d.effect;
      }
      if(game.field?.promoted!==undefined&&game.clock-game.field.promoted<1.15)return '本局战阶 '+game.battleRank+'/3 · '+(game.battleRank===1?'漏兵防护 +1':'全路追射');
      if(game.field?.procs&&game.clock-game.field.procAt<.85)return CitadelConfig.doctrines[CitadelModel.doctrine(game)].name+' · 已触发 '+game.field.procs+' 次';
      const a=game.field?.seized,awake=game.field?.awake;
      if(a?.targeted&&game.clock-a.at<1.2)return '夺取反击 · '+({shield:'盾震停兵1秒',horn:'两队援军出城',cannon:'本路追加3箭'})[a.kind];
      if(a&&!awake&&CitadelConfig.school(game.refit?.selected)&&CitadelModel.canRally(game)&&game.clock-a.at>2.6)return '齐射觉醒 · '+CitadelConfig.schools[CitadelConfig.school(game.refit.selected)].name;
      if(game.field?.crestAt!==undefined&&game.clock-game.field.crestAt<1.3&&game.crest)return CitadelConfig.trophies[game.crest].name+(game.crest==='twins'?' · 援军出城':' · 王翼齐射');
      if(a?.open&&game.clock-a.at>=1.45&&game.clock-a.at<2.6){
        const prize=CitadelConfig.prizes[a.grade];
        return prize.grade+' · '+prize.name+' · '+(a.deferred?'齐射后补5士气':prize.detail);
      }
      if(a?.wingStrike&&game.clock-a.at<4.3)return '龙翼追击 · 每路追加2箭';
      if(a?.form!==undefined&&game.clock-a.at>=2.6&&game.clock-a.at<4.3)return CitadelConfig.citadelForms[a.form]+' · 全线爆发 '+a.pulses+'/3';
      if(a&&game.clock-a.at<2.6)return '缴获 · '+CitadelConfig.spoilsOfWar[a.kind].name+' · '+(a.kind==='cannon'?'增援3炮':a.kind==='horn'?'拦截步兵':CitadelConfig.directions[a.lane].name+'挡6');
      const captured=game.effects.findLast(f=>f.kind==='capture');
      if(captured?.id==='repair')return '缴获修理铺 · '+(game.field.repaired?'城防 +'+game.field.repaired:'加固挡伤 '+game.field.brace);
      if(game.field?.drumUntil>game.clock)return '战鼓助阵 · 装填 +20% · '+Math.ceil(game.field.drumUntil-game.clock)+'秒';
      if(a&&game.clock-a.at>=2.6&&game.clock-a.at<5){
        if(a.kind==='horn')return '援军拦截 '+game.field.guard.hits.length+' 兵'+(game.field.guard.hitFrame?' · 撞击车架':'');
        if(a.kind==='cannon'){const n=item?.id==='echo'?6:3;return '缴获重炮 · 已发射 '+(n-a.rounds)+'/'+n;}
        if(a.blocked)return '盾墙抵挡 '+a.blocked+' 点城防损失';
      }
      const crate=game.effects.findLast(f=>f.kind==='treasure');
      if(crate)return crate.id==='relic'?relicText(true):crate.title;
      if(game.training&&game.clock-game.training.at<1.25)return '本局 Lv.'+game.training.level+' · '+CitadelModel.trainingName(game);
      const reward=game.effects.findLast(f=>(f.kind==='combo'||f.kind==='squad-down')&&f.title);
      if(reward)return reward.kind!=='combo'?reward.title:reward.count===50?'皇家补给 · 有敌路追射3箭':reward.count+'连杀 · '+reward.title;
      const repair=game.field?.escort&&visibleRepairCart()&&specialNotice();if(repair)return repair;
      if(game.phase==='wave'&&game.haul?.sealUntil>game.clock)return '王国圣印 · 增伤50% · '+Math.ceil(game.haul.sealUntil-game.clock)+'秒';
      if(game.phase==='wave'&&game.haul?.stormShots?.length<4)return '雷霆核心 · 还可连锁'+(4-game.haul.stormShots.length)+'次';
      if(game.phase==='wave'&&game.haul?.until>game.clock)return '急速齿轮 · 快35% · '+Math.ceil(game.haul.until-game.clock)+'秒';
      if(game.phase==='wave'){
        const gift=Object.entries(game.field?.gifts??{}).find(([,until])=>until>game.clock);
        if(gift)return CitadelConfig.spoils[gift[0]].name+' · '+CitadelConfig.spoils[gift[0]].brief+' '+Math.ceil(gift[1]-game.clock)+'秒';
        const squad=squadNotice();if(squad)return squad;
      }
      if(game.field&&game.level>=4&&game.wave===3&&!a&&game.phase==='wave'&&game.waveClock<10)return game.command?'集火或齐射拆件 · 首件助战':'齐射时拆件 · 首件助战';
      const drop=game.field?.supply;
      if(!drop||game.phase!=='wave')return '';
      const spec=CitadelConfig.spoils[drop.id],left=Math.ceil(drop.until-game.clock);
      if(left>0)return spec.name+' · '+(drop.id==='ice'&&game.loadout.item==='frost'?'减速55%':spec.brief)+' '+left+'秒';
      return game.effects.find(f=>f.kind==='supply')?.title??'';
    }
    function guardianMedal(x,y,size){
      ctx.save();ctx.translate(x,y);ctx.scale(size/32,size/32);
      ctx.strokeStyle='#673820';ctx.lineWidth=1.4;
      for(const side of [-1,1]){
        ctx.fillStyle='#ac3829';ctx.beginPath();ctx.moveTo(0,3);ctx.lineTo(side*9,3);
        ctx.lineTo(side*12,16);ctx.lineTo(side*7,13);ctx.lineTo(side*3,17);ctx.closePath();ctx.fill();ctx.stroke();
      }
      for(const [r,color] of [[13,'#f8cc63'],[10,'#814121']]){
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,-2,r,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      ctx.fillStyle='#ffe395';ctx.beginPath();ctx.moveTo(-7,-6);ctx.lineTo(-3,-3);ctx.lineTo(0,-8);
      ctx.lineTo(3,-3);ctx.lineTo(7,-6);ctx.lineTo(5,1);ctx.lineTo(-5,1);ctx.closePath();ctx.fill();ctx.fillRect(-5,2,10,1.5);
      ctx.restore();
    }
    function expeditionResults(){
      const s=game.stats,parts=[];
      if(s.repaired)parts.push('修复'+s.repaired+'点');
      if(s.fractures)parts.push('裂损'+s.fractures+'次');
      if(s.relays)parts.push('接力'+s.relays+'次'+(s.relayKills?'·击败'+s.relayKills+'兵':''));
      if(s.freezes)parts.push('冻结'+s.freezes+'次');
      return parts.join(' · ');
    }
    function fieldLoot(){
      if(game?.field?.salvage&&game.lootReward?.item==='breaker'&&!game.lootReward.duplicate&&profile.item!=='breaker')return 'breaker';
      if(game?.level===7&&game.wave===0&&profile.fieldRecords&&profile.unlocks.includes('splinter')&&profile.item!=='splinter')return 'splinter';
    }
    function fieldLootCard(){
      const castle=CitadelView.project(view,game.home),w=Math.min(246,ui.safe.w),h=103;
      const {x,y}=kingdomBuildTray(w,h,{x:castle.x,y:castle.y-80},ui.safe,[{x:castle.x-62*view.k,y:castle.y-100*view.k,w:124*view.k,h:174*view.k}],[],[]);
      drawKingdomBattlePanel(ctx,x,y,w,h,false,true);
      const item=fieldLoot(),gear=CitadelConfig.items[item];
      fit(item==='breaker'?'断援缴获 · 破城铁矢':'盾车护送 · 试用碎盾弹头',x+12,y+17,w-24,16,KINGDOM_UI.gold);
      fit(item==='breaker'?'永久保留 · 拆车部件伤害＋60%':gear.detail,x+12,y+39,w-24,11,KINGDOM_UI.cream);
      button('field-equip',`装备${gear.name}`,x+10,y+50,w-20,44,{primary:true});
    }
    function roadPanel(){
      const start=ui.hud.buttons.find(b=>b.id==='start'),ids=['auto',...game.lanes],cols=ids.length>4?3:2,rows=Math.ceil(ids.length/cols),w=Math.min(360,width-insets.left-insets.right-24),h=110+rows*50;
      const x=width-insets.right-12-w,y=Math.max(insets.top,insets.capsule?.bottom?insets.capsule.bottom+5:0,Math.min(start.y-h-8,height-insets.bottom-h-8)),gap=5,bw=(w-20-(cols-1)*gap)/cols;
      controls=controls.filter(c=>c.x+c.w<=x||c.x>=x+w||c.y+c.h<=y||c.y>=y+h);
      drawKingdomBattlePanel(ctx,x,y,w,h);controls.push({id:'routes-surface',label:'道路调度面板',x,y,w,h,disabled:true});
      const c=game.command;drawKingdomText(ctx,c?`集火4秒 · 本波剩${c.charges}次`:'优先道路',x+12,y+22,14,KINGDOM_UI.gold,'left');button('routes-close','关闭',x+w-58,y+2,52,44);
      const options=CitadelModel.focusOptions(game),focus={hull:'拆车架',horn:'断援军',cannon:'废投石'}[options.includes(game.focus)?game.focus:'hull'],intel=CitadelModel.battleIntel(game);
      const tw=(w-24-10)/3;
      const spoils=game.field&&!game.trial&&game.level>=4&&game.wave===3&&!game.field.seized;
      const canSeizeShield=spoils&&CitadelModel.availableSpoil(game,'shield');
      const goal=spoils&&CitadelConfig.legendGoal(game.level);
      const preview={hull:canSeizeShield?'锁木盾 · 震停近兵':'',horn:'锁兵舱 · 双队援军',cannon:'锁炮架 · 追加3箭'};
      if(goal&&CitadelModel.availableSpoil(game,goal.part))preview[goal.part==='shield'?'hull':goal.part]='点锁 · '+goal.name;
      ['hull','horn','cannon'].forEach((id,i)=>button('target:'+id,{hull:'拆车架',horn:'断援军',cannon:'废投石'}[id],x+12+i*(tw+5),y+42,tw,44,{selected:(options.includes(game.focus)?game.focus:'hull')===id,disabled:!options.includes(id)||c?.remaining>0,detail:!options.includes(id)?'当前无此部件':c?.remaining>0?'本次集火中':spoils&&game.field.wanted===CitadelModel.spoilKind(id)?'已锁定 · 点取消':spoils&&preview[id]?preview[id]:(options.includes(game.focus)?game.focus:'hull')===id?'当前目标':'点选不耗次数'}));
      const shieldRush=game.level===6&&game.assault?.fieldPressure;
      const support=CitadelModel.supportWave(game);
      const orderTip=game.machines.some(m=>m.bond)?'废炮断支援 · 击破一兽，另一兽狂暴快装':
        game.machines.some(m=>m.boss==='crown')?'炮架保护车身 · 废炮后残血脱甲，破盾止冲':
        game.machines.some(m=>m.boss==='fortress')?'双舱护甲60% · 瞄准兵舱伤害翻倍':game.machines.some(m=>m.boss==='beast')?'瞄准投石架 · 第二发前拆架可削弱冲锋盾':support?.part==='horn'?('集火号角'+(support.bonus===200?'伤害×3':'增伤60%')+' · 拆掉后停止增援'):support&&game.level===11?'集火破盾增伤50% · 碎盾弹头无视护卫减伤':support?.roles.includes('drum')?'战鼓加速附近步兵 · 冻结或击败可中止':game.assault?.expedition&&game.level===18?'蓄势或冲锋时集火该路 · 破盾增伤70%':game.assault?.fieldBatteries&&game.loadout.item==='frost'?'选择废投石 · 寒霜集火能拖慢发射':game.assault?.fieldFlanks?'点侧路集火优先拦截金标快兵':c?'选目标不扣次数 · 点道路才集火，其他路减防':'先选拆解目标 · 再选优先道路';
      const lock=game.field?.wanted;
      fit(lock?'锁定'+CitadelConfig.spoilsOfWar[lock].name+(!c?' · 选该路优先迎敌或齐射':c.charges?' · 集火或齐射拆下可反击':' · 齐射期间拆下可反击'):shieldRush?(support?'集火破盾增伤65% · 寒霜集火可在最后2秒断冲':game.assault.fieldPressure===2?'寒霜集火 · 蓄势剩2秒或冲锋时可止冲':'集火木盾可停冲 · 寒霜可减轻撞击'):orderTip,x+12,y+98,w-24,10,KINGDOM_UI.cream);
      ids.forEach((id,i)=>{
        const inRange=CitadelModel.orderAvailable(game,id),disabled=!!c&&id!=='auto'&&(game.phase!=='wave'||c.remaining>0||c.charges===0||!inRange);
        const row=intel.find(r=>r.lane===id),detail=id==='auto'?(c?'撤回不返还次数':'自动轮流迎敌'):row.brief;
        const allocation=row?`${row.infantry}兵${row.vehicles}车·${row.heads}座${row.focused?'集火':c?.remaining>0?'留守':'迎敌'}`:c?.remaining>0?'立即恢复各路分守':`共${game.heads.length}座武器`;
        button(`lane:${id}`,id==='auto'?(c?'恢复分守':'自动'):CitadelConfig.directions[id].name,x+10+i%cols*(bw+gap),y+110+Math.floor(i/cols)*50,bw,46,{selected:c?c.lane===id||id==='auto'&&!c.lane:game.priority===id,disabled,detail,subdetail:allocation});
      });
    }
    const capped=()=>profile.fieldRecords&&CitadelConfig.growthLimit(profile)<CitadelConfig.expeditionRank;
    function pursuitHint(){
      if(!profile.fieldRecords||profile.attack<6)return '';
      const current=CitadelConfig.pursuit(profile.attack),next=CitadelConfig.pursuits.find(t=>t.rank>profile.attack);
      return (current?current.title+' · '+current.detail+'。':'')+(next?'攻击Lv.'+(next.rank+1)+' · '+next.title+'。':'')+'每波一次，齐射期间拆盾、号角或投石架触发。';
    }
    function growthProgress(){const {next}=CitadelConfig.growthOutlook(profile);return next?`下次${next.name} · ${next.effect} · 工料${next.materials}/${next.cost}`:capped()?'本章满级 · 守住第15关继续成长':'城防已满级 · 换装重守挑战30城防';}
    function goalText(){
      if(!game.objective)return '';
      const g=CitadelConfig.replayGoal(game.level),advanced=game.objective.advancedLimit!==undefined&&CitadelProgress.replayStatus(profile,g).base;
      return `重守${advanced?'进阶':'基础'} · ${g.name} ≤${advanced?game.objective.advancedLimit:game.objective.limit}${g.unit}`;
    }
    function scouting(){return CitadelConfig.scout(game.level,Math.min(3,game.wave+1),game.seed,game.pattern,!!profile.fieldRecords);}
    function forecast(){
      const info=scouting();return info.headline+' · '+info.details;
    }
    function growthAttributes(x,y,w,h,dark){
      const values=[['攻击',`Lv.${profile.attack+1}`,`箭力${CitadelConfig.power(profile.attack)}`],['攻速',`Lv.${profile.speed+1}`,`${(1/CitadelConfig.interval(profile.speed,profile.heads)).toFixed(2)}轮/秒`],['武器位',`${profile.heads}/4座`,CitadelConfig.usesArtillery(profile)?`1炮＋${profile.heads-1}弩`:`${profile.heads}座弩`]];
      values.forEach(([name,rank,effect],i)=>{const left=x+i*(w+6),color=dark?KINGDOM_UI.cream:KINGDOM_UI.ink;if(dark)drawKingdomBattlePanel(ctx,left,y,w,h);else rect(left,y,w,h,'#f4dfa9',KINGDOM_UI.bronze);
        text(name,left+w/2,y+h*.19,11,dark?KINGDOM_UI.gold:KINGDOM_UI.ink,'center',true);
        text(rank,left+w/2,y+h*.5,16,color,'center',true);
        fit(effect,left+w/2,y+h*.83,w-6,11,color,'center');});
    }
    function upgradeTray(){
      const anchor=CitadelView.project(view,{x:game.home.x,y:game.home.y-30}),home=CitadelView.project(view,game.home),w=Math.min(ui.safe.w,ui.safe.w<740?260:330),h=Math.min(158,ui.safe.h);
      const castle={x:home.x-70*view.k,y:home.y-105*view.k,w:140*view.k,h:195*view.k};
      const p=kingdomBuildTray(w,h,anchor,ui.safe,[...ui.hud.buttons,castle,...[ui.hud.map,ui.hud.status,ui.hud.title].filter(Boolean)],[],[]);
      drawKingdomBattlePanel(ctx,p.x,p.y,p.w,p.h);controls.push({id:'upgrade-surface',label:'城防强化面板',...p,disabled:true});
      drawKingdomText(ctx,'城防工坊',p.x+12,p.y+18,14,KINGDOM_UI.gold,'left');
      const gap=5,bw=(p.w-20-2*gap)/3;
      growthAttributes(p.x+10,p.y+34,bw,51,true);
      fit(growthProgress(),p.x+10,p.y+96,p.w-20,10,KINGDOM_UI.muted);
      const y=p.y+p.h-48;
      if(profile.fieldRecords){
        const bw=(p.w-90)/2;
        button('equipment','军械配装',p.x+10,y,bw,44);
        button('flags','战旗收藏',p.x+15+bw,y,bw,44,{detail:CitadelConfig.standard(game.standard)?.name??'王国珍藏馆'});
        button('shop-close','收起',p.x+p.w-70,y,60,44);
      }else{
        button('equipment','军械配装',p.x+10,y,p.w-94,44);button('shop-close','收起',p.x+p.w-78,y,68,44);
      }
    }
    const refitGain=r=>game.refit?.version!==4&&r.slow&&profile.item==='frost'?`${r.slowFactor?`减速${Math.round((1-r.slowFactor)*100)}% · `:'寒霜延长至'}${2+r.frostExtra}秒`:r.gain;
    // Show two full-size choices. The third remains free, even without video.
    function compareCards(p,cards,final){
      if(!game.training?.evolution)return cards;
      const pool=cards.slice();
      if(final){
        const base=CitadelConfig.school(game.refit?.selected);
        const match=pool.findIndex(id=>CitadelConfig.blueprints[id].school===base);
        if(match===2)[pool[1],pool[2]]=[pool[2],pool[1]];
      }
      const hidden=pool[(compareIndex+2)%3];
      const name=(final?CitadelConfig.blueprints:CitadelConfig.evolutions)[hidden].name;
      button('compare','换一张看',p.x+p.w-128,p.y+10,110,45,{detail:'免费 · '+name});
      return [pool[compareIndex],pool[(compareIndex+1)%3]];
    }
    function evolutionPanel(){
      const p=panel(780,338),cards=compareCards(p,game.refit.offer,false);
      const w=(p.w-28)/cards.length-10,y=p.y+64,h=p.h-126,small=h<165;
      const evolved=game.training?.evolution;
      const held=CitadelConfig.cargo[game.haul?.held];
      text('战地强化',p.x+19,p.y+24,21,KINGDOM_UI.ink,'left',true);
      if(evolved)fit('Lv.'+game.training.level+' 选系 · Lv.4 强化副弩',p.x+126,p.y+24,p.w-263,13,'#795322');
      else fit(game.level>=4&&!game.trial?'本关后两波 · 末波缴获＋齐射觉醒':'三选一 · 仅本关后两波生效',p.x+p.w-20,p.y+24,p.w-145,13,'#795322','right');
      const aid=game.replayEvent??game.aid;
      const event=aid?(game.aid?'王国来援':'重守')+' · 第二波首次齐射触发'+CitadelConfig.encounters[aid]+'   ':'';
      const bounty=CitadelConfig.bounties[game.training?.bounty];
      fit((bounty?bounty+' · 选路或齐射击杀，胜利加2碎片   ':'')+event+'下一波 · '+scouting().headline,p.x+20,p.y+47,p.w-(evolved?160:40),12,KINGDOM_UI.ink);
      for(const [i,id] of cards.entries()){
        const r=CitadelConfig.evolutions[id],x=p.x+19+i*(w+10),cx=x+w/2;
        const index=game.refit.offer.indexOf(id),color=['#ffc168','#96e9e7','#f99c75'][index],role=({thunder:'雷霆清群',ember:'连环爆破',glacier:'冰霜控场',bind:'缠藤控场',breach:'破甲拆车',finish:'重击拆车'})[id];
        drawKingdomBattlePanel(ctx,x,y,w,h,false,true);
        const pair=CitadelConfig.pairing(profile,id),needs=CitadelConfig.pairHint(id);
        const cy=y+h*.15;
        const awakening=game.level>=4&&!game.trial?CitadelConfig.schools[CitadelConfig.school(id)]:null;
        if(pair){
          ctx.save();ctx.strokeStyle=KINGDOM_UI.gold;ctx.lineWidth=2;
          ctx.strokeRect(x+3,y+3,w-6,h-6);ctx.restore();
          for(const side of [-1,1])drawKingdomGlyph(ctx,'rally',cx+side*34,cy,small?12:16,KINGDOM_UI.gold);
        }
        CitadelArt.pennant(ctx,cx,cy,small?25:35,['#ae6329','#358984','#a84f32'][index],['blast','frost','pierce'][index]);
        if(evolved){
          const school=CitadelConfig.schools[CitadelConfig.school(id)];
          drawKingdomText(ctx,school.name,x+30,cy,14,school.color);
          drawKingdomText(ctx,school.effect,x+w-30,cy,13,school.color);
        }else if(awakening)drawKingdomText(ctx,awakening.effect,x+w-23,cy,small?11:13,awakening.color,'center',34);
        drawKingdomText(ctx,r.name,cx,y+h*.33,small?16:19,color,'center',w-10);
        drawKingdomText(ctx,r.gain,cx,y+h*.47,small?12:14,KINGDOM_UI.cream,'center',w-10);
        drawKingdomText(ctx,r.cost,cx,y+h*.59,small?12:14,KINGDOM_UI.cream,'center',w-10);
        const line=game.level===15&&pair&&id==='breach'?'碎片扫兵，末波破盾后车架增伤25%':pair?pair.detail:needs?'搭配'+needs+'可进化':'独立生效';
        drawKingdomText(ctx,line,cx,y+h*.715,small?11:13,pair?pair.color:'#e2bd84','center',w-12);
        drawKingdomBattlePanel(ctx,x+7,y+h*.79,w-14,h*.18,false,true);
        drawKingdomText(ctx,pair?'进化 · '+pair.name:'选用 · '+role,cx,y+h*.88,small?12:14,KINGDOM_UI.gold,'center',w-20);
        controls.push({id:'refit:'+id,label:'选用'+r.name,detail:r.gain+'，'+r.cost+'，'+(pair?pair.name+'，':'')+line,x,y,w,h});
      }
      const by=p.y+p.h-54;
      if(canRefresh()){
        button('bonus-refresh',adBusy?'等待视频结果':'自选视频 · 换三张',p.x+18,by,p.w-260,44,
          {disabled:adBusy,detail:notice.startsWith('视频')?notice:'本局一次 · 将替换当前三张'});
      }else if(game.refit.refreshed)fit('已更换三张 · 可免费选用',p.x+20,by+23,p.w-264,12,KINGDOM_UI.ink);
      else fit(held?(held.grade??'已收取')+' · '+held.name+' · 行囊可查看':'下一关可重新选择',p.x+20,by+23,p.w-264,12,KINGDOM_UI.ink);
      button('refit-back','先看敌情',p.x+p.w-230,by,101,44);
      button('refit:stock','保持原装',p.x+p.w-119,by,101,44);
    }
    function blueprintPanel(){
      const p=panel(780,338),offer=compareCards(p,CitadelConfig.blueprintOffer(game.level,game.seed),true);
      const evolved=game.training?.evolution,w=(p.w-28)/offer.length-10,y=p.y+64,h=p.h-126;
      text('末波进化',p.x+19,p.y+24,21,KINGDOM_UI.ink,'left',true);
      if(evolved)fit(game.level<14?'Lv.5 定向缴获后齐射暴走':'Lv.5 龙翼 · 同系可联动缴获',p.x+126,p.y+24,p.w-263,13,'#795322');
      else fit('三选一 · 首次弩击触发，之后每4轮一次',p.x+p.w-20,p.y+24,p.w-145,13,'#795322','right');
      fit('末波 · '+scouting().headline,p.x+20,p.y+47,p.w-(evolved?160:40),12,KINGDOM_UI.ink);
      for(const [i,id] of offer.entries()){
        const d=CitadelConfig.blueprints[id],x=p.x+19+i*(w+10),cx=x+w/2;
        const school=CitadelConfig.schools[d.school],link=d.school===CitadelConfig.school(game.refit?.selected);
        drawKingdomBattlePanel(ctx,x,y,w,h,false,true);
        CitadelArt.pennant(ctx,cx,y+h*.17,Math.min(39,h*.24),['#9e432a','#367673','#294979'][i],d.glyph);
        if(evolved)drawKingdomText(ctx,school.name,x+34,y+h*.17,14,school.color);
        drawKingdomText(ctx,d.name,cx,y+h*.36,17,school.color,'center',w-12);
        drawKingdomText(ctx,d.line,cx,y+h*.52,13,KINGDOM_UI.cream,'center',w-12);
        const flow=CitadelConfig.doctrines[d.school];
        drawKingdomText(ctx,link?flow.rule:d.role,cx,y+h*.65,12,link?school.color:KINGDOM_UI.cream,'center',w-12);
        drawKingdomBattlePanel(ctx,x+7,y+h*.76,w-14,h*.19,false,true);
        drawKingdomText(ctx,link?flow.name+' · 进化伤害+25%':evolved?school.name+'龙翼 · 每4轮触发':'装入城堡',cx,y+h*.855,13,KINGDOM_UI.gold,'center',w-20);
        controls.push({id:'blueprint:'+id,label:d.name,detail:d.line+' · '+(link?flow.rule:d.role),x,y,w,h});
      }
      const by=p.y+p.h-54;
      const goal=CitadelConfig.legendGoal(game.level);
      const orders=CitadelConfig.fieldEncounter(game.level,3,game.seed,game.pattern,true).command?.charges;
      fit((orders?'集火':'道路')+'面板锁'+goal.target+' · 缴获必得'+goal.name,p.x+20,by+23,p.w-258,12,KINGDOM_UI.ink);
      button('refit-back','先看敌情',p.x+p.w-230,by,101,44);
      button('begin','原装迎击',p.x+p.w-119,by,101,44,{detail:orders?'本波'+orders+'次集火':undefined});
    }
    function refitPanel(){
      if(blueprintPending())return blueprintPanel();
      if(game.refit.version===4)return evolutionPanel();
      const p=panel(790,318),gap=10,w=(p.w-40-gap*2)/3,y=p.y+69,h=p.h-133,small=h<170;
      text('战地改装',p.x+20,p.y+25,22,KINGDOM_UI.ink,'left',true);
      fit('第2波前 · 本关余下两波生效',p.x+p.w-20,p.y+25,p.w-165,12,'#82662f','right');
      fit('下一波 · '+scouting().headline,p.x+20,p.y+49,p.w-40,13,KINGDOM_UI.ink);
      for(const [i,id]of game.refit.offer.entries()){
        const r=CitadelConfig.refitSpec(id,game.refit?.version),x=p.x+20+i*(w+gap),color=r.family==='control'?'#81b8b2':r.family==='crowd'?'#d8b263':'#b5bfa5';
        drawKingdomBattlePanel(ctx,x,y,w,h,false,true);
        drawKingdomGlyph(ctx,r.family==='siege'?'target':r.family==='crowd'?'blast':'wave',x+w/2,y+(small?16:23),small?18:26,color);
        fit(r.name,x+w/2,y+(small?38:51),w-20,small?14:17,KINGDOM_UI.gold,'center');
        const gain=refitGain(r);
        fit(gain,x+w/2,y+(small?62:78),w-20,12,KINGDOM_UI.cream,'center');
        fit(r.cost,x+w/2,y+(small?82:99),w-20,11,'#e6ab8a','center');
        const context=CitadelConfig.refitContext(id,CitadelConfig.encounter(game.level,game.wave+1,game.seed,game.pattern),profile,game.refit?.version);
        fit(context,x+w/2,y+(small?101:119),w-20,10,KINGDOM_UI.muted,'center');
        fit('点击装配',x+w/2,y+h-15,w-20,12,KINGDOM_UI.gold,'center');
        controls.push({id:'refit:'+id,label:'装配'+r.name,detail:gain+'，'+r.cost+'，'+context,x,y,w,h});
      }
      const by=p.y+p.h-54,bw=(p.w-50)/2;
      button('refit:stock','保持原装',p.x+20,by,bw,44,{detail:'不增加属性，也没有代价'});
      button('refit-back','先看敌情',p.x+30+bw,by,bw,44,{detail:'可先调整阵容再选'});
    }
    function workshop(){
      const p=panel(800,332),compact=p.h<300,left=Math.max(124,p.w*.26),rx=p.x+left+18,rw=p.w-left-36,cw=(rw-10)/2;
      text('城防工坊',p.x+20,p.y+25,22,KINGDOM_UI.ink,'left',true);
      text(`工料 ${profile.materials}`,p.x+p.w-76,p.y+25,16,'#82662f','right',true);button('shop-close','返回',p.x+p.w-60,p.y+8,44,44);
      const compare=CitadelModel.comparison(game,profile),next=level().waves[Math.min(2,game.wave)],msg=game.phase==='won'||game.phase==='lost'?`已获得城防成长保留 · ${level().name}`:`${scouting().headline} · 第${game.wave+1}波 · ${scouting().details}`;
      const reward=CitadelConfig.armoryPreview(profile,game.level);fit(compare?compare.detail:reward?`首通奖励 · ${reward.name} · ${reward.detail}`:msg,p.x+20,p.y+49,p.w-40,12);
      const vx=p.x+left*.53;
      const equipped=CitadelModel.loadout(profile);
      CitadelArt.weapon(ctx,equipped,vx+14,p.y+(compact?82:92),Math.min(.8,left/175)*(profile.heads>1?.58:.8),-Math.PI,null,0,{rocketAmmo:game.rockets?.ammo??0});
      fit(`${CitadelConfig.batteryName(equipped)} · Lv.${profile.attack+1}`,p.x+20,p.y+(compact?99:123),left-20,11,KINGDOM_UI.ink);
      controls.push({id:'formation',label:'守城阵容',detail:'点击武器预览，免费选择全弩阵或弩炮阵',x:p.x+20,y:p.y+55,w:left-20,h:compact?49:76});
      text('守城阵容',p.x+20,p.y+62,10,KINGDOM_UI.ink,'left',true);
      text('›',p.x+left-7,p.y+(compact?83:101),20,KINGDOM_UI.ink,'center',true);
      button('growth','城防成长',p.x+20,p.y+(compact?108:138),left-20,44,{detail:equipped.artillery?`1炮＋${profile.heads-1}弩 · 炮击清群`:`${profile.heads}座 · ${CitadelConfig.weaponPattern(profile)}`});
      button('loadouts','快捷配装',p.x+20,p.y+(compact?158:190),left-20,44,{detail:'拆车 · 清群 · 留敌'});
      const uw=(rw-12)/3;
      growthAttributes(rx,p.y+(compact?55:59),uw,compact?44:50,false);
      if(profile.unlocks.includes('pierce')) {
        for(const [i,id]of ['pierce','fan'].entries())button(`weapon:${id}`,CitadelConfig.weapons[id].name,rx+i*(cw+10),p.y+(compact?105:118),cw,44,{selected:profile.weapon===id});
      }else{
        button('weapon:base','守城单弩',rx,p.y+(compact?105:118),rw,44,{selected:true,detail:'首次缴获后解锁贯穿与散射'});
      }
      button('core','切换箭型',rx,p.y+(compact?155:172),cw,44,{disabled:!profile.unlocks.includes('return'),detail:{none:'普通箭',return:'回旋 · 往返命中',split:'裂箭 · 分出副箭'}[profile.core]});
      button('item','切换道具',rx+cw+10,p.y+(compact?155:172),cw,44,{disabled:!profile.unlocks.includes('frost'),detail:CitadelConfig.itemRank(profile)>1?CitadelConfig.itemName(profile):{none:'未装备',frost:'寒霜 · 减速40%',bomb:'殉爆 · 死亡波及',breaker:'铁矢 · 拆车破甲',splinter:'碎盾 · 飞片扫兵'}[profile.item]});
      if(p.h>=326){
        fit(goalText()||growthProgress(),rx,p.y+249,rw,12);
        fit(profile.heads<4?`成长目标 · ${profile.heads+1}座弩头`:profile.attack<CitadelConfig.growthLimit(profile)?'成长目标 · 更强箭力':profile.speed<CitadelConfig.growthLimit(profile)?'成长目标 · 更快装填':'复玩目标 · 30城防守住',p.x+20,p.y+249,left-20,12);
      }
      const by=p.y+p.h-(compact?50:56);
      button('levels','选择关卡',p.x+20,by,100,44);
      button('arsenal','军械与挑战',p.x+128,by,116,44);
      if(profile.fieldRecords&&p.w>=525)button('flags','战旗收藏',p.x+250,by,Math.min(118,p.w-448),44);
      const label=game.phase==='won'||game.phase==='lost'?'重守本关':`迎击第${game.wave+1}波`;
      button('begin',label,p.x+p.w-192,by,172,44,{primary:true});
    }
    function ambitionsPanel(){
      const p=panel(710,346),g=CitadelProgress.ambitions(profile),b=g.book;
      const x=p.x+16,w=p.w-32,small=p.h<300,y=p.y+45,h=(p.h-112)*.54;
      text('王国目标',x+3,p.y+24,20,KINGDOM_UI.ink,'left',true);
      fit('关旗 '+b.count+'/20   金星 '+b.stars+'/20   奖杯 '+g.trophies+'/4   精铸 '+g.masters+'/3',x+w,p.y+24,w-115,small?12:14,KINGDOM_UI.ink,'right');
      drawKingdomBattlePanel(ctx,x,y,w,h,false,true);
      const side=w*.23,mid=x+w/2;
      for(const future of [false,true]){
        const tier=future&&b.next?b.tier+1:b.tier,dragon=b.dragon||future&&!b.next;
        const cx=future?x+w-side/2:x+side/2,k=Math.min((h-26)/151,side/218);
        ctx.save();ctx.translate(cx,y+h*.43);ctx.scale(k,k);ctx.translate(0,-18);
        const earned=profile.arsenal.trophies??[],preview=future&&g.boss?[...earned,g.boss]:earned;
        CitadelArt.keep(ctx,tier,b.raised,false,preview,{dragon,forge:profile.arsenal.forge,badges:profile.arsenal.badges});ctx.restore();
        fit(future?b.next??'龙翼王城':b.formName,cx,y+h-12,side-4,small?11:13,KINGDOM_UI.gold,'center');
      }
      fit(b.dragon?'王城加冕':'首领核心 '+g.trophies+'/4',mid,y+h*.17,w-2*side,small?13:16,KINGDOM_UI.gold,'center');
      for(const [i,id] of Object.keys(CitadelConfig.coreColors).entries()){
        const lit=profile.arsenal.trophies?.includes(id),cx=mid+(i-1.5)*30;
        ctx.save();ctx.translate(cx,y+h*.39);ctx.rotate(Math.PI/4);
        rect(-6,-6,12,12,lit?CitadelConfig.coreColors[id]:'#503d28',lit?'#ffefad':'#aa8853');
        ctx.restore();
      }
      fit(g.title,mid,y+h*.63,w-2*side,small?11:13,KINGDOM_UI.cream,'center');
      fit(g.core,mid,y+h*.85,w-2*side,small?11:12,KINGDOM_UI.gold,'center');
      const row=(p.h-104-h)/3;
      [g.trophy,g.repair,'下次缴获 · '+g.skill].forEach((t,i)=>fit(t,x+4,y+h+row*(i+.55),w-8,small?12:14,i===2?'#89431e':KINGDOM_UI.ink));
      const bw=(w-21)/4;
      button('flags','战旗收藏',x,p.y+p.h-53,bw,44);
      button('gallery','王国珍藏馆',x+bw+7,p.y+p.h-53,bw,44);
      button('honors','传奇战功',x+2*bw+14,p.y+p.h-53,bw,44,{detail:'收集 '+honorCount()+'/8'});
      button('ambitions-back','返回成长',x+3*bw+21,p.y+p.h-53,bw,44,{primary:true});
    }
    const honorCount=()=> (profile.arsenal.legends?.length??0)+(profile.arsenal.honors?.length??0);
    const medalName=id=>(CitadelConfig.legends[id]??CitadelConfig.honors[id]).name;
    function honorsPanel(){
      const p=panel(730,348),x=p.x+16,w=p.w-32,y=p.y+48,h=(p.h-109)/4;
      text('传奇战功',x,p.y+25,20,KINGDOM_UI.ink,'left',true);
      fit('锁部件，选路或齐射 · 守住入藏 '+honorCount()+'/8',x+w,p.y+25,w-112,13,KINGDOM_UI.ink,'right');
      for(const [col,key] of ['legends','honors'].entries()){
        const left=x+col*(w/2+4),span=w/2-4;
        for(const [i,[id,d]] of Object.entries(CitadelConfig[key]).entries()){
          const top=y+i*h,owned=profile.arsenal[key]?.includes(id);
          drawKingdomBattlePanel(ctx,left,top,span,h-3,false,!!owned);
          drawKingdomGlyph(ctx,d.glyph??'rank',left+18,top+h*.46,19,owned?KINGDOM_UI.gold:KINGDOM_UI.muted);
          fit(d.name+' · '+(owned?'已收藏':col?'荣誉':'传奇'),left+35,top+h*.29,span-41,13,owned?KINGDOM_UI.gold:KINGDOM_UI.cream);
          const hint=col?d.rule:'第'+(i+5)+'关锁'+CitadelConfig.legendGoal(i+4).target+' · '+d.effect;
          fit(hint,left+35,top+h*.68,span-41,11,KINGDOM_UI.cream);
        }
      }
      fit('传奇只在本局生效，收藏永久保留',x,p.y+p.h-31,w-124,12,KINGDOM_UI.ink);
      button('honors-back','返回目标',x+w-116,p.y+p.h-53,116,44,{primary:true});
    }
    function vaultGain(){
      const r=game.vaultReward;
      if(!r)return '';
      const name=r.id?CitadelConfig.charms[r.id].name:'';
      return (r.duplicate?'重复 · ':name?'新宝物 · ':'')+name+(r.shards?' 碎片+'+r.shards:'');
    }
    function vaultPanel(){
      const p=panel(710,340),v=profile.arsenal.vault??{levels:{},slots:[],shards:0};
      const catalog=CitadelConfig.charms,rank=v.levels[charmId]??0,d=catalog[charmId];
      const cost=CitadelConfig.charmCost(charmId,rank),active=v.slots.includes(charmId),full=v.slots.length===2;
      const locked=game.wave>0&&game.phase==='workshop',left=p.x+16,top=p.y+52,bottom=p.y+p.h-55;
      const w=Math.floor((p.w-52)*.56/4),h=(bottom-top-8)/2,x=left+w*4+9,rw=p.x+p.w-16-x;
      text('王国宝物',left,p.y+26,21,KINGDOM_UI.ink,'left',true);
      fit('收藏 '+Object.keys(v.levels).length+'/8    碎片 '+v.shards,p.x+p.w-19,p.y+26,p.w-155,15,KINGDOM_UI.ink,'right');
      Object.entries(catalog).forEach(([id,item],i)=>{
        const n=v.levels[id],equipped=v.slots.includes(id);
        const bx=left+(i%4)*w,by=top+Math.floor(i/4)*h;
        button('charm:'+id,item.name,bx,by,w-4,h-5,{selected:id===charmId,detail:!n?'待合成':(equipped?'已装 ':'')+'Lv.'+n});
        if(equipped)rect(bx+5,by+5,6,6,'#86f8b1',null,3);
      });
      const cx=x+rw/2,spacing=Math.min(23,(bottom-top-84)/3);
      drawKingdomGlyph(ctx,d.glyph,x+12,top+13,21,'#92612e');
      fit(d.name+' · '+d.grade+(rank?' Lv.'+rank:' 未获得'),x+28,top+13,rw-28,14,KINGDOM_UI.ink);
      fit(d.effect,cx,top+13+spacing,rw,13,KINGDOM_UI.ink,'center');
      const power=n=>CitadelConfig.charmPower(charmId,n)+d.unit;
      fit(power(rank||1)+(rank&&rank<3?' → '+power(rank+1):''),cx,top+13+2*spacing,rw,15,'#83502c','center');
      const pair=CitadelConfig.bond(v.slots);
      const guide=CitadelConfig.bonds.filter(b=>b.ids.includes(charmId)).map(b=>{
        const other=b.ids.find(id=>id!==charmId);
        return catalog[other].name+'→'+b.name;
      });
      const show=pair&&pair.ids.includes(charmId);
      const hint=show?pair.name+' · '+pair.rule:guide.length?'搭配 '+guide.join(' / '):'定向缴获或用碎片合成';
      fit(hint,cx,top+13+3*spacing,rw,12,'#21583b','center');
      const bw=(rw-6)/2;
      button(active?'vault-remove':'vault-equip',active?'卸下':full?'已满':'装备',x,bottom-58,bw,46,
        {disabled:locked||!rank||!active&&full,primary:!locked&&rank&&!active&&!full,detail:full&&!active?'先卸一件':undefined});
      button('vault-forge',rank===3?'已满级':rank?'强化':'合成',x+bw+6,bottom-58,bw,46,
        {disabled:locked||!cost||v.shards<cost,detail:cost?cost+' 碎片':undefined});
      fit((pair?'联动 · '+pair.name+'   ':'已装备   ')+[0,1].map(i=>catalog[v.slots[i]]?.name??'空位').join('   /   '),left,bottom+11,p.w-166,14,KINGDOM_UI.ink);
      fit(locked?'本关配装已锁定，下关前可调整':game.vaultReward?vaultGain():'胜利可获宝物或碎片，重复转 3 碎片',left,bottom+32,p.w-166,12);
      button('vault-back',vaultReturn==='growth'?'返回成长':'返回战报',p.x+p.w-132,bottom,114,44,{primary:true});
    }
    function growthPanel(){
      const p=panel(650,332),o=CitadelConfig.growthOutlook(profile),compact=p.h<300,n=o.next;
      text('城防成长',p.x+20,p.y+27,21,KINGDOM_UI.ink,'left',true);
      fit(pursuitHint()||(CitadelConfig.artilleryCount(profile)?'炮慢装填、范围轰击，弩快射补刀；箭型影响弩，炮直击继承道具。':'工料自动投入，跨关保留；攻击Lv.7，一座弩自动进化为炮。'),p.x+20,p.y+51,p.w-40,12);
      const y=p.y+70,h=compact?68:82;
      rect(p.x+16,y,p.w-32,h,'#f4dfa9',KINGDOM_UI.bronze);
      text(n?`下次自动提升${n.name}`:capped()?'本章满级':'城防已满级',p.x+28,y+17,15,KINGDOM_UI.ink,'left',true);
      fit(n?n.effect:capped()?'守住第15关后继续成长，已攒工料保留。':'免费换装，比较拆法，挑战30城防与进阶目标。',p.x+28,y+39,p.w-56,12);
      if(n){
        const barW=Math.max(40,p.w-240);rect(p.x+28,y+h-17,barW,6,KINGDOM_UI.bronze,null,3);
        if(n.materials)rect(p.x+28,y+h-17,barW*n.materials/n.cost,6,KINGDOM_UI.green,null,3);
        fit(`${n.materials}/${n.cost}工料 · 还差${n.remaining}`,p.x+p.w-28,y+h-14,170,11,KINGDOM_UI.ink,'right');
      }
      const my=y+h+18;
      const preview=o.milestone?.profile,showForm=preview&&profile.attack>=6&&CitadelConfig.usesArtillery(profile)&&CitadelConfig.cannonForm(preview).tier>CitadelConfig.cannonForm(profile).tier;
      fit(o.milestone?`下个里程碑 · ${o.milestone.title} · 还需${o.milestone.remaining}工料`:'当前目标 · 保住城防，优化配装与拆解顺序',p.x+20,my,p.w-40,13);
      const follow=o.milestone?.pursuit;
      if(follow){
        fit('攻击 Lv.'+(follow.rank+1)+' 解锁 · '+follow.detail+'，只打射程内的敌人。',p.x+20,my+25,p.w-40,13,'#83451e');
      }else if(showForm){
        const before=CitadelModel.loadout(profile),after=CitadelModel.loadout({...profile,...preview}),ly=my+(compact?23:34),lx=p.x+p.w*.30,rx=p.x+p.w*.72;
        CitadelArt.weapon(ctx,before,lx,ly,.24,0,null,0,{reduced:true});CitadelArt.weapon(ctx,after,rx,ly,.24,0,null,0,{reduced:true});text('→',p.x+p.w*.51,ly,20,KINGDOM_UI.ink,'center',true);
        fit(CitadelConfig.cannonForm(profile).name,lx,ly+23,p.w*.4,11,KINGDOM_UI.ink,'center');fit(`预览 · ${o.milestone.title}`,rx,ly+23,p.w*.4,11,KINGDOM_UI.ink,'center');
      }else if(!compact){
        fit(o.milestone?'里程碑工料包含沿途自动提升，无需手动购买。':'已获得的火力永久保留，工料继续留存。',p.x+20,my+23,p.w-40,11);
        if(n)o.steps.slice(1).forEach((s,i)=>fit(`随后 · ${s.name} · ${s.effect}`,p.x+20,my+47+i*20,p.w-40,12));
        else fit(`基础目标 ${CitadelProgress.campaign(profile).goals}/3 · 进阶目标 ${CitadelProgress.campaign(profile).advancedGoals}/3`,p.x+20,my+47,p.w-40,12);
      }
      if(profile.fieldRecords&&!game.trial)button('vault','王国宝物',p.x+p.w/2-64,p.y+p.h-52,128,44,{detail:'装备 '+(profile.arsenal.vault?.slots.length??0)+'/2'});
      if(profile.fieldRecords)button('ambitions','王国目标',p.x+18,p.y+p.h-52,135,44);
      button('growth-back','返回工坊',p.x+p.w-140,p.y+p.h-52,120,44,{primary:true});
    }
    function formationPanel(){
      const p=panel(650,320),unlocked=!!CitadelConfig.artilleryCount(profile),w=(p.w-48)/2,y=p.y+64,h=p.h-124;
      text('守城阵容',p.x+20,p.y+25,22,KINGDOM_UI.ink,'left',true);
      fit(unlocked?'免费切换；攻击、攻速、武器位与已获装备全部保留。':'攻击Lv.7且有两座武器位时，自动解锁守城炮。',p.x+20,p.y+49,p.w-40,12);
      for(const [i,id]of ['bows','mixed'].entries()){
        const x=p.x+16+i*(w+16),chosen=(unlocked?(profile.battery??'mixed'):'bows')===id,loadout=CitadelModel.loadout({...profile,battery:id});
        rect(x,y,w,h,'#f4dfa9',chosen?KINGDOM_UI.green:KINGDOM_UI.bronze);
        text(CitadelConfig.formations[id].name,x+12,y+18,18,KINGDOM_UI.ink,'left',true);
        CitadelArt.weapon(ctx,loadout,x+w/2-12,y+(h<150?44:52),Math.min(.5,w/500),0,null,0,{reduced:true});
        fit(id==='bows'?`${profile.heads}座弩 · ${CitadelConfig.weaponPattern(profile)}`:unlocked?`1门${CitadelConfig.cannonForm(profile).name}＋${profile.heads-1}弩`:'尚未解锁',x+w/2,y+(h<150?68:83),w-16,12,KINGDOM_UI.ink,'center');
        if(h>=175)fit(CitadelConfig.formations[id].detail,x+w/2,y+105,w-16,11,KINGDOM_UI.ink,'center');
        button(`formation:${id}`,chosen?'已使用':`使用${CitadelConfig.formations[id].name}`,x+8,y+h-51,w-16,44,{selected:chosen,disabled:!unlocked});
      }
      button('formation-back','返回工坊',p.x+p.w-140,p.y+p.h-52,120,44,{primary:true});
      if(unlocked)fit((game.rockets?.ammo??0)>0?`火箭弹${game.rockets.ammo}/3 · 两阵通用 · 跨关保留`:`炮击${Math.round(CitadelConfig.power(profile.attack)*CitadelConfig.artillery.power)} · 装填${CitadelConfig.cannonReload(profile).toFixed(2)}秒`,p.x+20,p.y+p.h-30,p.w-172,11);
    }
    function loadouts(){
      const p=panel(760,332),row=(p.h-112)/3;
      text('快捷配装',p.x+20,p.y+25,22,KINGDOM_UI.ink,'left',true);
      const retry=game.phase==='lost'?CitadelModel.debrief(game):null,suggested=retry?.dominant==='stone'||retry?.dominant==='vehicle'?'siege':retry?.dominant==='infantry'?'control':null;
      const compare=CitadelModel.comparison(game,profile);
      fit(retry?`${retry.cause} · 免费换装后可重守原编队`:compare?`上局末波：${compare.equipment} · ${compare.conditions}`:'整套免费更换，基础属性继续自动成长；也可返回工坊自由搭配。',p.x+20,p.y+49,p.w-40,12);
      Object.entries(CitadelConfig.loadouts).forEach(([id,preset],i)=>{
        const y=p.y+62+i*row,missing=['weapon','core','item'].filter(k=>!profile.unlocks.includes(preset[k]));
        const selected=['weapon','core','item'].every(k=>profile[k]===preset[k]);
        rect(p.x+16,y,p.w-32,row-5,'#f4dfa9',KINGDOM_UI.bronze);
        text(preset.name+(CitadelConfig.itemRank(profile,preset.item)>1?' · Ⅱ阶':'')+(suggested===id&&!missing.length?' · 可试':''),p.x+28,y+15,14,KINGDOM_UI.ink,'left',true);
        const advance=CitadelConfig.itemRank(profile,preset.item)>1&&CitadelConfig.armoryUpgrades.find(u=>u.item===preset.item);
        fit(missing.length?`尚缺${missing.map(k=>(k==='weapon'?CitadelConfig.weapons:k==='core'?CitadelConfig.cores:CitadelConfig.items)[preset[k]].name).join('、')} · 守关或挑战获得`:advance?advance.detail:preset.detail,p.x+28,y+35,p.w-176,11);
        button(`loadout:${id}`,selected?'已装备':`装备${preset.name}`,p.x+p.w-133,y+Math.max(0,(row-44)/2),105,44,{selected,disabled:!!missing.length});
      });
      if(game.phase==='lost')button('retry-loadout','换装后重守',p.x+p.w-155,p.y+p.h-51,135,44,{primary:true,detail:'原编队 · 成长保留'});
      else button('loadouts-back','返回工坊',p.x+p.w-133,p.y+p.h-51,113,44,{primary:true});
      if(game.phase==='lost')button('loadouts-back','返回工坊',p.x+143,p.y+p.h-51,100,44);
      button('formation','守城阵容',p.x+20,p.y+p.h-51,113,44);
    }
    function keepReveal(){
      return profile.fieldRecords&&game.phase==='won'&&(game.dragonReward||game.resultMark?.priorLives===0&&profile.cleared.length%5===0);
    }
    function keepComparison(p,compact){
      const tier=CitadelConfig.keepTier(profile),cx=p.x+p.w/2,span=Math.min(118,p.w*.205);
      const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      const t=reduced?1:Math.min(1,(3-celebration)/1.45),rise=1-Math.pow(1-t,4);
      const y=p.y+(compact?91:116),size=compact?.34:.50;
      drawKingdomBattlePanel(ctx,p.x+18,y-(compact?24:37),p.w-36,compact?49:76,false,true);
      drawKingdomText(ctx,'➜',cx,y,26,KINGDOM_UI.gold);
      for(const side of [-1,1]){
        const current=side===1,x=cx+span*side,id=current||game.resultMark?.priorLives?tier:tier-1;
        ctx.save();ctx.translate(x,y+(current?(1-rise)*13:0));
        if(current&&t<1){
          ctx.globalAlpha=Math.sin(t*Math.PI);ctx.fillStyle='#ffe288';
          for(let i=0;i<16;i++){
            const a=i*Math.PI/8,d=20+t*44;
            ctx.fillRect(Math.cos(a)*d,Math.sin(a)*d*.47,3,3);
          }
        }
        ctx.globalAlpha=current?.4+.6*rise:.85;
        const k=size*(current?.74+.26*rise+.09*Math.sin(t*Math.PI):.86);
        ctx.scale(k,k);ctx.translate(0,-20);
        CitadelArt.keep(ctx,id,CitadelConfig.standard(game.standard),false,(profile.arsenal.trophies??[]).filter(key=>current||key!==game.trophyReward),
          {build:current?rise:1,dragon:current&&game.dragonKeep,forge:profile.arsenal.forge,badges:profile.arsenal.badges});ctx.restore();
        const labelX=x+(side===1?1:-1)*size*(current&&game.dragonKeep?116:84);
        if(current&&game.dragonKeep&&game.dragonReward&&!game.resultMark?.priorLives)drawKingdomText(ctx,CitadelConfig.keeps[id],labelX,y+(compact?10:13),compact?10:12,KINGDOM_UI.cream,'left',p.w/2-Math.abs(labelX-cx)-22);
        drawKingdomText(ctx,current&&game.dragonKeep?'龙翼王城':CitadelConfig.keeps[id],labelX,y-(current&&game.dragonReward&&!game.resultMark?.priorLives?9:0),compact?13:16,current?KINGDOM_UI.gold:KINGDOM_UI.cream,current?'left':'right',p.w/2-Math.abs(labelX-cx)-22);
      }
    }
    const trialName=()=>CitadelConfig.trials[game.trial.mode].name;
    function trialsPanel(){
      const p=panel(730,348),w=(p.w-44)/3,top=p.y+55,h=p.h-98;
      text('通关挑战',p.x+20,p.y+29,22,KINGDOM_UI.ink,'left',true);
      fit('满士气开局 · 只记最高连胜',p.x+126,p.y+29,p.w-369,13);
      button('trial-kit',trialKit?CitadelConfig.loadouts[trialKit].name:'沿用当前配装',p.x+p.w-232,p.y+6,136,44,{detail:'点按切换 · 仅本次挑战'});
      button('trials-back','返回',p.x+p.w-88,p.y+6,72,44);
      Object.entries(CitadelConfig.trials).forEach(([id,t],i)=>{
        const x=p.x+16+i*(w+6),cx=x+w/2;
        drawKingdomBattlePanel(ctx,x,top,w,h,false,true);
        drawKingdomGlyph(ctx,t.glyph,cx,top+h*.17,Math.min(46,h*.24),KINGDOM_UI.gold);
        fit(t.name,cx,top+h*.37,w-10,18,KINGDOM_UI.gold,'center');
        fit(t.hint,cx,top+h*.51,w-10,12,KINGDOM_UI.cream,'center');
        fit('最佳 '+(profile.trialBests?.[id]??0)+(t.loop?'':' / '+t.stages.length)+' 场',cx,top+Math.min(h*.63,h-65),w-10,13,KINGDOM_UI.gold,'center');
        button('trial:'+id,({elite:'挑战精英',boss:'迎战首领',endless:'抵御兵潮'})[id],x+8,top+h-52,w-16,44,{primary:true});
      });
      fit('挑战期间保留主线现场，退出后恢复主线库存和进度',p.x+p.w/2,p.y+p.h-25,p.w-38,13,KINGDOM_UI.ink,'center');
    }
    function trialResults(){
      const p=panel(520,252),won=game.phase==='won',{mode,round}=game.trial;
      const next=won?CitadelConfig.trialLevel(mode,round+1):undefined,done=won&&next===undefined;
      const cause=game.field.rankArmor?'金甲未破，至少3名金标兵入圈再齐射':CitadelModel.debrief(game).cause;
      text(trialName()+' · '+(done?'全胜！':won?'守住了！':'城堡失守'),p.x+20,p.y+34,22,KINGDOM_UI.ink,'left',true);
      fit('连胜 '+(won?round:round-1)+' 场   最佳 '+(profile.trialBests?.[mode]??0)+' 场   城防 '+game.lives+'/30',p.x+22,p.y+71,p.w-44,16);
      fit('击败 '+game.stats.kills+' 名敌兵 · 齐射 '+game.morale.uses+' 次 · 拆件 '+game.stats.parts+' 次',p.x+22,p.y+104,p.w-44,14);
      fit(done?'全部守住，连胜纪录已保存':won?'下一场 · '+CitadelConfig.levels[next].name+' · 城防 '+(mode==='endless'?Math.min(30,game.lives+3):30)+'/30':cause,p.x+22,p.y+145,p.w-44,14);
      const w=(p.w-48)/2;
      button('trial-leave','返回挑战',p.x+20,p.y+p.h-65,w,48);
      button(next===undefined?'trial-restart':'trial-next',next===undefined?'重新挑战':'继续迎战',p.x+28+w,p.y+p.h-65,w,48,{primary:true});
    }
    function results(){
      if(game.trial)return trialResults();
      const p=panel(620,320),compact=p.h<290,won=game.phase==='won',outcome=CitadelModel.debrief(game),loss=outcome.totals,review=CitadelModel.battleReview(game);
      const campaign=CitadelProgress.campaign(profile),chapterEnd=won&&game.level%5===4&&campaign.chapters[level().chapter].complete,guardEnd=won&&game.level===14&&campaign.guardComplete,final=won&&game.level===CitadelConfig.levels.length-1&&campaign.complete;
      const resultNotice=notice.startsWith('城防自动成长')?'':notice;
      text(final&&profile.fieldRecords?'王旗已落，远征凯旋！':final?'远征反攻完成，冰弩破围！':guardEnd?'王城守住，守卫篇完成！':chapterEnd?`${CitadelConfig.chapters[level().chapter]} · 全章守住！`:won?'守住了，城防继续成长！':'城堡失守，兵器成长保留',p.x+22,p.y+35,p.w<500?20:24,KINGDOM_UI.ink,'left',true);
      const journey=CitadelProgress.journey(game,profile),growth=journey??CitadelConfig.growthReward(game.growth,profile),loot=CitadelProgress.lootNotice(game,profile),goal=CitadelConfig.replayGoal(game.level);
      const reveal=keepReveal();
      const formPreview=growth?.major&&!compact&&!reveal;
      if(won&&profile.fieldRecords){
        const h=game.haul,stored=CitadelConfig.cargo[profile.arsenal.reserve];
        const gold=game.field?.gold?.prize,canSwap=!!gold||h?.drop&&h.reserve&&h.drop!==h.reserve&&!h.used;
        const bx=p.x+p.w-(formPreview?138:18)-130;
        button('satchel',gold&&gold!==profile.arsenal.reserve?'金箱 · 选战利品':stored?'带走'+stored.name:'查看行囊',bx,p.y+9,130,44,
          {detail:gold?(gold===profile.arsenal.reserve?'金箱已选 · 点此更换':'带走'+stored.name):canSwap?'点此更换 · 仅留一件':'王冠与战利品',selected:!!canSwap});
      }
      if(reveal)keepComparison(p,compact);
      if(formPreview)CitadelArt.weapon(ctx,CitadelModel.loadout({...profile,...(journey?.to??{})}),p.x+p.w-74,p.y+69,.34,-Math.PI,null,0,{growth:journey??game.growth,build:Math.min(1,(1-celebration/3)*3),reduced:!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches});
      const upgrade=CitadelProgress.resultEquipment(game);
      fit(upgrade?`永久获得${upgrade.name} · ${upgrade.detail}`:journey?`本次成长 · ${journey.brief}`:loot&&!growth?.major?`${loot.title} · ${growth?.levels.join(' · ')||loot.progress}`:growth?(growth.levels.join(' · ')||growth.title):`${profile.heads}座弩头 · 攻击 Lv.${profile.attack+1} · 攻速 Lv.${profile.speed+1} · 工料 ${profile.materials}`,p.x+22,p.y+(compact?60:68),p.w-(formPreview?154:44),compact?12:14);
      if(!reveal&&growth&&!upgrade&&!compact)fit((journey?'永久保留 · ':'')+growth.lines.join(' · '),p.x+22,p.y+90,p.w-44,12);
      const tierResult=game.assault?.expedition&&expeditionResults();
      const special=game.field?.awake;
      const report=special?CitadelConfig.schools[special.id].name+'觉醒 · ':game.captures?.length?'缴获'+game.captures.map(id=>CitadelConfig.badges[id].name).join('、')+' · ':'';
      const pairReport=game.stats.pairTriggers?'组合触发'+game.stats.pairTriggers+'次 · ':'';
      const combo=game.stats.bestCombo>=10?'最高'+game.stats.bestCombo+'连杀 · ':'';
      const salute=game.field?.fury?furyReport(game.field.fury):game.morale?.uses?`齐射${game.morale.uses}次 · 期间击败${game.morale.kills}兵 · 拆${game.morale.parts}件`:'';
      const awards=game.medals?.map(medalName).join('、');
      if(won&&game.field&&!reveal){
        const score=(game.lives===30?'完美守城':'城防 '+game.lives+'/30')+' · 击败 '+game.stats.kills+'兵 · 拆车 '+game.stats.machines+'台 · 最高 '+(game.stats.bestCombo??0)+' 连杀';
        fit(score,p.x+22,p.y+(compact?86:109),p.w-44,compact?13:15,KINGDOM_UI.ink);
      }else if(!reveal)fit(report+pairReport+combo+(salute?`${salute} · ${tierResult||'共击败'+game.stats.kills+'兵'}`:tierResult?`击败 ${game.stats.kills}名 · 拆车 ${game.stats.machines}台 · ${tierResult}`:`击败 ${game.stats.kills}名 · 拆车 ${game.stats.machines}台 · ${game.stats.hornBreaks}处断援 · ${game.stats.explosions}次殉爆${game.stats.maxBlastKills>=2?` · 一爆${game.stats.maxBlastKills}杀`:''}`),p.x+22,p.y+(compact?86:109),p.w-44,compact?12:14);
      if(!reveal&&(!resultNotice||!compact))fit(won&&awards?'新收藏 · '+awards:review?review.fact:`城防损失：漏兵 ${loss.infantry} · 撞城 ${loss.vehicle} · 投石 ${loss.stone}${outcome.legacy?` · 旧档历史 ${outcome.legacy}`:''}${outcome.worst?` · ${CitadelConfig.directions[outcome.worst.lane].name}最多`:''}`,p.x+22,p.y+(compact?109:140),p.w-44,compact?11:12);
      const value=game.objective?CitadelConfig.goalValue(game,goal):0;
      const goalResult=won&&game.objective?`${goal.name} ${value}${goal.unit} · 基础${value<=game.objective.limit?'达成':'未达'}${game.objective.advancedLimit!==undefined?` · 进阶${value<=game.objective.advancedLimit?'达成':'未达'}`:' · 本局仅记基础'}`:won&&goal?`已开放重守目标 · ${goal.rule}`:outcome.advice;
      const promotion=reveal?{title:'城堡进阶 · '+CitadelProgress.collection(profile).formName,detail:awards?'新收藏 · '+awards:'集齐'+profile.cleared.length+'面关旗 · 新外观已启用'}:null;
      const decorated=final&&profile.fieldRecords,achievement=decorated?{title:'王国守护者勋章',detail:reveal&&awards?'新收藏 · '+awards:game.machines.some(m=>m.boss==='crown'&&m.dead&&!m.leaked)?'黑冠解体 · '+CitadelProgress.collection(profile).formName:'已收藏 · '+CitadelProgress.collection(profile).formName}:promotion??CitadelProgress.highlight(game);
      if(achievement){
        const y=p.y+(compact?130:163);drawKingdomBattlePanel(ctx,p.x+18,y-12,p.w-36,24,false,true);
        if(decorated)guardianMedal(p.x+32,y,21);else drawKingdomGlyph(ctx,'rally',p.x+32,y,15,KINGDOM_UI.gold);
        fit(`${achievement.title} · ${achievement.detail}`,p.x+47,y,p.w-64,compact?11:12,KINGDOM_UI.gold);
      }else fit(!won&&game.field?.rankArmor?'金甲未破 · 留齐射到至少3名金标兵入圈':game.previousBattle?`同编队城防 ${game.previousBattle.lives} → ${game.lives} · 来援 ${game.previousBattle.reinforcements} → ${game.stats.reinforcements} · 投石 ${game.previousBattle.stoneHits} → ${game.stats.castleHits}`:review?review.detail:won?goalResult:outcome.cause,p.x+22,p.y+(compact?130:163),p.w-44,compact?11:12);
      if(!compact&&!resultNotice)fit(`本关战斗 ${game.clock.toFixed(1)}秒 · 来援 ${game.stats.reinforcements}名 · ${game.stats.splinterHits?`碎盾波及${game.stats.splinterHits}兵 · 击败${game.stats.splinterKills}兵`:(game.stats.rocketShots??0)>0?`火箭${game.stats.rocketShots}发 · 一发最多${game.stats.maxRocketKills??0}杀`:(game.stats.cannonShots??0)>0?`炮击${game.stats.cannonShots}发 · 一炮最多${game.stats.maxCannonKills??0}杀`:final?`完美守城 ${campaign.perfect}/${CitadelConfig.levels.length}`:game.level>=15?`裂损${game.stats.fractures??0} · 接力${game.stats.relays??0} · 冻结${game.stats.freezes??0}`:'可换配装比较拆法'}`,p.x+22,p.y+185,p.w-44,12);
      const nextAction=CitadelProgress.resultNext(game,profile),w=(p.w-54)/2,y=p.y+p.h-(compact?102:108);
      const equipReward=won&&upgrade&&profile.item!==upgrade.item;
      const flags=profile.fieldRecords&&won,flagW=flags?Math.min(218,p.w*.4):0;
      const actionX=p.x+20+(flags?flagW+8:0),actionW=p.x+p.w-20-actionX;
      const cash=!equipReward&&canWatchBonus(),part=!equipReward&&canWatchBonus('part');
      const shards=!equipReward&&!cash&&!part&&canWatchBonus('shards');
      const polish=!equipReward&&!cash&&!part&&!shards&&canWatchBonus('polish'),bonusAvailable=cash||part||polish||shards;
      const rewardDetail=game.vaultReward&&(equipReward||bonusAvailable)?vaultGain():undefined;
      const hasNext=game.level<CitadelConfig.levels.length-1;
      if(won&&hasNext){
        button('next',`工坊 · 前往第${game.level+2}关`,p.x+20,y,w,48,{primary:nextAction?.kind!=='equip',detail:guardEnd?'远征开放 · 成长上限18阶':nextAction?.detail});
        button('workshop','查看永久城防',p.x+34+w,y,w,48,{detail:rewardDetail||'可换装 · 重守原编队'});
      }else{
        const bw=(p.w-56)/3;
        button(final?'campaign':'workshop',final?'远征战绩':'调整配装',p.x+20,y,bw,48,{primary:nextAction?.kind!=='equip',detail:nextAction?.detail});
        button(won?'workshop':'retry',won?'换装重守':'重新守城',p.x+28+bw,y,bw,48,{detail:!won?'原编队 · 从第1波开始':rewardDetail});
        button('levels','选择关卡',p.x+36+bw*2,y,bw,48);
      }
      if(flags){
        const book=CitadelProgress.collection(profile),flag=CitadelConfig.standard(game.standardReward);
        if(game.masteryReward)button('gallery','王国珍藏馆',p.x+20,p.y+p.h-53,flagW,44,{primary:true,detail:'新获重守金章'});
        else if(game.trophyReward)button('gallery','王国珍藏馆',p.x+20,p.y+p.h-53,flagW,44,{primary:true,detail:'新藏品 · '+CitadelConfig.trophies[game.trophyReward].name});
        else button('flags','战旗收藏',p.x+20,p.y+p.h-53,flagW,44,{primary:!!flag,detail:flagResult()});
        if(!equipReward&&!bonusAvailable){
          const compare=game.previousBattle?'同编队城防 '+game.previousBattle.lives+' → '+game.lives+' · 来援 '+game.previousBattle.reinforcements+' → '+game.stats.reinforcements:'';
          const crown=game.haul?.found==='relic'?relicText(true):'';
          const installed=game.captures?.map(id=>id==='drum'?'战鼓入城 · 再缴获加速6秒':'修理铺入城 · 再缴获最多修3点').join(' · ');
          const gain=installed||(game.forgeReward?'永久安装 · '+forgeLabel(game.forgeReward):flag?flag.name+' · 新关首箱必出史诗或传说':flagHint()||crown||compare||review?.advice||book.formName+' · '+(book.next?'再收'+book.remaining+'面关旗进阶':'已加冕'));
          if(game.vaultReward){
            const extra=installed||game.forgeReward||flag;
            button('vault',extra?'王国宝物 · '+vaultGain():'王国宝物',actionX,p.y+p.h-53,actionW,44,{detail:extra?gain:vaultGain()});
          }
          else fit(gain,actionX+actionW/2,p.y+p.h-31,actionW,compact?11:13,KINGDOM_UI.ink,'center');
        }
      }
      if(canResumeBattle())button('continue-battle',adBusy?'等待视频结果':'自选视频 · 恢复12城防',actionX,p.y+p.h-53,actionW,44,
        {disabled:adBusy,detail:'本局一次 · 原地续战，圈内敌军停步4秒'});
      else if(equipReward)button('reward-equip',`装备${upgrade.name}`,actionX,p.y+p.h-53,actionW,44,{primary:true});
      else if(!bonusAvailable&&!flags)fit(game.previousBattle?`同编队城防 ${game.previousBattle.lives} → ${game.lives} · 来援 ${game.previousBattle.reinforcements} → ${game.stats.reinforcements} · 战力与掉落延续`:review?review.advice:!won?outcome.advice:(game.stats.rocketShots??0)>0?`火箭${game.stats.rocketShots}发 · 击败${game.stats.rocketKills??0}名 · 最佳${game.stats.maxRocketKills??0}杀 · 余弹${game.rockets?.ammo??0}发保留`:game.level>=15&&((game.stats.fractures??0)+(game.stats.relays??0)+(game.stats.freezes??0)>0)?`本关裂损${game.stats.fractures??0}次 · 印记接力${game.stats.relays??0}次 · 冻结${game.stats.freezes??0}次`:journey&&won?growthProgress():loot?`${loot.brief} · ${loot.progress}`:compact?`${game.clock.toFixed(1)}秒 · 来援${game.stats.reinforcements}名 · 换装重守挑战30城防`:game.lives<30?'换套配装重守，挑战30城防；永久成长保留。':'已获得的攻击、攻速、箭型与道具会保留。',p.x+p.w/2,p.y+p.h-30,p.w-44,12,'#6d573f','center');
      if(bonusAvailable){if(!bonusOffers.has(game.runId)){bonusOffers.add(game.runId);diagnostics?.count('bonus-offer');}
        const bw=cash&&part?(actionW-6)/2:actionW;
        if(shards)button('bonus-shards',adBusy?'等待视频结果':'自选视频 · 额外3碎片',actionX,p.y+p.h-53,actionW,44,{disabled:adBusy,detail:vaultGain()+' 已入库'});
        if(polish)button('bonus-polish',adBusy?'等待视频结果':'自选视频 · 本关宝箱升阶',actionX,p.y+p.h-53,actionW,44,
          {disabled:adBusy,detail:'下次重守缴获 · '+CitadelConfig.prizes[game.field.prize].grade+' → '+CitadelConfig.prizes[game.field.prize+1].grade});
        if(part)button('bonus-part',adBusy?'等待视频结果':'自选视频 · 部件+1',actionX+actionW-bw,p.y+p.h-53,bw,44,{disabled:adBusy,detail:forgeLabel(game.forgeReward)});
        if(cash)button('bonus',adBusy?'等待视频结果':profile.fieldRecords?'自选视频 · 额外60工料':'看视频 · 额外60工料',actionX,p.y+p.h-53,bw,44,{disabled:adBusy,detail:CitadelProgress.bonusOutlook(profile)});}
      if(resultNotice){
        const y=p.y+(reveal?(compact?130:163):compact?109:185);
        if(reveal)drawKingdomBattlePanel(ctx,p.x+18,y-12,p.w-36,24,false,true);
        fit(resultNotice,p.x+27,y,p.w-54,12,reveal?KINGDOM_UI.gold:'#92572f');
      }
    }
    function canResumeBattle(){
      return !!window.kingdomWatchRewardedVideo&&CitadelModel.canContinue(game);
    }
    function canRefresh(){
      return !!window.kingdomWatchRewardedVideo&&game.wave===1&&refitPending()&&game.refit.version===4&&!game.trial&&!game.refit.refreshed;
    }
    function canWatchBonus(kind='materials'){
      if(game.trial||profile.fieldRecords&&game.continued||game.phase!=='won'||!window.kingdomWatchRewardedVideo||profile.bonusClaims.includes(game.runId+':bonus'))return false;
      if(kind==='shards')return !!game.vaultReward?.duplicate;
      if(kind==='polish')return !!game.field?.seized&&game.field.prize<3&&!profile.arsenal.polished?.includes(game.level);
      if(kind==='part')return !!game.forgeReward&&profile.arsenal.forge[game.forgeReward]<3;
      const next=CitadelConfig.nextGrowth(profile);
      return !!next&&(!profile.fieldRecords||game.level>=2&&next.cost-profile.materials<=60);
    }
    async function watchBonus(kind){
      const resume=kind==='continue',refresh=kind==='refresh';
      if(!(refresh?canRefresh():resume?canResumeBattle():canWatchBonus(kind))||!save())return;
      const runId=game.runId;adBusy=true;paused=true;notice='';draw();
      diagnostics?.count('bonus-request');
      try{const result=await window.kingdomWatchRewardedVideo();
        diagnostics?.count(`bonus-${['completed','skipped'].includes(result)?result:'unavailable'}`);
        if(refresh){
          if(result==='completed'&&game.runId===runId)protect(()=>{
            const reward=store.refreshOffer(runId,true);
            if(!reward.ok)return;
            compareIndex=0;adopt(reward.profile);notice='';diagnostics?.count('bonus-granted');sound('build');
          });
          else notice=result==='skipped'?'视频未看完 · 原选项保留':'视频暂不可用 · 可直接选用';
        }else if(resume&&result==='completed'&&game.runId===runId){
          protect(()=>{
            const reward=store.continueBattle(runId,true);
            if(!reward.ok)return;
            adopt(reward.profile);screen='battle';routesOpen=false;
            paused=!!document.hidden;lastTime=null;accumulator=0;
            diagnostics?.count('bonus-granted');sound('build');
          });
        }else if(result==='completed'&&game.runId===runId){protect(()=>{const reward=store.claimBonus(game,`${runId}:bonus`,true,kind);if(reward.ok){adopt(reward.profile);if(game.dragonReward)celebration=3;notice=kind==='shards'?'额外3碎片已入库':kind==='polish'?'宝箱已升阶 · 本关重守缴获时生效':kind==='part'?forgeLabel(game.forgeReward)+'，已保存':'额外获得60工料，已保存';diagnostics?.count('bonus-granted');}});}
        else if(resume)notice=result==='skipped'?'未看完，续战机会保留':'视频暂不可用，可免费重新守城';
        else notice=result==='skipped'?'未看完，没有发放额外奖励':'视频暂不可用，可直接继续守城';
      }catch(e){diagnostics?.count('bonus-unavailable');notice=refresh?'视频暂不可用 · 可直接选用':e.message??'视频暂不可用，可直接继续守城';}
      adBusy=false;draw();schedule();
    }
    function flagHint(){
      if(!profile.fieldRecords)return '';
      const c=CitadelProgress.flagChallenge(game);
      return c&&!profile.arsenal.standards?.includes(c.flag.id)?c.flag.name+' · '+c.flag.rule:'';
    }
    function flagResult(){
      const book=CitadelProgress.collection(profile),challenge=CitadelProgress.flagChallenge(game);
      const first=game.resultMark?.priorLives===0;
      if(game.dragonReward)return '新外观 · 龙翼王城';
      if(game.standardReward)return '新获'+CitadelConfig.standard(game.standardReward).name+(game.standard===game.standardReward?' · 已装备':' · 可装备');
      if(challenge&&!book.owned.includes(challenge.flag.id))return challenge.status;
      if(first&&book.count%5===0)return '新外观 · '+book.formName;
      return '关旗 '+book.count+'/20 · 金星 '+book.stars;
    }
    function flagAction(flag){
      if(profile.arsenal.standards?.includes(flag.id)){
        if(!['won','lost','workshop'].includes(game.phase))return '战斗中不可换旗';
        return (game.standard===flag.id?'卸下':'装备')+flag.name;
      }
      if(profile.unlocked<flag.level)return '第'+(flag.level+1)+'关开放';
      return game.level===flag.level&&game.phase==='workshop'?'返回本关挑战':'挑战第'+(flag.level+1)+'关';
    }
    function visitFlag(id){
      const flag=CitadelConfig.standard(id);
      if(!flag)return;
      if(profile.arsenal.standards?.includes(id)){
        const next=game.standard===id?null:id;
        protect(()=>{
          const result=store.raiseStandard(game,next);
          if(result.ok){
            adopt(result.profile);sound('build');
            notice=next?flag.name+'已装备 · 齐射时生效':'已卸下战旗';
          }
        });
      }else if(flag.level<=profile.unlocked){
        if(game.level===flag.level&&game.phase==='workshop'){
          screen=refitPending()?'refit':'workshop';shopOpen=false;paused=false;
        }else chooseLevel(flag.level);
      }
    }
    function satchelPanel(){
      const p=panel(692,354),small=p.h<310,x=p.x+17,w=p.w-34;
      const h=game.haul,won=game.phase==='won',bag=profile.arsenal.reserve;
      const {count,rank}=CitadelConfig.relics(profile);
      const selected=won?bag:h?.held,choice=h?.drop&&h.reserve&&h.reserve!==h.drop&&!h.used;
      const title=won?'带往下一关':'王国行囊';
      text(title,x,p.y+27,small?19:22,KINGDOM_UI.ink,'left',true);
      const hint=won?'只留一件 · 离开后确定':!game.wave?'首波拆车后，波间可换用存货':h?.used?'本关道具已使用':'波间可换 · 每关使用一次';
      fit(hint,x+115,p.y+27,w-210,small?12:14);
      button('satchel-back','返回',p.x+p.w-92,p.y+6,76,44);
      const prize=won&&game.field?.gold?.prize;
      const y=p.y+56,cw=prize?(w-20)/3:(w-10)/2,ch=Math.round((p.h-125)*.55);
      const previous=h?h.reserve:bag;
      for(const [i,id] of [h?.drop,previous,...(prize?[prize]:[])].entries()){
        const left=x+i*(cw+10),cx=left+cw/2,item=CitadelConfig.cargo[id],spent=i<2&&h?.used&&!!h.fromReserve===!!i;
        const active=id&&id===selected&&!spent&&(i===2||h?.drop!==previous||i===(won?1:0));
        const available=prize?item&&!spent&&id!==selected&&!(i===0&&id===previous):choice&&id!==selected;
        drawKingdomBattlePanel(ctx,left,y,cw,ch,false,!!active);
        const color=item?.color??KINGDOM_UI.muted;
        if(item)CitadelArt.coffer(ctx,left+26,y+ch*.45,id,small?.8:1.05);
        fit((i===2?'黄金运输车':i?'上关保留':'本关缴获')+(item?' · '+(item.grade??'稀有'):''),left+50,y+ch*.18,cw-57,small?11:12,color);
        drawKingdomText(ctx,item?.name??(i?'空位':'待拆车'),left+50,y+ch*.43,small?15:18,KINGDOM_UI.cream,'left',cw-55);
        fit(item?.brief??(i?'守住后可存一件':'首波击毁战车获取'),left+50,y+ch*.66,cw-56,small?11:13,KINGDOM_UI.cream);
        const status=spent?'已使用':!item?'':available?(won?'点选带走':'点选换用'):active?(won?'已保留':'已携带'):i?'已保留':h?.drop===previous?'同类不叠加':'守住后可带走';
        drawKingdomText(ctx,status,cx,y+ch*.86,small?12:14,active?KINGDOM_UI.gold:KINGDOM_UI.cream,'center',cw-12);
        if(available)controls.push({id:prize?'keep:'+id:'swap-cargo',label:status+item.name,detail:item.brief,x:left,y,w:cw,h:ch});
      }
      const mid=y+ch,span=(w-14)/3,top=mid+(small?29:36),height=p.y+p.h-top-(small?38:44);
      text('王冠 '+Math.min(6,count)+'/6',x,mid+(small?15:19),small?14:16,KINGDOM_UI.ink,'left',true);
      fit(rank===3?'三颗宝石已镶嵌 · 永久生效':'再收'+(2-count%2)+'片解锁'+CitadelConfig.jewels[rank].name+' · 永久保留',x+96,mid+(small?15:19),w-100,small?11:13);
      CitadelConfig.jewels.forEach((j,i)=>{
        const left=x+i*(span+7),active=rank>i;
        drawKingdomBattlePanel(ctx,left,top,span,height,false,active);
        CitadelArt.jewel(ctx,left+17,top+height*.32,i,active);
        drawKingdomText(ctx,j.name+(active?' · 已亮':' · '+(i+1)*2+'片'),left+31,top+height*.32,small?12:14,active?KINGDOM_UI.gold:KINGDOM_UI.cream,'left',span-36);
        drawKingdomText(ctx,j.effect,left+span/2,top+height*.72,small?11:12,active?KINGDOM_UI.cream:KINGDOM_UI.muted,'center',span-8);
      });
      const {award,remaining,unopened}=CitadelConfig.cacheOutlook(profile);
      const forecast=!unopened?'宝箱已全部搜集 · 重守仍可缴获普通道具':award?CitadelConfig.standard(award).name+'奖励 · 下个新关首箱必出'+(award==='oak'?'王国圣印':'史诗或传说'):remaining<=unopened?'第7关起 · 再开'+remaining+'个新关首箱必出史诗或传说':'还剩'+unopened+'个新关首箱';
      fit(forecast,x+w/2,p.y+p.h-(small?24:26),w,small?11:12,'#755029','center');
    }
    function relicText(fresh=false){
      const {count,rank}=CitadelConfig.relics(profile);
      if(fresh&&rank&&count===rank*2)return '王冠碎片＋1 · 第'+rank+'颗宝石已镶嵌 · '+CitadelConfig.jewels[rank-1].name;
      return '王冠碎片 '+count+(rank===3?' · 皇家齐射已解锁':' · 再收'+(2-count%2)+'片解锁'+CitadelConfig.jewels[rank].name);
    }
    function forgeLabel(id){
      const n=profile.arsenal.forge?.[id]??0;
      return CitadelConfig.salvageParts[id].name+' · '+CitadelConfig.forgeRanks[n]+' '+n+'/3';
    }
    function dragonGoal(){
      const a=profile.arsenal;
      return CitadelConfig.dragonKeep(profile)?'龙翼王城 · 首领战缴获反击后，各路追加2箭':
        '龙翼王城 · 通关 '+profile.cleared.length+'/20   奖杯 '+(a.trophies?.length??0)+'/4   精铸 '+Object.values(a.forge??{}).filter(n=>n===3).length+'/3';
    }
    function forgePanel(){
      const p=panel(760,390),small=p.h<320,top=p.y+54,w=(p.w-44)/3,h=p.h-(small?111:128);
      text('部件图鉴',p.x+18,p.y+26,small?18:22,KINGDOM_UI.ink,'left',true);
      fit('末波集火或齐射拆件，守住后永久入藏 · 重守也可收集',p.x+122,p.y+27,p.w-222,small?11:13);
      button('forge-back','返回',p.x+p.w-88,p.y+5,72,44);
      Object.entries(CitadelConfig.salvageParts).forEach(([id,d],i)=>{
        const n=profile.arsenal.forge?.[id]??0,x=p.x+16+i*(w+6),cx=x+w/2;
        drawKingdomBattlePanel(ctx,x,top,w,h,false,true);
        const color=['#d2bc9d','#e9af78','#bee6ff',KINGDOM_UI.gold][n];
        drawKingdomGlyph(ctx,CitadelConfig.spoilsOfWar[id].glyph,cx,top+h*.16,Math.min(h*.24,48),color);
        fit(forgeLabel(id),cx,top+h*.36,w-10,small?13:16,color,'center');
        fit('第'+d.example+'关 · '+d.from,cx,top+h*.51,w-10,small?11:13,KINGDOM_UI.cream,'center');
        [CitadelConfig.spoilsOfWar[id].name,d.upgrade,d.master].forEach((line,j)=>{
          fit(CitadelConfig.forgeRanks[j+1]+' · '+line,cx,top+h*(.65+.13*j),w-10,small?11:13,j<n?KINGDOM_UI.gold:'#dfc9ac','center');
        });
      });
      const scale=small?.28:.38;
      ctx.save();ctx.translate(p.x+72,top+h+(small?29:38));ctx.scale(scale,scale);ctx.translate(0,-20);
      CitadelArt.keep(ctx,4,null,false,profile.arsenal.trophies,{dragon:true,forge:profile.arsenal.forge,badges:profile.arsenal.badges});ctx.restore();
      fit(dragonGoal(),p.x+133,top+h+(small?14:24),p.w-148,small?12:15,'#75421d');
      const prizes=profile.arsenal.prizes??[],left=CitadelConfig.dragonIn(prizes);
      const pity=prizes.length+left<=16?'再缴获'+left+'个不同关卡必出赤龙':'缴获宝箱 '+prizes.length+'/16';
      const owned=profile.arsenal.badges??[];
      fit(pity+' · '+(owned.includes('drum')?'战鼓加速6秒':'齐射夺鼓')+' · '+(owned.includes('repair')?'修理铺修3点':'点绿车夺修理铺'),p.x+133,top+h+(small?31:48),p.w-148,small?11:13,'#755430');
    }
    function galleryPanel(){
      const p=panel(790,398),shelves=CitadelProgress.gallery(profile),shelf=shelves[galleryTab];
      const left=p.x+15,width=p.w-30,gap=6,small=p.h<315,entry=shelf.entries[exhibitIndex];
      const owned=shelves.reduce((sum,g)=>sum+g.count,0),total=shelves.reduce((sum,g)=>sum+g.entries.length,0);
      text('王国珍藏馆',left+3,p.y+26,small?19:23,KINGDOM_UI.ink,'left',true);
      button('forge','部件图鉴',left+width-287,p.y+5,88,44);
      if(width>530)text('已收集 '+owned+' / '+total,left+(small?112:139),p.y+27,13,'#855029');
      button('gallery-back','返回',left+width-72,p.y+5,72,44);
      if(galleryTab===0&&entry.owned){
        const locked=!['workshop','won','lost'].includes(game.phase);
        button('crest',locked?'战后可装备':entry.equipped?'卸下能力':'装备能力',left+width-191,p.y+5,111,44,
          {selected:entry.equipped,disabled:locked,primary:!locked,detail:entry.equipped?'已生效 · 限一件':profile.arsenal.crest?'替换当前能力':'限装备一件'});
      }
      const page=Math.floor(exhibitIndex/8);
      if(shelf.entries.length>8)button('exhibit:'+(page?0:8),page?'上一页  2/2':'下一页  1/2',left+width-180,p.y+5,102,44);
      const tabW=(width-gap*(shelves.length-1))/shelves.length;
      shelves.forEach((g,i)=>button('shelf:'+i,g.name,left+(tabW+gap)*i,p.y+53,tabW,44,
        {selected:i===galleryTab,detail:g.count+' / '+g.entries.length}));
      const y=p.y+104,h=p.h-119,w=Math.floor(width*.415),x=left+w/2;
      drawKingdomBattlePanel(ctx,left,y,w,h);
      const artH=h-(small?65:79),cy=y+artH/2;
      ctx.save();ctx.translate(x,cy);
      const radius=Math.min(w*.38,artH*.49);
      ctx.fillStyle='#efc36a12';ctx.strokeStyle='#d29a5255';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
      for(let i=0;i<12;i++){ctx.rotate(Math.PI/6);ctx.fillStyle='#edc97865';ctx.fillRect(radius+3,-1,i%3?3:8,2);}
      if(galleryTab===0){
        const scale=Math.min(1.02,artH/157);
        ctx.scale(scale,scale);ctx.translate(0,-10);
        CitadelArt.keep(ctx,CitadelConfig.keepTier(profile),CitadelConfig.standard(profile.arsenal.raised),false,profile.arsenal.trophies,{dragon:CitadelConfig.dragonKeep(profile),forge:profile.arsenal.forge,badges:profile.arsenal.badges});
      }else CitadelArt.exhibit(ctx,galleryTab,entry,0,0,radius*1.5);
      ctx.restore();
      const label=y+artH+(small?5:8);
      text(entry.name,x,label,small?15:18,entry.owned?KINGDOM_UI.gold:KINGDOM_UI.cream,'center',true);
      drawKingdomText(ctx,entry.detail,x,label+(small?20:24),small?11:13,KINGDOM_UI.cream,'center',w-12);
      drawKingdomText(ctx,entry.owned?(galleryTab===0?entry.mastered?'★ 已获重守金章':'重守金章 · 满城防缴获并击破首领':galleryTab===4?'已收录':galleryTab===2?'已收藏 · 在战旗页装备':'已获得'):entry.how,
        x,y+h-15,small?11:13,entry.owned?'#bce398':'#ffcf82','center',w-12);
      const entries=shelf.entries.slice(page*8,page*8+8),cols=entries.length===4?2:entries.length>6?4:3,rows=Math.ceil(entries.length/cols);
      const cw=(width-w-gap*cols)/cols,ch=(h-gap*(rows-1))/rows;
      entries.forEach((e,i)=>{
        const index=page*8+i,selected=index===exhibitIndex,tx=left+w+gap+i%cols*(cw+gap),ty=y+Math.floor(i/cols)*(ch+gap);
        drawKingdomBattlePanel(ctx,tx,ty,cw,ch,false,selected);
        const icon=Math.min(cw*.66,ch-24,small?62:85);
        CitadelArt.exhibit(ctx,galleryTab,e,tx+cw/2,ty+(ch-16)/2,icon);
        if(e.equipped)drawKingdomGlyph(ctx,'rally',tx+14,ty+14,18,'#85fbff');
        if(e.mastered)drawKingdomGlyph(ctx,'rank',tx+cw-14,ty+32,16,'#ffe580');
        drawKingdomGlyph(ctx,e.owned?'check':'lock',tx+cw-12,ty+13,13,e.owned?'#c7eb96':'#ddc299');
        drawKingdomText(ctx,e.name,tx+cw/2,ty+ch-14,small?11:14,selected?KINGDOM_UI.gold:KINGDOM_UI.cream,'center',cw-8);
        controls.push({id:'exhibit:'+index,label:e.name,detail:e.owned?'已收集':e.how,x:tx,y:ty,w:cw,h:ch,selected});
      });
    }
    function collectionPanel(){
      const p=panel(800,404),small=p.h<320,book=CitadelProgress.collection(profile);
      const left=p.x+16,inside=p.w-32,top=p.y+(small?49:57),h=Math.round((p.h-(small?65:76))*.44);
      text('战旗收藏',left+4,p.y+26,small?19:22,KINGDOM_UI.ink,'left',true);
      fit('关旗 '+book.count+'/20   金星 '+book.stars+'/20   稀有 '+book.owned.length+'/3',left+110,p.y+17,inside-318,small?12:14);
      fit(relicText(),left+110,p.y+35,inside-318,small?11:13,'#835326');
      button('gallery','王国珍藏馆',p.x+p.w-205,p.y+5,103,44,{primary:true});
      button('flags-back','返回',p.x+p.w-96,p.y+5,78,44);
      drawKingdomBattlePanel(ctx,left,top,inside,h);
      const side=Math.min(149,inside*.21),cx=left+side/2,cy=top+h*.42;
      function preview(x,tier,label){
        const scale=Math.min((h-28)/145,(side-12)/143);
        ctx.save();ctx.translate(x,cy);ctx.scale(scale,scale);ctx.translate(0,-20);
        CitadelArt.keep(ctx,tier,tier===book.tier?book.raised:null,false,profile.arsenal.trophies,{dragon:CitadelConfig.dragonKeep(profile),forge:profile.arsenal.forge,badges:profile.arsenal.badges});ctx.restore();
        fit(label,x,top+h-12,side-3,small?11:13,KINGDOM_UI.gold,'center');
      }
      preview(cx,book.tier,book.formName);
      if(book.next)preview(left+inside-side/2,book.tier+1,'下阶 · '+book.next);
      else{
        guardianMedal(left+inside-side/2,cy,Math.min(side*.6,h*.62));
        fit('王国守护者',left+inside-side/2,top+h-12,side-3,12,KINGDOM_UI.gold,'center');
      }
      const dx=(inside-2*side)/10,dy=(h-21)/2,size=Math.min(dy-3,dx*.88,40);
      for(let i=0;i<20;i++){
        const got=profile.cleared.includes(i),star=profile.bestLives[i]===30;
        const x=left+side+(i%10+.5)*dx,y=top+dy*(Math.floor(i/10)+.5)+2;
        CitadelArt.pennant(ctx,x,y,size,got?['#2d8791','#a54f34','#5165a1','#99587a'][Math.floor(i/5)]:'#50594a',null,star);
        drawKingdomText(ctx,String(i+1),x,y-size*.06,small?11:14,got?KINGDOM_UI.cream:KINGDOM_UI.muted);
      }
      fit((book.next?'再收 '+book.remaining+' 旗进阶':'关旗已集齐')+' · 满城防获金星',left+inside/2,top+h-11,inside-2*side,small?11:12,KINGDOM_UI.cream,'center');
      const y=top+h+6,w=(inside-14)/3,bottom=p.y+p.h-13,ch=bottom-y;
      for(const [i,flag] of CitadelConfig.standards.entries()){
        const x=left+i*(w+7),got=book.owned.includes(flag.id),raised=game.standard===flag.id;
        const locked=got?CitadelModel.live.includes(game.phase):profile.unlocked<flag.level;
        drawKingdomBattlePanel(ctx,x,y,w,ch,false,raised);
        const badge=small?23:36,tx=x+(small?34:50);
        CitadelArt.pennant(ctx,x+(small?18:26),y+(small?17:27),badge,flag.color,flag.glyph);
        text(flag.name,tx,y+(small?16:26),small?14:18,KINGDOM_UI.cream,'left',true);
        fit(raised?'已挂旗':got?'已收藏':'第'+(flag.level+1)+'关',x+w-9,y+(small?16:26),w-(tx-x)-60,small?11:12,raised?KINGDOM_UI.gold:KINGDOM_UI.muted,'right');
        const mid=ch-44;
        drawKingdomText(ctx,flag.rule,x+w/2,y+mid*.55,small?11:13,KINGDOM_UI.cream,'center',w-12);
        drawKingdomText(ctx,'齐射 · '+flag.effect,x+w/2,y+mid*.78,small?11:12,flag.color,'center',w-12);
        button('flag:'+flag.id,flagAction(flag),x+5,bottom-48,w-10,44,{primary:got&&!raised,selected:raised,disabled:locked});
      }
    }
    function arsenal(){
      const p=panel(740,332),a=profile.arsenal,row=(p.h-118)/3;
      text('军械与挑战',p.x+20,p.y+25,21,KINGDOM_UI.ink,'left',true);
      const reward=CitadelConfig.armoryPreview(profile,game.level),shield=CitadelConfig.shieldSalvage;
      const shieldHint=profile.fieldRecords&&profile.unlocked>=shield.level?(profile.unlocks.includes(shield.item)?'碎盾弹头已收藏 · 在工坊切换道具即可装备':'碎盾弹头 · 第7关'+shield.rule):'';
      fit(reward?`守住第${reward.level+1}关必得${reward.name} · ${reward.detail}`:shieldHint||(profile.cleared.includes(14)?'军械Ⅱ阶由第15／17／19关首通保底，免费装备。':'战利品35%概率缴获军械 · 完成挑战必得'),p.x+20,p.y+50,p.w-40,12);
      CitadelConfig.challenges.forEach((c,i)=>{const y=p.y+72+i*row,done=a.claimed.includes(c.id),got=profile.unlocks.includes(c.item);
        rect(p.x+16,y,p.w-32,row-7,'#f4dfa9',KINGDOM_UI.bronze);
        const upgrade=CitadelConfig.armoryUpgrades.find(u=>u.item===c.item),rank=CitadelConfig.itemRank(profile,c.item);
        text(`${c.name} · ${CitadelConfig.itemName(profile,c.item)}`,p.x+28,y+17,14,KINGDOM_UI.ink,'left',true);
        const actions={waves:'守住波次',shields:'拆毁木盾',kills:'击败敌军'};
        const fieldHint=profile.fieldRecords&&c.item==='breaker'&&!profile.cleared.includes(2);
        fit(rank>1?upgrade.detail:profile.cleared.includes(14)?`第${upgrade.level+1}关首通获得Ⅱ阶 · ${upgrade.detail}`:fieldHint?(got?'已缴获 · 拆车部件伤害＋60%':'第3关第2波，集火拆号角后获得'):`${actions[c.field]} ${Math.min(c.goal,a.totals[c.field])}/${c.goal} · ${done?'挑战已完成':got?'已缴获，也可完成挑战':'达成后自动获得'}`,p.x+28,y+36,p.w-56,12);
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
      const x=insets.left+(width-insets.left-insets.right-cols*w-(cols-1)*12)/2,y=insets.top+112,tabW=(avail-(CitadelConfig.chapters.length-1)*6)/CitadelConfig.chapters.length;
      CitadelConfig.chapters.forEach((name,i)=>button(`chapter:${i}`,`${i+1} ${name}`,insets.left+18+i*(tabW+6),insets.top+57,tabW,44,{selected:i===mapChapter}));
      CitadelConfig.levels.slice(mapChapter*5,mapChapter*5+5).forEach((l,j)=>{const i=mapChapter*5+j;button(`level:${i}`,`${i+1} ${l.name}`,x+j%cols*(w+12),y+Math.floor(j/cols)*(h+12),w,h,{disabled:i>profile.unlocked,
        detail:profile.cleared.includes(i)?`${profile.bestLives[i]===30?'完美守城':'重守可挑战30城防'} · 最佳${profile.bestLives[i]}/30`:i>profile.unlocked?'通关前关解锁':`${l.lanes.length}路 · ${l.kind==='rush'?'快兵突袭':l.kind==='armor'?'重甲车阵':l.kind==='breakthrough'?'破盾突围':l.kind==='relief'?'断援解围':l.kind==='horn'?'号角增援':l.kind==='siege'||l.kind==='finale'?'投石攻城':'分路来敌'}`});});
      const bottom=height-insets.bottom-52;
      const count=(diagnostics?3:2)+(profile.fieldRecords?2:0),bw=Math.min(124,(avail-(count-1)*8)/count),left=insets.left+18;
      if(profile.fieldRecords)button('gallery','王国珍藏馆',left+(count-1)*(bw+8),bottom,bw,44,{detail:'首领奖杯 '+(profile.arsenal.trophies?.length??0)+'/4'});
      if(profile.fieldRecords)button('flags','战旗收藏',left+(count-2)*(bw+8),bottom,bw,44,{detail:'稀有战旗 '+(profile.arsenal.standards?.length??0)+'/3'});
      button('goals','守城挑战',left,bottom,bw,44,{detail:'通关后换装重守'});
      if(diagnostics)button('playtest-report','试玩记录',left+bw+8,bottom,bw,44,{detail:'本机计时与感受'});
      button('campaign','远征战绩',left+(diagnostics?2:1)*(bw+8),bottom,bw,44,{detail:`已守 ${profile.cleared.length}/${CitadelConfig.levels.length}关`});
    }
    function campaignPanel(){
      const p=panel(660,332),c=CitadelProgress.campaign(profile),row=(p.h-160)/2,cw=(p.w-40)/2;
      text(c.complete&&profile.fieldRecords?'远征完成 · 王国守护者勋章':c.complete?'远征反攻完成':'城防远征',p.x+20,p.y+27,21,KINGDOM_UI.ink,'left',true);
      if(c.complete&&profile.fieldRecords)guardianMedal(p.x+p.w-39,p.y+32,40);
      fit(`已守 ${c.cleared}/${CitadelConfig.levels.length} · 完美 ${c.perfect}/${CitadelConfig.levels.length} · 基础 ${c.goals}/3 · 进阶 ${c.advancedGoals}/3`,p.x+20,p.y+51,p.w-40,13);
      c.chapters.forEach((ch,i)=>{const y=p.y+70+Math.floor(i/2)*row,x=p.x+16+i%2*(cw+8);
        rect(x,y,cw,row-5,'#f4dfa9',KINGDOM_UI.bronze);
        text(`${i+1} ${ch.name}`,x+10,y+14,14,KINGDOM_UI.ink,'left',true);
        fit(`${ch.cleared}/5 · 完美${ch.perfect}/5${ch.complete?' · 完成':''}${i===2&&c.guardComplete?' · 守卫篇完成':''}`,x+10,y+31,cw-20,11);
      });
      const next=c.next,label=next===null?'查看守城挑战':`${c.complete?'重守':'继续'}第${next+1}关`;
      const nextGoal=CitadelConfig.replayGoals.find(g=>g.id===c.nextGoal);
      fit(next===null?(nextGoal?`下一目标 · ${nextGoal.name} · ${CitadelProgress.replayStatus(profile,nextGoal).base?'进阶':'基础'}挑战`:'目标已完成，可换装刷新最佳成绩。'):c.complete?`下一目标 · ${CitadelConfig.levels[next].name} · 最佳${profile.bestLives[next]??'—'}/30`:`下一目标 · ${CitadelConfig.levels[next].name}`,p.x+20,p.y+p.h-78,p.w-40,12);
      const split=c.complete&&profile.fieldRecords;
      const w=split?(p.w-208)/3:112;
      button('report-back','返回地图',p.x+20,p.y+p.h-52,w,44);
      if(profile.fieldRecords)button('flags','战旗收藏',p.x+28+w,p.y+p.h-52,split?w:108,44);
      if(split)button('trials','通关挑战',p.x+36+w*2,p.y+p.h-52,w,44,{primary:true});
      button('campaign-next',label,p.x+p.w-184,p.y+p.h-52,164,44,{primary:true});
    }
    function goalsPanel(){
      const p=panel(650,320),g=CitadelConfig.replayGoals[goalPage],record=profile.replays?.[g.id],unlocked=profile.cleared.includes(g.level),compact=p.h<310;
      text('守城挑战',p.x+20,p.y+26,21,KINGDOM_UI.ink,'left',true);button('goals-back','返回地图',p.x+p.w-126,p.y+7,106,44);
      text(`${goalPage+1}/3 · ${g.name}`,p.x+20,p.y+62,18,KINGDOM_UI.ink,'left',true);
      fit(`第${g.level+1}关 ${CitadelConfig.levels[g.level].name} · ${unlocked?'已开放重守':'首次通关后开放'}`,p.x+20,p.y+88,p.w-40,13);
      const display=r=>`${CitadelConfig.commandSpec(g.level)&&!r.commandVersion?'旧守 ':''}${![g.limit,g.advancedLimit].includes(r.limit)?'旧路 ':(r.encounterVersion??1)!==CitadelConfig.encounterVersion?'旧阵 ':''}${r.pattern?CitadelConfig.patternName(r.pattern)+' ':''}${r.loadout.artillery?'弩炮 ':''}${g.metric==='seconds'?r.value.toFixed(2):r.value}${g.unit}${r.value<=r.limit?' · 已达成':''}`;
      const status=CitadelProgress.replayStatus(profile,g),rh=compact?39:47;
      for(const [i,[label,limit,track,done]]of [['基础',g.limit,record,status.base],['进阶',g.advancedLimit,record?.advanced,status.advanced]].entries()){
        const y=p.y+102+i*(rh+5);rect(p.x+16,y,p.w-32,rh,'#f4dfa9',KINGDOM_UI.bronze);
        text(`${label} ≤${limit}${g.unit} · ${done?'已达成':'待挑战'}`,p.x+28,y+12,13,KINGDOM_UI.ink,'left',true);
        fit(track?`最佳 ${display(track.best)} · 最近 ${display(track.last)}`:i?'新出征开始记录进阶，旧成绩保留':'守住三波才记成绩，首次通关不计入',p.x+28,y+rh-12,p.w-56,11);
      }
      fit(profile.attack===CitadelConfig.expeditionRank&&profile.speed===CitadelConfig.expeditionRank?'城防已练成 · 旧关更轻松，可回远征挑战30城防':g.hint,p.x+20,p.y+(compact?195:218),p.w-40,11);
      if(!compact&&record){const r=(record.advanced??record).best.loadout;fit(`${record.advanced?'进阶':'基础'}最佳：${CitadelConfig.weapons[r.weapon].name}／${CitadelConfig.items[r.item].name} · 攻击Lv.${r.attack+1}／攻速Lv.${r.speed+1} · ${r.artillery?`1炮＋${r.heads-1}弩`:`${r.heads}弩`}`,p.x+20,p.y+242,p.w-40,11);}
      button('goal-prev','上一项',p.x+20,p.y+p.h-52,72,44);button('goal-next','下一项',p.x+100,p.y+p.h-52,72,44);
      button('goal-start',`重守第${g.level+1}关`,p.x+p.w-176,p.y+p.h-52,156,44,{primary:true,disabled:!unlocked});
    }
    function reportPanel(){
      const p=panel(660,332),r=diagnostics.report(),f=r.first,t=v=>v===undefined?'尚未发生':`${v.toFixed(1)}秒`;
      text('本机试玩记录',p.x+20,p.y+26,21,KINGDOM_UI.ink,'left',true);
      button('report-detail',reportDetails?'查看计时':'查看感受',p.x+p.w-126,p.y+7,106,44);
      const latest=r.results.at(-1),feedback=(r.feedback??[]).at(-1),choice=(id)=>{const q=CitadelPlaytest.questions.find(q=>q.id===id);return q.options.find(([v])=>v===feedback?.answers[id])?.[1]??'尚未填写';};
      const lines=reportDetails?[
        `手动重守 ${r.funnel['replay-start']??0}次 · 目标切换 ${r.funnel['focus-change']??0}次 · 整套换装 ${r.funnel['preset-switch']??0}次`,
        latest?`最近：第${latest.level}关 · 城防${latest.lives}/30 · 来援${latest.combat?.reinforcements??'—'}名`:'尚未结算关卡',
        feedback?`本人填写：第${feedback.level}关 · ${choice('memory')}`:'尚未填写试玩感受',
        `再守意愿：${choice('replay')} · 改善：${choice('friction')}`,
        notice||r.storageError||'感受由体验者自愿填写，仅保存在本机',
      ]:[`首次开火 ${t(f.firstShot)} · 首次消灭 ${t(f.firstKill)}`,`首次升级 ${t(f.upgrade)} · 首次拆车 ${t(f.firstVehicle)}`,`有效战斗 ${r.combatSeconds.toFixed(1)}秒 · 切后台 ${r.backgrounds}次`,
        `帧间隔 P95 ${r.performance.frame.p95??'—'}ms · 绘制 P95 ${r.performance.draw.p95??'—'}ms`,
        `前台停顿>250ms ${r.frameHealth?.over250??0}次 · 最大 ${r.frameHealth?.maxMs??0}ms`,
        r.storageError||(r.frameHealth?.legacy?'停顿从新版起累计，旧版缺失样本不补记':r.results.length?`完成 ${r.results.length}场 · 重守 ${r.funnel['replay-start']??0}次 · 记录仅存本机`:'尚未完成关卡 · 记录仅存本机')];
      lines.forEach((line,i)=>fit(line,p.x+20,p.y+62+i*(p.h<290?23:29),p.w-40,i>=4?11:13));
      const bw=(p.w-56)/3;
      button('trial-reset','重新从零试玩',p.x+20,p.y+p.h-52,bw,44);
      button('feedback','记录感受',p.x+28+bw,p.y+p.h-52,bw,44);
      button('report-back','返回地图',p.x+36+bw*2,p.y+p.h-52,bw,44,{primary:true});
    }
    function feedbackPanel(){
      const p=panel(640,332),q=CitadelPlaytest.questions[feedbackStep],compact=p.h<290;
      text(`试玩感受 ${feedbackStep+1}/3`,p.x+20,p.y+26,21,KINGDOM_UI.ink,'left',true);
      fit(q.title,p.x+20,p.y+61,p.w-40,15);
      const cols=q.options.length>4&&p.w>=500?3:2,bw=(p.w-40-(cols-1)*8)/cols;
      q.options.forEach(([id,label],i)=>button(`feedback:${id}`,label,p.x+20+i%cols*(bw+8),p.y+(compact?85:92)+Math.floor(i/cols)*(compact?47:50),bw,44));
      button('feedback-back','返回记录',p.x+p.w-132,p.y+p.h-52,112,44);
      fit('自愿填写 · 仅存本机',p.x+20,p.y+p.h-30,p.w-175,11);
    }
    function resetTrialPanel(){const p=panel(490,218);text('重新从零试玩？',p.x+20,p.y+35,23,KINGDOM_UI.ink,'left',true);fit('当前试玩成长将重新开始，正式存档保留。',p.x+20,p.y+80,p.w-40,13);
      button('trial-reset-confirm','确认重开试玩',p.x+20,p.y+139,(p.w-52)/2,46,{primary:true});button('trial-reset-cancel','返回记录',p.x+32+(p.w-52)/2,p.y+139,(p.w-52)/2,46);}
    function officerNotice(){
      if(!CitadelModel.supportWave(game))return '';
      return game.enemies.filter(e=>e.support&&!e.dead&&CitadelModel.withinRange(game,e)).map(e=>
        CitadelConfig.directions[e.lane].name+(e.support==='drum'?'战鼓兵':'护卫队长')+
        (e.frozen>0?'冻结中':e.support==='drum'?' · 附近步兵加速':' · 附近步兵减伤')).join('／');
    }
    function resumeContext(){const labels={hull:'拆车架',horn:'断援军',cannon:'废投石'},command=game.command?.remaining>0?`${CitadelConfig.directions[game.command.lane].name}集火 · 余${game.command.remaining.toFixed(1)}秒`:game.command?`集火余${game.command.charges}次 · ${labels[game.focus]}`:labels[game.focus];return `第${game.level+1}关 · 第${game.wave}/3波 · ${command}`;}
    function pausePanel(){const hint=goldLabel()||squadNotice()||specialNotice()||officerNotice()||supplyLabel()||(game.haul&&game.field?.chainRank!==undefined?'连杀 · 10士气 / 20提速 / 35补给 / 50皇家庆典':''),extra=hint?20:0,p=panel(460,224+extra);text('已暂停，城防进度已保存',p.x+20,p.y+35,21,KINGDOM_UI.ink,'left',true);
      fit(resumeContext(),p.x+20,p.y+61,p.w-40,12);
      if(hint)fit(hint,p.x+20,p.y+81,p.w-40,13,'#83421d');
      button('resume','继续战斗',p.x+20,p.y+79+extra,p.w-40,46,{primary:true});button(game.trial?'trial-leave':'levels',game.trial?'结束挑战并退出':'返回地图',p.x+20,p.y+140+extra,p.w-40,44);}
    function confirmPanel(){const p=panel(490,218);text('重新出征？',p.x+20,p.y+35,23,KINGDOM_UI.ink,'left',true);text('从第一波重新出战，永久城防与工料保留。',p.x+20,p.y+80,p.w<450?12:13);
      button('confirm','重新出征',p.x+20,p.y+139,(p.w-52)/2,46,{primary:true});button('cancel','返回',p.x+32+(p.w-52)/2,p.y+139,(p.w-52)/2,46);}
    function errorPanel(){const p=panel(520,226);text('城防进度暂时无法保存',p.x+20,p.y+33,21,KINGDOM_UI.ink,'left',true);fit(error,p.x+20,p.y+81,p.w-40,13,'#9a5d43');
      button('save-retry',game?'重试保存':'重新读取',p.x+20,p.y+145,(p.w-52)/2,46,{primary:true});button('backup','恢复上次备份',p.x+32+(p.w-52)/2,p.y+145,(p.w-52)/2,46);}
    function draw(){
      const r=canvas.getBoundingClientRect(),d=Math.min(3,window.devicePixelRatio||1),aims=game?CitadelModel.aiming(game):[];width=r.width;height=r.height;
      insets={left:0,right:0,top:0,bottom:0,...window.kingdomInsets?.()};
      if(canvas.width!==Math.round(width*d)||canvas.height!==Math.round(height*d)){canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);}
      ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,width,height);ctx.fillStyle='#3b5934';ctx.fillRect(0,0,width,height);controls=[];
      if(!ready){text(screen==='asset-error'?'资源准备失败':'正在准备城防…',width/2,height/2-20,18,'#fff0c9','center');if(screen==='asset-error')button('assets-retry','重新加载',width/2-76,height/2+16,152,46,{primary:true});}
      else if(screen==='levels')levels();
      else if(screen==='goals')goalsPanel();
      else if(screen==='vault')vaultPanel();
      else if(screen==='growth')growthPanel();
      else if(screen==='ambitions')ambitionsPanel();
      else if(screen==='honors')honorsPanel();
      else if(screen==='satchel')satchelPanel();
      else if(screen==='flags')collectionPanel();
      else if(screen==='gallery')galleryPanel();
      else if(screen==='forge')forgePanel();
      else if(screen==='formation')formationPanel();
      else if(screen==='report')reportPanel();
      else if(screen==='campaign')campaignPanel();
      else if(screen==='trials')trialsPanel();
      else if(screen==='feedback')feedbackPanel();
      else if(screen==='trial-reset')resetTrialPanel();
      else if(game){
        ui=CitadelView.layout(width,height,insets,game,camera.fit);mapRect=ui.frame;view=CitadelView.viewport(ui.frame,ui.safe,camera);frameEncounter();frameCounterattack();
        CitadelArt.battle(ctx,game,mapRect,{view,safe:ui.safe,aims,tier:CitadelConfig.keepTier(profile),jewels:CitadelConfig.relics(profile).rank,earned:profile.arsenal?.trophies,planning:['workshop','arsenal','loadouts'].includes(screen),growthFlash:celebration/3,reduced:!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches});header();footer(aims);battleSpecial();convoyEdge();
        if(routesOpen&&screen==='battle'&&!paused&&!error)roadPanel();
        if(!error){
          if(screen==='confirm'){controls=[];confirmPanel();}
          else if(screen==='workshop'){if(shopOpen&&shopDetails){controls=[];workshop();}else if(shopOpen)upgradeTray();}
          else if(screen==='arsenal'){controls=[];arsenal();}
          else if(screen==='loadouts'){controls=[];loadouts();}
          else if(screen==='refit'){controls=[];refitPanel();}
          else if(['won','lost'].includes(game.phase)){controls=[];results();}
          else if(paused){controls=[];pausePanel();}
        }
      }
      if(error){controls=[];errorPanel();}
      let summary=error||(game?`第${game.level+1}关 ${level().name}，城防${game.lives}/30，${profile.heads}座弩头，攻击${profile.attack+1}级，攻速${profile.speed+1}级，${screen==='arsenal'?`军械与挑战，${CitadelConfig.challenges.map(c=>`${c.name} ${Math.min(c.goal,profile.arsenal.totals[c.field])}/${c.goal}`).join('，')}`:screen==='workshop'?`${shopOpen?'城防工坊':'战前准备'}，${camera.fit?'全图':'放大视野，可拖动'}，工料${profile.materials}，${CitadelConfig.weapons[profile.weapon].name}，${CitadelConfig.cores[profile.core].name}，${CitadelConfig.itemName(profile)}`:game.phase==='won'?'守城成功':game.phase==='lost'?'城堡失守':paused?'已暂停':`第${game.wave}/3波`}`:'正在准备');
      if(screen==='report'&&diagnostics){const r=diagnostics.report(),first=k=>r.first[k]===undefined?'尚未发生':`${r.first[k].toFixed(1)}秒`;summary=`本机试玩记录，首次开火${first('firstShot')}，首次升级${first('upgrade')}，首次拆车${first('firstVehicle')}，战斗${r.combatSeconds.toFixed(1)}秒，帧间隔P95 ${r.performance.frame.p95??'无样本'}毫秒，绘制P95 ${r.performance.draw.p95??'无样本'}毫秒，前台停顿超过250毫秒${r.frameHealth.over250}次，最大${r.frameHealth.maxMs}毫秒${r.frameHealth.legacy?'，停顿从新版起累计，旧版缺失样本不补记':''}`;}
      if(screen==='refit'&&blueprintPending())summary='末波进化，'+scouting().headline+'，'+scouting().details+'，三选一，首次弩击与之后每四轮触发，'+CitadelConfig.blueprintOffer(game.level,game.seed).map(id=>CitadelConfig.blueprints[id].name).join('，');
      else if(screen==='refit'&&game.refit.version===4)summary='战地强化，三选一，仅本关后两波生效，下一波'+scouting().headline+'，'+game.refit.offer.map(id=>{const r=CitadelConfig.evolutions[id],pair=CitadelConfig.pairing(profile,id),need=CitadelConfig.pairHint(id);return r.name+'，'+r.gain+'，'+r.cost+(pair?'，组合进化'+pair.name+'，'+pair.detail:need?'，搭配'+need+'可进化':'');}).join('。');
      else if(screen==='refit')summary=`战地改装，三选一，本关余下两波生效；下一波${scouting().headline}；${game.refit.offer.map(id=>{const r=CitadelConfig.refitSpec(id,game.refit?.version);return r.name+'，'+refitGain(r)+'，'+r.cost+'，'+CitadelConfig.refitContext(id,CitadelConfig.encounter(game.level,game.wave+1,game.seed,game.pattern),profile,game.refit?.version);}).join('；')}。可保持原装。`;
      if(screen==='loadouts')summary=`快捷配装，${game.phase==='lost'?CitadelModel.debrief(game).cause+'，免费换装后可重守原编队；':''}当前${CitadelConfig.weapons[profile.weapon].name}、${CitadelConfig.cores[profile.core].name}、${CitadelConfig.itemName(profile)}；攻击、攻速和弩头自动成长。${CitadelModel.comparison(game,profile)?`上局末波${CitadelModel.comparison(game,profile).equipment}，${CitadelModel.comparison(game,profile).conditions}`:''}`;
      if(screen==='goals'){const g=CitadelConfig.replayGoals[goalPage],status=CitadelProgress.replayStatus(profile,g);summary=`守城挑战，${g.name}，基础≤${g.limit}${g.unit}${status.base?'已达成':'待挑战'}，进阶≤${g.advancedLimit}${g.unit}${status.advanced?'已达成':'待挑战'}，${profile.cleared.includes(g.level)?'可重守':'首次通关后开放'}`;}
      if(screen==='trials')summary='通关挑战，'+(trialKit?CitadelConfig.loadouts[trialKit].name:'沿用当前配装')+'，'+Object.values(CitadelConfig.trials).map(t=>t.name).join('，');
      if(screen==='battle'&&game?.trial)summary=trialName()+' 第'+game.trial.round+'场，'+summary;
      if(screen==='campaign'){const c=CitadelProgress.campaign(profile);summary=`${c.complete?'远征反攻完成':'城防远征'}，守卫篇${c.guardCleared}/15关${c.guardComplete?'已完成':''}，远征篇${c.expeditionCleared}/5关，完美${c.perfect}/${CitadelConfig.levels.length}关，重守基础${c.goals}/3项，进阶${c.advancedGoals}/3项`;}
      if(screen==='honors')summary=['传奇战功','已收藏 '+honorCount()+'/8',...(profile.arsenal.legends??[]).map(medalName),...(profile.arsenal.honors??[]).map(medalName)].join('，');
      if(screen==='battle'&&game?.phase==='won'&&game.medals)summary+='，新收藏 '+game.medals.map(medalName).join('、');
      if(screen==='ambitions'){const g=CitadelProgress.ambitions(profile);summary=['王国目标',g.book.formName,g.title,g.trophy,g.repair,g.skill,'首领核心 '+g.trophies+'/4',g.core].join('，');}
      if(screen==='vault')summary='王国宝物，碎片 '+(profile.arsenal.vault?.shards??0)+'，'+CitadelConfig.charms[charmId].name+'，'+CitadelConfig.charms[charmId].effect;
      if(screen==='vault'){
        const b=CitadelConfig.bond(profile.arsenal.vault?.slots);
        if(b)summary+='，联动 '+b.name+'，'+b.rule;
      }
      if(game?.field?.gift)summary+='，截获 '+CitadelConfig.courierGifts[game.field.gift];
      if(game?.field?.link)summary+='，缴获联动 '+CitadelConfig.sockets[game.field.link.kind].action;
      if(game?.vaultReward)summary+='，'+vaultGain();
      if(screen==='growth'){const o=CitadelConfig.growthOutlook(profile);summary=pursuitHint()+`城防成长，${growthProgress()}${o.milestone?`，下个里程碑${o.milestone.title}，还需${o.milestone.remaining}工料，预览不提前装备`:''}`;}
      if(screen==='formation')summary=`守城阵容，${CitadelConfig.usesArtillery(profile)?'弩炮阵':'全弩阵'}，免费切换，永久成长保留`;
      if(screen==='feedback')summary=`自愿试玩感受，${CitadelPlaytest.questions[feedbackStep].title}，仅保存在本机`;
      if(game?.refit?.selected&&game.refit.selected!=='stock'&&['workshop','battle'].includes(screen)){const r=CitadelConfig.refitSpec(game.refit.selected,game.refit.version);summary+=`，本关${game.refit.version===4?'强化':'改装'}${r.name}，${refitGain(r)}，${r.cost}`;const pair=equippedPair();if(pair)summary+='，组合进化'+pair.name+'，'+pair.detail;}
      if(screen!=='honors'&&game?.aid)summary+='，'+(game.aidUsed?'已获援助':'第二波首次齐射来援')+' · '+CitadelConfig.encounters[game.aid];
      if(screen!=='honors'&&game?.replayEvent)summary+='，第二波首次齐射 · '+CitadelConfig.encounters[game.replayEvent];
      if(game?.field?.fury)summary+='，'+furyReport(game.field.fury);
      if(game?.field?.awake)summary+='，'+CitadelConfig.schools[game.field.awake.id].name+'觉醒';
      if(screen==='workshop'&&game.previousBattle){const c=CitadelModel.comparison(game,profile);summary+=`，${c.detail}，${c.conditions}`;}
      if(screen==='workshop'&&game.phase==='workshop')summary+=`，下一波${scouting().headline}，${scouting().details}${CitadelConfig.armoryPreview(profile,game.level)?`，守住第${CitadelConfig.armoryPreview(profile,game.level).level+1}关永久获得${CitadelConfig.armoryPreview(profile,game.level).name}，${CitadelConfig.armoryPreview(profile,game.level).detail}`:''}`;
      if(screen==='workshop'&&!shopOpen&&openingChoice())summary+='，免费选择寒霜留敌或连爆清群，可直接迎击，永久成长保留';
      if(screen==='workshop'&&game.growth)summary+=`，${CitadelConfig.growthSummary(game.growth,profile)?.title??''}`;
      if(['workshop','battle'].includes(screen)&&['workshop','won'].includes(game?.phase)){const loot=CitadelProgress.lootNotice(game,profile);if(loot)summary+=`，${loot.brief}，${loot.progress}`;}
      if(game?.loadout.artillery&&['workshop','battle'].includes(screen))summary+=`，1门守城炮，${game.heads.length-1}座弩，炮击范围清群`;
      if(profile?.fieldRecords&&screen==='workshop'&&game.level===0&&game.wave===0)summary+='，命中战车积攒工料，满额立即升级';
      if(screen==='workshop'&&!shopOpen&&fieldLoot())summary+=fieldLoot()==='breaker'?'，成功断援，永久缴获破城铁矢':'，可一键装备碎盾弹头';
      if(screen==='battle'&&game?.phase==='wave'&&!routesOpen){if(specialNotice())summary+='，'+specialNotice();const hint=officerNotice();if(hint)summary+='，'+hint;}
      if(screen==='battle'&&!paused&&game?.phase==='wave'){const fact=fieldTacticFeedback();if(fact)summary+=`，${fact}`;}
      if(screen==='battle'&&!paused&&game?.phase==='wave'){
        const field=CitadelModel.fieldProgress(game),event=game.effects.findLast(f=>f.kind==='field-upgrade');
        const m=game.morale;
        if(m)summary+=(game.haul?.crown===3?'，皇家齐射，':'，王国齐射，')+(CitadelModel.rallying(game)?`双倍装填剩${Math.ceil(m.until-game.clock)}秒`:CitadelModel.canRally(game)?'士气已满，点按加速4秒':`士气${m.points}/${m.cost}`);
        if(game.field&&CitadelConfig.pursuit(game.loadout.attack))summary+='，'+CitadelConfig.pursuit(game.loadout.attack).title+(game.field.pursuit==='spent'?'本波已触发':'，齐射期间拆盾、号角或投石架触发，每波一次');
        if(game.training)summary+='，本局 Lv.'+game.training.level+' '+CitadelModel.trainingName(game)+'，经验 '+game.training.xp;
        if(game.battleRank)summary+='，本局战阶 '+game.battleRank;
        if(game.field?.wanted)summary+='，锁定'+CitadelConfig.spoilsOfWar[game.field.wanted].name;
        if(game.field?.legend)summary+='，传奇'+medalName(game.field.legend.id);
        if(game.field?.seized){
          const a=game.field.seized;
          summary+='，缴获'+CitadelConfig.spoilsOfWar[a.kind].name;
          if(a.open)summary+='，'+CitadelConfig.prizes[a.grade].name;
          if(a.form!==undefined)summary+='，'+CitadelConfig.citadelForms[a.form];
          if(a.wingStrike)summary+='，龙翼追击';
        }
        if(supplyLabel())summary+='，'+supplyLabel();
        if(field)summary+=`，${event?.title??field.name}，下次升级工料 ${field.points}/${field.cost}`;
      }
      if((game?.rockets?.ammo??0)>0)summary+=`，炼金火箭弹${game.rockets.ammo}发，${game.rockets.version===2?'普通攻击追加火箭':'自动发射'}，剩余跨关保留`;
      if(screen==='battle'&&!paused&&CitadelModel.live.includes(game.phase)){const result=CitadelModel.commandResult(game)??CitadelModel.dismantleNotice(game),aim=CitadelModel.aimNotice(game,aims),command=CitadelModel.commandNotice(game);if(result||aim)summary+=`，${result?.text??aim.text}`;if(command)summary+=`，${command.text}`;const coverage=CitadelModel.commandCoverage(game);if(coverage.length)summary+=`，${coverage.filter(r=>!r.focused).map(r=>`${CitadelConfig.directions[r.lane].name}留守${r.heads}座`).join('，')}`;}
      if(screen==='battle'&&!paused&&CitadelModel.live.includes(game.phase)){const trial=CitadelModel.showcaseNotice(game);if(trial?.visible&&trial.fulfilled&&trial.detailVersion)summary+=`，${trial.text}`;}
      if(screen==='battle'&&!paused&&routesOpen){const options=CitadelModel.focusOptions(game);summary+=`，当前目标${{hull:'拆车架',horn:'断援军',cannon:'废投石'}[options.includes(game.focus)?game.focus:'hull']}，${CitadelModel.battleIntel(game).map(r=>`${CitadelConfig.directions[r.lane].name}${r.brief}，${r.heads}座${r.focused?'集火':'留守'}`).join('；')}`;}
      if(paused&&screen==='battle'&&CitadelModel.live.includes(game?.phase))summary+='，'+resumeContext()+(goldLabel()?'，'+goldLabel():'');
      if(lessonShown&&lessonShown.runId===game?.runId&&lessonShown.phase===game.phase&&['workshop','battle'].includes(screen)&&!paused&&!shopOpen&&!routesOpen)summary+='，'+lessonShown.text;
      if(screen==='battle'&&['won','lost'].includes(game.phase)){const r=CitadelModel.battleReview(game);if(r)summary+=`，${r.fact}，${r.advice}`;}
      if(!game?.trial&&profile?.fieldRecords&&profile.cleared.length===CitadelConfig.levels.length&&(screen==='campaign'||screen==='battle'&&game.phase==='won'&&game.level===19))summary+='，王国守护者勋章已收藏';
      if(screen==='battle'&&game.morale?.uses&&['won','lost'].includes(game.phase))summary+=`，王国齐射${game.morale.uses}次，期间击败${game.morale.kills}兵，拆除${game.morale.parts}件`;
      if(screen==='battle'&&game.assault?.expedition&&['won','lost'].includes(game.phase)&&expeditionResults())summary+='，'+expeditionResults();
      if(screen==='battle'&&game.phase==='won'&&game.lootReward?.item==='splinter')summary+='，打断冲锋并守住，永久缴获碎盾弹头';
      if(screen==='battle'&&game.phase==='won'){const h=CitadelProgress.highlight(game);if(h)summary+=`，${h.title}，${h.detail}`;}
      if(screen==='battle'&&['won','lost'].includes(game.phase)){const j=CitadelProgress.journey(game,profile);if(j)summary+='，本次成长：'+j.levels.join('，')+'，'+j.lines.join('，');summary+='，下一步：'+CitadelProgress.resultNext(game,profile).detail;}
      if(profile?.fieldRecords){
        const book=CitadelProgress.collection(profile);
        if(screen==='forge')summary='部件图鉴，'+Object.keys(CitadelConfig.salvageParts).map(forgeLabel).join('，')+'，'+dragonGoal();
        if(screen==='battle'&&game.forgeReward)summary+='，永久入藏 · '+forgeLabel(game.forgeReward);
        if(screen==='gallery'){
          const g=CitadelProgress.gallery(profile)[galleryTab],e=g.entries[exhibitIndex];
          summary='王国珍藏馆，'+g.name+' '+g.count+'/'+g.entries.length+'，'+e.name+'，'+(e.owned?'已收集':'未获得，'+e.how)+'，'+e.detail;
        }
        if(game.masteryReward)summary+='，新获重守金章 · '+CitadelConfig.trophies[game.masteryReward].name;
        if(game.crest)summary+='，装备能力 · '+CitadelConfig.trophies[game.crest].name;
        if(screen==='battle'&&game.phase==='won'&&game.trophyReward)summary+='，新藏品 · '+CitadelConfig.trophies[game.trophyReward].name+'已装饰城堡';
        if(screen==='satchel'){
          const h=game.haul,rank=CitadelConfig.relics(profile).rank;
          summary='王国行囊，每关使用一次，跨关保留一件。'+relicText()+'。'+CitadelConfig.jewels.map((j,i)=>j.name+(rank>i?'已解锁':'需'+(i+1)*2+'片')+'，'+j.effect).join('。');
          if(h?.drop)summary+='，本关缴获'+CitadelConfig.cargo[h.drop].name;
          if(h?.held&&game.phase!=='won')summary+='，已携带'+CitadelConfig.cargo[h.held].name;
        }
        if(game?.field?.gold?.prize&&['battle','satchel'].includes(screen))summary+='，截获黄金运输车，'+CitadelConfig.cargo[game.field.gold.prize].name+(game.phase==='won'?'，点行囊选带一件':game.phase==='lost'?'，失守未带走':'，守住后可带走');
        if(!game.trial&&profile.arsenal.reserve&&['battle','workshop','satchel'].includes(screen))summary+='，跨关保留'+CitadelConfig.cargo[profile.arsenal.reserve].name;
        if(screen==='flags')summary='战旗收藏，'+book.formName+'，关旗'+book.count+'/20，金星'+book.stars+'/20，守住对应关卡并达成挑战，齐射时生效，一次挂一面，'+CitadelConfig.standards.map(f=>f.name+'，第'+(f.level+1)+'关，'+f.rule+'，'+f.effect+'，'+flagAction(f)).join('。');
        if(screen==='workshop'||screen==='battle'&&game.phase==='won')summary+='，'+book.formName+'，关旗'+book.count+'/20'+(book.next?'，再收'+book.remaining+'旗进阶为'+book.next:'');
        if(screen==='battle'&&!game.trial&&game.phase==='won')summary+='，'+flagResult();
        if(screen==='workshop'&&flagHint())summary+='，守住并夺旗，'+flagHint();
        if(screen==='flags'||game.haul?.found==='relic'&&game.phase==='won')summary+='，'+relicText(screen!=='flags');
        if(game.haul?.held&&['battle','workshop'].includes(screen)&&!['won','lost'].includes(game.phase)){
          const held=CitadelConfig.cargo[game.haul.held];summary+='，待用'+held.name+'，'+held.brief;
        }
        if(screen==='battle'&&game.stats.bestCombo>=10&&['won','lost'].includes(game.phase))summary+='，最高'+game.stats.bestCombo+'连杀';
        if(screen!=='gallery'&&book.raised)summary+='，已装备'+book.raised.name+'，齐射时'+book.raised.effect;
      }
      if(playtest)summary='试玩档，'+summary;
      canvas.setAttribute?.('aria-label',summary);
      const next=JSON.stringify([controls,summary]);if(next!==signature){signature=next;onControls(controls.map(c=>({...c})),summary);}
      music();
    }
    function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
    function worldInteractive(){return ready&&!error&&(screen==='workshop'&&(!shopOpen||!shopDetails)||screen==='battle'&&!paused&&CitadelModel.live.includes(game?.phase));}
    function onMap(p){camera.manualWave=game.wave;const map=ui?.hud.map;if(!map)return;const plot=kingdomMapPlot(map),a=camera.arena;CitadelView.center(camera,{x:a.left+Math.max(0,Math.min(1,(p.x-plot.x)/plot.w))*a.w,y:a.top+Math.max(0,Math.min(1,(p.y-plot.y)/plot.h))*a.h},ui.frame,ui.safe);}
    canvas.addEventListener('pointerdown',e=>{
      if(pointer||document.hidden||e.isPrimary===false)return;
      const p=point(e),control=[...controls].reverse().find(c=>p.x>=c.x&&p.x<=c.x+c.w&&p.y>=c.y&&p.y<=c.y+c.h);
      pointer={...p,last:p,id:e.pointerId,dragged:false,control:control?.id,draggable:control?.draggable,blocked:!!control?.disabled};canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!pointer||pointer.id!==e.pointerId)return;const p=point(e),old=pointer;
      if(Math.hypot(p.x-old.x,p.y-old.y)>8)old.dragged=true;
      if(old.dragged&&worldInteractive()&&(!old.blocked||old.draggable)){
        if(old.control==='minimap')onMap(p);
        else if(!old.control||old.draggable){routesOpen=false;camera.manualWave=game.wave;CitadelView.pan(camera,p.x-old.last.x,p.y-old.last.y,ui.frame,ui.safe);}
      }
      old.last=p;if(old.dragged)draw();
    });
    canvas.addEventListener('pointerup',e=>{
      if(!pointer||pointer.id!==e.pointerId)return;const p=point(e),old=pointer;pointer=null;
      if(old.dragged||old.blocked||Math.hypot(p.x-old.x,p.y-old.y)>8)return;
      if(old.draggable&&old.control==='repair-target'&&worldInteractive()){dispatch(old.control);return;}
      if(old.draggable&&game.field?.gold?.state==='open'&&worldInteractive()){
        dispatch(old.control);return;
      }
      const c=controls.find(c=>c.id===old.control&&!c.disabled&&p.x>=c.x&&p.x<=c.x+c.w&&p.y>=c.y&&p.y<=c.y+c.h);
      if(c){if(c.id==='minimap'){onMap(p);draw();}else dispatch(c.id);return;}
      if(old.control||!worldInteractive())return;
      if(routesOpen){routesOpen=false;draw();return;}
      const at=CitadelView.unproject(view,p);
      if(screen==='workshop'&&Math.abs(at.x-game.home.x)<70&&at.y>game.home.y-110&&at.y<game.home.y+90){openShop();draw();return;}
      if(screen!=='battle'||at.x<0||at.x>1040||at.y<0||at.y>600)return;
      const lane=game.lanes.map(id=>({id,d:CitadelConfig.routeDistance(CitadelModel.route(game,id),at).distance})).sort((a,b)=>a.d-b.d)[0];
      if(lane&&lane.d<60)dispatch('lane:'+lane.id);
    });
    canvas.addEventListener('pointercancel',e=>{if(pointer?.id===e.pointerId)pointer=null;});window.addEventListener('resize',()=>{pointer=null;draw();});
    document.addEventListener('visibilitychange',()=>{generation++;framePending=false;lastTime=null;accumulator=0;pointer=null;
      diagnostics?.event(document.hidden?'hide':'show');
      if(document.hidden){if(CitadelModel.live.includes(game?.phase))paused=true;if(ready&&game&&!error)save();window.kingdomAudio?.close();webAudio?.suspend?.();}
      else{draw();schedule();}});
    async function loadAssets(){const attempt=++assetAttempt;ready=false;screen='loading';draw();try{
      const loaded=await Promise.all(Object.entries(CitadelConfig.assets).map(([name,file])=>new Promise((resolve,reject)=>{const image=new ImageCtor();image.onload=()=>resolve([name,image]);image.onerror=reject;image.src=assetPath(file);})));if(attempt!==assetAttempt)return;
      CitadelArt.setAssets(Object.fromEntries(loaded));ready=true;read();if(previewKeep&&game&&keepReveal())celebration=3;diagnostics?.event('ready');draw();schedule();
    }catch{if(attempt===assetAttempt){screen='asset-error';draw();}}}
    loadAssets();return{dispatch,draw};
  }
  return {start};
})();
