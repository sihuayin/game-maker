'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let content,game,selected=null,images={},last=0,sceneDetails=null,effects=[],muted=false,audioContext=null,lastSound=0,lastMusic=0,musicStep=0,settingRally=false;
let hint='点击空地建塔 · 拖动战场',overlay={type:'loading',message:'正在加载游戏资源…'},scoutedRoute=null,buildPreview=null;
let hintToastText='',hintToastRemaining=0;
const KINGDOM_HINT_SECONDS=3.5;
function kingdomHintIsGuidance(){
 return !!(settingRally||game?.supportSelecting||game?.loot?.placing||
  (game?.phase==='build'&&game?.treasure==='spear'&&!game.spearTower&&hint.includes('黄金枪'))||
  hint==='点穿刺图标装备黄金枪');
}
function kingdomVisibleHint(){return hint!==hintToastText||hintToastRemaining>0||kingdomHintIsGuidance()?hint:'';}
let waveLeaks={};
let campaignProgress;
let gatePreview=false,gateAnimation=0,gatePulse=0,gateResult=null,repairSlots=[];
let fordDecision=null;
let detailedBuilding=null;
let battleFeedback=true;
let classicAttackFeedback=false;
const enhancedAttackFeedback=()=>battleFeedback&&!classicAttackFeedback;
let fordCrossings;
let lastWaveReward=null,autoStartWaves;
let lootAnimations=[];
const groundPatterns=new WeakMap();
let terrainCache,terrainCacheUnavailable=false;
const imageLoads=new Map();
const imageLoadQueue=[];
let activeImageLoads=0;
let levelAssets,incomingLevelAssets;
let levelLoadGeneration=0,levelLoadNeedsResume=false;
const healthBarPositions=new WeakMap(),crowdedEnemies=new WeakSet();
let healthSearchOffsets;
let healthLayout;
let viewDirty=true,frameRequested=false,frameRequestId,frameGeneration=0;
let powerSaving,lastPaint=0,nextPaint=0;
const waveIntelligence=new WeakMap();
const waveHitThresholds=new WeakMap();
const towerPreviewAngles=new WeakMap();
const screen={width:0,height:0,dpr:1,rotated:false,insets:{}},camera={x:0,y:0,scale:1,fit:false,top:10,bottom:520},pointer={id:null,startX:0,startY:0,lastX:0,lastY:0,dragged:false,control:null,buildPress:null};
const portraitViewport=window.matchMedia?.('(orientation: portrait)');
const BUILD_PREVIEW_HOLD_MS=360;
const PROGRESS_KEY='kingdom-defense-progress-v1';
const TUTORIAL_KEY='kingdom-defense-tutorial-v1';
const SUPPORT_GUIDE_KEY='kingdom-defense-support-guide-v1';
let tutorialStage;
const FORD_PREPARATION_KEY='kingdom-defense-ford-preparation-v1';
let fordPreparationSeen;
const FORD_CHALLENGE_KEY='kingdom-defense-ford-challenge-v1';
const FORD_CHALLENGE_RESULT_KEY='kingdom-defense-ford-challenge-result-v1';
const FORD_ARMOR_CLEARS_KEY='kingdom-defense-ford-armor-clears-v1';
const FORD_ARMOR_RESULT_KEY='kingdom-defense-ford-armor-result-v1';
const FORD_DRAFT_KEY='kingdom-defense-ford-draft-v1';
const TRIAL_ORDER_AD_KEY='kingdom-defense-trial-order-ad-day-v1';
let trialOrderAdDay;
// Older preview builds kept manual mode across updates. Start this release in
// automatic mode, while remembering manual mode explicitly chosen afterward.
const AUTO_START_KEY='kingdom-defense-auto-start-v3';
const POWER_SAVING_KEY='kingdom-defense-power-saving-v1';
const POWER_SAVING_FRAME_MS=1000/30;
const KINGDOM_IMAGE_LOAD_LIMIT=6;
const FORD_TRIAL='ford-trial';
const FORD_RAID_COLOR='#f3a49c';
const FORD_LOCK_COLOR='#e6e3cc';
const FORD_PREVIEW_SPEED=.5;
const FORD_PULSE_DURATION=1.2;
const FORD_ARMOR_CELEBRATION_SECONDS=.85;
const NEXT_LEVEL_SECONDS=4;
const PREVIEW_TRANSITION_SECONDS=7;
const LANE_REPAIR_SWITCH_SECONDS=3;
const LANE_BREACH_NOTICE_SECONDS=2.4;
const KINGDOM_LOOT={gold:{label:'金币袋',glyph:'coin',color:'#ffe291'},order:{label:'战令',glyph:'rally',color:'#c8ecb6'},ballista:{label:'援军弩车',glyph:'pierce',color:'#9fe6f5'}};
const KINGDOM_ORDER_SECONDS=6;
const KINGDOM_ORDER_BONUS=.35;
const KINGDOM_REINFORCEMENT_SECONDS=12;
const KINGDOM_TREASURES=[{id:'spear',label:'黄金枪',description:'装备攻击塔 · 每3击追加半伤'},
 {id:'kit',label:'工匠工具箱',description:'修障减10金 · 致破留1点（1次）'},
 {id:'banner',label:'穿甲旗帜',description:'标记后 · 穿刺+25%'},
 {id:'coins',label:'金币补给',description:'立即获得 40 金'}];
const KINGDOM_BLUEPRINT_WAVES=[2,4];
function kingdomTowerUsable(id,state=game){
 return !!content.towers[id]&&kingdomTowerAvailable(content.towers[id],state.i,content)&&(!state.blueprints||state.blueprints.includes(id));
}
function kingdomUpgradeOpportunity(state=game){
 if(!state||state.trialBridge||![4,9].includes(state.i)||state.wave<2||state.coins<150)return false;
 return state.towers.some(tower=>!tower.reinforcementTime&&content.towers[tower.type]?.levels[tower.level+1]?.upgradeCost<=state.coins)
  ||state.barracks.some(barracks=>content.barracks.upgrades[barracks.level]?.upgradeCost<=state.coins);
}
function kingdomBlueprintOptions(state){
 const available=Object.keys(content.towers).filter(id=>kingdomTowerAvailable(content.towers[id],state.i,content)&&!state.blueprints.includes(id));
 for(let i=available.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[available[i],available[j]]=[available[j],available[i]];}
 // Always offer an attacking tower when one remains; marker alone cannot defend a lane.
 const attack=available.find(id=>content.towers[id].levels[0].attack!=='mark');
 const ids=attack?[attack,...available.filter(id=>id!==attack).slice(0,1)]:available.slice(0,2);
 const options=ids.map(id=>({id,label:content.towers[id].name,asset:content.towers[id].asset,description:`${KINGDOM_BUILD_ROLES[content.towers[id].levels[0].attack]} · 建造 ${content.towers[id].cost} 金`}));
 while(options.length<2)options.push({id:'coins',label:'金币补给',description:'立即获得 40 金'});
 return options;
}
function revealKingdomBlueprint(reveal){
 const choices=reveal.options.filter(item=>item.id!=='coins');
 const item=choices.length?choices[Math.floor(Math.random()*choices.length)]:{id:'coins',label:'金币补给',description:'立即获得 40 金'};
 if(item.id==='coins')game.coins+=40;else if(!game.blueprints.includes(item.id)){game.blueprints.push(item.id);(game.rewardedTowers??=[]).push(item.id);}
 overlay={...reveal,item,remaining:2.5};game.countdown=null;last=0;viewDirty=true;sound('build');
}
function finishKingdomBlueprint(){
 if(overlay?.type!=='blueprint')return;
 const {countdown,scout,item}=overlay;
 game.countdown=scout&&Number.isFinite(countdown)?Math.max(countdown,8):countdown;
 overlay=scout??null;
 hint=game.treasure==='spear'&&!game.spearTower?(kingdomSpearTargetAvailable()?'选择攻击塔装备黄金枪':'先建攻击塔，再装备黄金枪')
  :kingdomUpgradeOpportunity()?'金币充足 · 点塔升级或补塔':item.id==='coins'?'获得 40 金币':`已解锁${item.label} · 本关可建造`;
 viewDirty=true;
}
function kingdomTreasureOptions(state){
 const options=KINGDOM_TREASURES.filter(item=>item.id!=='coins'&&(item.id!=='kit'||state.barricade)
  &&(item.id!=='banner'||(Number.isInteger(state.i)&&kingdomTowerUsable('marker',state))));
 for(let i=options.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];}
 const chosen=options.slice(0,2).map(item=>item.id==='spear'&&!kingdomSpearTargetAvailable(state)?{...item,description:'建攻击塔装备 · 3击追加半伤'}:item),fallback=KINGDOM_TREASURES.find(item=>item.id==='coins');
 while(chosen.length<3)chosen.push(fallback);
 return chosen;
}
function kingdomSpearTargetAvailable(state=game){
 return !!state?.towers?.some(tower=>!tower.reinforcementTime&&content.towers[tower.type]?.levels[tower.level]?.attack!=='mark');
}
const oppositeFordBridge=route=>route==='north'?'south':'north';
let progressWriteError;
class KingdomProgressError extends Error {}
const progressBackupKey=version=>`kingdom-defense-progress-backup-v${version}`;
function readKingdomProgress({migrate=true}={}){
 const empty={version:3,level:0,unlocked:0,cleared:[],bestLives:{}};
 const valid=index=>Number.isInteger(index)&&index>=0&&index<content.levels.length;
 let raw;
 try{raw=typeof localStorage==='undefined'?null:localStorage.getItem(PROGRESS_KEY);}catch{throw new KingdomProgressError('无法读取存档，请重试');}
 if(raw==null)return empty;
 let saved;
 try{saved=JSON.parse(raw);}catch{throw new KingdomProgressError('存档损坏，原始数据已保留');}
 if(!saved||!valid(saved.level)||![1,2,3].includes(saved.version))throw new KingdomProgressError('存档版本或内容无法读取，原始数据已保留');
 let progress;
 if(saved.version===1){
  if(saved.level>=5)throw new KingdomProgressError('旧存档无法安全迁移，原始数据已保留');
  progress={...empty,level:saved.level,unlocked:saved.level};
 }else{
  if(!valid(saved.unlocked)||saved.level>saved.unlocked||!Array.isArray(saved.cleared)||(saved.bestLives!==undefined&&(!saved.bestLives||typeof saved.bestLives!=='object'||Array.isArray(saved.bestLives))))throw new KingdomProgressError('存档内容不完整，原始数据已保留');
  const cleared=[...new Set(saved.cleared.filter(valid))];
  if(cleared.length!==new Set(saved.cleared).size)throw new KingdomProgressError('存档进度异常，原始数据已保留');
  const bestLives=Object.fromEntries(cleared.flatMap(index=>{
   const score=saved.bestLives?.[index];
   return Number.isInteger(score)&&score>0&&score<=content.levels[index].initialLives?[[index,score]]:[];
  }));
  if(Object.keys(bestLives).length!==Object.keys(saved.bestLives??{}).length)throw new KingdomProgressError('存档成绩异常，原始数据已保留');
  const confirmed=cleared.reduce((highest,index)=>Math.max(highest,Math.min(index+1,content.levels.length-1)),0);
  const unlocked=cleared.includes(4)?Math.max(Math.min(saved.unlocked,4),confirmed):Math.min(saved.unlocked,4);
  progress={...empty,level:Math.min(saved.level,unlocked),unlocked,cleared,bestLives};
 }
 if(saved.version!==3&&migrate){
  try{
   const backupKey=progressBackupKey(saved.version), backup=localStorage.getItem(backupKey);
   if(backup!=null&&backup!==raw)throw Error('different backup');
   if(backup==null){localStorage.setItem(backupKey,raw);if(localStorage.getItem(backupKey)!==raw)throw Error('backup');}
   const migrated=JSON.stringify(progress);localStorage.setItem(PROGRESS_KEY,migrated);
   if(localStorage.getItem(PROGRESS_KEY)!==migrated)throw Error('verification');
  }catch{throw new Error('存档迁移失败，请重试；请保留原始存档及备份');}
 }
 return progress;
}
// Build a conservative candidate without claiming unrecorded victories.
function kingdomRecoveryCandidate(raw) {
 let saved;try{saved=JSON.parse(raw);}catch{return null;}
 if(!saved||![1,2,3].includes(saved.version))return null;
 const valid=index=>Number.isInteger(index)&&index>=0&&index<content.levels.length;
 if(saved.version===1){
  if(!valid(saved.level)||saved.level>=5)return null;
  return {version:3,level:saved.level,unlocked:saved.level,cleared:[],bestLives:{}};
 }
 if(!Array.isArray(saved.cleared))return null;
 const cleared=[...new Set(saved.cleared.filter(valid))];
 const bestLives=Object.fromEntries(cleared.flatMap(index=>{
  const score=saved.bestLives?.[index];
  return Number.isInteger(score)&&score>0&&score<=content.levels[index].initialLives?[[index,score]]:[];
 }));
 let unlocked=0;
 while(unlocked<content.levels.length-1&&cleared.includes(unlocked))unlocked++;
 if(cleared.includes(4)&&content.levels.length>5)unlocked=Math.max(unlocked,5);
 const level=valid(saved.level)?Math.min(saved.level,unlocked):unlocked;
 return {version:3,level,unlocked,cleared,bestLives};
}
function findKingdomRecovery(){
 const raw=localStorage.getItem(PROGRESS_KEY);
 if(raw==null)return null;
 try{readKingdomProgress({migrate:false});return null;}catch(error){if(!(error instanceof KingdomProgressError))return null;}
 try{const current=JSON.parse(raw);if(Number.isInteger(current?.version)&&current.version>3)return null;}catch{}
 const candidates=[];
 const partial=kingdomRecoveryCandidate(raw);
 if(partial)candidates.push(partial);
 for(const version of [2,1]){
  const backup=localStorage.getItem(progressBackupKey(version));
  const progress=backup&&kingdomRecoveryCandidate(backup);
  if(progress)candidates.push(progress);
 }
 if(!candidates.length)return null;
 const cleared=[...new Set(candidates.flatMap(item=>item.cleared))];
 const bestLives={};
 for(const item of candidates)for(const [index,lives] of Object.entries(item.bestLives))bestLives[index]=Math.max(bestLives[index]??0,lives);
 let unlocked=Math.max(...candidates.map(item=>item.unlocked));
 const level=partial?Math.min(partial.level,unlocked):Math.min(candidates[0].level,unlocked);
 return {raw,progress:{version:3,level,unlocked,cleared,bestLives},source:candidates.length>1?'当前存档与旧备份':'可确认记录'};
 return null;
}
function recoverKingdomProgress(candidate){
 if(localStorage.getItem(PROGRESS_KEY)!==candidate.raw)throw new Error('存档已变化，请重新读取');
 let serial=0,key;
 do{key=`kingdom-defense-progress-before-recovery-${serial++}`;}while(localStorage.getItem(key)!=null&&localStorage.getItem(key)!==candidate.raw);
 if(localStorage.getItem(key)==null)localStorage.setItem(key,candidate.raw);
 if(localStorage.getItem(key)!==candidate.raw)throw new Error('无法备份原始存档');
 const value=JSON.stringify(candidate.progress);
 localStorage.setItem(PROGRESS_KEY,value);
 if(localStorage.getItem(PROGRESS_KEY)!==value)throw new Error('恢复写入失败，原始存档已备份');
 campaignProgress=undefined;
}
function kingdomProgress(){return campaignProgress??=readKingdomProgress();}
function saveLevel(index){
 const progress=kingdomProgress();
 progress.level=index;
 const write=()=>{
  try{
   if(typeof localStorage==='undefined')throw Error('storage unavailable');
   const value=JSON.stringify(progress);localStorage.setItem(PROGRESS_KEY,value);
   if(localStorage.getItem(PROGRESS_KEY)!==value)throw Error('verification failed');
   progressWriteError=null;
   invalidateKingdomView();
  }catch{progressWriteError={type:'error',message:'保存进度失败，请重试',retry:write,retryOnly:true};invalidateKingdomView();}
 };
 write();
}
function loadLevel(){return kingdomProgress().level;}
function kingdomDefenseRating(lives,max){
 return lives>=max?3:lives>=Math.ceil(max*.6)?2:1;
}
function recordKingdomVictory(index,lives){
 const progress=kingdomProgress(),next=Math.min(index+1,content.levels.length-1);
 const previous=progress.bestLives[index]??0,improved=lives>previous;
 if(improved)progress.bestLives[index]=lives;
 if(!progress.cleared.includes(index))progress.cleared.push(index);
 progress.unlocked=Math.max(progress.unlocked,next);
 saveLevel(next);
 return improved;
}
function kingdomAutoStart(){
 if(autoStartWaves===undefined){
  try{autoStartWaves=localStorage.getItem(AUTO_START_KEY)!=='off';}catch{autoStartWaves=true;}
 }
 return autoStartWaves;
}
function toggleKingdomAutoStart(){
 autoStartWaves=!kingdomAutoStart();
 try{localStorage.setItem(AUTO_START_KEY,autoStartWaves?'on':'off');}catch{}
 if(!game.levelConfig.countdown)return;
 game.levelConfig.countdown.enabled=autoStartWaves;
 if(game.phase==='build')game.countdown=campaignPreparationStep()||fordPreparationLesson()?null:waveCountdown(game.levelConfig,game.wave);
}
function kingdomPowerSaving(){
 if(powerSaving===undefined){
  try{powerSaving=localStorage.getItem(POWER_SAVING_KEY)==='on';}catch{powerSaving=false;}
 }
 return powerSaving;
}
function kingdomTutorialStage(){
 if(tutorialStage===undefined){
  try{tutorialStage=localStorage.getItem(TUTORIAL_KEY)??'';}catch{tutorialStage='';}
 }
 return tutorialStage;
}
function saveKingdomTutorialStage(stage){
 tutorialStage=stage;
 try{localStorage.setItem(TUTORIAL_KEY,stage);}catch{}
}
function loadFordChallengeBridge(){
 try{
  const bridge=localStorage.getItem(FORD_CHALLENGE_KEY);
  if(bridge===null){
   const migrated=localStorage.getItem(FORD_PREPARATION_KEY)==='done'?'south':'locked';
   localStorage.setItem(FORD_CHALLENGE_KEY,migrated);
   return migrated==='south'?migrated:null;
  }
  return bridge==='north'||bridge==='south'?bridge:null;
 }catch{return null;}
}
function saveFordChallengeBridge(bridge,{unlockOnly=false}={}){
 try{
  if(unlockOnly&&Object.hasOwn(FORD_BRIDGES,localStorage.getItem(FORD_CHALLENGE_KEY)))return;
  localStorage.setItem(FORD_CHALLENGE_KEY,bridge);
 }catch{}
}
function fordChallengeResultKey(version){
 return version==='armor'?FORD_ARMOR_RESULT_KEY:FORD_CHALLENGE_RESULT_KEY;
}
function loadFordChallengeResult(version,bridge){
 try{
  const result=JSON.parse(localStorage.getItem(fordChallengeResultKey(version)));
  if(!result)return null;
  const enemyCount=kingdomLevelConfig(FORD_TRIAL,bridge,version).waves[0].spawns.length;
  if([result.north,result.south].every(count=>Number.isInteger(count)&&count>=0)&&result.north+result.south<=enemyCount)return result;
 }catch{}
 return null;
}
function fordSavedRepair(result,bridge){
 if(!result||result.bridge!==bridge)return null;
 const {north,south,repairRoute:route}=result;
 if(typeof route==='string'&&Object.hasOwn(FORD_BRIDGES,route)&&result[route]>0&&result[route]===Math.max(north,south)){
  const redirectTo=result.repairRedirectTo;
  return {route,totalLeaks:north+south,tactic:result.repairTactic,redirectTo:redirectTo==='north'||redirectTo==='south'?redirectTo:null};
 }
 return null;
}
function loadFordArmorClears(){
 try{
  const saved=JSON.parse(localStorage.getItem(FORD_ARMOR_CLEARS_KEY));
  if(Array.isArray(saved))return Object.keys(FORD_BRIDGES).filter(bridge=>saved.includes(bridge));
 }catch{}
 return [];
}
function recordFordArmorResult(bridge,zeroLeaks){
 const clears=loadFordArmorClears();
 let completed=false;
 if(zeroLeaks&&!clears.includes(bridge)){
  clears.push(bridge);
  try{
   localStorage.setItem(FORD_ARMOR_CLEARS_KEY,JSON.stringify(clears));
   completed=clears.length===2;
  }catch{}
 }
 return {count:clears.length,completed};
}
function readFordDraft(){
 try{return JSON.parse(localStorage.getItem(FORD_DRAFT_KEY));}catch{return null;}
}
function loadFordDraft(){
 const draft=readFordDraft();
 if(!draft||!isFordChallenge(draft.version)||(draft.bridge!=='north'&&draft.bridge!=='south'))return null;
 if(draft.version==='armor'&&!content.fordTrial.armoredRaid)return null;
 const level=kingdomLevelConfig(FORD_TRIAL,draft.bridge,draft.version);
 const {buildings,coins,order}=draft;
 if(!Array.isArray(buildings)||buildings.length>level.slots.length||!Number.isInteger(coins)||coins<0)return null;
 const candidate=createDefenseState(FORD_TRIAL,{...level,cells:[],obstacles:[],waves:1},level);
 for(const building of buildings){
  const {slot,type,level:rank,rally}=building??{};
  if(typeof type!=='string'||!Number.isInteger(rank)||rank<0)return null;
  if(type==='barracks'){
   if(rank>(content.barracks.upgrades?.length??0)||!buildBarracks(candidate,slot,content.barracks).ok)return null;
   const unit=candidate.barracks.at(-1);
   while(unit.level<rank){
    if(!upgradeBarracks(candidate,unit,content.barracks.upgrades[unit.level]).ok)return null;
   }
   if(!Number.isFinite(rally?.x)||!Number.isFinite(rally?.y))return null;
   if((rally.x!==unit.rally.x||rally.y!==unit.rally.y)&&!setBarracksRally(candidate,unit,rally,unit.spec).ok)return null;
  }else{
   const spec=Object.hasOwn(content.towers,type)?content.towers[type]:null;
   if(!spec||rank>=spec.levels.length||!kingdomTowerAvailable(spec,FORD_TRIAL,content)||!buildTower(candidate,slot,type,content.towers).ok)return null;
   const unit=candidate.towers.at(-1);
   while(unit.level<rank)if(!upgradeTower(candidate,unit,content.towers).ok)return null;
  }
 }
 // Demolishing a building can leave less gold than the remaining buildings imply.
 const openingCost=fordOpeningBuildings(level,draft.bridge,draft.version)
  .reduce((sum,{type})=>sum+(type==='barracks'?content.barracks:content.towers[type]).cost,0);
 if(coins>Math.min(candidate.coins,level.initialCoins-openingCost))return null;
 return {version:draft.version,bridge:draft.bridge,coins,towers:candidate.towers,barracks:candidate.barracks,order};
}
function saveFordDraft(){
 if(!isFordPreparation(game))return;
 const buildings=[
  ...game.towers.map(({slot,type,level})=>({slot,type,level})),
  ...game.barracks.map(({slot,level,rally})=>({slot,type:'barracks',level,rally}))
 ];
 const order=game.loot.held==='order'?'held':game.loot.orderTime>0?'active':null;
 try{localStorage.setItem(FORD_DRAFT_KEY,JSON.stringify({version:game.trialVersion,bridge:game.trialBridge,coins:game.coins,buildings,order}));}catch{}
}
function discardFordDraft(){
 if(!isFordChallenge(game.trialVersion))return;
 const draft=readFordDraft();
 if(draft?.version===game.trialVersion&&draft.bridge===game.trialBridge){
  try{localStorage.setItem(FORD_DRAFT_KEY,'null');}catch{}
 }
}
function campaignPreparationStep(){
 if(game?.i!==0||game.phase!=='build'||game.wave!==0||kingdomTutorialStage()!=='first-build')return null;
 return game.towers.length||game.barracks.length?'start':'build';
}
function finishTutorial(){
 if(kingdomTutorialStage()!=='done')saveKingdomTutorialStage(game.i===0?'first-build':'done');
 const preparation=campaignPreparationStep();
 if(preparation)game.countdown=null;
 overlay=null;last=0;hint=preparation?'':'点击空地建塔 · 拖动战场';
}
function unlockKingdomAudio(){
 if(muted)return;
 if(window.kingdomAudio){window.kingdomAudio.unlock();return;}
 try{
  audioContext??=new AudioContext();
  if(audioContext.state==='suspended'||audioContext.state==='interrupted')audioContext.resume()?.catch?.(()=>{});
 }catch{audioContext=null;}
}
function sound(kind){if(muted)return;if(window.kingdomAudio){window.kingdomAudio.sound(kind);return;}
 try{unlockKingdomAudio();if(!audioContext)return;const now=audioContext.currentTime;if(kind.startsWith('shoot')&&now-lastSound<.08)return;lastSound=now;
 const [from,to,type,duration]=KINGDOM_SOUND_PROFILES[kind]||KINGDOM_SOUND_PROFILES.hit,oscillator=audioContext.createOscillator(),gain=audioContext.createGain();oscillator.type=type;oscillator.frequency.setValueAtTime(from,now);oscillator.frequency.exponentialRampToValueAtTime(to,now+duration);gain.gain.setValueAtTime(.03,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);oscillator.connect(gain);gain.connect(audioContext.destination);oscillator.start(now);oscillator.stop(now+duration+.01);}catch{}}
