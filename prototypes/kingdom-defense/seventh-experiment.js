'use strict';
// Browser-only sandbox: never read or write the campaign's persistent storage.
const localStorage=(()=>{
 const data=new Map([
  ['kingdom-defense-progress-v1',JSON.stringify({version:3,level:6,unlocked:6,cleared:[0,1,2,3,4,5],bestLives:{}})],
  ['kingdom-defense-tutorial-v1','done']
 ]);
 return {getItem:key=>data.get(String(key))??null,setItem:(key,value)=>data.set(String(key),String(value)),removeItem:key=>data.delete(String(key))};
})();
const fetch=async (...args)=>{
 const response=await window.fetch(...args);
 if(args[0]!=='config/game.json'||!response.ok)return response;
 return {ok:true,json:async()=>{
  const config=await response.json();
  const candidate=new URLSearchParams(location.search).get('mode')==='candidate';
  const level=config.levels[6];
  level.name=candidate?'候选 · 标记协同':'基线 · 标记协同';
  if(candidate)level.hpMultiplier=1.5;
  return config;
 }};
};

window.seventhExperimentReady=true;
