// The browser loader and the WeChat builder use the same resource lists.
function kingdomSceneAssetNames(level){
 const art=level.battleArt;
 const authored=art?[art.backdrop.asset,art.units,art.impacts,art.upgrades]:[];
 const themeProp={'campaign-10':'fortress-ruin-v1','campaign-12':'canyon-rock-v1','campaign-15':'royal-wall-v1'}[level.id];
 return [`ground-${level.theme}`,...(themeProp?[themeProp]:[]),...(level.scenery??[]).map(prop=>prop.asset),...authored,...(level.routeGate?['ford-signal','ford-bridge']:[])];
}

function kingdomSharedAssetNames(config){
 const scenery=['road-texture','tree','cottage','bush-cluster','rock-cluster','water-pond','haystacks'];
 const buildings=[...Object.values(config.towers).filter(tower=>!tower.unlockAt).flatMap(kingdomTowerAssetNames),'barracks','upgrade-standards'];
 const interfaceArt=['ui-frame','ui-plaque','ui-parchment'];
 const castle=[0,1,2,3].map(stage=>`castle-damage-${stage}`);
 const impacts=[1,2,3].map(frame=>`animation/castle-impact-${frame}`);
 const soldierActions=Object.values(config.actions?.soldier??{}).flatMap(action=>action.frames);
 return [...new Set([...scenery,...buildings,...interfaceArt,'animation/soldier-idle',...castle,...impacts,...soldierActions])];
}

function kingdomLevelEnemyAssetNames(config,level){
 const ids=new Set((level.waves??[]).flatMap(wave=>Array.isArray(wave)?wave:(wave.spawns??wave.groups??[]).map(entry=>entry.enemy)));
 if(level.guidedOpening)ids.add('goblin');
 return [...new Set([...ids].flatMap(id=>{
  const enemy=config.enemies[id];
  if(!enemy)throw new Error(`未知敌人：${id}`);
  const base=[`portrait-${enemy.sprite}`,`animation/${enemy.sprite}-idle`,...enemy.walk.frames,
   ...Object.values(config.actions?.[enemy.sprite]??{}).flatMap(action=>action.frames)];
  const visual=enemy.visualSprite?[`portrait-${enemy.visualSprite}`,...base.filter(name=>name.startsWith(`animation/${enemy.sprite}-`)).map(name=>name.replace(`animation/${enemy.sprite}-`,`animation/${enemy.visualSprite}-`))]:[];
  return [...base,...visual];
 }))];
}

function kingdomTrialEnemyAssetNames(config){
 const trial=config.fordTrial;
 if(!trial)return [];
 return [...new Set([...kingdomLevelEnemyAssetNames(config,trial),
  ...kingdomLevelEnemyAssetNames(config,{waves:[{spawns:trial.armoredRaid?.spawns??[]}]})])];
}

function kingdomTowerAssetNames(tower){
 return [tower.asset,...Object.values(tower.directions).flatMap(direction=>direction.frames)];
}

function kingdomTowerAvailable(tower,index,config){
 const level=index==='ford-trial'?config.levels.findIndex(item=>item.id===config.fordTrial.mapId):index;
 return (tower.unlockAt??1)<=level+1;
}

function kingdomSpecialistAssets(config,index){
 return Object.values(config.towers).filter(tower=>tower.unlockAt&&kingdomTowerAvailable(tower,index,config)).flatMap(kingdomTowerAssetNames);
}