// A quiet, original repeating melody uses the same audio context as effects.
// It begins only after a player gesture has unlocked audio.
function playKingdomMusic(time){
 if(window.kingdomAudio){window.kingdomAudio.music(!muted&&!document.hidden&&!game?.paused&&!game?.done&&!overlay);return;}
 if(muted||!audioContext||document.hidden||game?.paused||game?.done||overlay||time-lastMusic<560)return;
 try{const now=audioContext.currentTime,notes=KINGDOM_MUSIC_NOTES,osc=audioContext.createOscillator(),gain=audioContext.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(notes[musicStep%notes.length],now);gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.012,now+.05);gain.gain.exponentialRampToValueAtTime(.001,now+.48);osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+.5);musicStep++;lastMusic=time;
 }catch{lastMusic=time;}
}
function showKingdomSupportGuide(){
 if(!game?.supportCharges||game.supportGuideSeen)return false;
 try{if(localStorage.getItem(SUPPORT_GUIDE_KEY)==='done')return false;}catch{}
 overlay={type:'lesson',title:'王国支援',message:'点支援后士兵从城堡沿路迎敌',extra:'优先前往离城堡最近的敌人所在路线',supportGuide:true};
 game.paused=true;
 last=0;return true;
}
function reportEvent(event){
 if(event.kind==='step-start'){
  effects=effects.filter(e=>(e.life-=event.dt)>0);game.deaths=game.deaths.filter(d=>(d.time+=event.dt)<.7);
  if(game.phase==='wave')advanceKingdomLoot(event.dt);
  gateAnimation=Math.max(0,gateAnimation-event.dt);
  gatePulse=Math.max(0,gatePulse-event.dt);
  if(game.barricade)game.barricade.engineerAlert=Math.max(0,(game.barricade.engineerAlert||0)-event.dt);
  for(const tower of game.towers)tower.attackTime=Math.max(0,(tower.attackTime||0)-event.dt);
  for(const enemy of game.enemies)enemy.attackTime=Math.max(0,(enemy.attackTime||0)-event.dt);
  for(const barracks of [...game.barracks,...(game.support?[game.support]:[])])for(const soldier of barracks.soldiers){soldier.attackTime=Math.max(0,(soldier.attackTime||0)-event.dt);soldier.hurtTime=Math.max(0,(soldier.hurtTime||0)-event.dt);}
  return;
 }
 if(event.kind==='step-end'&&!game.support&&(hint==='援军仍在场，撤离后可再次召唤'||hint==='援军仍在场，本关次数已用完'))hint='';
 if(event.kind==='step-end'&&fordCrossings){
  for(const enemy of game.enemies)recordFordCrossing(enemy);
  const teaching=game.trialBridge&&game.wave===2&&game.fordTimingLesson==='approach'?fordDecisionTeachingStatus(game):null;
  if(teaching==='ready'){
   const front=game.levelConfig.waves[1].timing.front;
   game.fordFrontDefeated=(fordCrossings.counts[front]??0)<fordCrossings.frontCount;
   game.fordTimingLesson='choose';
   selected=null;detailedBuilding=null;settingRally=false;buildPreview=null;
   game.loot.placing=false;
   fordDecision=openFordDecision(game);last=0;
   viewDirty=true;
  }else if(teaching==='closed'){
   game.fordTimingLesson='missed';hint='本波没有可改主力';viewDirty=true;
  }
  return;
 }
 if(event.kind==='fired'){
  const {tower,shot}=event;
  if(shot.spearBonus){const [x,y]=game.l.slots[tower.slot];addKingdomBattleMark({x,y},'黄金枪 · 额外一击',KINGDOM_UI.gold,1.1,{});}
  tower.attackTime=shot.attack==='cone'?.4:.3;
  event.tower.attackAngle=event.tower.angle;
  if(shot.direct){
   const duration=shot.attack==='cone'?.4:.23;
   const effect={kind:shot.attack,attack:shot.attack,x:shot.x,y:shot.y,angle:shot.angle,range:shot.range,
    coneDegrees:shot.coneDegrees,life:duration,max:duration,contact:null,reach:0};
   if(enhancedAttackFeedback())shot.visualEffect=effect;
   effects.push(effect);
   if(shot.attack==='pierce')sound('shoot-archer');
   return;
  }
  const target=shot.target,path=target.route===undefined?game.l.path:game.l.paths[target.route],aim=positionAlongPath(path,target.d),slot=game.l.slots[event.tower.slot];
  shot.visualOrigin={x:shot.x,y:shot.y};
  shot.visualBaseY=slot[1]+5;
  shot.visualDistance=aim?Math.hypot(aim.x-shot.x,aim.y-shot.y):0;
  sound(`shoot-${event.tower.type}`);
 }
 else if(event.kind==='marked'&&battleFeedback&&!game.markerHintShown&&!effects.some(effect=>effect.markerHint)){
  const enemy=event.marked,path=enemy.route===undefined?game.l.path:game.l.paths?.[enemy.route];
  const point=path&&positionAlongPath(path,enemy.d);
  if(point){addKingdomBattleMark(point,'已标记 · 配合攻击',KINGDOM_UI.gold,1.4,{compact:'标记协同'});effects.at(-1).markerHint=true;}
 }
 else if(event.kind==='direct-hit'&&event.hit){
  const {shot,impact,target}=event;
  const effect=shot.visualEffect;
  if(effect){
   const reach=Math.hypot(impact.x-effect.x,impact.y-effect.y);
   if(!effect.contact||reach>effect.reach){
    effect.contact={...impact,sprite:target.a?.sprite};
    effect.reach=reach;
   }
  }
  if(shot.attack==='pierce'){
   const armor=battleFeedback&&target.a?.sprite==='brute'&&combatResistance(target.a,shot)>0;
   effects.push({kind:armor?'armor-spark':'single',x:impact.x,y:impact.y,sprite:effect?target.a?.sprite:undefined,life:.19,max:.19});
  }else if(shot.attack==='cone'&&effect){
   effects.push({kind:'flame-contact',x:impact.x,y:impact.y,life:.15,max:.15});
  }
 }
 else if(event.kind==='multi-kill'){
  game.bestMultiKill=Math.max(game.bestMultiKill??0,event.count);
  if(!battleFeedback)return;
  const name=content.towers[event.towerType].name;
  const action={cannon:'一炮',ballista:'贯穿',flame:'扇面'}[event.towerType];
  const [x,y]=game.l.slots[event.sourceSlot];
  const duration=event.towerType==='flame'&&fordIntroActive()?1.8:1.3;
  addKingdomBattleMark({x,y},`${name} · ${action} ${event.count} 杀`,KINGDOM_UI.gold,duration,{
   delay:.15,compact:classicAttackFeedback?undefined:`${name.replace(/塔$/,'')} ×${event.count}`
  });
 }
 else if(event.kind==='impact'){
  const kind=event.shot.attack,duration=kind==='splash'?.40:kind==='slow'?.32:.18;
  effects.push({kind,x:event.impact.x,y:event.impact.y,life:duration,max:duration,radius:event.shot.splashRadius??18});
  sound('hit');
 }
 else if(event.kind==='barricade-hit'||event.kind==='barricade-broken'){
  if(event.treasureGuardTriggered)game.treasureGuardSaves=(game.treasureGuardSaves??0)+1;
  if(game.barricade)game.barricade.hurt=.3;
  if(!event.enemy.a.boss||!(event.enemy.attackTime>0))event.enemy.attackTime=kingdomPoseDuration(event.enemy.a.sprite,'attack');
  const engineer=event.enemy.a.combatId==='engineer';
  const damage=event.previous-event.hp;
  if(engineer&&game.barricade)game.barricade.engineerAlert=2;
  hint=event.treasureGuardTriggered?'工具箱保住路障 · 剩余 1 耐久':event.kind==='barricade-broken'?'路障损坏，敌人继续前进':engineer?`工兵破障 · 耐久 −${damage}`:'路障受击';
  if(engineer&&!event.treasureGuardTriggered&&event.kind==='barricade-hit'&&battleFeedback){
   const path=event.enemy.route===undefined?game.l.path:game.l.paths[event.enemy.route];
   const point=positionAlongPath(path,event.enemy.d);
   if(point)addKingdomBattleMark(point,`工兵破障 · −${damage}`,KINGDOM_UI.gold,1.2,{compact:`工兵 −${damage}`});
  }
  if(event.treasureGuardTriggered&&battleFeedback){
   const path=event.enemy.route===undefined?game.l.path:game.l.paths[event.enemy.route];
   const point=positionAlongPath(path,event.enemy.d);
   if(point)addKingdomBattleMark(point,'工具箱保住路障',KINGDOM_UI.gold,1.4,{compact:'路障保住'});
  }
 }
 else if(event.kind==='boss-phase')hint=event.enemy.a.bossSpeedMultiplier?`${event.enemy.a.name}加速推进`:`${event.enemy.a.name}已受重伤`;
 else if(event.kind==='hit'&&event.target.a){
  event.target.hurt=kingdomPoseDuration(event.target.a.sprite,'hit');
  if(event.hit?.markerBonus&&!game.markerBonusSeen&&battleFeedback&&!effects.some(effect=>effect.markerBonus)){
   const path=event.target.route===undefined?game.l.path:game.l.paths?.[event.target.route];
   const point=path&&positionAlongPath(path,event.target.d);
   if(point){addKingdomBattleMark(point,'标记生效 · 伤害提升',KINGDOM_UI.gold,1.4,{compact:'标记增伤'});effects.at(-1).markerBonus=true;}
  }
  if(event.hit?.bannerTriggered&&!game.bannerFeedbackSeen&&battleFeedback&&!effects.some(effect=>effect.bannerFeedback)){
    const path=event.target.route===undefined?game.l.path:game.l.paths[event.target.route];
    const point=positionAlongPath(path,event.target.d);
    if(point){addKingdomBattleMark(point,'穿甲旗帜 · 生效',KINGDOM_UI.gold,1.4,{compact:'旗帜生效'});effects.at(-1).bannerFeedback=true;}
  }
  if(event.hit?.kind==='enemy-defeated'){
   if(game.rewardedTowers?.includes(event.towerType)){
    game.rewardedTowerKills??={};game.rewardedTowerKills[event.towerType]=(game.rewardedTowerKills[event.towerType]??0)+1;
   }
   rememberEnemyDeath(event.target,event.hit.reward);
  }
 }
 else if(event.kind==='soldier-hit'){event.soldier.attackTime=kingdomPoseDuration('soldier','attack');event.target.hurt=kingdomPoseDuration(event.target.a.sprite,'hit');if(event.hit?.kind==='enemy-defeated')rememberEnemyDeath(event.target,event.hit.reward);}
 else if(event.kind==='soldier-hurt'){event.soldier.hurtTime=kingdomPoseDuration('soldier','hit');if(!event.enemy.a.boss||!(event.enemy.attackTime>0))event.enemy.attackTime=kingdomPoseDuration(event.enemy.a.sprite,'attack');}
 else if(event.kind==='soldier-defeated')game.deaths.push({kind:'soldier',x:event.soldier.x,y:event.soldier.y,facing:event.soldier.facing??1,time:0});
 else if(event.kind==='support-block'){
  if(!event.enemy)return;
  game.supportSeen??=new WeakSet();
  if(!game.supportSeen.has(event.enemy)){
   game.supportSeen.add(event.enemy);
   game.supportBlocks=(game.supportBlocks??0)+1;
   if(event.soldier)addKingdomBattleMark(event.soldier,'援军拦截',KINGDOM_UI.gold,1.1,{});
  }
 }
 else if(event.kind==='support-ended'){
  hint=event.reason==='defeated'?'援军全部阵亡':event.reason==='arrived'?'援军抵达道路尽头':'援军时间结束';
  game.supportLastEnd={wave:game.wave,reason:event.reason};
  if(event.point&&battleFeedback)addKingdomBattleMark(event.point,hint,KINGDOM_UI.gold,1.2,{});
 }
 else if(event.kind==='goal-contact'){
  game.totalLeaks=(game.totalLeaks??0)+1;
  game.leaksByWave??={};
  game.leaksByWave[game.wave]=(game.leaksByWave[game.wave]??0)+1;
  const route=event.contact?.route??'main';
  waveLeaks[route]=(waveLeaks[route]??0)+1;
  if(game.trialReport&&route in game.trialReport.leaks){
   const report=game.trialReport,count=waveLeaks[route];
   report.leaks[route]++;
   if(event.contact.fixedRaid)report.waveRaidLeaks[route]++;
   if(count>(report.peakLeak?.count??0)){
    report.peakLeak={wave:game.wave,route,count,raids:report.waveRaidLeaks[route]};
   }
  }
  game.homeHurt=.36;
  if(game.levelConfig.tacticalUpgrades&&!game.routeGate&&game.l.paths?.[route]){
   const notices=game.laneBreachNotices??=new Map();
   const count=(notices.get(route)?.count??0)+1;
   notices.set(route,{count,time:LANE_BREACH_NOTICE_SECONDS});
   viewDirty=true;
  }else{
   const goal=game.levelConfig.goalContact??{x:930,y:game.l.path.at(-1)[1]};
   effects.push({kind:'breach',x:goal.x-(goal.radius??12),y:goal.y,life:.65,max:.65});
  }
  sound('hit');
 }
 else if(event.kind==='wave-started'){
  delete game.seventhReinforceHint;
  viewDirty=true;
  if(game.laneRepairs){
   const routes=kingdomRepairedRoutes();
   game.laneRepairBaselines=Object.keys(game.l.paths).filter(route=>routes.has(route)&&waveLeaks[route]>0)
    .map(route=>({route,before:waveLeaks[route]}));
   game.laneRepairs.clear();
  }
  game.laneRepairResults=null;
  delete game.laneBreachNotices;
  delete game.laneRepairFocusGrace;
  delete game.retryLaneLeaks;
  discardFordDraft();
  if(game.trialVersion==='flank')saveFordChallengeBridge(game.trialBridge);
  game.loot.killsUntilDrop=6+Math.floor(Math.random()*4);
  scoutedRoute=null;waveLeaks={};gateAnimation=0;gatePulse=0;gateResult=null;repairSlots=[];lastWaveReward=null;
  if(game.trialReport)game.trialReport.waveRaidLeaks={north:0,south:0};
  const wave=game.levelConfig.waves[game.wave-1];
  fordCrossings=wave.timing
   ?{seen:new WeakSet(),counts:{},frontCount:game.queue.filter(spawn=>spawn.route===undefined&&spawn.id===wave.timing.front).length}
   :null;
  hint=game.trialBridge?fordTrialBattleHint():game.routeGate?'敌人过岔口前，可以改道一次':'点击防御塔升级';
  if(game.wave===1&&!overlay)showKingdomSupportGuide();
  sound('wave');
 }
 else if(event.kind==='wave-ended'){
  viewDirty=true;
  const missedFordLesson=game.trialBridge&&game.wave===2&&['approach','observing'].includes(game.fordTimingLesson);
  if(missedFordLesson)game.fordTimingLesson='missed';
  game.supportSelecting=false;
  delete game.laneBreachReturnView;
  game.laneRepairResults=kingdomLaneRepairComparisons();
  gatePreview=false;gateAnimation=0;gatePulse=0;
  if(fordPreparationLesson())game.countdown=null;
  lastWaveReward={base:event.baseReward??event.reward,bonus:event.bonus??0};
  const {base,bonus}=lastWaveReward;
  const summary=kingdomWaveLeaks();
  hint=bonus?`补给+${base} · 零漏+${bonus}`:summary?`${summary} · +${base}金币`:`守城补给 +${base}金币`;
  if(game.i===6&&game.wave===1&&game.towers.length+game.barracks.length<game.l.slots.length&&
   game.coins>=content.towers.archer.cost)hint=`补给+${base+bonus} · 可补塔`;
  if(kingdomUpgradeOpportunity()&&!summary&&!missedFordLesson&&game.supportLastEnd?.wave!==game.wave)hint='金币充足 · 点塔升级或补塔';
  if(missedFordLesson)hint='本波没有可改主力';
  if(game.supportLastEnd?.wave===game.wave)hint+=game.supportLastEnd.reason==='defeated'?' · 援军阵亡':' · 援军撤离';
  if(game.i===6&&game.wave===1&&hint.includes(' · 可补塔'))game.seventhReinforceHint=hint;
  const scout=nextKingdomWaveScout();
  const blueprint=game.blueprints&&KINGDOM_BLUEPRINT_WAVES.includes(game.wave)&&
   Object.keys(content.towers).some(id=>kingdomTowerAvailable(content.towers[id],game.i,content)&&!game.blueprints.includes(id))
   ?{type:'blueprint',options:kingdomBlueprintOptions(game),countdown:game.countdown,scout:scout.bossNotice?scout:null}:null;
  if(game.levelConfig.treasureWave===game.wave&&!game.treasureOffered){
   game.treasureOffered=true;
   const countdown=game.countdown;game.countdown=null;
   const options=kingdomTreasureOptions(game);
   game.treasureChoice={options:options.map(({id,label})=>({id,label})),selected:null};
   overlay={type:'treasure',options,countdown,scout:scout.bossNotice?scout:null,blueprint,
    ...(game.supportLastEnd?.wave===game.wave?{supportEnd:game.supportLastEnd.reason}: {})};last=0;
   return false;
  }else if(blueprint){revealKingdomBlueprint(blueprint);return false;
  }else if(scout.bossNotice){
   if(Number.isFinite(game.countdown))game.countdown=Math.max(game.countdown,8);
   overlay=scout;last=0;
  }
 }
 else if(event.kind==='finished'){
  viewDirty=true;
  delete game.laneBreachReturnView;
  sound(event.win?'win':'lose');
  if(game.trialBridge){
   const report=game.trialReport;
   const nextTrialVersion=game.trialVersion==='base'?'flank':'base';
   if(nextTrialVersion==='flank')saveFordChallengeBridge(game.trialBridge,{unlockOnly:true});
   if(game.wave===game.l.waves){
    const finalWave=game.levelConfig.waves.at(-1);
    report.finalWave={wave:game.wave,route:finalWave.gateRoute,
     raidRoute:fordFinalRaidRoute(game.levelConfig),leaks:{...waveLeaks}};
   }
   const armorProgress=game.trialVersion==='armor'
    ?recordFordArmorResult(game.trialBridge,event.win&&!report.leaks.north&&!report.leaks.south):null;
   const celebrate=armorProgress?.completed&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
   const totalLeaks=report.leaks.north+report.leaks.south,singleWave=isFordChallenge(game.trialVersion);
   const repair=singleWave?fordRepairAdvice(report,totalLeaks):null;
   if(singleWave){
    const result={...report.leaks,bridge:game.trialBridge,repairRoute:repair?.route,repairTactic:repair?.tactic,repairRedirectTo:repair?.redirectTo};
    try{localStorage.setItem(fordChallengeResultKey(game.trialVersion),JSON.stringify(result));}catch{}
   }
   const retryComparison=event.win&&game.repairAttempt
    ?{before:game.repairAttempt.totalLeaks,after:totalLeaks}:null;
   overlay={type:event.win?'win':'lose',trial:true,report,trialVersion:game.trialVersion,
    repair,retryComparison,
    armorRaid:game.trialVersion==='flank'?fordArmorRaidOffer(game.trialBridge):null,armorClears:armorProgress?.count??null,
    armorCelebration:celebrate?{bridge:game.trialBridge,elapsed:0}:null,
    ...(event.win?{rating:kingdomDefenseRating(game.lives,game.levelConfig.initialLives)}:{}),
    otherBridge:oppositeFordBridge(game.trialBridge),nextTrialVersion,
    nextRaidRoute:fordFinalRaidRoute(kingdomLevelConfig(FORD_TRIAL,game.trialBridge,nextTrialVersion))};
  }else if(event.win){
   const rating=kingdomDefenseRating(game.lives,game.levelConfig.initialLives);
   const trialInvite=game.i===2&&content.fordTrial&&!kingdomProgress().cleared.includes(game.i);
   const improved=recordKingdomVictory(game.i,game.lives);
   const nextLevel=content.levels[game.i+1];
   overlay={type:'win',rating,improved,...(nextLevel?{
    nextName:nextLevel.name,nextHint:nextLevel.transitionHint,
    nextIn:nextLevel.transitionHint?PREVIEW_TRANSITION_SECONDS:NEXT_LEVEL_SECONDS,trialInvite
   }:{complete:true,laneRepairResults:kingdomLaneRepairComparisons()})};
  }else if(game.levelConfig.tacticalUpgrades&&!game.routeGate&&game.l.paths){
   const failedWaveLeaks=Object.fromEntries(Object.keys(game.l.paths).map(route=>[route,waveLeaks[route]??0]));
   overlay={type:'lose',failedWaveLeaks};
  }else overlay={type:'lose',message:kingdomWaveLeaks()};
  if(!game.trialBridge&&game.i>=0&&game.i<4){
   const facts=[];
   if(game.supportBlocks)facts.push(`援军拦截 ${game.supportBlocks} 人`);
   if(game.bestMultiKill)facts.push(`单次多杀 ${game.bestMultiKill} 人`);
   for(const [id,count] of Object.entries(game.rewardedTowerKills??{}))if(count&&content.towers[id])facts.push(`${content.towers[id].name}击败 ${count} 人`);
   facts.push(`漏怪 ${game.totalLeaks??0} 人`);
   if(facts.length<2)facts.push(`剩余生命 ${game.lives}`);
   overlay.earlyBattleFacts=facts;
  }
  if(game.levelConfig.treasureWave){
   const facts=[];
   const peakLeak=Object.entries(game.leaksByWave??{}).reduce((peak,[wave,count])=>!peak||count>peak.count?{wave:Number(wave),count}:peak,null);
   if(peakLeak)facts.push(`第${peakLeak.wave}波漏怪 ${peakLeak.count} 人`);
   if(game.supportBlocks)facts.push(`援军拦截 ${game.supportBlocks} 人`);
   for(const [id,count] of Object.entries(game.rewardedTowerKills??{}))if(count&&content.towers[id])facts.push(`${content.towers[id].name}击败 ${count} 人`);
   if(game.markerHits)facts.push(`标记增伤 ${game.markerHits} 次`);
   if(game.spearStats?.damage)facts.push(`黄金枪伤害 ${Math.round(game.spearStats.damage)}`);
   if(game.bannerHits)facts.push(`旗帜生效 ${game.bannerHits} 次`);
   if(game.treasureGuardSaves)facts.push(`工具箱保障 ${game.treasureGuardSaves} 次`);
   if(game.treasureRepairSavings)facts.push(`修障节省 ${game.treasureRepairSavings} 金`);
   if(game.bestMultiKill)facts.push(`单次多杀 ${game.bestMultiKill} 人`);
   facts.push(`漏怪 ${game.totalLeaks??0} 人`);
   if(game.barricade)facts.push(`路障 ${game.barricade.hp}/${game.barricade.max}`);
   if(facts.length<2)facts.push(`剩余生命 ${game.lives}`);
   overlay.battleFacts=facts;
   // Keep the full chronological report intact, but lead with things the player achieved.
   overlay.battleHighlights=facts.filter(fact=>!fact.includes('漏怪')&&!fact.startsWith('路障 ')).slice(0,2);
   for(const fact of facts)if(overlay.battleHighlights.length<2&&!overlay.battleHighlights.includes(fact))overlay.battleHighlights.push(fact);
   if(!event.win&&!game.trialBridge){
    if(game.levelConfig.id==='campaign-8'&&game.barricade?.hp<=0&&(game.totalLeaks??0)>0)
     overlay.retryAdvice='路障已损坏 · 下次试着波间修复、用援军拦截';
    else if(game.i===4||game.levelConfig.id==='campaign-15'){
     const north=waveLeaks.north??0,south=waveLeaks.south??0;
     overlay.retryAdvice=north!==south?`本波${north>south?'北路':'南路'}漏怪更多 · 下次试着加强该路`
      :'下次试着调整双路防线，或加强合流处';
    }
   }
   if(game.levelConfig.barricadeChallenge&&game.barricade)overlay.barricadeChallenge=event.win&&game.barricade.hp>0;
  }
  if(game.loot.held)overlay.unusedLoot={type:game.loot.held,...KINGDOM_LOOT[game.loot.held]};
  selected=null;settingRally=false;
 }
}
function fordTrialBattleHint(){
 if(isFordChallenge(game.trialVersion))return '红旗为固定侧袭 · 主力可改道';
 if(game.wave===1)return `点闸门 · 把主力引向${FORD_BRIDGES[game.trialBridge]}`;
 return game.wave===2?(game.trialIntro?'':'可先预览 · 过线锁定'):'红旗为固定侧袭 · 主力可改道';
}
function kingdomWaveLeaks(){
 return Object.keys(KINGDOM_ROUTES).filter(route=>waveLeaks[route]).map(route=>`${KINGDOM_ROUTES[route].label}漏${waveLeaks[route]}`).join(' · ');
}
function kingdomHasFreeSlot(){
 return game.towers.length+game.barracks.length<game.l.slots.length;
}

function showKingdomLootDrop(type,x,y){
 const {label,glyph,color}=KINGDOM_LOOT[type];
 const amount=type==='gold'?8+Math.floor(Math.random()*7):0;
 if(amount)game.coins+=amount;
 lootAnimations.push({type,label:amount?`+${amount} 金币袋`:label,glyph,color,amount,x,y,elapsed:0});
}

function rollKingdomLoot(x,y){
 const {loot}=game;
 if(game.phase!=='wave'||!(loot.killsUntilDrop>0)||--loot.killsUntilDrop>0)return;
 const roll=Math.random();
 const type=roll<.65||loot.held?'gold':roll<.9?'order':kingdomHasFreeSlot()?'ballista':'gold';
 if(type==='gold'){showKingdomLootDrop(type,x,y);return;}
 loot.held=type;
 showKingdomLootDrop(type,x,y);
 if(type==='ballista'){
  loot.assets=kingdomTowerAssetNames(content.towers.ballista);
  const missing=loot.assets.filter(name=>!images[name]);
  if(!missing.length)return;
  loot.loading=true;
  Promise.all(missing.map(loadImage)).then(()=>{loot.loading=false;}).catch(()=>{
   loot.loading=false;
   if(game.loot!==loot||game.done)return;
   loot.held=null;
   showKingdomLootDrop('gold',x,y);
   hint='援军暂不可用 · 已换成金币袋';
  });
 }
}

function advanceKingdomLoot(dt){
 const {loot}=game;
 const activeTime=Math.min(dt,loot.orderTime);
 game.towerAttackRate=1+KINGDOM_ORDER_BONUS*activeTime/dt;
 const remaining=loot.orderTime-dt;
 loot.orderTime=remaining>1e-9?remaining:0;
 const tower=loot.reinforcement;
 if(!tower)return;
 tower.reinforcementTime=Math.max(0,tower.reinforcementTime-dt);
 if(tower.reinforcementTime>1e-9)return;
 removeTower(game,tower);
 loot.reinforcement=null;
 if(selected===tower.slot){selected=null;buildPreview=null;}
}

function useKingdomLoot(){
 const {loot}=game;
 if(game.done||game.paused||!loot.held||loot.loading)return;
 game.supportSelecting=false;
 if(loot.held==='order'){
  if(loot.orderTime>0)return;
  loot.held=null;loot.orderTime=KINGDOM_ORDER_SECONDS;sound('build');
  saveFordDraft();
  return;
 }
 if(loot.placing){loot.placing=false;hint='';return;}
 if(loot.reinforcement)return;
 if(!kingdomHasFreeSlot()){hint='需要一个空地基';return;}
 selected=null;settingRally=false;buildPreview=null;gatePreview=false;
 loot.placing=true;hint='点击亮起的空地基部署援军';
}

function deployKingdomReinforcement(slot){
 const spec=content.towers.ballista;
 const {ok,tower}=buildTower(game,slot,'ballista',{ballista:{...spec,cost:0}});
 if(!ok){hint='请选择空地基';return;}
 tower.reinforcementTime=KINGDOM_REINFORCEMENT_SECONDS;
 Object.assign(game.loot,{held:null,placing:false,reinforcement:tower});
 if(!kingdomHasFreeSlot())delete game.seventhReinforceHint;
 refreshKingdomLaneRepair();
 hint='援军弩车已部署';sound('build');
}

function rememberEnemyDeath(enemy,reward){
 recordFordCrossing(enemy);
 const path=enemy.route===undefined?game.l.path:game.l.paths[enemy.route],point=positionAlongPath(path,enemy.d);
 if(!point)return;
 const {x,y}=point;
 game.deaths.push({kind:enemy.a.sprite,visualSprite:enemy.a.visualSprite,x,y,facing:enemy.facing??1,time:0});
 if(battleFeedback&&enemy.a.bannerProtection)addKingdomBattleMark({x,y},'旗手倒下 · 该旗保护解除',KINGDOM_UI.gold,1.4,{compact:'旗手倒下'});
 rollKingdomLoot(x,y);
 if(!(reward>0))return;
 const nearby=effects.find(effect=>effect.kind==='reward'&&effect.max-effect.life<=.22&&Math.hypot(effect.x-x,effect.y-y)<46);
 if(nearby)nearby.reward+=reward;
 else effects.push({kind:'reward',x,y,life:.8,max:.8,reward});
}
function addKingdomBattleMark({x,y},text,color,visibleFor,{delay=0,bridge,compact}={}){
 const marks=effects.filter(effect=>effect.kind==='battle-mark'&&effect.bridge===bridge);
 if(marks.length>=(bridge?1:3))effects.splice(effects.indexOf(marks[0]),1);
 const width=Array.from(text).reduce((size,glyph)=>size+(glyph.charCodeAt(0)>255?12:7),14);
 effects.push({kind:'battle-mark',x,y,text,color,life:visibleFor+delay,visibleFor,width,bridge,compact});
}

const KINGDOM_BATTLE_MARK_OFFSETS=[[0,-47],[0,24],[-46,-31],[46,-31],[-45,37],[45,37],[0,-68],[0,57]];
const KINGDOM_COMPACT_MARK_OFFSETS=[...KINGDOM_BATTLE_MARK_OFFSETS,[76,-45],[-76,-45],[77,26],[-77,26],[-47,-76],[47,-76],[0,-84],[0,70]];
function drawKingdomBattleMarks(focus,healthBars,rewardLabels,marks){
 const pixel=1/camera.scale,gap=3*pixel;
 const zones=focus.zones;
 for(const bar of healthBars)zones.push({x:bar.x-bar.width/2-gap,y:bar.y-gap,w:bar.width+2*gap,h:8*pixel});
 for(const label of rewardLabels)zones.push({x:label.x-label.halfWidth-gap,y:label.y-label.halfHeight-gap,w:2*(label.halfWidth+gap),h:2*(label.halfHeight+gap)});
 ctx.save();
 const badge={};
 for(const mark of marks){
  const {x,y,text,color,life,width,compact}=mark;
  for(const label of compact?[text,compact]:[text]){
   const abbreviated=label!==text,w=(abbreviated?66:width)*pixel,h=20*pixel;
   Object.assign(badge,{w,h});
   const offsets=abbreviated?KINGDOM_COMPACT_MARK_OFFSETS:KINGDOM_BATTLE_MARK_OFFSETS;
   if(!offsets.some(([dx,dy])=>{
    badge.x=x+dx*pixel-w/2;badge.y=y+dy*pixel-h/2;
    return kingdomBattleCover(badge,focus)<1e-6;
   }))continue;
   zones.push({...badge});
   ctx.globalAlpha=Math.min(1,life/.27);
   drawKingdomBattlePanel(ctx,badge.x,badge.y,w,h);
   drawKingdomText(ctx,label,badge.x+w/2,badge.y+h/2,12*pixel,color,'center',w-8*pixel);
   if(mark.bannerFeedback)game.bannerFeedbackSeen=true;
   if(mark.markerHint)game.markerHintShown=true;
   if(mark.markerBonus)game.markerBonusSeen=true;
   break;
  }
 }
 ctx.restore();
}
function actionFrame(name,action,elapsed,loop=false){const animation=content.actions?.[name]?.[action];if(!animation)return `animation/${name}-idle`;const index=Math.floor(Math.max(0,elapsed)*animation.fps);return animation.frames[loop?index%animation.frames.length:Math.min(index,animation.frames.length-1)];}
function kingdomPoseDuration(name,action){
 const animation=content.actions?.[name]?.[action];
 return animation?animation.frames.length/animation.fps:0;
}
function kingdomCombatPose(name,attackTime,hurtTime){
 if(attackTime>0)return actionFrame(name,'attack',kingdomPoseDuration(name,'attack')-attackTime);
 if(hurtTime>0)return actionFrame(name,'hit',kingdomPoseDuration(name,'hit')-hurtTime);
 return null;
}
// The simulation remains on the ground plane; lift only the displayed projectile
// from the tower's muzzle towards the enemy's body.
function kingdomShotVisualPoint(shot){
 const targetLift=kingdomEnemyTargetLift(shot.target);
 if(!shot.visualOrigin||!shot.visualDistance)return {x:shot.x,y:shot.y-targetLift};
 const progress=Math.min(1,Math.hypot(shot.x-shot.visualOrigin.x,shot.y-shot.visualOrigin.y)/shot.visualDistance);
 const muzzleHeight=TOWER_MUZZLE_HEIGHT[shot.type]??45;
 const launchLift=shot.visualOrigin.y-shot.visualBaseY+(muzzleHeight+5)*kingdomTowerScale();
 return {x:shot.x,y:shot.y-(launchLift*(1-progress)+targetLift*progress)};
}

function drawKingdomShot(shot){
 const point=kingdomShotVisualPoint(shot),target=shot.target;
 const route=target?.route===undefined?game.l.path:game.l.paths[target.route];
 const aim=target?positionAlongPath(route,target.d):null;
 ctx.save();
 ctx.translate(point.x,point.y);
 if(aim)ctx.rotate(Math.atan2(aim.y-kingdomEnemyTargetLift(target)-point.y,aim.x-point.x));
 ctx.lineCap='round';
 ctx.strokeStyle=shot.color;
 ctx.lineWidth=shot.type==='mage'?4:2;
 ctx.beginPath();
 ctx.moveTo(0,0);
 const cannonTrail=shot.type==='cannon'&&enhancedAttackFeedback()&&shot.visualOrigin
  ?Math.min(15/camera.scale,Math.hypot(shot.x-shot.visualOrigin.x,shot.y-shot.visualOrigin.y)):14;
 ctx.lineTo(shot.type==='cannon'?-cannonTrail:-22,0);
 ctx.globalAlpha=.48;
 ctx.stroke();
 ctx.globalAlpha=1;
 ctx.strokeStyle='#4c3522';
 ctx.fillStyle=shot.color;
 ctx.beginPath();
 if(shot.type==='archer'){
  ctx.moveTo(10,0);ctx.lineTo(-7,-2.5);ctx.lineTo(-3,0);ctx.lineTo(-7,2.5);ctx.closePath();
 }else if(shot.type==='mage'){
  ctx.moveTo(8,0);ctx.lineTo(0,-6);ctx.lineTo(-8,0);ctx.lineTo(0,6);ctx.closePath();
 }else ctx.arc(0,0,5,0,Math.PI*2);
 ctx.fill();
 ctx.stroke();
 ctx.restore();
}

