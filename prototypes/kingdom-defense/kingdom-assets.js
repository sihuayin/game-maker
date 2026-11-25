// The browser loader and the WeChat builder use the same resource lists.
function kingdomSceneAssetNames(level){
 const art=level.battleArt;
 const authored=art?[art.backdrop.asset,art.units,art.impacts,art.upgrades]:[];
 return [`ground-${level.theme}`,...(level.scenery??[]).map(prop=>prop.asset),...authored,...(level.routeGate?['ford-signal','ford-bridge']:[])];
}

function kingdomSharedAssetNames(config){
 const scenery=['road-texture','tree','cottage','bush-cluster','rock-cluster','water-pond','haystacks'];
 const buildings=[...Object.values(config.towers).filter(tower=>!tower.unlockAt).flatMap(kingdomTowerAssetNames),'barracks','upgrade-standards'];
 const interfaceArt=['ui-frame','ui-plaque','ui-parchment'];
 const portraits=Object.values(config.enemies).map(enemy=>`portrait-${enemy.sprite}`);
 const idle=['soldier',...Object.values(config.enemies).map(enemy=>enemy.sprite)].map(name=>`animation/${name}-idle`);
 const castle=[0,1,2,3].map(stage=>`castle-damage-${stage}`);
 const impacts=[1,2,3].map(frame=>`animation/castle-impact-${frame}`);
 const enemyWalk=Object.values(config.enemies).flatMap(enemy=>enemy.walk.frames);
 const unitActions=Object.values(config.actions??{}).flatMap(group=>Object.values(group).flatMap(action=>action.frames));
 return [...new Set([...scenery,...buildings,...interfaceArt,...portraits,...idle,...castle,...impacts,...enemyWalk,...unitActions])];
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
