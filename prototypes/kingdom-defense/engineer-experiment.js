'use strict';
// This page has its own in-memory storage, including tutorial and campaign progress.
const localStorage=(()=>{
 const data=new Map([
  ['kingdom-defense-progress-v1',JSON.stringify({version:3,level:7,unlocked:7,cleared:[0,1,2,3,4,5,6],bestLives:{}})],
  ['kingdom-defense-tutorial-v1','done'],
  ['kingdom-defense-support-guide-v1','done']
 ]);
 return {getItem:key=>data.get(String(key))??null,setItem:(key,value)=>data.set(String(key),String(value)),removeItem:key=>data.delete(String(key))};
})();
const fetch=async (...args)=>{
 const response=await window.fetch(...args);
 if(args[0]!=='config/game.json'||!response.ok)return response;
 return {ok:true,json:async()=>{
  const config=await response.json(),level=config.levels[7];
  level.name='实验 · 工兵破障';
  // Replace one raider in the first and last combat waves without altering the official file.
  for(const wave of [level.waves[0],level.waves.at(-1)]){
   const spawn=wave.spawns.find(item=>item.enemy==='raider');
   if(!spawn)throw Error('实验配置缺少可替换的突袭兵');
   spawn.enemy='engineer';
  }
  return config;
 }};
};