function drawKingdomCombatEffect(effect,healthBars,rewardLabels,focus,attackFocus=focus,bossZones=[]){
 if(effect.kind==='cone'||effect.kind==='pierce'||effect.kind==='battle-mark')return;
 const art=game?.levelConfig.battleArt;
 if(art&&images[art.impacts]&&(effect.kind==='splash'||effect.kind==='slow'))return;
 const progress=1-effect.life/effect.max;
 ctx.save();
 ctx.globalAlpha=1-progress;
 if(effect.kind==='reward'){
  const scale=camera.scale,size=Math.max(15,11/scale);
  const text=`+${effect.reward}`,halfWidth=size*text.length*.36,halfHeight=size*.58,gap=2/scale;
  let x=effect.x;
  let y=effect.y-Math.max(46,32/scale)-progress*14/scale;
  for(const bar of healthBars){
   if(Math.abs(bar.x-x)>=bar.width/2+halfWidth||Math.abs(bar.anchor-effect.y)>55/scale)continue;
   if(bar.below)continue;
   y=Math.min(y,bar.y-size*.65-3/scale);
  }
  y=kingdomBarricadeLabelTop(x-halfWidth-gap,y-halfHeight-gap,2*(halfWidth+gap),2*(halfHeight+gap),bossZones,gap)+halfHeight+gap;
  let overlap;
  while((overlap=rewardLabels.find(label=>Math.abs(label.x-x)<label.halfWidth+halfWidth&&Math.abs(label.y-y)<label.halfHeight+halfHeight+gap-.01))){
   y=overlap.y-overlap.halfHeight-halfHeight-gap;
  }
  if(focus){
   const rect=(cx,cy)=>({x:cx-halfWidth-gap,y:cy-halfHeight-gap,w:2*(halfWidth+gap),h:2*(halfHeight+gap)});
   const occupied=[...focus.zones,...bossZones,
    ...healthBars.map(bar=>({x:bar.x-bar.width/2-gap,y:bar.y-gap,w:bar.width+gap*2,h:7/scale})),
    ...rewardLabels.map(label=>({x:label.x-label.halfWidth-gap,y:label.y-label.halfHeight-gap,w:2*(label.halfWidth+gap),h:2*(label.halfHeight+gap)}))];
   const available={bounds:focus.bounds,zones:occupied};
   const below=effect.y+Math.max(20,14/scale)+progress*10/scale;
   const candidates=[[x,y],[x,y-13/scale],[x,below],[x-24/scale,below],[x+24/scale,below]];
   const spot=candidates.find(([cx,cy])=>kingdomBattleCover(rect(cx,cy),available)<1e-6);
   if(!spot){ctx.restore();return;}
   [x,y]=spot;
  }
  rewardLabels.push({x,y,halfWidth,halfHeight});
  ctx.globalAlpha=Math.min(1,effect.life/.28);
  drawKingdomText(ctx,text,x,y,size,KINGDOM_UI.gold);
 }else if(effect.kind==='breach'){
  drawKingdomText(ctx,'城堡受击',effect.x,effect.y-40-progress*20,15,'#ffb18a');
 }else if(effect.kind==='flame-contact'){
  const pixel=1/camera.scale,r=3.5*pixel*(.9+progress*.3);
  const {x,y}=effect;
  const contact={x:x-5*pixel,y:y-6*pixel,w:10*pixel,h:8*pixel};
  if(kingdomBattleCover(contact,attackFocus)<1e-6&&!healthBars.some(bar=>
    kingdomRectOverlap(contact,{x:bar.x-bar.width/2,y:bar.y,w:bar.width,h:5*pixel}))){
   ctx.fillStyle='#ffbd77';
   ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x,y-r*1.45);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r*.2);ctx.closePath();ctx.fill();
  }
 }else{
  const splash=effect.kind==='splash',frost=effect.kind==='slow',armor=effect.kind==='armor-spark';
  ctx.strokeStyle=splash?'#f5c07d':frost?'#91e7f4':armor?'#fff4bd':'#ffddb0';
  ctx.lineWidth=splash?3:armor?2.1/camera.scale:2;
  const spokes=splash?8:frost?5:armor?6:3;
  ctx.lineCap='round';
  const lift=effect.sprite?kingdomUnitTargetLift(effect.sprite):armor?kingdomEnemySize('brute',kingdomSoldierSize())*.43:15;
  ctx.beginPath();
  for(let i=0;i<spokes;i++){
   const angle=i*2.39996+.4;
   const distance=(splash?34:frost?23:17)*progress+4;
   const x=effect.x+Math.cos(angle)*distance,y=effect.y-lift+Math.sin(angle)*distance*.7;
   ctx.moveTo(x,y);
   ctx.lineTo(x+Math.cos(angle)*6,y+Math.sin(angle)*6);
  }
  if(armor){ctx.save();ctx.lineWidth+=2/camera.scale;ctx.strokeStyle='#754924';ctx.stroke();ctx.restore();}
  ctx.stroke();
 }
 ctx.restore();
}
const KINGDOM_FLAME_POSES=[[.61,-.16,.77],[.94,.09,.94],[1,-.11,.76],[.73,.15,.33]];
function drawKingdomAttackShape(effect,progress){
 const {x,y,angle,attack,contact,range,reach,coneDegrees}=effect;
 const ux=Math.cos(angle),uy=Math.sin(angle),pixel=1/camera.scale;
 const muzzleX=x+ux*16;
 const muzzleY=y+uy*16-TOWER_MUZZLE_HEIGHT[attack==='pierce'?'ballista':'flame']*kingdomTowerScale();
 ctx.save();
 if(attack==='pierce'&&contact){
  ctx.globalAlpha=Math.max(0,1-progress*1.3);
  ctx.beginPath();ctx.moveTo(muzzleX,muzzleY);ctx.lineTo(contact.x,contact.y-kingdomUnitTargetLift(contact.sprite));
  ctx.strokeStyle='#352c23';ctx.lineWidth=4*pixel;ctx.stroke();
  ctx.strokeStyle='#ffdf91';ctx.lineWidth=1.9*pixel;ctx.stroke();
 }else if(attack==='cone'){
  const [extension,curl,alpha]=KINGDOM_FLAME_POSES[Math.min(3,Math.floor(progress*4))];
  const length=Math.min(range,Math.max(reach+7,range*.55))*extension;
  const spread=Math.tan(coneDegrees*Math.PI/360)*length;
  const tipX=x+ux*length,tipY=y+uy*length-(contact?.sprite?kingdomUnitTargetLift(contact.sprite):18);
  const midX=(tipX+muzzleX)/2,midY=(tipY+muzzleY)/2;
  ctx.globalAlpha=alpha;
  for(const [bias,color] of [[-.60,'#f88342'],[.58,'#f99844'],[.02,'#ffe5a1']]){
   const dx=-uy*spread*(bias+curl),dy=ux*spread*(bias+curl);
   ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(muzzleX,muzzleY);
   ctx.quadraticCurveTo(midX+dx-uy*8,midY+dy+ux*8,tipX+dx,tipY+dy);
   ctx.quadraticCurveTo(midX+dx+uy*6,midY+dy-ux*6,muzzleX,muzzleY);
   ctx.fill();
  }
 }
 ctx.restore();
}
function drawKingdomTowerPattern(x,y,angle,spec,preview,progress=0){
 if(!preview&&enhancedAttackFeedback()){
  drawKingdomAttackShape(spec,progress);return;
 }
 ctx.save();
 ctx.translate(x,y);
 ctx.rotate(angle);
 ctx.beginPath();
 if(spec.attack==='cone'){
  const spread=spec.coneDegrees*Math.PI/360;
  ctx.moveTo(0,0);ctx.arc(0,0,spec.range,-spread,spread);ctx.closePath();
  ctx.fillStyle=preview?'#ffc06c42':'#fc732834';ctx.fill();
  ctx.strokeStyle=preview?'#ffe0a3':'#ffa653b0';ctx.lineWidth=2;ctx.stroke();
  if(!preview){
   const pose=Math.min(3,Math.floor(progress*4));
   const reach=[.66,.94,1,.84][pose], curl=[-.09,.12,-.14,.07][pose];
   for(const [index,offset] of [-.64,0,.64].entries()){
    const length=spec.range*reach*(index===1?1:.8),tip=(offset+curl)*spread*length;
    ctx.beginPath();ctx.moveTo(6,-5);
    ctx.quadraticCurveTo(length*.44,tip-17,length,tip);
    ctx.quadraticCurveTo(length*.6,tip+16,6,5);ctx.closePath();
    ctx.fillStyle=index===1?'#ffdd8fc4':'#ff953fa8';ctx.fill();
   }
  }
 }else{
  if(preview){
   const half=spec.pierce.halfWidth;
   const edge=Math.asin(half/spec.range);
   ctx.moveTo(0,-half);ctx.arc(0,0,spec.range,-edge,edge);ctx.lineTo(0,half);ctx.closePath();
   ctx.fillStyle='#ffe19840';ctx.fill();ctx.strokeStyle='#ffe6a4';ctx.lineWidth=2;ctx.stroke();
  }else{
   ctx.globalAlpha=1-progress;
   ctx.moveTo(12,0);ctx.lineTo(spec.range,0);
   ctx.strokeStyle='#593c2b';ctx.lineWidth=6;ctx.stroke();
   ctx.strokeStyle='#ffdfa0';ctx.lineWidth=2.5;ctx.stroke();
  }
 }
 ctx.restore();
}
function drawKingdomGroundImpact(effect){
 const splash=effect.kind==='splash';
 if(!splash&&effect.kind!=='slow')return;
 const progress=1-effect.life/effect.max,emphasize=splash&&enhancedAttackFeedback();
 const radius=effect.radius*(emphasize?Math.min(1,.31+progress*1.12):.26+.74*progress);
 ctx.save();
 ctx.globalAlpha=emphasize?1-progress:(1-progress)*.9+.1;
 ctx.beginPath();ctx.ellipse(effect.x,effect.y,radius,radius*.65,0,0,Math.PI*2);
 const rim=Math.max(2.4,1.5/camera.scale);
 ctx.strokeStyle='#63452d';ctx.lineWidth=rim+3;ctx.stroke();
 ctx.strokeStyle=splash?'#ffedb3':'#a8f2ff';ctx.lineWidth=rim;ctx.stroke();
 const atlas=images[game?.levelConfig.battleArt?.impacts];
 if(atlas){
  const tile=96,frame=Math.min(3,Math.max(0,Math.floor(progress*4)));
  const size=splash?Math.max(62,27/camera.scale):Math.max(48,21/camera.scale);
  ctx.globalAlpha=1;
  ctx.drawImage(atlas,frame*tile,splash?0:tile,tile,tile,effect.x-size/2,effect.y-size*.61,size,size);
 }
 ctx.restore();
}
function distanceToPath(x,y,path){let best=Infinity;for(let i=1;i<path.length;i++){const [ax,ay]=path[i-1],[bx,by]=path[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));best=Math.min(best,Math.hypot(x-ax-t*dx,y-ay-t*dy));}return best;}

// Ground contact in each 192px directional sheet, measured from the resting frame.
// Keep it fixed through the attack so muzzle flashes do not move the building.
const TOWER_GROUND_PIXELS={archer:{east:179,west:179,south:174,north:179},cannon:{east:164,west:164,south:165,north:165},mage:{east:169,west:168,south:153,north:160},marker:{east:169,west:168,south:153,north:160}};
// Opaque ground contact in each 192px character frame. Keep the hit point and
// shadow on the route even as the source sheets' transparent borders change.
const UNIT_GROUND_PIXELS={
 soldier:{walk:[170,170,169,169],attack:[170,170,169,169],hit:[181,181,176,176],death:[169,169,169,169]},
 goblin:{walk:[165,173,170,168],attack:[160,160,159,160],hit:[174,174,175,175],death:[174,175,174,174]},
 raider:{walk:[174,174,174,174],attack:[181,181,181,181],hit:[178,178,178,178],death:[176,175,176,177]},
 brute:{walk:[171,171,169,171],attack:[163,163,163,163],hit:[175,177,174,175],death:[175,179,177,172]}
};
// The generated attack sheets contain more padding than the walk sheets.
const UNIT_ATTACK_SCALE={goblin:1.26,raider:1.06,brute:1.14,soldier:1.06};
const HIGHLAND_UNITS=['soldier','raider','brute'];
const HIGHLAND_ACTIONS=['walk','attack','hit','death'];
const KINGDOM_ROAD_WIDTH=70;
// The opaque walk silhouettes occupy about 83%, 83% and 76% of their cells.
// Draw them at roughly 72%, 76% and 90% of the road width, across both zoom modes.
const KINGDOM_ENEMY_CELL_SIZE={goblin:60,raider:64,brute:82};
const HIGHLAND_TOWER_SIZE={archer:[78,88],cannon:[91,82],mage:[80,88],marker:[80,88],ballista:[88,82],flame:[88,82]};
const TOWER_MUZZLE_HEIGHT={archer:62,cannon:45,mage:55,ballista:42,flame:42};
const KINGDOM_BUILDING_TYPES=['archer','cannon','mage','barracks'];
function kingdomKeepsImage(name){
 return !!(levelAssets?.has(name)||incomingLevelAssets?.has(name)||game?.loot?.assets?.includes(name));
}
function releaseKingdomImages(){
 for(const name of Object.keys(images))if(!kingdomKeepsImage(name))delete images[name];
}
function pumpKingdomImageLoads(){
 while(activeImageLoads<KINGDOM_IMAGE_LOAD_LIMIT&&imageLoadQueue.length){
  activeImageLoads++;
  imageLoadQueue.shift()();
 }
}
function loadImage(name){
 if(images[name])return Promise.resolve();
 if(!imageLoads.has(name)){
  const queueImage=()=>new Promise((resolve,reject)=>{
   imageLoadQueue.push(()=>{
    if(!kingdomKeepsImage(name)){resolve();return;}
    try{
     const image=new Image();
     image.onload=()=>{if(kingdomKeepsImage(name))images[name]=image;resolve();};
     image.onerror=()=>reject(new Error(`缺少素材：${name}`));
     const assetPath=window.kingdomAssetPath?.(name)??`assets/${name}.png`;
     // Browser clients may have cached the previous recovery frame. Mini-game
     // pack adapters provide their own asset paths and must not get URL queries.
     const browserAsset=!window.kingdomAssetPath&&typeof location!=='undefined'&&/^https?:$/.test(location.protocol);
     const revision=name==='animation/royalunique-attack-4'?'20261205-recovery':['ground-fortress','ground-canyon','ground-wall'].includes(name)?'20261207-fine':null;
     image.src=browserAsset&&revision?`${assetPath}?v=${revision}`:assetPath;
    }catch(error){reject(error);}
   });
   pumpKingdomImageLoads();
  }).finally(()=>{activeImageLoads--;pumpKingdomImageLoads();});
  const loading=(window.kingdomLoadAssetPackage?Promise.resolve().then(()=>window.kingdomLoadAssetPackage(name)).then(queueImage):queueImage()).finally(()=>{
   imageLoads.delete(name);
  });
  imageLoads.set(name,loading);
 }
 return imageLoads.get(name);
}

function kingdomLevelConfig(index,trialBridge='south',trialVersion='base'){
 if(index!==FORD_TRIAL)return content.levels[index];
 const trial=content.fordTrial;
 const level={...content.levels.find(level=>level.id===trial.mapId),...trial};
 delete level.support;
 if(isFordChallenge(trialVersion)){
  const wave=trial.waves.at(-1),route=trial.sideRaidVariantRoute??'north';
  const armor=trialVersion==='armor'?trial.armoredRaid:null;
  const spawns=armor?[...wave.spawns.filter(spawn=>!spawn.route),...armor.spawns.map(spawn=>({...spawn,route:armor.route}))]
   :wave.spawns.map(spawn=>spawn.route?{...spawn,route}:spawn);
  return {...level,name:armor?'双渡口 · 重甲侧袭':'双渡口 · 末波挑战',
   waves:[{...wave,spawns,gateRoute:armor?.gateRoute??wave.gateRoute}],
   enemyModifiers:armor?{...level.enemyModifiers,...armor.enemyModifiers}:level.enemyModifiers,
   countdown:null,initialCoins:trial.sideRaidInitialCoins??420};
 }
 if(trialBridge==='north'){
  const [first,...remaining]=trial.waves;
  level.waves=[{...first,gateRoute:oppositeFordBridge(first.gateRoute)},...remaining];
 }
 return level;
}

function fordFinalRaidRoute(level){
 return level.waves.at(-1)?.spawns.find(spawn=>spawn.route)?.route;
}

function fordArmorRaidPreview(){
 const raid=content.fordTrial.armoredRaid;
 if(!raid)return null;
 return {route:raid.route,heavy:raid.spawns.filter(spawn=>spawn.enemy==='brute').length};
}

function fordArmorRaidOffer(defaultBridge,lastResult=null){
 const raid=fordArmorRaidPreview();
 if(!raid)return null;
 const clears=loadFordArmorClears();
 const savedBridge=lastResult?.bridge;
 const lastBridge=typeof savedBridge==='string'&&Object.hasOwn(FORD_BRIDGES,savedBridge)?savedBridge:defaultBridge;
 const bridge=clears.length===1?oppositeFordBridge(clears[0]):lastBridge;
 return {...raid,bridge,clears:clears.length,repair:fordSavedRepair(lastResult,bridge)};
}

function kingdomLevelLesson(level){
 const lessons={
  'campaign-6':['旗手初现','旗手保护附近同伴','旗手倒下或同伴离开范围后解除'],
  'campaign-7':['标记协同','标记塔不直接攻击','配合其他塔造成更多伤害'],
  'campaign-9':['工兵逼近','工兵破坏路障更快','兵营士兵可拦截工兵']
 };
 const lesson=lessons[level.id];
 return lesson?{type:'lesson',title:lesson[0],message:lesson[1],extra:lesson[2]}:null;
}

function openKingdomLevel(index,options={}){
 const generation=++levelLoadGeneration;
 levelLoadNeedsResume=!!document.hidden;
 const {tutorial=false,back=null,campaignReturn=null,trialIntro=false,
  trialBridge=trialIntro?'south':undefined,trialVersion='base',repair,draft}=options;
 const level=kingdomLevelConfig(index,trialBridge,trialVersion);
 const names=new Set([...kingdomSharedAssetNames(content),...kingdomSceneAssetNames(level),...kingdomLevelEnemyAssetNames(content,level),...kingdomSpecialistAssets(content,index),...(index===FORD_TRIAL?kingdomTrialEnemyAssetNames(content):[])]);
 const enter=()=>{
  if(generation!==levelLoadGeneration)return;
  reset(index,trialBridge,trialVersion,campaignReturn,trialIntro);
  if(levelLoadNeedsResume||document.hidden){game.paused=true;hint='已暂停，点击继续';}
  if(draft){
   const {coins,towers,barracks,order}=draft;
   Object.assign(game,{coins,towers,barracks});
   if(order==='held')game.loot.held='order';
   if(order==='active')game.loot.orderTime=KINGDOM_ORDER_SECONDS;
   hint='已恢复布防 · 准备好再开打';
  }
  if(repair)markFordRepair(repair);
  levelAssets=names;
  incomingLevelAssets=null;
  releaseKingdomImages();
  const stage=kingdomTutorialStage();
  let challengeBridge=tutorial==='welcome'&&content.fordTrial?loadFordChallengeBridge():null;
  if(tutorial==='welcome'&&content.fordTrial&&(!stage||challengeBridge)){
   const savedDraft=challengeBridge?loadFordDraft():null;
   if(savedDraft?.version==='flank')challengeBridge=savedDraft.bridge;
   const lastChallengeResult=challengeBridge?loadFordChallengeResult('flank',challengeBridge):null;
   const armorUnlocked=lastChallengeResult||savedDraft?.version==='armor';
   const armorResult=armorUnlocked?loadFordChallengeResult('armor',challengeBridge):null;
   const armorRaid=armorUnlocked?fordArmorRaidOffer(challengeBridge,armorResult):null;
   if(armorRaid&&savedDraft?.version==='armor'){
    armorRaid.bridge=savedDraft.bridge;
    armorRaid.repair=fordSavedRepair(armorResult,savedDraft.bridge);
   }
   overlay={type:'welcome',challengeBridge,draft:savedDraft,resumeCampaign:!!stage||index>0,
    lastChallengeResult,challengeRepair:fordSavedRepair(lastChallengeResult,challengeBridge),
    armorRaid,
    ...(challengeBridge?{
     nextRaidRoute:fordFinalRaidRoute(kingdomLevelConfig(FORD_TRIAL,challengeBridge,'flank'))
    }:{})};
  }else if(tutorial&&!stage)overlay={type:'tutorial',step:0};
  else if(index!==FORD_TRIAL)overlay=kingdomLevelLesson(level);
 };
 const missing=[...names].filter(name=>!images[name]);
 if(!missing.length){enter();return;}
 incomingLevelAssets=names;
 overlay={type:'loading',message:`正在加载${level.name}…`};
 releaseKingdomTerrainBitmap();
 last=0;
 invalidateKingdomView();
 return Promise.all(missing.map(loadImage)).then(async()=>{
  if(generation!==levelLoadGeneration)return;
  const stillMissing=[...names].filter(name=>!images[name]);
  if(stillMissing.length)await Promise.all(stillMissing.map(loadImage));
  if(generation!==levelLoadGeneration)return;
  if([...names].some(name=>!images[name]))throw new Error('关卡素材未就绪');
  enter();
 }).catch(error=>{
  if(generation!==levelLoadGeneration)return;
  console.error(error);
  incomingLevelAssets=null;
  releaseKingdomImages();
  overlay={type:'error',message:`${level.name}资源加载失败`,back,retry:()=>openKingdomLevel(index,options)};
  invalidateKingdomView();
 });
}

async function startKingdomGame(){
 const generation=++levelLoadGeneration;
 overlay={type:'loading',message:'正在加载游戏资源…'};
 invalidateKingdomView();
 try{
  const response=await fetch('config/game.json');
  if(!response.ok)throw Error('无法加载游戏配置');
  const loaded=await response.json();
  if(generation!==levelLoadGeneration)return;
  content=loaded;
  const trial=content.fordTrial&&(window.kingdomTrial?.()||/(?:^|[?&])trial=fords(?:&|$)/.test(window.location?.search??''));
  const feedback=window.kingdomFeedbackMode?.()??/(?:^|[?&])feedback=(off|classic)(?:&|$)/.exec(window.location?.search??'')?.[1];
  battleFeedback=feedback!=='off';
  classicAttackFeedback=feedback==='classic';
  await openKingdomLevel(trial?FORD_TRIAL:loadLevel(),{tutorial:trial?false:loadFordChallengeBridge()?'welcome':true});
 }catch(error){
  if(generation!==levelLoadGeneration)return;
  console.error(error);
  let candidate=null;
  try{if(error instanceof KingdomProgressError&&content)candidate=findKingdomRecovery();}catch{}
  overlay={type:'error',message:candidate?`可从${candidate.source}恢复，部分成绩可能缺失`:error.message||'无法读取游戏配置',retry:startKingdomGame,
   ...(candidate?{recoverLabel:candidate.source,recover:()=>{
    try{recoverKingdomProgress(candidate);startKingdomGame();}
    catch(failure){overlay={type:'error',message:failure.message||'恢复失败，原存档已保留',retry:startKingdomGame};invalidateKingdomView();}
   }}:{})};
  invalidateKingdomView();
 }
}
function fordOpeningBuildings(level,bridge,version){
 const opening=level.openings[bridge];
 return isFordChallenge(version)
  ?[...opening,...level.openings[oppositeFordBridge(bridge)].filter(site=>site.type!=='barracks')]
  :opening;
}

function reset(index,trialBridge,trialVersion='base',campaignReturn=null,trialIntro=false){
 closeFordDecision(fordDecision);fordDecision=null;
 const level=kingdomLevelConfig(index,trialBridge,trialVersion);
 const config=level.countdown?{...level,countdown:{...level.countdown,enabled:kingdomAutoStart()&&level.countdown.enabled}}:level;
 const map={path:config.path,paths:config.paths,slots:config.slots,cells:[],obstacles:[],waves:config.waves.length};
 game=createDefenseState(index,map,config);
 if(!trialBridge){
  game.blueprints=['archer','cannon',...Object.entries(content.towers)
   .filter(([,tower])=>tower.unlockAt===index+1).map(([id])=>id)];
  if(index===3)game.blueprints.push('ballista');
 }
 const preparation=campaignPreparationStep();
 if(preparation)game.countdown=null;
 game.loot={held:null,killsUntilDrop:0,orderTime:0,reinforcement:null,placing:false,loading:false};
 game.treasure=null;
 sceneDetails=kingdomSceneDetails(config);
 const rows=[...config.slots,...Object.values(config.paths??{main:config.path}).flat()].map(([,y])=>y);
 const goalY=config.goalContact?.y??config.path.at(-1)[1];
 camera.top=Math.min(goalY-62,...rows)-12;
 camera.bottom=Math.max(goalY+28,...rows)+12;
 effects=[];lootAnimations=[];selected=null;detailedBuilding=null;settingRally=false;scoutedRoute=null;buildPreview=null;waveLeaks={};lastWaveReward=null;
 gatePreview=false;gateAnimation=0;gatePulse=0;gateResult=null;repairSlots=[];overlay=null;
 fordCrossings=null;
 healthLayout=null;
 clearKingdomPointer();
 if(config.routeGate)camera.fit=true;
 hint=preparation?'':index===2?'弩炮塔已解锁 · 用直道贯穿重甲':index===3?'喷火塔已解锁 · 闸门每波可改道一次'
  :config.routeGate?'选一座桥布防 · 每波可改道一次':index===1?'查看两路敌情 · 再选择布防位置':'点击空地建塔 · 拖动战场';
 last=0;if(index!==FORD_TRIAL)saveLevel(index);configureCamera();
 invalidateKingdomView();
 const [x,y]=config.cameraStart??[500,275];
 centerKingdomCamera(x,y);
 if(index===FORD_TRIAL){
  game.campaignReturn=campaignReturn;
  game.trialVersion=trialVersion;
  if(!trialBridge){
   overlay={type:'ford-opening',version:trialVersion};
   return;
  }
  game.trialBridge=trialBridge;
  game.trialIntro=trialIntro?config.guidedOpening:null;
  game.trialReport={redirected:0,leaks:{north:0,south:0},peakLeak:null,turns:[],waveRaidLeaks:{north:0,south:0}};
  for(const {slot,type} of fordOpeningBuildings(config,trialBridge,trialVersion)){
   if(type==='barracks')buildBarracks(game,game.trialIntro?.barracksSlot??slot,content.barracks);
   else buildTower(game,slot,type,content.towers);
  }
  if(isFordChallenge(trialVersion)){
   const armor=trialVersion==='armor'?fordArmorRaidPreview():null;
   hint=armor?`${FORD_BRIDGES[armor.route]}固定重甲 ${armor.heavy} · 抗箭 ${kingdomArcherResistance()}%`:'';
   return;
  }
  hint=`${FORD_BRIDGES[trialBridge]}已布防 · 开波后操作闸门`;
  if(game.trialIntro&&beginDefenseWave(game)){
   stageFordIntroEnemies();
   reportEvent({kind:'wave-started'});
  }
 }
}

function stageFordIntroEnemies(){
 const {approachGap,spacing,speed,goblinHp}=game.trialIntro;
 const start=game.routeGate.forkDistance-approachGap;
 // The lesson opens with the first squad already marching close to the fork.
 for(const [index,spawn] of game.queue.splice(0).entries()){
  const enemy=spawnDefenseEnemy(game,content.enemies[spawn.id],spawn.route);
  const hp=spawn.id==='goblin'?goblinHp:enemy.a.hp;
  enemy.a={...enemy.a,speed,hp};
  enemy.hp=enemy.max=hp*game.levelConfig.hpMultiplier;
  enemy.d=Math.max(0,start-index*spacing);
 }
}

