'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const dir=__dirname;
const source=fs.readFileSync(path.join(dir,'isolation.js'),'utf8');
async function check(search,expected){
 const base={levels:Array.from({length:8},()=>({waves:[{}, {spawns:[{at:5.5,enemy:'goblin'},{at:7.5,enemy:'goblin'}]}]}))};
 const window={fetch:async()=>({ok:true,json:async()=>base})};
 const ctx=vm.createContext({window,URLSearchParams,location:{search}});
 vm.runInContext(source,ctx);
 assert.equal(window.kingdomSampleIsolationReady,true);
 const config=await (await vm.runInContext("fetch('config/game.json')",ctx)).json();
 assert.equal(config.levels[7].name,expected==='base'?'基线对照 · 守住路障':'实验候选 · 守住路障');
 assert.equal(config.levels[7].waves[1].spawns[0].enemy,expected==='base'?'raider':'goblin');
 vm.runInContext("localStorage.setItem('test','value')",ctx);
 assert.equal(vm.runInContext("localStorage.getItem('test')",ctx),'value');
}
(async()=>{await check('','candidate');await check('?mode=candidate','candidate');await check('?mode=base','base');const ford=fs.readFileSync(path.join(dir,'fords-sample.html'),'utf8');assert.match(ford,/window\.kingdomTrial=\(\)=>true/);console.log('隔离试玩入口、版本选择和临时存储通过');})().catch(error=>{console.error(error);process.exitCode=1});
