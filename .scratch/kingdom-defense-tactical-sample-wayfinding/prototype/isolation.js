'use strict';
// Disposable browser-only experiment: storage is not persisted or shared with the campaign.
const localStorage=(()=>{const data=new Map([
 ['kingdom-defense-progress-v1',JSON.stringify({version:3,level:7,unlocked:7,cleared:[0,1,2,3,4,5,6],bestLives:{}})],
 ['kingdom-defense-tutorial-v1','done']]);
 return {getItem:key=>data.get(String(key))??null,setItem:(key,value)=>data.set(String(key),String(value)),removeItem:key=>data.delete(String(key))};
})();
const fetch=async (...args)=>{
 const response=await window.fetch(...args);
 if(args[0]!=='config/game.json'||!response.ok)return response;
 return {ok:true,json:async()=>{
  const config=await response.json();
  const candidate=new URLSearchParams(location.search).get('mode')!=='base';
  const level=config.levels[7];level.name=candidate?'实验候选 · 守住路障':'基线对照 · 守住路障';
  // Formal campaign now carries the candidate; reconstruct the frozen baseline for comparisons.
  if(!candidate){for(const spawn of level.waves[1].spawns)if(spawn.at===5.5||spawn.at===5.78||spawn.at===7.5||spawn.at===7.78)spawn.enemy='raider';}
  return config;
 }};
};

window.kingdomSampleIsolationReady=true;