function fordIntroActive(){return !!game?.trialIntro&&game.wave===1&&game.phase==='wave';}
function fordPreparationLesson(){
 if(!game?.trialIntro||game.wave!==1||game.phase!=='build')return false;
 if(fordPreparationSeen===undefined){
  try{fordPreparationSeen=localStorage.getItem(FORD_PREPARATION_KEY)==='done';}catch{fordPreparationSeen=false;}
 }
 return !fordPreparationSeen;
}
function finishFordTimingLesson(choice){
 game.fordTimingLesson=choice;
 fordPreparationSeen=true;
 try{localStorage.setItem(FORD_PREPARATION_KEY,'done');}catch{}
 last=0;
}
function fordIntroWaiting(){
 if(!fordIntroActive()||game.routeGate.used)return false;
 // Let the squad approach in slow motion during preview, then wait safely before the fork.
 const gap=gatePreview?game.trialIntro.confirmGap:game.trialIntro.approachGap;
 return game.enemies[0]?.d>=game.routeGate.forkDistance-gap;
}
function castleDamageStage(lives,initialLives){const ratio=Math.max(0,lives)/Math.max(1,initialLives);return ratio<=.25?3:ratio<=.5?2:ratio<=.75?1:0;}
function sprite(name,x,y,w,h){const image=images[name];if(image)ctx.drawImage(image,x-w/2,y-h,w,h);}
function drawKingdomUnit(frame,x,y,facing,size){
 const match=frame.match(/^animation\/([a-z]+)-(idle|walk|attack|hit|death)(?:-([1-4]))?$/);
 const [,role,action,index]=match??[];
 const baseRole=role==='siegevisual'||role==='royalvisual'?'brute':role;
 const ground=role==='siegeunique'||role==='royalunique'?176:action==='idle'?174:UNIT_GROUND_PIXELS[baseRole]?.[action]?.[Number(index)-1]??192;
 if(action==='attack')size*=UNIT_ATTACK_SCALE[baseRole]??1;
 ctx.save();
 ctx.translate(x,y);
 const atlas=images[game?.levelConfig.battleArt?.units];
 const unit=HIGHLAND_UNITS.indexOf(role);
 ctx.scale(facing??1,1);
 if(atlas&&unit>=0){
  const pose=action==='idle'?0:HIGHLAND_ACTIONS.indexOf(action)*4+Number(index);
  const cell=unit*17+pose,tile=128;
  ctx.drawImage(atlas,cell%8*tile,Math.floor(cell/8)*tile,tile,tile,-size/2,3-size*ground/192,size,size);
 }else{
  sprite(frame,0,3+size*(192-ground)/192,size,size);
 }
 ctx.restore();
}
function drawKingdomBossCrest(x,y,size,facing,id){
 if(id!=='siege_boss'&&id!=='final_boss')return;
 const siege=id==='siege_boss';
 ctx.save();ctx.translate(x,y);ctx.scale(facing??1,1);
 // Armor crest rather than a flag: flags identify an enemy protection mechanic.
 ctx.beginPath();ctx.moveTo(-size*.31,-size*.67);
 if(siege){ctx.lineTo(-size*.51,-size*.77);ctx.lineTo(-size*.44,-size*.56);ctx.lineTo(-size*.32,-size*.52);}
 else{ctx.lineTo(-size*.45,-size*.81);ctx.lineTo(-size*.42,-size*.62);ctx.lineTo(-size*.30,-size*.52);}
 ctx.closePath();ctx.fillStyle=siege?'#8e422a':'#594979';ctx.fill();ctx.strokeStyle=siege?'#e4aa68':'#d5b8eb';ctx.lineWidth=Math.max(1,size*.02);ctx.stroke();
 ctx.restore();
}
function kingdomTowerScale(){return kingdomLandscape(screen.width,screen.height)?1.12:1;}
function kingdomSoldierSize(){
 const landscape=kingdomLandscape(screen.width,screen.height);
 const limit=landscape&&screen.height<310?74:landscape&&screen.height<350?68:64;
 return camera.fit||landscape?Math.max(42,Math.min(limit,(landscape?25:23)/camera.scale)):42;
}
function kingdomEnemySize(sprite,soldierSize){
 // Hold a screen-size floor when a very small display fits the entire map.
 const readabilityFloor=soldierSize*(sprite==='brute'?1.28:1.15);
 return Math.max(KINGDOM_ENEMY_CELL_SIZE[sprite]??42,readabilityFloor);
}
function kingdomEnemyVisualScale(spec){return spec?.visualSprite?1.18:1;}
function kingdomEnemyTargetLift(target){
 return kingdomUnitTargetLift(target?.a?.sprite)*kingdomEnemyVisualScale(target?.a);
}
function kingdomUnitTargetLift(sprite){
 return sprite?kingdomEnemySize(sprite,kingdomSoldierSize())*.4:14;
}
function kingdomBattleFocus(hud,bounds){
 const offset=cameraOffset(),scale=camera.scale;
 const {left=0,right=0,top=0,bottom=0,capsule}=screen.insets;
 const zones=hud.chrome.slice();
 if(capsule)zones.push({x:capsule.left,y:capsule.top,w:capsule.right-capsule.left,h:capsule.bottom-capsule.top});
 return {
  zones:zones.map(rect=>({x:(rect.x-offset.x)/scale,y:(rect.y-offset.y)/scale,w:rect.w/scale,h:rect.h/scale})),
  bounds:{left:bounds.left+left/scale,top:bounds.top+top/scale,right:bounds.right-right/scale,bottom:bounds.bottom-bottom/scale}
 };
}
function kingdomBattleCover(rect,focus){
 if(!focus)return 0;
 const {bounds,zones}=focus;
 let covered=0;
 for(const zone of zones)covered+=kingdomRectOverlap(rect,zone);
 if(bounds){
  const width=Math.max(0,Math.min(rect.x+rect.w,bounds.right)-Math.max(rect.x,bounds.left));
  const height=Math.max(0,Math.min(rect.y+rect.h,bounds.bottom)-Math.max(rect.y,bounds.top));
  covered+=rect.w*rect.h-width*height;
 }
 return covered;
}
function kingdomHealthOffsets(scale,row){
 if(healthSearchOffsets?.scale===scale&&healthSearchOffsets.row===row)return healthSearchOffsets.offsets;
 const offsets=[];
 for(const shift of [0,-18,18,-36,36])for(let step=-8;step<=8;step++){
  if(!shift&&!step)continue;
  offsets.push({dx:shift/scale,dy:step*row,distance:Math.hypot(shift,step*row*scale)});
 }
 offsets.sort((a,b)=>a.distance-b.distance);
 healthSearchOffsets={scale,row,offsets};
 return offsets;
}
function kingdomRepositionHealth(bar,placed,focus,height,gap,scale){
 const candidate={x:bar.x-bar.width/2-gap,y:bar.y-gap,w:bar.width+2*gap,h:height+2*gap};
 if(focus){
  const row=height+gap,weight=scale*scale*100;
  const originX=candidate.x,originY=candidate.y;
  let bestCost=kingdomBattleCover(candidate,focus)*weight;
  for(const other of placed)bestCost+=kingdomRectOverlap(candidate,other)*weight;
  if(bestCost>1e-6){
   const horizontal=36/scale,vertical=8*row;
   const nearby=placed.filter(other=>other.x<originX+candidate.w+horizontal&&other.x+other.w>originX-horizontal&&
    other.y<originY+candidate.h+vertical&&other.y+other.h>originY-vertical);
   let bestX=originX,bestY=originY;
   // Candidates are ordered by travel distance, the lower bound for their score.
   for(const {dx,dy,distance} of kingdomHealthOffsets(scale,row)){
    if(distance>=bestCost)break;
    candidate.x=originX+dx;candidate.y=originY+dy;
    let cost=kingdomBattleCover(candidate,focus)*weight+distance;
    for(const other of nearby){
     if(cost>=bestCost)break;
     cost+=kingdomRectOverlap(candidate,other)*weight;
    }
    if(cost<bestCost){bestCost=cost;bestX=candidate.x;bestY=candidate.y;}
   }
   bar.x+=bestX-originX;bar.y+=bestY-originY;
   candidate.x=bestX;candidate.y=bestY;
  }
 }
 return candidate;
}
function kingdomSameHealthFocus(a,b){
 if(!a||!b)return a===b;
 const {bounds:x,zones:p}=a,{bounds:y,zones:q}=b;
 return (!x||!y?x===y:x.left===y.left&&x.top===y.top&&x.right===y.right&&x.bottom===y.bottom)&&
  p.length===q.length&&p.every((r,i)=>r.x===q[i].x&&r.y===q[i].y&&r.w===q[i].w&&r.h===q[i].h);
}

function kingdomReuseHealthLayout(bars,elapsed,focus,scale,height,gap){
 const cached=healthLayout;
 if(!cached||cached.scale!==scale||cached.bars.length!==bars.length||!kingdomSameHealthFocus(focus,cached.focus))return false;
 const dx=bars[0].anchorX-cached.bars[0].anchorX,dy=bars[0].anchor-cached.bars[0].anchor;
 const tolerance=2.5/scale;
 if(bars.some((bar,i)=>{
  const prior=cached.bars[i];
  return prior.unit!==bar.unit||prior.width!==bar.width||prior.below!==bar.below||
   Math.abs(bar.anchorX-prior.anchorX-dx)>tolerance||Math.abs(bar.anchor-prior.anchor-dy)>tolerance;
 }))return false;
 if(cached.age+elapsed>.12)return false;
 // Moving the placement as a group preserves the spacing between bars.
 if(focus&&(dx||dy)&&cached.bars.some(bar=>kingdomBattleCover({x:bar.x+dx-bar.width/2-gap,y:bar.y+dy-gap,w:bar.width+2*gap,h:height+2*gap},focus)>bar.cover+1e-6))return false;
 bars.forEach((bar,i)=>{bar.x=cached.bars[i].x+dx;bar.y=cached.bars[i].y+dy;});
 cached.age+=elapsed;
 return true;
}

function drawKingdomCombatHealth(actors,elapsed,focus){
 const scale=camera.scale,barHeight=Math.max(4,2.5/scale),gap=2/scale,rowHeight=barHeight+gap;
 const bars=[];
 for(const {x,y,size,unit,friendly,hit,crowded} of actors){
  if(focus?.bounds&&(x<focus.bounds.left-size/2||x>focus.bounds.right+size/2||y<focus.bounds.top-8||y>focus.bounds.bottom+size))continue;
  if(unit.hp>=unit.max&&!crowded&&!unit.a?.boss){healthBarPositions.delete(unit);continue;}
  const anchor=y-(friendly?size:size*.9)-1,width=crowded?14/scale:Math.max(24,18/scale);
  const above={x:x-width/2-gap,y:anchor-gap,w:width+2*gap,h:barHeight+2*gap};
  const belowY=y+7/scale;
  const below=kingdomBattleCover(above,focus)>kingdomBattleCover({...above,y:belowY-gap},focus);
  const home=below?belowY:anchor;
  const previous=healthBarPositions.get(unit);
  const lift=previous?.scale===scale&&previous.below===below?Math.max(0,previous.lift-32*elapsed):0;
  bars.push({x,y:home+(below?1:-1)*lift/scale,anchorX:x,anchor:home,width,unit,friendly,hit,below});
 }
 if(!bars.length){healthLayout=null;return bars;}
 if(!focus||bars.length<2||!kingdomReuseHealthLayout(bars,elapsed,focus,scale,barHeight,gap)){
  // Place lower labels first, preferring their positions from the previous frame.
  const ordered=bars.slice().sort((a,b)=>b.y-a.y),placed=[],occupied=[];
  for(const bar of ordered){
   let overlap;
   while((overlap=placed.find(other=>Math.abs(bar.x-other.x)<(bar.width+other.width)/2+gap&&Math.abs(bar.y-other.y)<rowHeight-.01))){
    bar.y=overlap.y+(bar.below?rowHeight:-rowHeight);
   }
   if(focus){
    const rect=kingdomRepositionHealth(bar,occupied,focus,barHeight,gap,scale);
    occupied.push(rect);bar.cover=kingdomBattleCover(rect,focus);
   }
   placed.push(bar);
  }
  healthLayout=focus&&bars.length>1?{scale,focus,bars,age:0}:null;
 }
 for(const bar of bars)healthBarPositions.set(bar.unit,{scale,below:bar.below,lift:Math.abs(bar.anchor-bar.y)*scale});
 const visible=focus?bars.filter(bar=>kingdomBattleCover({x:bar.x-bar.width/2,y:bar.y,w:bar.width,h:barHeight},focus)<bar.width*barHeight*.6):bars;
 ctx.save();
 ctx.lineWidth=1/scale;
 for(const bar of visible){
  if(bar.y===bar.anchor&&bar.x===bar.anchorX)continue;
  ctx.strokeStyle=bar.hit?'#ffe5a5':'#c9ad79';
  const edge=bar.below?0:barHeight;
  ctx.beginPath();ctx.moveTo(bar.x,bar.y+edge);ctx.lineTo(bar.anchorX,bar.anchor+edge);ctx.stroke();
 }
 for(const {x,y,width,unit,friendly,hit} of visible){
  ctx.fillStyle='#27271c';
  ctx.fillRect(x-width/2-1,y-1,width+2,barHeight+2);
  ctx.fillStyle=friendly?'#9edbac':'#f19073';
  ctx.fillRect(x-width/2,y,width*Math.max(0,Math.min(1,unit.hp/unit.max)),barHeight);
  if(hit){
   ctx.strokeStyle='#ffe5a5';ctx.strokeRect(x-width/2-1,y-1,width+2,barHeight+2);
  }
 }
 ctx.restore();
 return visible;
}
function drawKingdomCombatants(soldierSize,elapsed=0,focus,gate,bounds,markZones,actorZones=markZones){
 const actors=[];
 // Keep units near the edge for attack-frame overhang, health bars and route markers.
 const visible=(x,y,size)=>!bounds||(x+size>=bounds.left&&x-size<=bounds.right&&y+size>=bounds.top&&y-size*2<=bounds.bottom);
 for(const barracks of [...game.barracks,...(game.support?[game.support]:[])]){
  drawKingdomGlyph(ctx,'rally',barracks.rally.x,barracks.rally.y-11,20,'#bfe5e9');
  for(const soldier of barracks.soldiers){
   if(!visible(soldier.x,soldier.y,soldierSize))continue;
   const frame=kingdomCombatPose('soldier',soldier.attackTime,soldier.hurtTime)??(soldier.moving?actionFrame('soldier','walk',soldier.walkTime||0,true):'animation/soldier-idle');
   actors.push({x:soldier.x,y:soldier.y,frame,size:soldierSize,unit:soldier,friendly:true});
  }
 }
 for(const enemy of game.enemies){
  if(enemy.remove)continue;
  const path=enemy.route===undefined?game.l.path:game.l.paths[enemy.route],point=positionAlongPath(path,enemy.d);
  if(!point)continue;
  const name=enemy.a.sprite,size=kingdomEnemySize(name,soldierSize)*kingdomEnemyVisualScale(enemy.a);
  if(!visible(point.x,point.y,size))continue;
  const baseFrame=kingdomCombatPose(name,enemy.attackTime,enemy.hurt)??(enemy.blockedBy?`animation/${name}-idle`:enemyWalkFrame(enemy.a,enemy.walkTime||0));
  const frame=enemy.a.visualSprite?baseFrame.replace(`animation/${name}-`,`animation/${enemy.a.visualSprite}-`):baseFrame;
  const hit=enemy.hurt>0&&enemy.hurt>=kingdomPoseDuration(name,'hit')-.14;
  actors.push({x:point.x,y:point.y,frame,size,unit:enemy,friendly:false,hit});
 }
 const enemies=actors.filter(actor=>!actor.friendly);
 if(actorZones)for(const {x,y,size} of actors)actorZones.push({x:x-size*.42,y:y-size*.93,w:size*.84,h:size+12/camera.scale});
 const crowdWidth=Math.min(42,16/camera.scale),crowdHeight=Math.min(24,12/camera.scale);
 for(const actor of enemies){
  const padding=crowdedEnemies.has(actor.unit)?3/camera.scale:0;
  actor.crowded=enemies.some(other=>{
   if(actor===other)return false;
   const combinedSize=actor.size+other.size;
   return Math.abs(actor.x-other.x)<Math.max(crowdWidth,combinedSize*.25)+padding&&
    Math.abs(actor.y-other.y)<Math.max(crowdHeight,combinedSize*.13)+padding;
  });
  if(actor.crowded)crowdedEnemies.add(actor.unit);
  else crowdedEnemies.delete(actor.unit);
 }
 const byDepth=actors.slice().sort((a,b)=>a.y-b.y);
 for(const {x,y,size,unit,friendly} of byDepth){
  if(focus){
   ctx.beginPath();ctx.ellipse(x,y+2,size*.25,2.1/camera.scale,0,0,Math.PI*2);
   ctx.fillStyle='#201a137a';ctx.fill();
  }
  if(!friendly&&!(unit.slow>0||unit.nearbySlow>0))continue;
  ctx.beginPath();ctx.ellipse(x,y+4,size*(friendly?.30:.43),friendly?4.5:6,0,0,friendly?Math.PI:Math.PI*2);
  ctx.strokeStyle='#23332b';ctx.lineWidth=4;ctx.stroke();
  ctx.strokeStyle=friendly?'#8bc6b6':'#a4e9f6';ctx.lineWidth=2;ctx.stroke();
 }
 // Separate symbols show a flag bearer, protection and mark at the same time.
 const protectedUnits=game.enemies.some(unit=>!unit.remove&&unit.hp>0&&unit.a.bannerProtection)
  ?defenseProtectionSnapshot(game,enemies.map(actor=>actor.unit),unit=>{
   const path=unit.route===undefined?game.l.path:game.l.paths[unit.route];
   return positionAlongPath(path,unit.d);
  }):null;
 for(const {x,y,size,unit} of enemies){
  const scale=camera.scale;
  const bossStyle=unit.a.combatId==='siege_boss'?'siege':unit.a.combatId==='final_boss'?'royal':null;
  if(bossStyle){
   // Distinct ground silhouettes remain visible while the reused unit animates.
   ctx.save();ctx.beginPath();ctx.ellipse(x,y+5,size*.36,5/scale,0,0,Math.PI*2);
   ctx.strokeStyle=bossStyle==='siege'?'#edaa58':'#d4a9ef';ctx.lineWidth=2.5/scale;
   if(bossStyle==='siege')ctx.setLineDash([5/scale,3/scale]);
   ctx.stroke();ctx.restore();
  }
  if(protectedUnits?.get(unit)>0){ctx.beginPath();ctx.ellipse(x,y+5,size*.47,8/scale,0,0,Math.PI*2);ctx.strokeStyle='#f6ca54';ctx.lineWidth=3/scale;ctx.stroke();}
  if(unit.markTime>0){ctx.beginPath();ctx.ellipse(x,y+5,size*.57,11/scale,0,0,Math.PI*2);ctx.strokeStyle='#b36eff';ctx.lineWidth=3/scale;ctx.stroke();}
  if(unit.a.boss&&unit.bossEnraged){ctx.beginPath();ctx.ellipse(x,y+5,size*.65,14/scale,0,0,Math.PI*2);ctx.strokeStyle='#ff725c';ctx.lineWidth=3/scale;ctx.stroke();}
 }
 for(const {x,y,frame,size,unit,friendly} of byDepth){
  if(!friendly)drawKingdomBossCrest(x,y,size,unit.facing,unit.a.combatId);
  drawKingdomUnit(frame,x,y,unit.facing,size);
 }
 for(const {x,y,unit} of enemies){
  if(!game.routeGate||gate?.preview||gate?.intro)continue;
  const rearCanTurn=gate?.timing==='ready'&&unit.a.sprite===game.levelConfig.waves[game.wave-1].timing.rear;
  const showMain=gatePulse>0||rearCanTurn||(game.trialBridge&&gate?.available&&(gate.fixed.north||gate.fixed.south));
  const changing=showMain&&enemyBeforeDefenseFork(unit,game.routeGate);
  const marker={x:x-8/camera.scale,y:y+4/camera.scale,w:16/camera.scale,h:13/camera.scale};
  if(kingdomBattleCover(marker,focus)>0)continue;
  if(!unit.gateControlled){
   drawKingdomGlyph(ctx,'rally',x,y+10/camera.scale,15/camera.scale,FORD_RAID_COLOR);
   markZones?.push(marker);
  }else if(changing)drawKingdomGlyph(ctx,'turn',x,y+10/camera.scale,18/camera.scale,KINGDOM_ROUTES[unit.route].color);
 }
 for(const {x,y,hit,crowded} of enemies){
  if(!hit||!crowded)continue;
  ctx.beginPath();ctx.ellipse(x,y+3,6/camera.scale,2.5/camera.scale,0,0,Math.PI*2);
  ctx.strokeStyle='#4b3329';ctx.lineWidth=2.5/camera.scale;ctx.stroke();
  ctx.strokeStyle='#ffe5a5';ctx.lineWidth=1.2/camera.scale;ctx.stroke();
 }
 const bars=drawKingdomCombatHealth(actors,elapsed,focus);
 bars.bossLabelZones=[];
 // Place labels above any nearby health bar, so a hurt flag bearer remains identifiable.
 for(const {x,y,size,unit} of enemies){
  const nearby=bars.filter(bar=>Math.abs(bar.x-x)<bar.width/2+size*.65&&bar.y<y);
  const top=Math.min(y-size*.85,...nearby.map(bar=>bar.y-5/camera.scale));
  const bossEmblem=unit.a.combatId==='siege_boss'?'siege-chief':unit.a.combatId==='final_boss'?'royal-chief':null;
  if(bossEmblem)drawKingdomGlyph(ctx,bossEmblem,x+size*.48,y-size*.6,20/camera.scale,bossEmblem==='siege-chief'?'#e8aa67':'#d5b6f0');
  if(unit.a.barricadeDamage)drawKingdomText(ctx,'工',x,top-4/camera.scale,Math.max(13,12/camera.scale),'#ffbb76');
  if(unit.a.boss){
   const label=`${unit.a.name}${unit.bossEnraged?(unit.a.bossSpeedMultiplier?' · 加速':' · 重伤'):''}`;
   const fontSize=Math.max(13,12/camera.scale),labelY=top-4/camera.scale;
   drawKingdomText(ctx,label,x,labelY,fontSize,'#ff9080');
   // Reserve the actual displayed name, including the low-health suffix.
   const width=label.length*fontSize+4/camera.scale,height=fontSize+4/camera.scale;
   bars.bossLabelZones.push({x:x-width/2,y:labelY-height/2,w:width,h:height});
  }
  if(unit.a.bannerProtection)drawKingdomText(ctx,'旗',x,top-4/camera.scale,Math.max(13,12/camera.scale),'#ffe08a');
  if(unit.markTime>0)drawKingdomText(ctx,'标',x+(bossEmblem?-size*.55:size*.45),unit.a.boss?y-size*.45:top-4/camera.scale,Math.max(12,11/camera.scale),'#e1bdff');
 }
 if(gate?.preview&&!gate.preparing&&!gate.intro)drawFordPreviewMarkers(enemies,bars,focus,gate.next,markZones);
 return bars;
}

function drawFordPreviewMarkers(enemies,bars,focus,destination,markZones){
 const pixel=1/camera.scale,size=15*pixel;
 const positions=[];
 const occupied=bars.map(bar=>({x:bar.x-bar.width/2-2*pixel,y:bar.y-pixel,w:bar.width+4*pixel,h:8*pixel}));
 const groups=[
  ['rally',enemies.filter(({unit})=>!unit.gateControlled)],
  ['lock',enemies.filter(({unit})=>unit.gateControlled&&!enemyBeforeDefenseFork(unit,game.routeGate))],
  ['turn',enemies.filter(({unit})=>enemyBeforeDefenseFork(unit,game.routeGate))]
 ];
 for(const [glyph,group] of groups)for(const {unit,x,y} of group){
  const type=`${glyph}:${unit.route}`;
  // Closely packed units share a symbol; the bridge sign carries the total.
  if(positions.some(item=>item.type===type&&Math.abs(item.x-x)<17*pixel&&Math.abs(item.y-y)<11*pixel))continue;
  const color=glyph==='rally'?FORD_RAID_COLOR:glyph==='lock'?FORD_LOCK_COLOR:KINGDOM_ROUTES[destination].color;
  for(const offset of [11,25,39]){
   const marker={x:x-size/2,y:y+offset*pixel-size/2,w:size,h:size};
   if(kingdomBattleCover(marker,focus)>1e-6||occupied.some(rect=>kingdomRectOverlap(marker,rect)>1e-6))continue;
   drawKingdomGlyph(ctx,glyph,x,y+offset*pixel,size,color);
   positions.push({type,x,y});occupied.push(marker);markZones?.push(marker);break;
  }
 }
}
function kingdomRouteEntry(path){return positionAlongPath(path,game.routeGate?game.routeGate.forkDistance+150:76);}

function drawKingdomRouteFlags(paths,focus,markZones){
 const showOpeningEntry=game.i===7&&game.wave===0&&game.phase==='build'&&!game.routeGate;
 if(!paths&&!scoutedRoute&&!showOpeningEntry)return;
 const entrances=scoutedRoute==='main'||showOpeningEntry?{...paths,main:game.l.path}:paths;
 const intel=game.phase==='build'&&paths?kingdomWaveIntel(game.levelConfig,game.wave):null;
 for(const [id,path] of Object.entries(entrances)){
  const entry=kingdomRouteEntry(path),info=KINGDOM_ROUTES[id];
  if(!entry||!info)continue;
  const {x,y}=entry;
  const breached=game.phase==='wave'&&game.laneBreachNotices?.has(id);
  if(scoutedRoute===id){
   ctx.save();ctx.strokeStyle='#3e3528';ctx.lineWidth=6;
   ctx.beginPath();ctx.ellipse(x,y,27,12,0,0,Math.PI*2);ctx.stroke();
   ctx.strokeStyle=info.color;ctx.lineWidth=3;ctx.stroke();ctx.restore();
  }
  const units=intel?.get(id),total=units?[...units.values()].reduce((sum,count)=>sum+count,0):0;
  const heavy=units?.get('brute')??0;
  const label=showOpeningEntry&&id==='main'?'敌军入口':total?`${info.label} ${total}${heavy?` · 重甲${heavy}`:''}`:info.label;
  const size=Math.max(17,12/camera.scale),width=label.length*size*.81;
  const h=breached?Math.max(28,20/camera.scale):28;
  const above={x:x-30,y:y-42-h/2,w:width+38,h},below={...above,y:y+35-h/2};
  const badge=kingdomBattleCover(above,focus)>kingdomBattleCover(below,focus)?below:above;
  const labelY=badge.y+h/2;
  markZones?.push(badge);
  if(breached){
   ctx.save();ctx.beginPath();ctx.roundRect(badge.x,badge.y,badge.w,h,5/camera.scale);
   ctx.fillStyle='#263b2ef5';ctx.fill();ctx.strokeStyle=info.color;ctx.lineWidth=1.5/camera.scale;ctx.stroke();ctx.restore();
  }
  drawKingdomGlyph(ctx,'rally',x-15,labelY+1,31,info.color);
  drawKingdomText(ctx,label,x+4,labelY,size,info.color,'left',width);
 }
}

function recordFordCrossing(enemy){
 if(!fordCrossings||!enemy.gateControlled||enemy.d<game.routeGate.forkDistance||fordCrossings.seen.has(enemy))return;
 fordCrossings.seen.add(enemy);
 const type=enemy.a.sprite;
 fordCrossings.counts[type]=(fordCrossings.counts[type]??0)+1;
}

function fordTimingStatus(wave,available){
 if(!wave.timing||!available||!fordCrossings)return null;
 const {front,rear}=wave.timing;
 if(fordCrossings.counts[rear])return 'late';
 return fordCrossings.counts[front]===fordCrossings.frontCount?'ready':'wait';
}

function fordTurnSnapshot(view){
 const retained={},redirected={};
 const count=(group,type)=>{group[type]=(group[type]??0)+1;};
 for(const spawn of game.queue)if(spawn.route===undefined)count(redirected,content.enemies[spawn.id].sprite);
 for(const enemy of game.enemies){
  if(!enemy.gateControlled||enemy.remove||enemy.removed||enemy.hp<=0)continue;
  count(enemyBeforeDefenseFork(enemy,game.routeGate)?redirected:retained,enemy.a.sprite);
 }
 return {wave:game.wave,from:view.route,to:view.next,retained,redirected,count:view.movable};
}

function kingdomGateView(){
 const gate=game?.routeGate;
 if(!gate||game.done)return null;
 const preparing=game.phase==='build',available=defenseGateAvailable(game);
 const wave=game.levelConfig.waves[preparing?game.wave:game.wave-1];
 const route=preparing?wave.gateRoute:gate.route;
 const next=gate.routes.find(id=>id!==route);
 let fixed={north:0,south:0};
 let locked={north:0,south:0};
 const pending=preparing?wave.spawns:game.queue;
 const campaignTiming=!game.trialBridge&&wave.timing;
 const front=!preparing&&campaignTiming?.front;
 let movable=0,frontCanMove=false;
 if(!game.trialBridge)for(const spawn of pending){
  if(spawn.route===undefined){
   movable++;
   if(front&&content.enemies[spawn.id].sprite===front)frontCanMove=true;
  }
  else fixed[spawn.route]++;
 }
 if(!game.trialBridge&&!preparing)for(const enemy of game.enemies){
  if(enemy.remove||enemy.removed||enemy.hp<=0)continue;
  if(!enemy.gateControlled)fixed[enemy.route]++;
  else if(enemyBeforeDefenseFork(enemy,gate)){
   movable++;
   if(enemy.a.sprite===front)frontCanMove=true;
  }
  else locked[enemy.route]++;
 }
 if(game.trialBridge){
  const snapshot=fordDecisionSnapshot(game);
  if(snapshot){({fixed,locked,movable}=snapshot);}
 }
 const main=preparing?wave.spawns.filter(spawn=>!spawn.route):[];
 let timing=campaignTiming&&available
  ?fordCrossings?.counts[campaignTiming.rear]?'late':frontCanMove?'wait':'ready'
  :fordTimingStatus(wave,available);
 const introSecondWave=!!game.trialIntro&&game.wave===2&&!preparing;
 if(introSecondWave&&game.fordTimingLesson==='choose'&&game.fordFrontDefeated)timing='ready';
 const choosing=introSecondWave&&game.fordTimingLesson==='choose';
 const keptOriginal=introSecondWave&&game.fordTimingLesson==='keep';
 const timingLesson=fordPreparationLesson()||introSecondWave&&game.fordTimingLesson==='approach';
 const repairTarget=(preparing||available)&&game.repairAttempt?.redirectTo===next?next:null;
 return {
  route,next,available,preparing,fixed,locked,movable,repairTarget,result:gateResult,used:gate.used&&!preparing,
  timing,campaignTiming:!!campaignTiming,training:!!game.trialBridge,
  guided:!!game.trialBridge&&game.trialVersion==='base'&&game.wave===1&&available,intro:fordIntroActive(),
  introSecondWave,timingLesson,choosing,keptOriginal,waitingForHeavy:timingLesson&&timing==='wait',introWaiting:fordIntroWaiting(),
  trialStage:game.trialBridge&&preparing?game.wave+1:null,
  trialFinal:!!game.trialBridge&&game.wave===game.l.waves-1&&preparing,
  preview:(gatePreview||choosing)&&(preparing||available),
  first:main.length?content.enemies[main[0].enemy].name:null,
  heavy:main.filter(spawn=>spawn.enemy==='brute').length,
  armor:kingdomArcherResistance()
 };
}

function kingdomArcherResistance(){
 const brute=game.levelConfig.enemyModifiers?.brute;
 return Math.round(100*(brute?.damageReductionByTower?.archer??brute?.damageReductionByAttribute?.piercing??0));
}

function drawKingdomFordRoutes(view){
 const {forkIndex,mergeIndex,bridges}=game.levelConfig.routeGate;
 const paths=game.l.paths;
 if(!view)return;
 const guidance=view.guided&&!view.preview;
 const routeId=view.preview||guidance?view.next:scoutedRoute??view.route;
 const highlight=view.preview||view.preparing||guidance||gatePulse>0;
 ctx.save();
 for(const [id,path] of Object.entries(paths)){
  const raid=view.fixed[id],active=id===routeId,locked=view.preview&&view.locked[id];
  if(!raid&&!active&&!locked)continue;
  const color=active?KINGDOM_ROUTES[id].color:locked?FORD_LOCK_COLOR:FORD_RAID_COLOR;
  if(view.preview||view.preparing||guidance){
   traceKingdomRoad(ctx,path.slice(forkIndex,mergeIndex+1));
   ctx.setLineDash(active&&view.preview?[]:[9,11]);
   ctx.strokeStyle='#473a27';ctx.lineWidth=active&&view.preview?9:6;ctx.stroke();
   ctx.strokeStyle=color;ctx.lineWidth=active&&view.preview?5:3;ctx.stroke();
   ctx.setLineDash([]);
  }
  // Keep live lanes clear of dotted lines under the units.
  const markers=highlight&&active?[forkIndex+1,forkIndex+2]:[forkIndex+1];
  for(const index of markers){
   const [x,y]=path[index],[ax,ay]=path[index-1];
   const angle=Math.atan2(y-ay,x-ax);
   const px=x-Math.cos(angle)*28,py=y-Math.sin(angle)*28;
   drawKingdomGlyph(ctx,locked&&!active?'lock':'chevron',px,py,Math.max(21,15/camera.scale),color,locked&&!active?0:angle);
  }
 }
 if(gatePulse>0){
  const path=paths[view.route].slice(forkIndex,mergeIndex+1);
  ctx.globalAlpha=.78*gatePulse/FORD_PULSE_DURATION;
  traceKingdomRoad(ctx,path);
  ctx.strokeStyle='#f7d39b';ctx.lineWidth=11;ctx.stroke();
  ctx.strokeStyle=KINGDOM_ROUTES[view.route].color;ctx.lineWidth=5;ctx.stroke();
  const [x,y]=bridges[view.route];
  ctx.beginPath();ctx.ellipse(x,y,66,38,0,0,Math.PI*2);
  ctx.strokeStyle=KINGDOM_ROUTES[view.route].color;ctx.lineWidth=4;ctx.stroke();
 }
 ctx.restore();
}

function drawFordForkLine(focus,markZones){
 const {forkIndex}=game.levelConfig.routeGate;
 const path=game.l.paths[game.routeGate.route];
 const [x,y]=path[forkIndex],[ax,ay]=path[forkIndex-1];
 const angle=Math.atan2(y-ay,x-ax),scale=camera.scale;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 const edge=KINGDOM_ROAD_WIDTH/2-3;
 ctx.beginPath();ctx.moveTo(0,-edge);ctx.lineTo(0,edge);
 ctx.strokeStyle='#453423';ctx.lineWidth=5/scale;ctx.stroke();
 ctx.setLineDash([5/scale,3/scale]);ctx.strokeStyle='#fff1bd';ctx.lineWidth=2.5/scale;ctx.stroke();
 ctx.restore();
 const w=64/scale,h=21/scale;
 const below=y+edge+7/scale,above=y-edge-h-8/scale;
 const labels=[{x:x-w-11/scale,y:below,w,h},{x:x-w/2,y:below,w,h},
  {x:x-w-11/scale,y:above,w,h},{x:x-w/2,y:above,w,h}];
 const badge=labels.find(rect=>kingdomBattleCover(rect,focus)<1e-6);
 if(!badge)return;
 markZones?.push(badge);
 ctx.save();
 ctx.beginPath();ctx.moveTo(x,y+Math.sign(badge.y-y)*edge);
 ctx.lineTo(Math.min(x,badge.x+w),badge.y+(badge.y>y?0:h));
 ctx.strokeStyle='#fff1bd';ctx.lineWidth=1.5/scale;ctx.stroke();
 ctx.restore();
 drawKingdomBattlePanel(ctx,badge.x,badge.y,w,h);
 drawKingdomText(ctx,'过线锁定',badge.x+w/2,badge.y+h/2,12/scale,FORD_LOCK_COLOR,'center',w-6/scale);
}

function drawKingdomFordSigns(view,focus,markZones){
 if(!view)return;
 if(view.intro){
  if(!view.preview)return;
  const [x,y]=game.levelConfig.routeGate.bridges[view.next],scale=camera.scale;
  const direction=view.next==='south'?-1:1,color=KINGDOM_ROUTES[view.next].color;
  const w=64/scale,h=27/scale;
  const badge={x:x-w/2,y:y+direction*34-(direction<0?h:0),w,h};
  if(kingdomBattleCover(badge,focus)>1e-6)return;
  markZones?.push(badge);
  ctx.save();
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,badge.y+(direction<0?h:0));
  ctx.strokeStyle=color;ctx.lineWidth=2/scale;ctx.stroke();
  drawKingdomBattlePanel(ctx,badge.x,badge.y,w,h,false,true);
  drawKingdomText(ctx,FORD_BRIDGES[view.next],x,badge.y+h/2,17/scale,color);
  ctx.restore();
  return;
 }
 const guidance=view.guided&&!view.preview;
 const routeId=view.preview||guidance?view.next:scoutedRoute??view.route;
 const {bridges}=game.levelConfig.routeGate;
 const signFocus={bounds:focus?.bounds,zones:[...(focus?.zones??[]),kingdomFordSignalBounds()]};
 const livePreview=view.preview&&!view.preparing;
 if(view.preparing||livePreview){
  // Leave the foundations and the visible tower bodies clear during planning.
  const halfPad=Math.max(31,21/camera.scale);
  for(const [x,y] of game.l.slots)signFocus.zones.push({x:x-halfPad,y:y-12,w:halfPad*2,h:35});
  const towerScale=kingdomTowerScale();
  for(const {slot,type} of game.towers){
   const [x,y]=game.l.slots[slot],[w,h]=HIGHLAND_TOWER_SIZE[type];
   signFocus.zones.push({x:x-w*towerScale*.3,y:y-h*towerScale*.87,w:w*towerScale*.6,h:h*towerScale*.9});
  }
  for(const {slot} of game.barracks){
   const [x,y]=game.l.slots[slot];
   signFocus.zones.push({x:x-44,y:y-83,w:88,h:88});
  }
 }
 for(const id of game.routeGate.routes){
  const [x,y]=bridges[id];
  const bridge=FORD_BRIDGES[id],raid=view.fixed[id];
  if(view.preparing&&view.timingLesson&&!view.preview&&id!==view.route)continue;
  if(!view.preparing&&!view.preview&&!guidance&&id!==view.route&&!raid)continue;
  const active=id===routeId;
  if(livePreview&&!view.locked[id]&&!raid)continue;
  const plannedMain=view.preparing&&id===(view.preview?view.next:view.route);
  const sharedBridge=raid&&(plannedMain||!view.preparing&&active&&id===view.route);
  const locked=livePreview?view.locked[id]:0;
  const label=livePreview?(locked?`${bridge} · 锁定 ${locked}`:`${bridge} · 固定侧袭 ${raid}`)
   :view.preparing&&view.timingLesson?`${bridge} · ${view.preview?(id===view.route?'留重甲':'引轻兵'):'原路'}`
   :plannedMain?`${bridge} · 主力×${view.movable}`
   :view.preview?`${bridge} · 原路`
   :guidance?`${bridge} · ${active?'引导':'原路'}`
   :sharedBridge?`${bridge} · 主力`:raid?`${bridge} · 侧袭×${raid}`:bridge;
  const icon=livePreview?(locked?'lock':'rally'):null;
  const raidLabel=raid&&(livePreview?locked:sharedBridge||view.preview)?`侧袭×${raid} · 固定`:null;
  const size=Math.min(33,Math.max(18,(raidLabel&&view.preparing?12:13)/camera.scale));
  const w=Math.max(label.length,raidLabel?.length??0)*size*.76+20+(icon?size:0),h=size+9;
  // The south bridge's inner-bank pad is close to its eastern end.
  const left=x+(id==='north'?18:-28)-w/2;
  const blockHeight=raidLabel?h*2+4:h;
  const preferred={x:left,y:y+(id==='north'?46:-46-blockHeight),w,h:blockHeight};
  const other={...preferred,y:y+(id==='north'?-46-blockHeight:46)};
  let badge=preferred,covered=kingdomBattleCover(preferred,signFocus);
  if(covered>1e-6){
   const candidates=[other,{...preferred,x:left+18},{...preferred,x:left+68},{...other,x:left+68},
    {...preferred,x:left+18,y:preferred.y+(id==='north'?-16:16)}];
   for(const candidate of candidates){
    const overlap=kingdomBattleCover(candidate,signFocus);
    if(overlap<covered){badge=candidate;covered=overlap;}
    if(covered<1e-6)break;
   }
  }
  signFocus.zones.push(badge);
  markZones?.push(badge);
  ctx.save();
  drawKingdomBattlePanel(ctx,badge.x,badge.y,badge.w,h,false,active);
  const color=livePreview?(locked?FORD_LOCK_COLOR:FORD_RAID_COLOR):active||!raid?KINGDOM_ROUTES[id].color:FORD_RAID_COLOR;
  if(icon)drawKingdomGlyph(ctx,icon,badge.x+size*.72,badge.y+h/2,size*.92,color);
  drawKingdomText(ctx,label,badge.x+badge.w/2+(icon?size*.38:0),badge.y+h/2,size,color,'center',badge.w-(icon?size:0)-10);
  if(raidLabel){
   drawKingdomBattlePanel(ctx,badge.x,badge.y+h+4,badge.w,h);
   const raidY=badge.y+h*1.5+4;
   if(livePreview)drawKingdomGlyph(ctx,'rally',badge.x+size*.72,raidY,size*.92,FORD_RAID_COLOR);
   drawKingdomText(ctx,raidLabel,badge.x+badge.w/2+(livePreview?size*.38:0),raidY,size,FORD_RAID_COLOR,'center',badge.w-(livePreview?size:0)-10);
  }
  ctx.restore();
 }
}

function kingdomFordSignalBounds(){
 const {x,y}=game.levelConfig.routeGate;
 return {x:x-47,y:y-97,w:94,h:98};
}

function drawKingdomFordSignal(view){
 const {x,y}=game.levelConfig.routeGate;
 const image=images['ford-signal'];
 if(!image)return;
 const route=view?.route??game.routeGate.route;
 const frame=gateAnimation>0?Math.floor((.42-gateAnimation)*6/.42):6;
 const index=route==='north'?6-frame:frame;
 if(view?.available||view?.preparing){
  ctx.save();ctx.strokeStyle=KINGDOM_ROUTES[route].color;ctx.lineWidth=2.5;
  ctx.beginPath();ctx.ellipse(x,y-3,37,12,0,0,2*Math.PI);ctx.stroke();
  if(view.guided&&!view.preview){
   ctx.strokeStyle=KINGDOM_UI.gold;ctx.lineWidth=3;
   ctx.beginPath();ctx.ellipse(x,y-3,44,16,0,0,2*Math.PI);ctx.stroke();
  }
  ctx.restore();
 }
 const bounds=kingdomFordSignalBounds();
 ctx.drawImage(image,index*112,0,112,116,bounds.x,bounds.y,bounds.w,bounds.h);
}

function selectedKingdomBuilding(){
 if(selected===null)return null;
 const tower=game.towers.find(item=>item.slot===selected);
 if(tower){
  const spec=content.towers[tower.type];
  if(tower.reinforcementTime>0)return {unit:tower,type:tower.type,name:KINGDOM_LOOT.ballista.label,current:spec.levels[0]};
  return {unit:tower,type:tower.type,name:spec.name,current:spec.levels[tower.level],next:spec.levels[tower.level+1]};
 }
 const barracks=game.barracks.find(item=>item.slot===selected);
 return barracks?{unit:barracks,type:'barracks',name:content.barracks.name,current:barracks.spec,next:content.barracks.upgrades?.[barracks.level]}:null;
}

function kingdomPreviewAim(slot,spec,route){
 if(!towerPreviewAngles.has(game.l))towerPreviewAngles.set(game.l,new Map());
 const saved=towerPreviewAngles.get(game.l),key=`${slot}:${spec.attack}:${spec.range}:${spec.coneDegrees??spec.pierce.halfWidth}:${route??''}`;
 if(saved.has(key))return saved.get(key);
 const [x,y]=game.l.slots[slot];
 const points=[];
 const paths=route?[kingdomRepairPath(route)]:Object.values(game.l.paths??{main:game.l.path});
 for(const path of paths){
  for(let distance=0;;distance+=18){
   const point=positionAlongPath(path,distance);
   if(!point)break;
   if(Math.hypot(point.x-x,point.y-y)<=spec.range)points.push(point);
  }
 }
 let bestAngle=0,bestCoverage=-1;
 for(const point of points){
  const angle=Math.atan2(point.y-y,point.x-x);
  const sample={...spec,x,y,angle,...(spec.pierce?{pierce:{...spec.pierce,targets:points.length}}:{})};
  const coverage=selectDirectTowerTargets(sample,points,item=>item,()=>true).length;
  if(coverage>bestCoverage){bestCoverage=coverage;bestAngle=angle;}
 }
 saved.set(key,bestAngle);
 return bestAngle;
}

function drawKingdomRoadsInRange(x,y,range,paths,color){
 ctx.save();
 ctx.beginPath();ctx.arc(x,y,range,0,2*Math.PI);ctx.clip();
 ctx.lineCap='round';ctx.lineJoin='round';
 const width=Math.max(5,2.4/camera.scale);
 for(const path of paths){
  traceKingdomRoad(ctx,path);
  ctx.strokeStyle='#70533c';ctx.lineWidth=width+3;ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
 }
 ctx.restore();
}

function drawKingdomBuildingRange(slot,current,next,previewRoad=false,repairRoute=null){
 const [x,y]=game.l.slots[slot],range=current.range??current.rallyRange;
 ctx.save();
 ctx.beginPath();ctx.arc(x,y,range,0,2*Math.PI);
 ctx.fillStyle='#f8ed9b22';ctx.fill();ctx.strokeStyle='#fff1a5b8';ctx.lineWidth=1.8;ctx.stroke();
 if(previewRoad){
  const paths=repairRoute?[kingdomRepairPath(repairRoute)]:Object.values(game.l.paths??{main:game.l.path});
  if(repairRoute&&next?.range>range)drawKingdomRoadsInRange(x,y,next.range,paths,'#b0e8f1');
  drawKingdomRoadsInRange(x,y,range,paths,'#fff2a9');
 }
 if(next?.range>current.range){
  ctx.beginPath();ctx.arc(x,y,next.range,0,2*Math.PI);
  ctx.setLineDash([7,5]);ctx.strokeStyle='#306573';ctx.lineWidth=4;ctx.stroke();
  ctx.strokeStyle='#b0e8f1';ctx.lineWidth=2.1;ctx.stroke();
 }
 if(current.pierce||current.coneDegrees){
  const tower=game.towers.find(item=>item.slot===slot);
  const compare=tower===detailedBuilding&&next;
  const angle=!compare&&tower?.cool>0?tower.angle:kingdomPreviewAim(slot,current,repairRoute);
  if(compare){
   ctx.save();ctx.globalAlpha=.55;
   drawKingdomTowerPattern(x,y,angle,next,true);
   ctx.restore();
  }
  drawKingdomTowerPattern(x,y,angle,current,true);
 }
 ctx.restore();
}

function drawKingdomUpgrade(type,x,y,level){
 const column=KINGDOM_BUILDING_TYPES.indexOf(type);
 const parts=images[game.levelConfig.battleArt?.upgrades];
 if(parts&&column>=0){
  const [width,height]=[[46,43],[56,33],[48,37],[34,34]][column];
  ctx.drawImage(parts,column*64,0,64,64,x-width/2,y+4-height,width,height);
 }else if(column>=0){
  const atlas=images['upgrade-standards'];
  if(atlas)ctx.drawImage(atlas,column*64,0,64,64,x-4,y-24,31,35);
 }
 if(level===2||column<0)for(let pip=0;pip<level;pip++){
  const size=Math.max(7,5/camera.scale),cx=x+(pip-(level-1)/2)*(size+2);
  drawKingdomGlyph(ctx,'rank',cx,y+8,size,KINGDOM_UI.gold);
 }
}

function kingdomGroundPattern(context,asset,fallback){
 const image=images[asset];
 if(!image)return fallback;
 let patterns=groundPatterns.get(context);
 if(!patterns){patterns=new WeakMap();groundPatterns.set(context,patterns);}
 if(!patterns.has(image))patterns.set(image,context.createPattern(image,'repeat')??fallback);
 return patterns.get(image);
}

function drawKingdomRoads(context){
 const level=game.levelConfig,paths=level.paths?Object.values(level.paths):[level.path];
 context.lineCap='round';context.lineJoin='round';
 const roadLayers=[[88,level.theme==='valley'?'#728644':'#5d7447'],[78,'#987443'],[KINGDOM_ROAD_WIDTH,'#cfac68'],[62,kingdomGroundPattern(context,'road-texture','#cfac68')]];
 for(const [width,color] of roadLayers){
  context.strokeStyle=color;context.lineWidth=width;
  for(const path of paths){traceKingdomRoad(context,path);context.stroke();}
 }
 const bridge=images['ford-bridge'];
 if(game.routeGate&&bridge)for(const [x,y] of Object.values(level.routeGate.bridges))context.drawImage(bridge,x-68,y-39,136,82);
}

function drawKingdomTerrain(context,offset,bounds){
 const {dpr}=screen;
 context.setTransform(dpr,0,0,dpr,0,0);
 context.fillStyle='#3b5934';context.fillRect(0,0,canvas.width/dpr,canvas.height/dpr);
 context.save();context.translate(offset.x,offset.y);context.scale(camera.scale,camera.scale);
 const w=bounds.right-bounds.left,h=bounds.bottom-bounds.top;
 context.fillStyle=kingdomGroundPattern(context,`ground-${game.levelConfig.theme}`,'#3b5934');
 context.fillRect(bounds.left,bounds.top,w,h);
 drawKingdomThemeTerrain(context,game.levelConfig);
 const backdrop=game.levelConfig.battleArt?.backdrop;
 if(backdrop){
  context.fillStyle='#24352959';context.fillRect(bounds.left,bounds.top,w,h);
  const image=images[backdrop.asset];
  if(image)context.drawImage(image,backdrop.left,backdrop.top,backdrop.width,backdrop.height);
  context.globalAlpha=.62;
 }
 drawKingdomForestBorder(context,images,bounds);
 context.globalAlpha=1;
 drawKingdomRoads(context);
 context.restore();
}

function releaseKingdomTerrainBitmap(){
 if(!terrainCache)return;
 const {surface}=terrainCache;
 if(surface.width!==1)surface.width=1;
 if(surface.height!==1)surface.height=1;
 terrainCache.scene=null;
}

function paintKingdomTerrain(offset,bounds){
 const {dpr}=screen,pixelWidth=canvas.width,pixelHeight=canvas.height;
 // Keep one viewport-sized bitmap, capped at about 5.7 MiB of RGBA pixels.
 if(pixelWidth*pixelHeight>1_500_000)releaseKingdomTerrainBitmap();
 else if(overlay?.type!=='loading'&&!terrainCacheUnavailable&&pixelWidth>0&&pixelHeight>0&&!(pointer.dragged&&pointer.id!==null&&!pointer.control)){
  try{
   if(!terrainCache){
    const surface=window.kingdomCreateTerrainCanvas?.()??document.createElement?.('canvas');
    const context=surface?.getContext('2d');
    if(context)terrainCache={surface,context};
    else terrainCacheUnavailable=true;
   }
   if(terrainCache){
    const {surface,context,scene,scale,x,y}=terrainCache;
    if(scene!==sceneDetails||surface.width!==pixelWidth||surface.height!==pixelHeight||
       terrainCache.dpr!==dpr||scale!==camera.scale||x!==offset.x||y!==offset.y){
     if(surface.width!==pixelWidth)surface.width=pixelWidth;
     if(surface.height!==pixelHeight)surface.height=pixelHeight;
     drawKingdomTerrain(context,offset,bounds);
     Object.assign(terrainCache,{scene:sceneDetails,dpr,scale:camera.scale,x:offset.x,y:offset.y});
    }
    ctx.drawImage(surface,0,0,pixelWidth/dpr,pixelHeight/dpr);
    return;
   }
  }catch{
   releaseKingdomTerrainBitmap();
   terrainCache=null;terrainCacheUnavailable=true;
  }
 }
 drawKingdomTerrain(ctx,offset,bounds);
}

function kingdomBossVisualZones(soldierSize){
 const bosses=game.enemies.filter(enemy=>enemy.a.boss).map(enemy=>{
  const route=enemy.route===undefined?game.l.path:game.l.paths?.[enemy.route];
  const point=route&&positionAlongPath(route,enemy.d);
  if(!point)return null;
  const size=kingdomEnemySize(enemy.a.sprite,soldierSize)*kingdomEnemyVisualScale(enemy.a);
  return {x:point.x-size/2,y:point.y+3-size*176/192,w:size,h:size};
 }).filter(Boolean);
 for(const death of game.deaths.filter(item=>['siegeunique','royalunique'].includes(item.visualSprite))){
  const size=kingdomEnemySize(death.kind,soldierSize)*kingdomEnemyVisualScale(death);
  bosses.push({x:death.x-size/2,y:death.y+3-size*176/192,w:size,h:size});
 }
 return bosses;
}
function kingdomBarricadeLabelTop(x,top,width,height,obstacles,gap){
 let y=top;
 // Recheck after every move so overlapping bosses cannot leave the label on another one.
 for(let i=0;i<=obstacles.length;i++){
  const overlaps=obstacles.filter(box=>x<box.x+box.w&&x+width>box.x&&y<box.y+box.h&&y+height>box.y);
  if(!overlaps.length)break;
  y=Math.min(...overlaps.map(box=>box.y-height-gap));
 }
 return y;
}
function kingdomBarricadeLabelPosition(x,y,w,h,obstacles,gap,focus){
 const bounds=focus?.bounds;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,Math.max(lo,hi)));
 const xs=[x],ys=[y];
 // Search nearby geometry; every obstacle still participates in scoring.
 const nearby=[...obstacles,...(focus?.zones??[])].filter(box=>box.x<x+w*3&&box.x+box.w>x-w*2&&box.y<y+h*7&&box.y+box.h>y-h*6)
  .sort((a,b)=>Math.hypot(a.x+a.w/2-x-w/2,a.y+a.h/2-y-h/2)-Math.hypot(b.x+b.w/2-x-w/2,b.y+b.h/2-y-h/2)).slice(0,16);
 for(const box of nearby){
  xs.push(box.x-w-gap,box.x+box.w+gap);
  ys.push(box.y-h-gap,box.y+box.h+gap);
 }
 if(bounds){xs.push(bounds.left,bounds.right-w);ys.push(bounds.top,bounds.bottom-h);}
 let best=null;
 for(let cx of xs)for(let cy of ys){
  if(bounds){cx=clamp(cx,bounds.left,bounds.right-w);cy=clamp(cy,bounds.top,bounds.bottom-h);}
  const rect={x:cx,y:cy,w,h};
  const overlap=obstacles.reduce((sum,box)=>sum+kingdomRectOverlap(rect,box),0)+kingdomBattleCover(rect,focus);
  const distance=Math.hypot(cx-x,cy-y);
  if(!best||overlap<best.overlap-1e-6||(Math.abs(overlap-best.overlap)<1e-6&&distance<best.distance))best={...rect,overlap,distance};
 }
 return best;
}
function drawBattlefield(bounds,elapsed,hud,gate,roadsReady=false,lootPlacements){
 const level=game.levelConfig;
 ctx.lineCap='round';ctx.lineJoin='round';
 if(!roadsReady)drawKingdomRoads(ctx);
 const landscape=kingdomLandscape(screen.width,screen.height);
 const soldierSize=kingdomSoldierSize();
 const focus=hud&&bounds&&(landscape||gate?.preview)?kingdomBattleFocus(hud,bounds):undefined;
 const fordFocus=focus&&gate?.preview&&!gate.preparing&&!gate.intro?{...focus,zones:focus.zones.slice()}:null;
 let marks,hasFlameContact=false;
 for(const effect of effects){
  if(effect.kind==='battle-mark'&&effect.life<=effect.visibleFor+1e-9)(marks??=[]).push(effect);
  if(effect.kind==='flame-contact')hasFlameContact=true;
 }
 const markBase=(marks||hasFlameContact)&&hud&&bounds?(focus??kingdomBattleFocus(hud,bounds)):null;
 const markFocus=markBase?{...markBase,zones:[...markBase.zones]}:null;
 // Keep unit bounds even without combat marks: the barricade label also
 // needs them to avoid covering the fighters at the barricade.
 const actorZones=[];
 const markZones=markFocus?.zones;
 if(markZones){
  const offset=cameraOffset(),scale=camera.scale;
  const screenZones=lootPlacements?.map(kingdomLootMotionBounds)??[];
  if(hud.gateMarker)screenZones.push(hud.gateMarker);
  for(const {x,y,w,h} of screenZones)markZones.push({x:(x-offset.x)/scale,y:(y-offset.y)/scale,w:w/scale,h:h/scale});
 }
 const towerScale=kingdomTowerScale();
 const bossZones=kingdomBossVisualZones(soldierSize);
 if(game.routeGate)drawKingdomFordRoutes(gate);
 for(const prop of level.scenery??[])sprite(prop.asset,prop.x,prop.y+prop.height/2,prop.width,prop.height);
 drawKingdomGroundDetails(ctx,sceneDetails,bounds);
 for(const item of sceneDetails.clutter){
  const w=item.size,h=w*(item.asset==='tree'?1.18:({'fortress-ruin-v1':316/384,'canyon-rock-v1':310/384,'royal-wall-v1':220/384}[item.asset]??1)),bottom=item.y+w*.3;
  if(bounds&&(item.x+w/2<bounds.left||item.x-w/2>bounds.right||bottom<bounds.top||bottom-h>bounds.bottom))continue;
  sprite(item.asset,item.x,bottom,w,h);
 }
 if(game.routeGate){
  const routeZones=fordFocus?.zones??markZones;
  if(gate&&!gate.intro&&!gate.preparing&&(gate.preview||(gate.available&&gate.timing)))drawFordForkLine(focus,routeZones);
  drawKingdomFordSigns(gate,fordFocus??focus,routeZones);drawKingdomFordSignal(gate);
  if(fordFocus&&markZones)markZones.push(...routeZones.slice(focus.zones.length));
 }
 else drawKingdomRouteFlags(level.paths,focus,markZones);
 if(game.barricade){
  const barrier=game.barricade,path=barrier.route===undefined?game.l.path:game.l.paths?.[barrier.route];
  const p=path&&positionAlongPath(path,barrier.distance);
  if(p){
   const q=positionAlongPath(path,Math.min(defensePathGeometry(path).total,barrier.distance+1))??p;
   const angle=Math.atan2(q.y-p.y,q.x-p.x)+Math.PI/2;
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);ctx.beginPath();ctx.moveTo(-22,0);ctx.lineTo(22,0);
   ctx.lineWidth=8;ctx.strokeStyle=barrier.hurt>0?'#fff2aa':barrier.hp?'#7d4327':'#847d73';ctx.stroke();
   ctx.fillStyle='#372c24';ctx.fillRect(-24,-31,48,6);ctx.fillStyle='#f2c25b';ctx.fillRect(-23,-30,46*barrier.hp/barrier.max,4);ctx.restore();
  }
 }
 if(game.supportSelecting){
  ctx.save();ctx.strokeStyle='#a7e9f4';ctx.lineWidth=10/camera.scale;ctx.lineCap='round';ctx.lineJoin='round';
  for(const path of Object.values(game.l.paths??{main:game.l.path})){
   ctx.beginPath();path.forEach(([x,y],index)=>index?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
  }
  const exclusion=game.levelConfig.goalRallyExclusion??0,contact=game.levelConfig.goalContact;
  if(exclusion&&contact){
   ctx.beginPath();ctx.arc(contact.x,contact.y,exclusion,0,2*Math.PI);
   ctx.fillStyle='rgba(180,60,50,.25)';ctx.fill();ctx.strokeStyle='#f3a49c';ctx.lineWidth=2/camera.scale;ctx.stroke();
   drawKingdomText(ctx,'城堡附近不可部署',contact.x,contact.y-exclusion-8,13,'#f3a49c');
  }
  if(pointer.id!==null&&!pointer.control){
   const offset=cameraOffset(),point={x:(pointer.lastX-offset.x)/camera.scale,y:(pointer.lastY-offset.y)/camera.scale};
   const road=nearestBarracksRoad(game,point),goal=game.levelConfig.goalContact;
   if(road&&road.distance<=20&&(!goal||Math.hypot(road.point.x-goal.x,road.point.y-goal.y)>=(game.levelConfig.goalRallyExclusion??0))){
    ctx.beginPath();ctx.arc(road.point.x,road.point.y,content.barracks.blockRange+7,0,2*Math.PI);
    ctx.fillStyle='rgba(107,210,235,.25)';ctx.fill();ctx.strokeStyle='#a7e9f4';ctx.lineWidth=2/camera.scale;ctx.stroke();
   }
  }
  ctx.restore();
 }
 for(const effect of effects)drawKingdomGroundImpact(effect);
 const building=selectedKingdomBuilding(),preview=activeKingdomBuildPreview();
 const upgradeRoute=building&&kingdomRepairUpgradeRoute(building);
 if(building)drawKingdomBuildingRange(selected,building.current,building.next,!!upgradeRoute,upgradeRoute);
 else if(preview)drawKingdomBuildingRange(selected,preview.current,null,preview.type!=='barracks',preview.repairRoute);
 game.l.slots.forEach(([x,y],slot)=>{
  const tower=game.towers.find(t=>t.slot===slot),barracks=game.barracks.find(b=>b.slot===slot);
  drawKingdomFoundation(ctx,x,y,selected===slot,!!(tower||barracks),landscape?camera.scale:0,sceneDetails.padClearance[slot]);
  const reinforcementPad=game.loot?.placing&&!tower&&!barracks;
  const repair=repairSlots.includes(slot);
  if(reinforcementPad||repair){
   const scale=camera.scale;
   ctx.save();
   ctx.beginPath();ctx.ellipse(x,y+5,Math.max(32,24/scale),Math.max(13,11/scale),0,0,2*Math.PI);
   ctx.strokeStyle='#322b20';ctx.lineWidth=5/scale;ctx.stroke();
   ctx.strokeStyle=reinforcementPad?KINGDOM_LOOT.ballista.color:KINGDOM_UI.gold;ctx.lineWidth=2/scale;ctx.stroke();
   ctx.restore();
  }
  if(barracks){
   sprite('barracks',x,y+5,88,88);
   if(barracks.level)drawKingdomUpgrade('barracks',x,y,barracks.level);
  }
  if(!tower)return;
  const angle=tower.attackTime>0?(tower.attackAngle??tower.angle):tower.angle;
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const direction=Math.abs(dx)>=Math.abs(dy)?(dx>=0?'east':'west'):(dy>=0?'south':'north');
  const animation=content.towers[tower.type].directions[direction];
  const duration=tower.type==='flame'?.4:.3;
  const frame=tower.attackTime>0?Math.min(animation.frames.length-1,1+Math.max(0,Math.floor((duration-tower.attackTime)*animation.fps))):0;
  const ground=TOWER_GROUND_PIXELS[tower.type]?.[direction]??165;
  const [baseWidth,baseHeight]=level.battleArt?HIGHLAND_TOWER_SIZE[tower.type]:[88,88];
  const w=baseWidth*towerScale,h=baseHeight*towerScale;
  sprite(animation.frames[frame],x,y+5+h*(192-ground)/192,w,h);
  if(tower.type==='marker')drawKingdomText(ctx,'标',x,y-48*towerScale,18,'#e1bdff');
  if(tower.level&&tower.type!=='marker')drawKingdomUpgrade(tower.type,x,y,tower.level);
  if(tower===game.spearTower)drawKingdomGlyph(ctx,'pierce',x-25/camera.scale,y+27/camera.scale,17/camera.scale,KINGDOM_UI.gold);
  if(repair&&!game.routeGate){
   const scale=camera.scale,badgeX=x+15/scale,badgeY=y+3/scale;
   ctx.save();ctx.beginPath();ctx.arc(badgeX,badgeY,10/scale,0,2*Math.PI);
   ctx.fillStyle='#263b2e';ctx.fill();ctx.strokeStyle=KINGDOM_UI.gold;ctx.lineWidth=1.5/scale;ctx.stroke();ctx.restore();
   drawKingdomGlyph(ctx,'upgrade',badgeX,badgeY,16/scale,KINGDOM_UI.gold);
  }
  if(tower.reinforcementTime>0)drawKingdomGlyph(ctx,'pierce',x,y+13,Math.max(17,15/camera.scale),KINGDOM_LOOT.ballista.color);
 });
 for(const effect of effects){
  if(effect.kind==='cone'||effect.kind==='pierce')drawKingdomTowerPattern(effect.x,effect.y,effect.angle,effect,false,1-effect.life/effect.max);
 }
 for(const death of game.deaths){
  const size=death.kind==='soldier'?soldierSize:kingdomEnemySize(death.kind,soldierSize)*kingdomEnemyVisualScale(death);
  const frame=actionFrame(death.kind,'death',death.time);
  drawKingdomUnit(death.visualSprite?frame.replace(`animation/${death.kind}-`,`animation/${death.visualSprite}-`):frame,death.x,death.y,death.facing,size);
 }
 const healthBars=drawKingdomCombatants(soldierSize,elapsed,fordFocus??focus,gate,bounds,markZones,actorZones);
 // Durability is drawn above actors: reserve health-bar bounds as well as
 // boss labels so the badge cannot obscure a nearby unit's health.
 const healthGap=2/camera.scale,healthHeight=Math.max(4,2.5/camera.scale);
 const labelObstacles=[...bossZones,...actorZones,...healthBars.bossLabelZones,...healthBars.map(bar=>({
  x:bar.x-bar.width/2-healthGap,y:bar.y-healthGap,
  w:bar.width+2*healthGap,h:healthHeight+2*healthGap
 }))];
 const goal=level.goalContact??{x:930,y:level.path.at(-1)[1]},stage=castleDamageStage(game.lives,level.initialLives);
 sprite(`castle-damage-${stage}`,goal.x,goal.y+28,88,98);
 if(game.homeHurt>0){
  const hitFrame=Math.min(3,1+Math.floor((.36-game.homeHurt)/.12));
  sprite(`animation/castle-impact-${hitFrame}`,goal.x,goal.y+28,88,98);
 }
 for(const shot of game.shots)drawKingdomShot(shot);
 const rewardObstacles=labelObstacles.slice();
 // Draw durability above actors so a group at the barricade cannot cover it.
 if(game.barricade){
  const barrier=game.barricade,path=barrier.route===undefined?game.l.path:game.l.paths?.[barrier.route];
  const p=path&&positionAlongPath(path,barrier.distance);
  // Do not pin an off-screen barricade's badge to the screen edge while panning.
  if(p&&(!bounds||(p.x>=bounds.left-48/camera.scale&&p.x<=bounds.right+48/camera.scale&&p.y>=bounds.top-40/camera.scale&&p.y<=bounds.bottom+40/camera.scale))){
   const text=`路障 ${barrier.hp}/${barrier.max}`,scale=camera.scale;
   const labelFocus=focus??(bounds?{bounds,zones:[]}:undefined);
   const {x:labelX,y:labelY}=kingdomBarricadeLabelPosition(p.x-48/scale,p.y-40/scale,96/scale,19/scale,labelObstacles,4/scale,labelFocus);
   const durabilityZone={x:labelX,y:labelY,w:96/scale,h:19/scale};
   rewardObstacles.push(durabilityZone);
   // Floating combat messages must avoid the newly placed durability badge.
   markFocus?.zones.push(durabilityZone);
   ctx.save();ctx.fillStyle='#202b22e8';ctx.beginPath();
   ctx.roundRect(labelX,labelY,96/scale,19/scale,4/scale);ctx.fill();ctx.restore();
   drawKingdomText(ctx,text,labelX+48/scale,labelY+10/scale,13/scale,barrier.hp?'#f6d17d':'#e1d5c3','center',90/scale);
  }
 }
 const rewardLabels=[];
 for(const effect of effects)drawKingdomCombatEffect(effect,healthBars,rewardLabels,focus,markFocus??focus,rewardObstacles);
 if(markFocus&&marks){
  markZones.push(...actorZones);
  drawKingdomBattleMarks(markFocus,healthBars,rewardLabels,marks);
 }
}
const KINGDOM_ATTACK_ICONS={single:'single',splash:'blast',slow:'frost',pierce:'pierce',cone:'fire',mark:'scout'};
const KINGDOM_ATTACK_ICONS_COLOR={single:'#ffd789',blast:'#ffc179',frost:'#a6e4ec',pierce:'#f6dfa9',fire:'#ffae77',rally:'#b5d3de',mark:'#d8afff'};
const KINGDOM_ATTACK_ATTRIBUTES={piercing:'穿刺',blast:'爆破',frost:'冰霜',fire:'火焰'};
const KINGDOM_BUILD_ROLES={single:'快速单攻',splash:'范围爆破',slow:'伤害并减速',pierce:'穿透破甲',cone:'扇形群攻',mark:'标记增伤'};

function hudItems(building,repairRoute){
 if(!game||selected===null)return [];
 if(building){
  if(settingRally)return [{id:'rally',glyph:'close-selection',disabled:game.paused}];
  const {type,next,current}=building;
  return [
   ...(type==='barracks'?[{id:'rally',glyph:'rally',disabled:game.paused}]:[]),
   ...(next?[{id:'upgrade',glyph:'upgrade',price:next.upgradeCost,disabled:game.paused||game.coins<next.upgradeCost}]:[]),
   ...(game.levelConfig.tacticalUpgrades&&next&&current.attack!=='mark'?[{id:'tower-details',glyph:'tower-details',active:detailedBuilding===building.unit}]:[]),
   ...(game.treasure==='spear'&&!game.spearTower&&type!=='barracks'&&current.attack!=='mark'&&!building.unit.reinforcementTime&&game.phase==='build'?[{id:'equip-spear',glyph:'pierce'}]:[]),
   {id:'remove',glyph:'remove',disabled:game.paused}
  ];
 }
 const repairDistance=repairRoute&&!game.routeGate?kingdomRepairDistance(selected,repairRoute):Infinity;
 return [...Object.entries(content.towers).filter(([id])=>kingdomTowerUsable(id)).map(([id,spec])=>{
  const {attack,range}=spec.levels[0],disabled=game.paused||game.coins<spec.cost;
  return {id:`build:${id}`,label:spec.name,role:KINGDOM_BUILD_ROLES[attack],asset:spec.asset,price:spec.cost,attackIcon:KINGDOM_ATTACK_ICONS[attack],
   attackColor:KINGDOM_ATTACK_ICONS_COLOR[attack],disabled,coversRepair:!disabled&&range>repairDistance};
 }),{id:'build:barracks',label:'兵营',role:'士兵拦截',asset:'barracks',attackIcon:'rally',attackColor:KINGDOM_ATTACK_ICONS_COLOR.rally,price:content.barracks.cost,disabled:game.paused||game.coins<content.barracks.cost}];
}
function kingdomBuildingInfo({unit,name,type,current,next}){
 const title=unit.reinforcementTime>0?name:`${name} · ${unit.level+1}级${unit===game.spearTower?' · 黄金枪':''}`;
 const details=type==='barracks'?`兵员生命 ${current.hp} · 伤害 ${current.damage} · 补员 ${current.respawnTime}秒`
  :current.attack==='mark'?`标记增伤 ${Math.round((current.markMultiplier-1)*100)}% · 持续 ${current.markDuration}秒 · 射程 ${current.range}`
  :`${KINGDOM_ATTACK_ATTRIBUTES[current.attribute]} ${current.damage} · ${current.interval}秒/${current.coneDegrees?'跳':'击'} · 射程 ${current.range}`;
 if(unit.reinforcementTime>0)return {title,stats:`剩余 ${Math.ceil(unit.reinforcementTime)} 战斗秒`,details};
 const route=kingdomRepairUpgradeRoute({unit,type,current,next});
 let repairLegend;
 if(route){
  const expands=next?.range>current.range;
  const covers=current.range>kingdomRepairDistance(unit.slot,route);
  const status=!covers?'升级后覆盖':expands?'蓝线新增':'已覆盖';
  repairLegend={label:`${kingdomRepairRouteName(route)} · ${status}`,color:expands?'#b0e8f1':KINGDOM_UI.gold};
 }
 if(!next)return {title,stats:'已达最高等级',details,repairLegend};
 if(current.attack==='mark')return {title,details,stats:`标记增伤 ${Math.round((current.markMultiplier-1)*100)}%→${Math.round((next.markMultiplier-1)*100)}% · 射程 ${current.range}→${next.range}`,rangeLabel:next.range>current.range?'蓝圈为升级射程':null};
 if(game.levelConfig.tacticalUpgrades){
  return {...kingdomAdvancedBuildingInfo(title,{unit,type,current,next},route),repairLegend};
 }
 const damage=`伤害 ${current.damage}→${next.damage}`;
 if(type==='barracks'&&next.respawnTime)return {title,details,stats:`补员 ${current.respawnTime}→${next.respawnTime}秒 · 生命 ${current.hp}→${next.hp}`};
 if(type==='barracks')return {title,details,stats:`兵员生命 ${current.hp}→${next.hp} · 伤害 +${next.damage-current.damage}`};
 let gain=`射程 +${next.range-current.range}`;
 if(type==='cannon')gain=`爆炸半径 +${next.splashRadius-current.splashRadius}`;
 if(type==='mage')gain=`减速 ${Math.round((1-current.slowFactor)*100)}%→${Math.round((1-next.slowFactor)*100)}%`;
 if(next.nearbySlow)gain=`附带减速 ${next.nearbySlow.targets} 敌`;
 if(next.pierce)gain=next.pierce.targets>current.pierce.targets?`贯穿 ${current.pierce.targets}→${next.pierce.targets} 敌`:`射程 ${current.range}→${next.range}`;
 if(next.coneDegrees)gain=`扇面 ${current.coneDegrees}°→${next.coneDegrees}°`;
 if(type==='archer'&&unit.level===1)gain=`间隔 ${current.interval}→${next.interval} 秒`;
 return {title,details,stats:`${damage} · ${gain}`,rangeLabel:next.range>current.range?'蓝圈为升级射程':null};
}
function kingdomHitThreshold({unit,type,current,next},route){
 const target=type==='cannon'?'goblin':type==='ballista'?'brute':null;
 const wave=game.levelConfig.waves[game.wave];
 if(!target||!wave)return null;
 let saved=waveHitThresholds.get(wave);
 if(!saved){saved=new Map();waveHitThresholds.set(wave,saved);}
 const key=`${unit.slot}:${type}:${unit.level}:${route??''}`;
 if(!saved.has(key))saved.set(key,kingdomCoveredHitThreshold(unit.slot,type,target,current,next,route));
 return saved.get(key);
}
function kingdomCoveredHitThreshold(slot,type,target,current,next,repairRoute){
 const [x,y]=game.l.slots[slot],range=Math.max(current.range,next.range);
 const paths=game.l.paths;
 const goal=game.levelConfig.goalContact;
 const covers=path=>{
  if(!path)return false;
  // The castle ends the targetable route at its western contact edge.
  const edge=goal?goal.x-(goal.radius??12):null;
  const end=edge===null?-1:path.findIndex(([px])=>px>=edge);
  if(end>0){
   const [ax,ay]=path[end-1],[bx,by]=path[end];
   path=[...path.slice(0,end),[edge,ay+(by-ay)*(edge-ax)/(bx-ax)]];
  }
  return distanceToPath(x,y,path)<=range;
 };
 const counts=kingdomWaveIntel(game.levelConfig,game.wave);
 const eligible=repairRoute?counts.get(repairRoute)?.has(target)&&kingdomRepairDistance(slot,repairRoute)<current.range
  :[...counts].some(([route,units])=>units.has(target)&&(route!=='main'?covers(paths?.[route]):
  game.routeGate?game.routeGate.routes.every(routeId=>covers(paths[routeId])):covers(game.l.path)));
 if(!eligible)return null;
 const spec=content.enemies[target];
 const enemy={...spec,...game.levelConfig.enemyModifiers?.[spec.sprite],...game.levelConfig.waves[game.wave].enemyModifiers?.[spec.sprite]};
 const hp=enemy.hp*game.levelConfig.hpMultiplier;
 const hits=stats=>Math.ceil(hp/combatDamageAmount(enemy,{...stats,type}));
 const before=hits(current),after=hits(next);
 if(!Number.isFinite(before)||!Number.isFinite(after)||after>=before)return null;
 return type==='cannon'?`轻兵 ${before}→${after} 炮`:`重甲 ${before}→${after} 次首目标命中`;
}
function kingdomAdvancedBuildingInfo(title,building,route){
 const {unit,type,current,next}=building;
 const threshold=kingdomHitThreshold(building,route);
 let gain,metric,lines;
 if(type==='barracks'){
  const life=`士兵最大生命 ${current.hp}→${next.hp}`;
  const respawn=`补员 ${current.respawnTime}→${next.respawnTime??current.respawnTime} 秒`;
  metric=next.respawnTime?{icon:'timer',value:`${current.respawnTime} → ${next.respawnTime} 秒`}
   :{icon:'heart',value:`${current.hp} → ${next.hp}`};
  lines=[life,`士兵伤害 ${current.damage}→${next.damage}`,respawn];
 }else{
  if(type==='archer')metric={icon:'timer',value:`${current.interval} → ${next.interval} 秒/击`};
  if(type==='cannon'){
   metric={icon:'blast',value:`${current.splashRadius} → ${next.splashRadius}`};
   gain=`爆炸半径 ${current.splashRadius}→${next.splashRadius}`;
  }
  if(type==='mage')gain=next.nearbySlow?`最多额外减速 ${next.nearbySlow.targets} 敌`:`减速 ${Math.round((1-current.slowFactor)*100)}%→${Math.round((1-next.slowFactor)*100)}%`;
  if(type==='ballista')gain=next.pierce.targets>current.pierce.targets?`贯穿 ${current.pierce.targets}→${next.pierce.targets} 敌`:`贯穿宽度 ${2*current.pierce.halfWidth}→${2*next.pierce.halfWidth}`;
  if(type==='flame'){
   metric={icon:'fan',value:`${current.coneDegrees}° → ${next.coneDegrees}°`};
   gain=`扇面 ${current.coneDegrees}°→${next.coneDegrees}°`;
  }
  lines=[`${KINGDOM_ATTACK_ATTRIBUTES[current.attribute]} ${current.damage}→${next.damage} · 射程 ${current.range}→${next.range}`,
   `间隔 ${current.interval}→${next.interval} 秒/${current.coneDegrees?'跳':'击'}`];
  if(type==='cannon'||type==='flame')lines.push(gain);
  if(type==='mage')lines.push(`${gain} · 主目标 ${current.slowDuration}→${next.slowDuration}秒`);
  if(type==='ballista')lines.push(`贯穿 ${next.pierce.targets} 敌 · 后续 ${Math.round(next.pierce.secondaryDamage*100)}% · 破甲 ${Math.round(next.armorPierce*100)}%`);
  if(threshold)lines.push('按满血敌人、单塔连续命中计算');
 }
 return {title,stats:threshold??(metric?null:gain),metric:threshold?null:metric,detailLines:detailedBuilding===unit?lines:null};
}
function activeKingdomBuildPreview(){
 if(!buildPreview||buildPreview.slot!==selected||game.done)return null;
 const {type}=buildPreview;
 const spec=type==='barracks'?content.barracks:content.towers[type];
 const repairRoute=type==='barracks'?null:kingdomRepairRouteAt(selected);
 return {type,name:spec.name,cost:spec.cost,current:spec.levels?.[0]??spec,repairRoute};
}
function kingdomRepairRouteAt(slot){
 return repairSlots.includes(slot)?scoutedRoute??game.repairAttempt?.route:null;
}
function kingdomRepairUpgradeRoute({unit,type,current,next}){
 const route=activeKingdomLaneRepairRoute();
 if(!route||type==='barracks'||unit.reinforcementTime>0)return null;
 return (next?.range??current.range)>kingdomRepairDistance(unit.slot,route)?route:null;
}
function kingdomRepairDistance(slot,route){
 const [x,y]=game.l.slots[slot];
 return distanceToPath(x,y,kingdomRepairPath(route));
}
function kingdomBuildPreviewInfo({type,name,cost,current,repairRoute}){
 const title=`${name} · ${cost}金币`;
 if(type==='barracks')return {title,stats:`集结距离 ${current.rallyRange} · 士兵拦截`};
 if(current.attack==='mark')return {title,stats:`标记增伤 ${Math.round((current.markMultiplier-1)*100)}% · 持续 ${current.markDuration}秒`,details:`辅助塔不直接伤害 · 射程 ${current.range}`};
 if(repairRoute){
  const name=kingdomRepairRouteName(repairRoute);
  const covered=kingdomRepairDistance(selected,repairRoute)<current.range;
  const stats=covered?`射程覆盖${name} · 见亮线`:`射程够不到${name} · 可换地基`;
  return {title,stats};
 }
 if(current.pierce)return {title,stats:`穿刺 ${current.damage} · 贯穿 ${current.pierce.targets} 敌 · 部分破甲`};
 if(current.coneDegrees)return {title,stats:`火焰 ${current.damage}/跳 · ${current.interval}秒/跳 · ${current.coneDegrees}°`};
 return {title,stats:`射程 ${current.range} · 亮线为覆盖路段`,details:`${KINGDOM_ATTACK_ATTRIBUTES[current.attribute]} ${current.damage} · ${current.interval}秒/击`};
}
function kingdomWaveIntel(level,index){
 const wave=level.waves[index],saved=waveIntelligence.get(wave);
 if(saved)return saved;
 const schedule=createWaveSchedule(wave,level);
 const counts=new Map();
 for(const {id,route='main'} of schedule.queue){
  if(!counts.has(route))counts.set(route,new Map());
  const units=counts.get(route);
  units.set(id,(units.get(id)??0)+1);
 }
 waveIntelligence.set(wave,counts);
 return counts;
}

function nextKingdomWaveScout(){
 const counts=kingdomWaveIntel(game.levelConfig,game.wave);
 const routes=[];
 for(const [id,path] of Object.entries({...game.l.paths,main:game.l.path})){
  const units=counts.get(id);
  if(units)routes.push({id,path,leaks:waveLeaks[id]??0,units:[...units].map(([unit,count])=>({
   id:unit,name:content.enemies[unit].name,sprite:content.enemies[unit].visualSprite??content.enemies[unit].sprite,count,
   threat:unit==='banner'?'护同伴':unit==='engineer'?'破障':null
  }))});
 }
 const armored=routes.some(route=>route.units.some(unit=>unit.id==='brute'));
 const boss=[...counts].flatMap(([route,units])=>[...units.keys()].filter(id=>content.enemies[id]?.boss).map(id=>({id,route})))[0];
 const bossNotice=boss?{title:`${content.enemies[boss.id].name} · ${KINGDOM_ROUTES[boss.route]?.label??boss.route}`,
  detail:boss.id==='siege_boss'?'督军与工兵将攻击路障':boss.id==='final_boss'?'另一条路也有敌军':''}:null;
 const wave=game.levelConfig.waves[game.wave];
 const spawns=wave?.spawns;
 const crowded=Array.isArray(spawns)&&spawns.length>=10&&Math.max(...spawns.map(item=>item.at))-Math.min(...spawns.map(item=>item.at))<=10;
 const speed=id=>wave?.enemyModifiers?.[id]?.speed??content.enemies[id]?.speed;
 const fastRaider=counts.size===1&&[...counts.values()].some(units=>units.has('raider')&&units.has('goblin'))&&speed('raider')>speed('goblin');
 const pacing=game.i===7&&game.wave===1&&crowded?[`敌军密集出场`,...(fastRaider?['掠夺者较快']:[])].join(' · '):null;
 return {type:'scout',wave:game.wave+1,routes,lastWave:kingdomWaveLeaks(),armor:armored?kingdomArcherResistance():0,bossNotice,pacing};
}

function focusKingdomRoute(id,path,preferredSlot){
 const bridge=game.levelConfig.routeGate?.bridges[id];
 const entry=bridge?{x:bridge[0],y:bridge[1]}:kingdomRouteEntry(path);
 if(!entry)return;
 overlay=null;last=0;selected=null;settingRally=false;buildPreview=null;gatePreview=false;scoutedRoute=id;
 repairSlots=bridge?kingdomFordRepairSlots(id):[];
 refreshKingdomLaneRepair();
 const [site,otherSite]=repairSlots.map(slot=>game.l.slots[slot]);
 camera.fit=false;configureCamera();
 if(preferredSlot!==undefined){
  if(!repairSlots.includes(preferredSlot))repairSlots=[preferredSlot,...repairSlots].slice(0,2);
  centerKingdomCamera(...game.l.slots[preferredSlot]);
  selectKingdomSite(preferredSlot);
  return;
 }else if(site&&!bridge){
  const mixed=otherSite&&game.towers.some(tower=>tower.slot===repairSlots[1])&&!game.towers.some(tower=>tower.slot===repairSlots[0]);
  if(mixed){
   const [x,y]=site,[otherX,otherY]=otherSite,{left=0,right=0}=screen.insets;
   const area=screen.fitArea;
   const span=screen.width-left-right,rows=area?area.bottom-area.top:screen.height;
   if(Math.abs(x-otherX)*camera.scale>span-48||Math.abs(y-otherY)*camera.scale>rows-36){
    camera.fit=true;configureCamera();
   }
   centerKingdomCamera((x+otherX)/2,(y+otherY)/2);
  }else centerKingdomCamera(...site);
 }
 else centerKingdomCamera(site?(entry.x+site[0])/2:entry.x,site?(entry.y+site[1])/2:entry.y);
 const name=kingdomRepairRouteName(id);
 hint=bridge?`${name}漏怪 · 选择桥边空地布防`
  :repairSlots.length?`${name}漏怪 · 查看金边地基`:`${name}入口 · 选择空地布防`;
}

function kingdomRepairRouteName(id){
 return (game.routeGate&&FORD_BRIDGES[id])||(KINGDOM_ROUTES[id]??KINGDOM_ROUTES.main).label;
}

function kingdomRepairPath(id){
 const path=game.l.paths[id],gate=game.levelConfig.routeGate;
 if(gate)return path.slice(gate.forkIndex,gate.mergeIndex+1);
 const other=Object.entries(game.l.paths).find(([route])=>route!==id)?.[1];
 if(!other)return path;
 let common=0;
 // Keep the merge point and omit the shared road from there to the castle.
 while(common<path.length&&common<other.length){
  const [x,y]=path.at(-1-common),[a,b]=other.at(-1-common);
  if(x!==a||y!==b)break;
  common++;
 }
 return path.slice(0,Math.max(2,path.length-common+1));
}

function kingdomFordRepairSlots(id){
 const {bridges}=game.levelConfig.routeGate;
 const [bx,by]=bridges[id];
 const path=kingdomRepairPath(id);
 const occupied=new Set([...game.barracks,...game.towers].map(building=>building.slot));
 const nearby=game.l.slots.map(([x,y],slot)=>({slot,distance:Math.hypot(x-bx,y-by),road:distanceToPath(x,y,path)}))
  .filter(site=>site.distance<=230&&site.road<=content.towers.cannon.levels[0].range)
  .sort((a,b)=>a.distance-b.distance);
 const empty=nearby.filter(site=>!occupied.has(site.slot));
 return (empty.length?empty:nearby).slice(0,2).map(site=>site.slot);
}

function kingdomLaneRepairOptions(id,excludedSlot=null){
 const path=kingdomRepairPath(id);
 const occupied=new Set([...game.barracks,...game.towers].map(building=>building.slot));
 const sites=game.l.slots.map(([x,y],slot)=>({slot,distance:distanceToPath(x,y,path)}))
  .filter(site=>site.slot!==excludedSlot).sort((a,b)=>a.distance-b.distance);
 const empty=sites.filter(site=>!occupied.has(site.slot)).map(site=>({...site,price:kingdomRepairBuildPrice(site.distance)}));
 const upgrades=sites.flatMap(site=>{
  const tower=game.towers.find(tower=>tower.slot===site.slot);
  const levels=tower&&content.towers[tower.type].levels,next=levels?.[tower.level+1];
  if(!next||tower.reinforcementTime>0||next.range<=site.distance)return [];
  return [{...site,price:next.upgradeCost,newCoverage:levels[tower.level].range<=site.distance}];
 });
 return {empty,upgrades};
}

function kingdomLaneRepairSlots(id){
 const {empty,upgrades}=kingdomLaneRepairOptions(id);
 const builds=empty.filter(site=>site.price<=game.coins);
 const improvements=upgrades.filter(site=>site.price<=game.coins).sort((a,b)=>Number(b.newCoverage)-Number(a.newCoverage));
 const options=builds.length&&improvements.length?[builds[0],improvements[0]]:builds.length?builds:improvements;
 return options.slice(0,2).map(site=>site.slot);
}

function activeKingdomLaneRepairRoute(){
 return game?.phase==='build'&&!game.routeGate&&game.levelConfig.tacticalUpgrades&&
  game.l.paths?.[scoutedRoute]&&kingdomRepairLeaks()[scoutedRoute]>0?scoutedRoute:null;
}

function kingdomRepairLeaks(){return game.retryLaneLeaks??waveLeaks;}

function refreshKingdomLaneRepair(){
 const route=activeKingdomLaneRepairRoute();
 if(route)repairSlots=kingdomLaneRepairSlots(route);
}

function giveKingdomRepairSwitchTime(){
 if(!Number.isFinite(game.countdown)||game.countdown>=LANE_REPAIR_SWITCH_SECONDS)return false;
 game.countdown=LANE_REPAIR_SWITCH_SECONDS;
 last=0;
 return true;
}

function kingdomRepairBuildPrice(distance){
 const prices=Object.entries(content.towers).filter(([id,spec])=>kingdomTowerUsable(id)&&spec.levels[0].range>distance).map(([,spec])=>spec)
  .map(spec=>spec.cost);
 return Math.min(...prices);
}

function kingdomRepairChoices(){
 const route=activeKingdomLaneRepairRoute();
 if(!route||repairSlots.length!==2||!repairSlots.includes(selected)||settingRally||game.loot.placing)return null;
 const tower=game.towers.find(tower=>repairSlots.includes(tower.slot));
 const upgradeSlot=tower?.slot,buildSlot=repairSlots.find(slot=>slot!==upgradeSlot);
 if(!tower||game.towers.some(tower=>tower.slot===buildSlot))return null;
 return [{slot:buildSlot,price:kingdomRepairBuildPrice(kingdomRepairDistance(buildSlot,route)),active:selected===buildSlot},
  {slot:upgradeSlot,price:content.towers[tower.type].levels[tower.level+1].upgradeCost,upgrade:true,active:selected===upgradeSlot}];
}

function cheapestKingdomLaneRepair(route,excludedSlot){
 const {empty,upgrades}=kingdomLaneRepairOptions(route,excludedSlot);
 return [...empty,...upgrades].reduce((best,option)=>option.price<(best?.price??Infinity)?option:best,null);
}

function kingdomRepairReserve(route,price, repaired=kingdomRepairedRoutes()){
 if(!route||!Number.isFinite(price)||price>game.coins)return null;
 const leaks=kingdomRepairLeaks();
 const other=Object.keys(game.l.paths).find(id=>id!==route&&leaks[id]>0&&!repaired.has(id));
 if(!other)return null;
 const option=cheapestKingdomLaneRepair(other,selected);
 if(!option)return null;
 const gap=Math.max(0,option.price-(game.coins-price));
 return {label:`${kingdomRepairRouteName(other)}${gap?`差 ${gap}`:'可补'}`,gap};
}

function recordKingdomLaneRepair(tower){
 const route=activeKingdomLaneRepairRoute();
 if(!tower||!route)return;
 const {range}=content.towers[tower.type].levels[tower.level];
 if(range<=kingdomRepairDistance(tower.slot,route))return;
 const firstRepair=!kingdomRepairedRoutes().has(route);
 game.laneRepairs??=new Map();
 const routes=game.laneRepairs.get(tower)??new Set();
 routes.add(route);
 game.laneRepairs.delete(tower);
 game.laneRepairs.set(tower,routes);
 return firstRepair;
}

function kingdomRepairedRoutes(){
 const routes=new Set();
 for(const towerRoutes of game?.laneRepairs?.values()??[])for(const route of towerRoutes)routes.add(route);
 return routes;
}

function kingdomLaneFollowUp(repaired=kingdomRepairedRoutes()){
 if(!repaired.size)return null;
 const leaks=kingdomRepairLeaks();
 const route=Object.keys(game.l.paths).find(id=>leaks[id]>0&&!repaired.has(id));
 if(!route||scoutedRoute===route&&selected!==null)return null;
 const tower=[...game.laneRepairs.keys()].at(-1);
 const option=cheapestKingdomLaneRepair(route,tower.slot);
 return option?{...option,route,tower}:null;
}

function kingdomLaneRepairComparisons(){
 return game.laneRepairBaselines?.map(baseline=>({...baseline,after:waveLeaks[baseline.route]??0}));
}

function kingdomAffordableTowerRange(){
 let range=0;
 for(const tower of Object.values(content.towers)){
  if(tower.cost<=game.coins&&kingdomTowerUsable(Object.keys(content.towers).find(id=>content.towers[id]===tower)))range=Math.max(range,tower.levels[0].range);
 }
 return range;
}

function fordDecisionOverlay(){
 const snapshot=fordDecision.snapshot;
 const waiting=game.fordTimingLesson==='approach'&&fordDecisionTeachingStatus(game)==='waiting';
 return {type:'ford-decision',snapshot,mode:snapshot.preparing?'build':waiting?'waiting':game.fordTimingLesson==='choose'?'lesson':'battle',frontDefeated:!!game.fordFrontDefeated};
}
function kingdomActiveOverlay(){return progressWriteError??overlay??(fordDecision?fordDecisionOverlay():null)??(game?.paused&&!game.done?{type:'pause'}:null);}
// Keep result input blocked while allowing the last boss's death pose to play.
function kingdomBossDeathBeforeResult(){
 return !progressWriteError&&game?.done&&overlay?.type==='win'&&
  game.deaths.some(death=>['siegeunique','royalunique'].includes(death.visualSprite)&&death.time<.7);
}
function dismissFordDecision(){
 closeFordDecision(fordDecision);fordDecision=null;last=0;
 if(game.fordTimingLesson==='choose')game.fordTimingLesson='observing';
 if(game.phase==='build'&&game.repairAttempt)hint=fordRepairHint();
 invalidateKingdomView();
}

function kingdomLocalDay(){
 const date=new Date();
 return [date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
}

function canWatchTrialOrderAd(){
 if(content.adsEnabled!==true||!window.kingdomWatchRewardedVideo)return false;
 const today=kingdomLocalDay();
 try{return trialOrderAdDay!==today&&localStorage.getItem(TRIAL_ORDER_AD_KEY)!==today;}
 catch{return false;}
}

function fordRepairAdvice(report,totalLeaks){
 const leak=report.peakLeak;
 if(!leak)return null;
 const {route,count,raids}=leak,other=oppositeFordBridge(route);
 const canSplit=count>raids&&route===report.finalWave?.raidRoute&&!report.leaks[other];
 const repeatedRoute=!raids&&report.turns.some(turn=>turn.to===route)?route:undefined;
 return {route,totalLeaks,tactic:canSplit?'split':raids?'raid':'main',redirectTo:canSplit?other:repeatedRoute};
}

function markFordRepair(repair){
 const {route,tactic}=repair;
 const redirectTo=repair.redirectTo??(tactic==='split'?oppositeFordBridge(route):null);
 game.repairAttempt={...repair,redirectTo};
 repairSlots=kingdomFordRepairSlots(route);
 hint=fordRepairHint();
}

function fordRepairHint(){
 const {route,tactic}=game.repairAttempt;
 const bridge=FORD_BRIDGES[route],other=FORD_BRIDGES[oppositeFordBridge(route)];
 const reason=tactic==='split'?`可拨闸引主力去${other}`:tactic==='raid'?`侧袭固定走${bridge}`:tactic==='main'?`主力漏过${bridge}`:`${bridge}漏怪`;
 return `${reason} · ${repairSlots.length?'金边可补防':'调整防线'}`;
}

function prepareFordReplay(bridge,version,{intro=false,offer=true,repair}={}){
 reset(FORD_TRIAL,bridge,version,game.campaignReturn,intro);
 if(repair)markFordRepair(repair);
 if(offer&&canWatchTrialOrderAd())overlay={type:'ford-replay',bridge,video:'ready'};
}

function resetFordPreparation(){
 const {trialBridge,trialVersion,repairAttempt,speed,loot}=game;
 discardFordDraft();
 prepareFordReplay(trialBridge,trialVersion,{offer:false,repair:repairAttempt});
 game.speed=speed;
 if(loot.held==='order'||loot.orderTime>0){
  game.loot.held=loot.held;
  game.loot.orderTime=loot.orderTime;
  saveFordDraft();
 }
 if(!repairAttempt)hint='已恢复预置防线 · 准备好再开打';
}

async function watchTrialOrderAd(prep){
 if(prep.video!=='ready'||!canWatchTrialOrderAd())return;
 prep.video='loading';
 let result='unavailable';
 try{result=await window.kingdomWatchRewardedVideo();}catch{}
 if(overlay!==prep)return;
 if(result==='completed'){
  trialOrderAdDay=kingdomLocalDay();
  try{localStorage.setItem(TRIAL_ORDER_AD_KEY,trialOrderAdDay);}catch{}
  game.loot.held='order';
  saveFordDraft();
  prep.video='rewarded';
 }else prep.video=result==='skipped'?'skipped':'unavailable';
 invalidateKingdomView();
}

function kingdomLootView(){
 if(!game?.loot||game.done)return null;
 const {held,loading,placing,orderTime,reinforcement}=game.loot;
 const time=held==='ballista'?reinforcement?.reinforcementTime:orderTime;
 if(held){
  const detail=loading?'准备援军…':placing?'选地基 · 取消':time>0?`当前剩 ${Math.ceil(time)} 秒`
   :held==='order'?'点按加速':kingdomHasFreeSlot()?'点按部署':'需要空地基';
  return {...KINGDOM_LOOT[held],detail,ready:!loading&&!time};
 }
 if(orderTime>0)return {...KINGDOM_LOOT.order,detail:`攻速 · ${Math.ceil(orderTime)} 秒`};
 if(reinforcement)return {...KINGDOM_LOOT.ballista,detail:`援军 · ${Math.ceil(reinforcement.reinforcementTime)} 秒`};
 return null;
}

function kingdomRoadMarks(paths,offset,scale,spacing=52){
 const marks=[];
 for(const path of paths)for(let d=spacing+13;d<1500;d+=spacing){
  const point=positionAlongPath(path,d);
  if(!point)break;
  marks.push({x:offset.x+point.x*scale,y:offset.y+point.y*scale});
 }
 return marks;
}

function kingdomSelectionAnchor(offset=cameraOffset()){
 const site=selected!==null&&game?.l.slots[selected];
 if(!site)return null;
 const [x,y]=site,anchor={x:offset.x+x*camera.scale,y:offset.y+y*camera.scale};
 return anchor.x>=0&&anchor.x<=screen.width&&anchor.y>=0&&anchor.y<=screen.height?anchor:null;
}

function kingdomRepairCountdownHeld(anchor){
 if(!Number.isFinite(game?.countdown)||settingRally||game.loot.placing||!activeKingdomLaneRepairRoute())return false;
 if(!(anchor??kingdomSelectionAnchor()))return false;
 if(repairSlots.includes(selected))return true;
 const building=selectedKingdomBuilding();
 return !!(building&&kingdomRepairUpgradeRoute(building));
}
function kingdomSpearCountdownHeld(anchor){
 if(!Number.isFinite(game?.countdown)||game.phase!=='build'||game.treasure!=='spear'||game.spearTower||settingRally||game.loot.placing||!(anchor??kingdomSelectionAnchor()))return false;
 const building=selectedKingdomBuilding();
 if(!building)return selected!==null&&game.towers.length+game.barracks.length<game.l.slots.length;
 return !!(building&&building.type!=='barracks'&&building.current.attack!=='mark'&&!building.unit.reinforcementTime);
}

function hudView(drawMap=false){
 const offset=cameraOffset(),anchor=kingdomSelectionAnchor(offset),visible=!!anchor;
 const building=visible?selectedKingdomBuilding():null;
 const preview=visible&&!building?activeKingdomBuildPreview():null;
 const info=building?kingdomBuildingInfo(building):preview?kingdomBuildPreviewInfo(preview):null;
 const repairRoute=visible&&!building?kingdomRepairRouteAt(selected):null;
 const landscape=kingdomLandscape(screen.width,screen.height);
 const repaired=kingdomRepairedRoutes();
 const showRepairStatus=repaired.size>1&&game.laneRepairs.has(building?.unit);
 const followUp=game?.phase==='build'&&!game.done&&!settingRally&&!game.loot.placing?kingdomLaneFollowUp(repaired):null;
 const view={state:game,gameTitle:content?.title,items:visible&&!(landscape&&settingRally)?hudItems(building,repairRoute):[],anchor:visible?anchor:null,levelIndex:game?.i??0,levelCount:content?.levels.length??0,settingRally,muted,fit:camera.fit,hint:kingdomVisibleHint(),buildingInfo:info,previewId:preview?`build:${preview.type}`:null,overlay:kingdomBossDeathBeforeResult()?null:kingdomActiveOverlay(),pressed:pointer.dragged?null:pointer.control,insets:screen.insets,navigation:!!game,quietPanels:landscape||!!game?.levelConfig.battleArt};
 view.modeMenu=typeof window.kingdomModeMenu==='function';
 if(game){
  const notices=game.laneBreachNotices;
  view.breachReturn=game.phase==='wave'&&!game.done&&!!game.laneBreachReturnView;
  if(game.phase==='wave'&&notices)view.laneBreaches=Object.keys(game.l.paths).filter(route=>notices.has(route))
   .map(route=>({route,count:notices.get(route).count}));
  view.autoStart=!isFordChallenge(game.trialVersion)&&kingdomAutoStart();
  view.repairCountdownHeld=visible&&(kingdomRepairCountdownHeld(anchor)||kingdomSpearCountdownHeld(anchor));
  view.powerSaving=kingdomPowerSaving();
  view.campaignPreparation=campaignPreparationStep();
  view.fordPreparationLesson=fordPreparationLesson();
  if(view.fordPreparationLesson&&!visible)view.hint='';
  view.scoutLesson=game.i===1&&!game.scoutRead&&game.phase==='build';
  if(repairRoute){
   const name=kingdomRepairRouteName(repairRoute);
   view.buildTip=`长按塔卡看${name}覆盖`;
   if(view.items.some(item=>item.coversRepair)){
    const units=kingdomWaveIntel(game.levelConfig,game.wave).get(repairRoute);
    const total=units?[...units.values()].reduce((sum,count)=>sum+count,0):0;
    const heavy=units?.get('brute')??0;
    view.buildTitle=`${name} ${total} 敌${heavy?` · 重甲 ${heavy}`:''}`;
    view.buildTip='可覆盖 · 长按预览';
   }
  }else if(game.i===2&&!game.coveragePreviewed&&view.items.some(item=>item.id==='build:ballista')){
   view.buildTip='长按比较弯道群伤与直道贯穿';
  }
  view.loot=kingdomLootView();
  view.lastWaveReward=lastWaveReward;
  const wave=game.levelConfig.waves[game.wave];
  if(wave&&game.phase==='build')view.nextWaveReward={base:wave.reward??game.levelConfig.waveReward,bonus:game.levelConfig.cleanWaveBonus??0};
 }
 if(content?.fordTrial)view.trial={active:game?.i===FORD_TRIAL,name:content.fordTrial.name,waves:content.fordTrial.waves.length};
 view.canContinueCampaign=game?.campaignReturn!=null;
 if(view.canContinueCampaign)view.campaignReturnName=content.levels[game.campaignReturn]?.name;
 view.gate=kingdomGateView();
 if(view.gate){
  if(view.gate.choosing){view.hint='';view.loot=null;}
  else if((view.gate.intro||view.gate.preview&&!view.gate.preparing)&&!visible)view.hint='';
  const {x,y}=game.levelConfig.routeGate;
  view.gate.anchor={x:offset.x+x*camera.scale,y:offset.y+(y-49)*camera.scale};
  if(view.gate.training&&view.gate.preview)view.gateEnemies=game.enemies.filter(enemy=>!enemy.remove).map(enemy=>{
   const path=enemy.route===undefined?game.l.path:game.l.paths[enemy.route];
   const point=positionAlongPath(path,enemy.d);
   if(!point)return null;
   // Include attack-frame overhang and the ground marker around the sprite.
   const size=kingdomEnemySize(enemy.a.sprite,kingdomSoldierSize())*camera.scale*1.35;
   return {x:offset.x+point.x*camera.scale-size*.65,y:offset.y+point.y*camera.scale-size,w:size*1.3,h:size+18};
  }).filter(Boolean);
 }
 if(view.items.length&&landscape){
  view.repairChoices=showRepairStatus||followUp&&building?.unit===followUp.tower?null:kingdomRepairChoices();
  if(preview&&preview.cost<=game.coins&&view.repairChoices){
   view.repairChoices[0].previewPrice=preview.cost;
  }
  view.roadMarks=kingdomRoadMarks(game.l.paths?Object.values(game.l.paths):[game.l.path],offset,camera.scale);
  const repairRoute=building?kingdomRepairUpgradeRoute(building):kingdomRepairRouteAt(selected);
  if(repairRoute){
   const lane=activeKingdomLaneRepairRoute();
   if(lane){
    const buildPrice=preview&&preview.current.range>kingdomRepairDistance(selected,lane)?preview.cost:null;
    view.repairReserve=kingdomRepairReserve(lane,building?.next?.upgradeCost??buildPrice,repaired);
   }
   const range=building?.next?.range??building?.current?.range
    ??(game.routeGate?content.towers.cannon.levels[0].range:kingdomAffordableTowerRange());
   const radius=range*camera.scale;
   view.repairRoadMarks=kingdomRoadMarks([kingdomRepairPath(repairRoute)],offset,camera.scale,12)
    .filter(point=>Math.hypot(point.x-anchor.x,point.y-anchor.y)<=radius);
  }
 }
 if(game?.l.paths&&game.phase==='build'&&!game.done&&(!visible||followUp||showRepairStatus)&&!settingRally&&!view.fordPreparationLesson){
  const report=game.routeGate&&lastWaveReward;
  view.fordReport=Boolean(report);
  const laneRepair=activeKingdomLaneRepairRoute();
  const leaks=kingdomRepairLeaks();
  const comparisons=game.laneRepairResults??[];
  view.repairRoutes=Object.keys(game.l.paths).filter(id=>visible?id===followUp?.route||showRepairStatus&&repaired.has(id):report||leaks[id]>0||comparisons.some(result=>result.route===id))
   .map(id=>({id,count:leaks[id]??0,retry:!!game.retryLaneLeaks,active:id===scoutedRoute,marked:id===scoutedRoute&&repairSlots.length>0,
    noRepair:id===laneRepair&&!repairSlots.length,comparison:comparisons.find(result=>result.route===id),
    repaired:repaired.has(id),followUp:id===followUp?.route?followUp.price:null}));
 }
 if(game&&drawMap&&kingdomMapVisible(screen.width,screen.height,view)){
  view.navigation={
   paths:game.l.paths?Object.values(game.l.paths):[game.l.path],
   routeIds:game.l.paths?Object.keys(game.l.paths):['main'],
   breachedLanes:view.laneBreaches?.map(({route})=>({route,path:kingdomRepairPath(route)})),
   castle:game.levelConfig.goalContact??{x:930,y:game.l.path.at(-1)[1]},
   castleHit:game.homeHurt>0,
   camera:{left:-offset.x/camera.scale,top:-offset.y/camera.scale,right:(screen.width-offset.x)/camera.scale,bottom:(screen.height-offset.y)/camera.scale},
   enemies:game.enemies.filter(enemy=>!enemy.remove).map(enemy=>positionAlongPath(enemy.route===undefined?game.l.path:game.l.paths[enemy.route],enemy.d)).filter(Boolean)
  };
 }
 return view;
}
function layout(){return kingdomHudLayout(screen.width,screen.height,hudView());}
function configureCamera(){
 if(!screen.width||!screen.height)return;
 const {width,height,insets}=screen,landscape=kingdomLandscape(width,height);
 const safeWidth=width-(insets.left??0)-(insets.right??0);
 const availableRows=landscape?screen.fitArea.bottom-screen.fitArea.top:height;
 const fit=landscape?Math.min((safeWidth-18)/1000,availableRows/(camera.bottom-camera.top)):Math.min(width/1000,height/550);
 // Very short screens can pan vertically instead of shrinking the playable map to a strip.
 const tactical=landscape?Math.max(fit,safeWidth/980,Math.min(safeWidth/850,availableRows/300)):Math.max(width/660,height/1200);
 camera.scale=camera.fit?fit:tactical;
 clampCamera();
}
function clampCamera(){
 const scale=camera.scale;
 if(screen.fitArea){
  if(camera.fit){camera.x=0;camera.y=0;return;}
  const {left=0,right=0}=screen.insets,visibleWidth=screen.width-left-right;
  const {top,bottom}=screen.fitArea;
  const minX=-left/scale,maxX=1000-(screen.width-right)/scale;
  const minY=camera.top-top/scale,maxY=camera.bottom-bottom/scale;
  camera.x=visibleWidth>=1000*scale?(minX+maxX)/2:Math.max(minX,Math.min(maxX,camera.x));
  camera.y=minY>maxY?(minY+maxY)/2:Math.max(minY,Math.min(maxY,camera.y));
  return;
 }
 camera.x=Math.max(0,Math.min(camera.x,Math.max(0,1000-screen.width/scale)));
 camera.y=Math.max(0,Math.min(camera.y,Math.max(0,550-screen.height/scale)));
}
function centerKingdomCamera(x,y){
 const {left=0,right=0}=screen.insets,area=screen.fitArea;
 camera.x=x-(screen.width+left-right)/(2*camera.scale);
 camera.y=y-(area?area.top+area.bottom:screen.height)/(2*camera.scale);
 clampCamera();
}
function cameraOffset(){
 const insets=screen.insets;
 if(screen.fitArea){
  if(!camera.fit)return {x:-camera.x*camera.scale,y:-camera.y*camera.scale};
  const {top,bottom}=screen.fitArea;
  return {x:(screen.width+(insets.left??0)-(insets.right??0)-1000*camera.scale)/2,y:(top+bottom-(camera.top+camera.bottom)*camera.scale)/2};
 }
 const spareWidth=Math.max(0,screen.width-1000*camera.scale);
 const spareHeight=Math.max(0,screen.height-550*camera.scale);
 const lift=screen.width<screen.height&&screen.height>=540?Math.min(24,spareHeight/2):0;
 const offsetX=camera.fit?((insets.left??0)-(insets.right??0))/2:0;
 return {x:spareWidth/2+offsetX-camera.x*camera.scale,y:spareHeight/2-lift-camera.y*camera.scale};
}
function resize(refreshInsets=false){
 const rect=canvas.getBoundingClientRect(),rotated=portraitViewport?.matches??false;
 const width=rotated?rect.height:rect.width,height=rotated?rect.width:rect.height;
 if(width<=0||height<=0)return;
 const dpr=Math.max(1,Math.min(window.devicePixelRatio||1,2,Math.sqrt(3200000/(width*height))));
 const resized=screen.width!==width||screen.height!==height||screen.dpr!==dpr||screen.rotated!==rotated;
 if(!resized&&!refreshInsets)return;
 clearKingdomPointer();
 Object.assign(screen,{width,height,dpr,rotated,insets:window.kingdomInsets?.()??{}});
 const chrome=kingdomHudLayout(width,height,{insets:screen.insets});
 const pause=chrome.buttons[0];
 const opening=chrome.buttons.find(button=>button.id==='start');
 screen.fitArea=kingdomLandscape(width,height)?{top:Math.max(chrome.status.y+chrome.status.h+12,pause.y+pause.h+3),bottom:opening.y-7}:null;
 if(resized){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
 configureCamera();
 viewDirty=true;
}
function draw(elapsed=0){
 if(!screen.width||!screen.height)return;
 ctx.setTransform(screen.dpr,0,0,screen.dpr,0,0);
 const view=hudView(true),box=kingdomHudLayout(screen.width,screen.height,view);
 const showLoot=game&&lootAnimations.length&&(!view.overlay||view.overlay.type==='win'||view.overlay.type==='lose');
 const offset=game?cameraOffset():null;
 const lootProtected=showLoot?game.deaths.filter(death=>['siegeunique','royalunique'].includes(death.visualSprite)).map(death=>{
  const size=kingdomEnemySize(death.kind,kingdomSoldierSize())*kingdomEnemyVisualScale(death)*camera.scale;
  return {x:offset.x+death.x*camera.scale-size/2,y:offset.y+(death.y+3)*camera.scale-size*176/192,w:size,h:size};
 }):[];
 const lootPlacements=showLoot?kingdomLootMotionPlacements(screen.width,screen.height,box,lootAnimations,offset,camera.scale,lootProtected):null;
 if(game){
  const bounds={left:-offset.x/camera.scale,top:-offset.y/camera.scale,right:(screen.width-offset.x)/camera.scale,bottom:(screen.height-offset.y)/camera.scale};
  paintKingdomTerrain(offset,bounds);
  ctx.save();ctx.translate(offset.x,offset.y);ctx.scale(camera.scale,camera.scale);
  drawBattlefield(bounds,elapsed,box,view.gate,true,lootPlacements);ctx.restore();
 }else{
  ctx.fillStyle='#3b5934';ctx.fillRect(0,0,screen.width,screen.height);
 }
 drawKingdomHud(ctx,screen.width,screen.height,{...view,layout:box},images);
 if(showLoot)drawKingdomLootMotion(ctx,screen.width,screen.height,box,lootAnimations,offset,camera.scale,lootPlacements,lootProtected);
}
function resumeKingdomCampaign(){
 openKingdomLevel(game.campaignReturn,{back:overlay,tutorial:game.campaignReturn===0||!!game.trialIntro});
}
function performHud(id){
 if(hint===hintToastText&&hintToastRemaining<=0&&!kingdomHintIsGuidance()){hint='';hintToastText='';}
 if(progressWriteError){if(id==='load-retry')progressWriteError.retry();return;}
 if(overlay?.type==='loading')return;
 invalidateKingdomView();
 if(overlay?.type==='error'){
  if(id==='load-retry')overlay.retry();
  if(id==='load-recover'&&overlay.recover)overlay.recover();
  if(id==='load-cancel'&&game){
   levelLoadGeneration++;incomingLevelAssets=null;releaseKingdomImages();
   overlay=overlay.back??null;last=0;
  }
  return;
 }
 if(!game)return;
 if(fordDecision){
  if(document.hidden)return;
  const page=fordDecisionOverlay();
  if(id==='ford-decision-back'){dismissFordDecision();return;}
  if(id==='ford-decision-keep'&&page.mode==='lesson'){
   if(!validFordDecision(fordDecision,game)){dismissFordDecision();hint='战况已变化，请重新查看';return;}
   game.routeGate.used=true;finishFordTimingLesson('keep');dismissFordDecision();return;
  }
  if(id==='ford-decision-confirm'&&(page.mode==='battle'||page.mode==='lesson')){
   if(!validFordDecision(fordDecision,game)){dismissFordDecision();hint='战况已变化，请重新查看';return;}
   const view=fordDecision.snapshot,turn=game.trialReport?fordTurnSnapshot(view):null;
   if(!commitFordDecision(fordDecision,game,{waitingForHeavy:game.fordTimingLesson==='approach'&&fordDecisionTeachingStatus(game)==='waiting'})){
    dismissFordDecision();hint='战况已变化，请重新查看';return;
   }
   if(page.mode==='lesson'||game.fordTimingLesson==='observing')finishFordTimingLesson(null);
   gateAnimation=.42;gatePulse=FORD_PULSE_DURATION;gateResult={route:view.next,count:view.movable};
   if(fordIntroActive()){
    const [x,y]=game.levelConfig.routeGate.bridges[view.next];
    addKingdomBattleMark({x,y},`${view.movable} 敌改道`,KINGDOM_ROUTES[view.next].color,1.8,{bridge:view.next});
   }else if(battleFeedback){
    const bridges=game.levelConfig.routeGate.bridges;
    const [fromX,fromY]=bridges[view.route],[toX,toY]=bridges[view.next];
    addKingdomBattleMark({x:fromX,y:fromY},`${FORD_BRIDGES[view.route]}留队 ${view.locked[view.route]}`,FORD_LOCK_COLOR,1.8,{bridge:view.route});
    addKingdomBattleMark({x:toX,y:toY},`${FORD_BRIDGES[view.next]}改道 ${view.movable}`,KINGDOM_ROUTES[view.next].color,1.8,{bridge:view.next});
   }
   if(turn){game.trialReport.redirected+=turn.count;game.trialReport.turns.push(turn);}
   dismissFordDecision();sound('build');return;
  }
  return;
 }
 if(id==='battle-details'&&overlay?.battleFacts){overlay.nextIn=null;overlay.battleDetails=true;overlay.battleDetailsPage=0;return;}
 if(id==='battle-details-page'&&overlay?.battleDetails&&overlay.battleFacts.length+(game.spearStats?1:0)>6){overlay.battleDetailsPage=overlay.battleDetailsPage?0:1;return;}
 if(id==='battle-details-back'&&overlay?.battleFacts){overlay.battleDetails=false;return;}
 if(id==='early-support-details'&&(overlay?.earlyBattleFacts||game.supportLastEnd||game.supportBlocks)&&['win','lose'].includes(overlay?.type)){overlay.nextIn=null;overlay.supportDetails=true;return;}
 if(id==='support-details'&&overlay?.battleDetails&&game.supportLastEnd){overlay.supportDetails=true;return;}
 if(id==='support-details-back'&&overlay?.supportDetails){overlay.supportDetails=false;return;}
 if(overlay?.type==='treasure'){
  const index=Number(id.slice('treasure:'.length));
  if(!id.startsWith('treasure:')||!Number.isInteger(index)||!overlay.options[index]||document.hidden)return;
  const item=overlay.options[index],{countdown,scout,blueprint}=overlay;game.treasure=item.id;
  if(game.treasureChoice)game.treasureChoice.selected=item.id;
  if(item.id==='coins')game.coins+=40;
  if(item.id==='kit'&&game.barricade){game.barricade.repairCost=Math.max(0,game.barricade.repairCost-10);game.barricade.treasureGuard=true;}
  if(item.id==='banner')game.markPiercingBonus=.25;
  game.countdown=blueprint?null:scout&&Number.isFinite(countdown)?Math.max(countdown,8):countdown;
  if(blueprint)revealKingdomBlueprint(blueprint);else overlay=scout??null;
  last=0;hint=item.id==='spear'?(kingdomSpearTargetAvailable()?'选择攻击塔装备黄金枪':'先建攻击塔，再装备黄金枪'):`获得${item.label}`;return;
 }
 if(id==='trial-report-details'||id==='trial-report-back'){
  if(game.done&&overlay?.trial&&overlay.report){
   overlay.reportOpen=id==='trial-report-details';
   overlay.armorCelebration=null;
  }
  return;
 }
 if(overlay?.type==='ford-replay'){
  if(id==='replay-ad')watchTrialOrderAd(overlay);
  if(id==='replay-start'&&overlay.video!=='loading'){overlay=null;last=0;}
  return;
 }
 if(id==='trial-invite'&&overlay?.type==='win'&&overlay.trialInvite){
  openKingdomLevel(FORD_TRIAL,{back:overlay,campaignReturn:game.i+1});return;
 }
 if(id==='continue-campaign'&&game.campaignReturn!=null){
  if(game.done||overlay?.type==='ford-opening')resumeKingdomCampaign();
  else{
   const destination=content.levels[game.campaignReturn].name;
   const message=isFordPreparation(game)?'本次布防将清除':`继续战役 · ${destination}`;
   overlay={type:'confirm',title:'结束试守？',message,action:{type:'campaign-return'}};
   last=0;
  }
  return;
 }
 if(overlay?.type==='ford-opening'&&(id==='ford-north'||id==='ford-south')){
  prepareFordReplay(id.slice(5),overlay.version,{offer:overlay.replay===true});return;
 }
 if(id==='ford-swap'&&overlay?.otherBridge){
  prepareFordReplay(overlay.otherBridge,game.trialVersion);return;
 }
 if(id==='ford-variant'&&overlay?.nextTrialVersion){
  if(overlay.nextTrialVersion==='flank')prepareFordReplay(game.trialBridge,'flank');
  else{
   reset(FORD_TRIAL,undefined,'base',game.campaignReturn);
   overlay.replay=true;
  }
  return;
 }
 if(id==='ford-armor'&&overlay?.armorRaid){
  const {bridge,repair}=overlay.armorRaid;
  if(overlay.type==='welcome'){
   const draft=overlay.draft?.version==='armor'?overlay.draft:null;
   openKingdomLevel(FORD_TRIAL,{trialBridge:bridge,trialVersion:'armor',repair,draft,campaignReturn:game.i,back:overlay});
  }else if(overlay.trial&&game.done)prepareFordReplay(bridge,'armor',{offer:false});
  return;
 }
 if(id==='levels'){
  const {unlocked,cleared,bestLives}=kingdomProgress();
  const levels=content.levels.map((level,index)=>({name:level.name,waves:level.waves.length,locked:index>unlocked,cleared:cleared.includes(index),
   rating:bestLives[index]?kingdomDefenseRating(bestLives[index],level.initialLives):null}));
  overlay={type:'levels',levels,page:Math.floor((Number.isInteger(game.i)?game.i:unlocked)/5),back:overlay};
  return;
 }
 if(overlay?.type==='levels'){
  if(id==='levels-back'){overlay=overlay.back;last=0;return;}
  if(id==='levels-prev'||id==='levels-next'){
   overlay.page=Math.max(0,Math.min(Math.ceil(overlay.levels.length/5)-1,overlay.page+(id==='levels-next'?1:-1)));
   return;
  }
  const index=id==='levels-trial'&&content.fordTrial?FORD_TRIAL:overlay.levels.findIndex((_,index)=>id===`campaign:${index}`);
  if(index!==FORD_TRIAL&&(index<0||overlay.levels[index].locked))return;
  if(index===game.i&&!game.done){overlay=overlay.back;last=0;return;}
  if(!game.done&&(game.wave>0||game.towers.length||game.barracks.length)){
   overlay={type:'confirm',title:'切换关卡？',message:'当前战斗和布防将重新开始',action:{type:'level',index}};
  }else openKingdomLevel(index);
  return;
 }
 if(id==='scout'&&game.phase==='build'&&!game.done){game.scoutRead=true;overlay=nextKingdomWaveScout();return;}
 if(overlay?.type==='scout'){
  if(id==='scout-back'){overlay=null;last=0;return;}
  const route=overlay.routes.find(item=>id===`scout-route:${item.id}`);
  if(route)focusKingdomRoute(route.id,route.path);
  return;
 }
 if(id==='breach-return'){
  if(game.phase==='wave'&&!kingdomActiveOverlay()&&game.laneBreachReturnView){
   Object.assign(camera,game.laneBreachReturnView);
   configureCamera();
   delete game.laneBreachReturnView;
  }
  return;
 }
 if(id.startsWith('breach-focus:')){
  const route=id.slice('breach-focus:'.length);
  if(game.phase==='wave'&&!kingdomActiveOverlay()&&game.laneBreachNotices?.has(route)){
   const path=kingdomRepairPath(route),{total}=defensePathGeometry(path);
   const point=positionAlongPath(path,Math.max(0,total-140));
   game.laneBreachReturnView??={x:camera.x,y:camera.y,fit:camera.fit};
   camera.fit=false;configureCamera();centerKingdomCamera(point.x,point.y);
  }
  return;
 }
 if(id.startsWith('repair-route:')){
  const route=id.slice('repair-route:'.length),path=game.l.paths?.[route];
  if(game.phase==='build'&&kingdomRepairLeaks()[route]>0&&path){
   const followUp=kingdomLaneFollowUp();
   const slot=followUp?.route===route&&followUp.price<=game.coins?followUp.slot:undefined;
   focusKingdomRoute(route,path,slot);
   if(slot===undefined&&!game.laneRepairFocusGrace&&activeKingdomLaneRepairRoute()&&repairSlots.length&&giveKingdomRepairSwitchTime()){
    game.laneRepairFocusGrace=true;
   }
  }
  return;
 }
 if(id.startsWith('repair-site:')){
  const choice=kingdomRepairChoices()?.find(({slot})=>id===`repair-site:${slot}`);
  if(choice&&choice.slot!==selected){
   const [x,y]=game.l.slots[choice.slot],offset=cameraOffset();
   const screenX=x*camera.scale+offset.x,screenY=y*camera.scale+offset.y;
   if(screenX<24||screenX>screen.width-24||screenY<44||screenY>screen.height-44)centerKingdomCamera(x,y);
   selectKingdomSite(choice.slot);
  }
  return;
 }
 if(id==='welcome-campaign'&&overlay?.type==='welcome'){
  overlay=overlay.resumeCampaign?kingdomLevelLesson(game.levelConfig):{type:'tutorial',step:0};last=0;return;
 }
 if((id==='welcome-challenge'||id==='welcome-challenge-swap')&&overlay?.type==='welcome'&&overlay.challengeBridge){
  const swapping=id==='welcome-challenge-swap';
  const bridge=swapping?oppositeFordBridge(overlay.challengeBridge):overlay.challengeBridge;
  const draft=!swapping&&overlay.draft?.version==='flank'?overlay.draft:null;
  openKingdomLevel(FORD_TRIAL,{trialBridge:bridge,trialVersion:'flank',repair:swapping?null:overlay.challengeRepair,draft,campaignReturn:game.i,back:overlay});return;
 }
 if(id==='tutorial-trial'&&overlay?.type==='welcome'&&content.fordTrial){
  openKingdomLevel(FORD_TRIAL,{trialIntro:true,campaignReturn:game.i,back:overlay});return;
 }
 if(id==='tutorial-skip'){finishTutorial();return;}
 if(id==='lesson-close'&&overlay?.type==='lesson'){
  if(overlay.supportGuide){game.supportGuideSeen=true;game.paused=!!overlay.keepPaused;try{localStorage.setItem(SUPPORT_GUIDE_KEY,'done');}catch{}}
  overlay=null;last=0;invalidateKingdomView();return;
 }
 if(id==='tutorial-next'&&overlay?.type==='tutorial'){if(overlay.step<3)overlay.step++;else finishTutorial();return;}
 if(id==='confirm-cancel'&&overlay?.type==='confirm'){overlay=null;last=0;return;}
 if(id==='confirm-accept'&&overlay?.type==='confirm'){
  const action=overlay.action;
  if(action.type==='campaign-return'){discardFordDraft();resumeKingdomCampaign();return;}
  if(action.type==='ford-reset'&&isFordPreparation(game)){resetFordPreparation();return;}
  overlay=null;last=0;
  if(action.type==='level'){openKingdomLevel(action.index);return;}
  if(action.type==='barricade-repair'){
   const result=repairDefenseBarricade(game);
   if(result.ok&&game.treasure==='kit'){
    const regularCost=game.levelConfig.barricade?.repairCost;
    if(Number.isFinite(regularCost))game.treasureRepairSavings=(game.treasureRepairSavings??0)+Math.max(0,regularCost-result.cost);
   }
   hint=result.ok?'路障已修复':result.reason==='insufficient-coins'?'金币不足':result.reason==='full'?'路障耐久已满':'暂时无法修复';
   return;
  }
  if(action.type==='equip-spear'){
   const tower=game.towers.find(t=>t.slot===action.slot);
   if(game.phase==='build'&&!game.paused&&game.treasure==='spear'&&!game.spearTower&&tower&&tower.type!=='marker'&&!tower.reinforcementTime){game.spearTower=tower;tower.spearShots=0;hint='黄金枪已装备';}
   return;
  }
  if(action.type==='remove'){
   const barracks=game.barracks.find(b=>b.slot===action.slot),tower=game.towers.find(t=>t.slot===action.slot);
   const result=barracks?removeBarracks(game,barracks):removeTower(game,tower);
   if(result.ok){
    if(tower&&tower===game.spearTower)game.spearTower=null;
    if(tower&&tower===game.loot.reinforcement)game.loot.reinforcement=null;
    if(tower)game.laneRepairs?.delete(tower);
    refreshKingdomLaneRepair();
    saveFordDraft();
   }
   selected=null;settingRally=false;hint=result.ok?(tower&&game.treasure==='spear'&&!game.spearTower?'建筑已移除 · 黄金枪可装备':'建筑已移除'):'暂时无法拆除';return;
  }
 }
 if(id==='barricade-repair'){
  const barricade=game.barricade;
  if(!barricade||game.paused||game.done)return;
  if(game.phase==='wave'){hint='战斗中无法修复路障';return;}
  if(game.phase!=='build')return;
  if(barricade.hp>=barricade.max){hint='路障耐久已满';return;}
  if(game.coins<barricade.repairCost){hint='金币不足';return;}
  overlay={type:'confirm',title:'修复路障？',message:`花费 ${barricade.repairCost} 金币，恢复至 ${barricade.max} 耐久`,action:{type:'barricade-repair'}};
  return;
 }
 if(id==='support'){
  if(game.supportSelecting){game.supportSelecting=false;hint='已取消召唤';return;}
  if(game.done||game.paused)return;
  if(game.phase!=='wave'){hint=game.support?'援军波间暂停，开战后继续':'王国支援仅可在战斗中使用';return;}
  if(game.support){hint=game.supportCharges?'援军仍在场，撤离后可再次召唤':'援军仍在场，本关次数已用完';return;}
  if(!game.supportCharges){hint='本关支援次数已用完';return;}
  if(showKingdomSupportGuide())return;
  selected=null;settingRally=false;game.loot.placing=false;
  const deployed=deployDefenseSupport(game,content.barracks);
  hint=deployed.ok?`援军出发${deployed.route?` · ${KINGDOM_ROUTES[deployed.route]?.label??'道路'}`:''}`:'援军暂不可用';
  if(deployed.ok)sound('build');return;
 }
 if(id==='ford-reset'&&game.paused&&!overlay&&isFordPreparation(game)){
  overlay={type:'confirm',title:'重置布防？',message:'恢复预置防线和初始金币',action:{type:'ford-reset'}};
  return;
 }
 if(id==='resume'||id==='pause'){
  if(!game.done){game.paused=id==='pause'&&!game.paused;if(game.paused)game.supportSelecting=false;last=0;if(!game.paused&&hint==='已暂停，点击继续')hint=game.phase==='build'?(game.seventhReinforceHint??'点击空地建塔 · 拖动战场'):'点击空地建塔 · 拖动战场';}
  return;
 }
 if(id==='wave-mode'&&game.paused&&!overlay){toggleKingdomAutoStart();return;}
 if(id==='mode-menu'&&(game?.paused&&!overlay||['win','lose'].includes(kingdomActiveOverlay()?.type))){
  window.kingdomModeMenu?.();return;
 }
 if(id==='power-mode'&&game.paused&&!overlay){
  powerSaving=!kingdomPowerSaving();
  try{localStorage.setItem(POWER_SAVING_KEY,powerSaving?'on':'off');}catch{}
  return;
 }
 if(id==='speed'){if(!game.done)game.speed=game.speed===1?2:1;return;}
 if(id==='sound'){
  muted=!muted;
  if(muted)window.kingdomAudio?.music(false);
  else{unlockKingdomAudio();sound('build');}
  return;
 }
 if(id==='zoom'){
  const before=cameraOffset(),center={x:(screen.width/2-before.x)/camera.scale,y:(screen.height/2-before.y)/camera.scale};
  camera.fit=!camera.fit;configureCamera();centerKingdomCamera(center.x,center.y);return;
 }
 if(id==='start'){
  const preparation=campaignPreparationStep();
  if(preparation==='build')return;
  const lesson=fordPreparationLesson();
  if(beginDefenseWave(game)){
   if(preparation==='start')saveKingdomTutorialStage('done');
   if(lesson)game.fordTimingLesson='approach';
   reportEvent({kind:'wave-started'});
  }
  return;
 }
 if(id==='loot'){useKingdomLoot();return;}
 if(id==='gate-keep'){
  if(game.fordTimingLesson!=='choose'||!defenseGateAvailable(game))return;
  finishFordTimingLesson('keep');
  game.routeGate.used=true;gatePreview=false;scoutedRoute=null;hint='';
  return;
 }
 if(id==='gate-confirm'){
  const view=kingdomGateView();
  if(!view?.available||!view.preview||view.waitingForHeavy)return;
  const turn=game.trialReport?fordTurnSnapshot(view):null;
  if(!switchDefenseRouteGate(game))return;
  if(view.choosing)finishFordTimingLesson(null);
  gateAnimation=.42;gatePulse=FORD_PULSE_DURATION;gatePreview=false;scoutedRoute=null;
  gateResult={route:view.next,count:view.movable};
  if(view.intro){
   const [x,y]=game.levelConfig.routeGate.bridges[view.next];
   addKingdomBattleMark({x,y},`${view.movable} 敌改道`,KINGDOM_ROUTES[view.next].color,1.8,{bridge:view.next});
  }else if(battleFeedback){
   const bridges=game.levelConfig.routeGate.bridges;
   const [fromX,fromY]=bridges[view.route],[toX,toY]=bridges[view.next];
   addKingdomBattleMark({x:fromX,y:fromY},`${FORD_BRIDGES[view.route]}留队 ${view.locked[view.route]}`,FORD_LOCK_COLOR,1.8,{bridge:view.route});
   addKingdomBattleMark({x:toX,y:toY},`${FORD_BRIDGES[view.next]}改道 ${view.movable}`,KINGDOM_ROUTES[view.next].color,1.8,{bridge:view.next});
  }
  if(turn){game.trialReport.redirected+=turn.count;game.trialReport.turns.push(turn);}
  hint='';sound('build');
  return;
 }
 if(id==='gate'){
  const view=kingdomGateView();
  if(!view||view.choosing||(!view.preparing&&!view.available))return;
  selected=null;settingRally=false;buildPreview=null;
  game.loot.placing=false;
  if(game.trialBridge){fordDecision=openFordDecision(game);last=0;return;}
  gatePreview=!view.preview;
  hint=gatePreview?(view.preparing?'开波后可确认改道':'改道人数含待出场主力')
   :view.preparing&&game.repairAttempt?fordRepairHint():game.trialBridge&&!view.preparing?fordTrialBattleHint():'';
  return;
 }
 if(id==='retry'){
  if(overlay?.otherBridge)prepareFordReplay(game.trialBridge,game.trialVersion,{intro:!!game.trialIntro,repair:overlay.repair});
  else{
   const retryLaneLeaks=overlay?.failedWaveLeaks;
   reset(game.i,game.trialBridge,game.trialVersion,game.campaignReturn,!!game.trialIntro);
   if(retryLaneLeaks)game.retryLaneLeaks=retryLaneLeaks;
  }
  return;
 }
 if(id==='next'){
  if(overlay?.nextName)openKingdomLevel(game.i+1,{back:{...overlay,nextIn:null}});
  return;
 }
 if(id==='close-selection'){selected=null;detailedBuilding=null;settingRally=false;buildPreview=null;hint=game.phase==='build'?(game.seventhReinforceHint??''):'';return;}
 if(selected===null||game.paused||game.done)return;
 const building=selectedKingdomBuilding();
 const barracks=building?.type==='barracks'?building.unit:null,tower=building&&!barracks?building.unit:null;
 if(id==='tower-details'&&game.levelConfig.tacticalUpgrades&&building?.next){detailedBuilding=detailedBuilding===building.unit?null:building.unit;return;}
 if(id==='equip-spear'&&tower&&game.treasure==='spear'&&!game.spearTower&&game.phase==='build'&&!tower.reinforcementTime&&building.current.attack!=='mark'){
  overlay={type:'confirm',title:'装备黄金枪？',message:'每三次攻击追加一次半伤害攻击',action:{type:'equip-spear',slot:tower.slot}};return;
 }
 if(id==='rally'&&barracks){settingRally=!settingRally;hint=settingRally?'点击道路设置集结点':'已取消设置集结点';return;}
 if(id==='upgrade'){
  const result=barracks?upgradeBarracks(game,barracks,building.next):tower?upgradeTower(game,tower,content.towers):null;
  if(result?.ok){delete game.seventhReinforceHint;recordKingdomLaneRepair(result.tower);refreshKingdomLaneRepair();saveFordDraft();}
  hint=result?.ok?`${building.name}已升到${building.unit.level+1}级`:'金币不足';return;
 }
 if(id==='remove'&&(barracks||tower)){overlay={type:'confirm',title:`拆除${building.name}？`,message:tower&&tower===game.spearTower?'黄金枪返回待装备，拆除不返还金币':'拆除后不返还金币',action:{type:'remove',slot:selected}};return;}
 if(id.startsWith('build:')){
  const type=id.slice(6),spec=content.towers[type];
  if(type!=='barracks'&&(!spec||!kingdomTowerUsable(type)))return;
  const result=type==='barracks'?buildBarracks(game,selected,content.barracks):buildTower(game,selected,type,content.towers);
  if(result.ok){
   if(campaignPreparationStep()==='start'){
    saveKingdomTutorialStage('done');
    game.countdown=waveCountdown(game.levelConfig,game.wave);
   }
   delete game.seventhReinforceHint;
   const firstRepair=recordKingdomLaneRepair(result.tower);
   refreshKingdomLaneRepair();
   const spearCandidate=game.phase==='build'&&game.treasure==='spear'&&!game.spearTower&&result.tower&&spec.levels[result.tower.level].attack!=='mark';
   saveFordDraft();sound('build');hint=campaignPreparationStep()?'':spearCandidate?'点穿刺图标装备黄金枪':type==='barracks'?'点击兵营设置集结点':game.phase==='build'?(Number.isFinite(game.countdown)?'倒计时后自动开波 · 可提前开始':'点击右下开始波次'):'建造成功';
   if(!spearCandidate)selected=null;
   buildPreview=null;
   if(firstRepair&&Number.isFinite(game.countdown)&&game.countdown<LANE_REPAIR_SWITCH_SECONDS){
    const followUp=kingdomLaneFollowUp();
    if(followUp&&followUp.price<=game.coins)giveKingdomRepairSwitchTime();
   }
  }else hint='无法建造';
 }
}
function kingdomHudTarget(ui,x,y){
 if(kingdomBossDeathBeforeResult())return null;
 if(kingdomActiveOverlay())return canvasHudHit(ui.overlayButtons,x,y);
 const buttons=[...ui.buttons,...ui.options];
 if(ui.closeSelection)buttons.push(ui.closeSelection);
 if(ui.tray)buttons.push({...ui.tray,id:'selection-panel'});
 if(ui.gateMarker)buttons.push(ui.gateMarker);
 if(ui.map)buttons.push({...ui.map,id:'tactical-map'});
 return canvasHudHit(buttons,x,y);
}
function handleTap(ui,target,x,y){
 if(target&&target.id==='tactical-map'){
  const plot=kingdomMapPlot(ui.map);
  const mapX=Math.max(0,Math.min(1,(x-plot.x)/plot.w))*1000;
  const mapY=Math.max(0,Math.min(1,(y-plot.y)/plot.h))*550;
  camera.fit=false;configureCamera();centerKingdomCamera(mapX,mapY);return;
 }
 if(target){
  if(target.id==='selection-panel')return;
  if(target.disabled){
   if(!kingdomActiveOverlay())hint=target.price!==undefined&&game.coins<target.price?'金币不足':'暂时无法操作';
  }
  else performHud(target.id);
  return;
 }
 if(kingdomActiveOverlay()||!game||game.done||game.fordTimingLesson==='choose'||y<ui.top||y>ui.bottom)return;
 const offset=cameraOffset(),point={x:(x-offset.x)/camera.scale,y:(y-offset.y)/camera.scale};
 const occupied=[...game.towers,...game.barracks].map(building=>building.slot);
 const placing=settingRally||game.loot.placing||game.supportSelecting;
 const visible=placing?-1:visibleBuildingSlot(game.l.slots,point,occupied,kingdomTowerScale());
 if(visible<0&&(point.x<0||point.x>1000||point.y<0||point.y>550))return;
 gatePreview=false;
 if(game.supportSelecting){
  const result=deployDefenseSupport(game,content.barracks);
  if(result.ok){game.supportSelecting=false;hint='援军已部署';sound('build');}
  else hint=result.reason==='too-close-to-goal'?'离城堡太近':'请选择道路位置';
  return;
 }
 if(settingRally){
  const barracks=game.barracks.find(b=>b.slot===selected);
  if(!barracks){settingRally=false;return;}
  const target=mobileRallyPoint(game,point,1000*camera.scale,1000),result=setBarracksRally(game,barracks,target,barracks.spec);
  if(result.ok){saveFordDraft();settingRally=false;hint='集结点已更新';}
  else hint=result.reason==='out-of-range'?'集结点超出兵营范围':result.reason==='too-close-to-goal'?'集结点离城堡太近':'请点击范围内的道路';
  return;
 }
 const slot=visible>=0?visible:nearestBuildSlot(game.l.slots,point,1000*camera.scale,1000);
 if(game.loot.placing){deployKingdomReinforcement(slot);return;}
 selectKingdomSite(slot);
}
function selectKingdomSite(slot){
 detailedBuilding=null;
 selected=slot<0?null:slot;
 buildPreview=null;
 const building=selectedKingdomBuilding();
 hint=selected===null?'请选择标有＋的空地':building?(game.treasure==='spear'&&!game.spearTower&&building.type!=='barracks'&&building.current.attack!=='mark'&&!building.unit.reinforcementTime&&game.phase==='build'?'点穿刺图标装备黄金枪':''):'点按建造 · 长按看范围';
}
function pointerPoint(event){return mapPointFromClient(event.clientX,event.clientY,canvas.getBoundingClientRect(),screen.width,screen.height,screen.rotated);}
function kingdomPointerTime(event){return Number.isFinite(event.timeStamp)?event.timeStamp:Date.now();}
function clearKingdomPointer(){pointer.id=null;pointer.control=null;pointer.buildPress=null;}
canvas.addEventListener('pointerdown',event=>{
 if(document.hidden||pointer.id!==null||event.isPrimary===false)return;
 const point=pointerPoint(event);if(!point)return;
 unlockKingdomAudio();
 pointer.id=event.pointerId;pointer.startX=pointer.lastX=point.x;pointer.startY=pointer.lastY=point.y;pointer.dragged=false;
 const control=kingdomHudTarget(layout(),point.x,point.y);
 pointer.control=control?.id??null;
 pointer.buildPress=control?.id?.startsWith('build:')?{slot:selected,at:kingdomPointerTime(event)}:null;
 canvas.setPointerCapture?.(event.pointerId);
 invalidateKingdomView();
});
canvas.addEventListener('pointermove',event=>{
 if(pointer.id!==event.pointerId)return;
 const point=pointerPoint(event);if(!point)return;
 const box=layout();
 if(Math.hypot(point.x-pointer.startX,point.y-pointer.startY)>8)pointer.dragged=true;
 if(pointer.dragged&&!pointer.control&&!kingdomActiveOverlay()&&pointer.startY>=box.top&&pointer.startY<=box.bottom){camera.x-=(point.x-pointer.lastX)/camera.scale;camera.y-=(point.y-pointer.lastY)/camera.scale;clampCamera();}
 pointer.lastX=point.x;pointer.lastY=point.y;
 invalidateKingdomView();
});
canvas.addEventListener('pointerup',event=>{
 if(pointer.id!==event.pointerId)return;
 const point=pointerPoint(event),press=pointer.buildPress,control=pointer.control;
 clearKingdomPointer();
 invalidateKingdomView();
 if(!point)return;
 const {x,y}=point;
 if(pointer.dragged||Math.hypot(x-pointer.startX,y-pointer.startY)>8)return;
 const ui=layout(),target=kingdomHudTarget(ui,x,y);
 if((target?.id??null)!==control)return;
 if(press){
  if(selected!==press.slot)return;
  if(kingdomPointerTime(event)-press.at>=BUILD_PREVIEW_HOLD_MS){
   const type=control.slice(6);
   if(game.i===2&&type!=='barracks')game.coveragePreviewed=true;
   buildPreview={slot:selected,type};hint='';return;
  }
 }
 handleTap(ui,target,x,y);
});
canvas.addEventListener('pointercancel',event=>{
 if(pointer.id!==event.pointerId)return;
 clearKingdomPointer();invalidateKingdomView();
});
canvas.addEventListener('contextmenu',event=>event.preventDefault());
canvas.addEventListener('keydown',event=>{
 if(progressWriteError&&event.key==='Enter'){performHud('load-retry');return;}
 if(overlay){
  if(event.key==='Escape'&&overlay.type==='scout')performHud('scout-back');
  if(event.key==='Escape'&&overlay.type==='levels')performHud('levels-back');
  if(event.key==='Escape'&&overlay.type==='error')performHud('load-cancel');
  if(event.key==='Escape'&&overlay.type==='confirm')performHud('confirm-cancel');
  if(event.key==='Escape'&&overlay.reportOpen)performHud('trial-report-back');
  if(event.key==='Enter'&&overlay.type==='error')performHud('load-retry');
  return;
 }
 if(game?.paused){if(['Escape','Enter',' '].includes(event.key)){event.preventDefault();performHud('resume');}return;}
 if(event.key==='Escape'){
  settingRally=false;selected=null;detailedBuilding=null;buildPreview=null;gatePreview=false;
  if(game){game.loot.placing=false;game.supportSelecting=false;}
  hint='点击空地建塔 · 拖动战场';invalidateKingdomView();
 }
 else if(event.key===' '){event.preventDefault();performHud('pause');}
 else if(event.key==='Enter'){event.preventDefault();performHud('start');}
 else if(event.key.toLowerCase()==='f'){event.preventDefault();performHud('zoom');}
});
function scheduleKingdomFrame(){
 if(frameRequested||document.hidden)return;
 frameRequested=true;
 const generation=frameGeneration;
 frameRequestId=requestAnimationFrame(t=>{
  if(generation!==frameGeneration)return;
  frameRequested=false;
  frame(t);
 });
}
function invalidateKingdomView(){viewDirty=true;scheduleKingdomFrame();}

window.addEventListener('resize',()=>{resize(true);invalidateKingdomView();});
window.addEventListener('memorywarning',()=>{
 releaseKingdomTerrainBitmap();
 releaseKingdomImages();
 terrainCacheUnavailable=true;
});
document.addEventListener('visibilitychange',()=>{
 last=0;
 if(!document.hidden){resize(true);invalidateKingdomView();return;}
 if(overlay?.type==='loading')levelLoadNeedsResume=true;
 if(overlay?.supportGuide)overlay.keepPaused=true;
 if(frameRequested&&typeof cancelAnimationFrame==='function'&&frameRequestId!==undefined){
  cancelAnimationFrame(frameRequestId);
 }
 frameRequested=false;frameGeneration++;
 releaseKingdomTerrainBitmap();
 clearKingdomPointer();
 if(game&&!game.done&&!['welcome','tutorial','ford-replay'].includes(overlay?.type)){game.paused=true;game.supportSelecting=false;hint='已暂停，点击继续';}
 if(audioContext){
  try{audioContext.close?.()?.catch?.(()=>{});}catch{}
  audioContext=null;lastSound=0;
 }
});
function kingdomLiveBattle(){return game&&!game.done&&!game.paused&&!progressWriteError&&!overlay&&!fordDecision&&!fordIntroWaiting()&&game.fordTimingLesson!=='choose'&&!kingdomRepairCountdownHeld()&&!kingdomSpearCountdownHeld();}
function kingdomResultAnimating(){
 return game?.done&&(overlay?.type==='win'||overlay?.type==='lose')&&
  (game.deaths.length||effects.length||lootAnimations.length||game.homeHurt>0||overlay.armorCelebration);
}
function frame(t){
 if(document.hidden)return;
 if(!screen.width||!screen.height)resize();
 const elapsed=last?Math.max(0,(t-last)/1000):0,frameTime=Math.min(elapsed,.05);
 let blueprintFinished=false;
 if(overlay?.type==='blueprint'&&!progressWriteError&&elapsed){
  overlay.remaining=Math.max(0,overlay.remaining-elapsed);
  viewDirty=true;
  if(overlay.remaining===0){finishKingdomBlueprint();blueprintFinished=true;}
 }
 if(hint!==hintToastText){hintToastText=hint;hintToastRemaining=KINGDOM_HINT_SECONDS;viewDirty=true;}
 else if(hintToastRemaining>0&&!kingdomActiveOverlay()&&!kingdomHintIsGuidance()){
  hintToastRemaining=Math.max(0,hintToastRemaining-elapsed);
  if(!hintToastRemaining)viewDirty=true;
 }
 const previousSecond=Math.ceil(overlay?.nextIn??NaN);
 if(!progressWriteError&&!kingdomBossDeathBeforeResult()&&Number.isFinite(previousSecond)&&elapsed){
  overlay.nextIn=Math.max(0,overlay.nextIn-elapsed);
  if(overlay.nextIn<=1e-6)performHud('next');
  else if(Math.ceil(overlay.nextIn)!==previousSecond)viewDirty=true;
 }
 const live=!blueprintFinished&&kingdomLiveBattle(),resultAnimating=kingdomResultAnimating();
 if(last&&(live||resultAnimating)){
  if(overlay?.armorCelebration&&(overlay.armorCelebration.elapsed+=frameTime)>=FORD_ARMOR_CELEBRATION_SECONDS){
   overlay.armorCelebration=null;
  }
  if(lootAnimations.length){
   lootAnimations=lootAnimations.filter(animation=>(animation.elapsed+=frameTime)<KINGDOM_LOOT_DURATION);
  }
  if(live&&gatePreview&&game.phase==='wave'&&!defenseGateAvailable(game)){
   gatePreview=false;hint='主力已过岔口 · 本波无法改道';
  }
  // The first split pauses on its own at the fork, so the approach can run at normal speed.
  const slowPreview=gatePreview&&game.fordTimingLesson!=='approach'&&defenseGateAvailable(game);
  const speed=slowPreview?FORD_PREVIEW_SPEED:game.speed;
  const dt=frameTime*speed;
  if(live&&game.phase==='wave'&&game.laneBreachNotices){
   const notices=game.laneBreachNotices;
   for(const [route,notice] of notices){
    if((notice.time-=elapsed)<=0){notices.delete(route);viewDirty=true;}
   }
   if(!notices.size)delete game.laneBreachNotices;
  }
  if(live)advanceDefenseGame(game,elapsed,{tileSize:60,towers:content.towers,enemies:content.enemies,speed,shouldStop:()=>game.fordTimingLesson==='choose'},reportEvent);
  else{
   game.deaths=game.deaths.filter(death=>(death.time+=dt)<.7);
   effects=effects.filter(effect=>(effect.life-=dt)>0);
  }
  game.homeHurt=Math.max(0,game.homeHurt-dt);
 }
 if(live)playKingdomMusic(t);else window.kingdomAudio?.music(false);
 const slowPaint=kingdomPowerSaving();
 const finishedAnimating=resultAnimating&&!kingdomResultAnimating();
 if(viewDirty||finishedAnimating||((live||resultAnimating)&&(!slowPaint||t+.5>=nextPaint))){
  nextPaint=slowPaint?(viewDirty||!nextPaint||t-nextPaint>=POWER_SAVING_FRAME_MS?t:nextPaint)+POWER_SAVING_FRAME_MS:0;
  const paintElapsed=lastPaint?Math.max(0,Math.min(.05,(t-lastPaint)/1000)):frameTime;
  viewDirty=false;lastPaint=t;draw(paintElapsed);
 }
 if(kingdomLiveBattle()||kingdomResultAnimating()||Number.isFinite(overlay?.nextIn)||overlay?.type==='blueprint'){
  last=t;scheduleKingdomFrame();
 }else last=lastPaint=nextPaint=0;
}
resize();
startKingdomGame();
