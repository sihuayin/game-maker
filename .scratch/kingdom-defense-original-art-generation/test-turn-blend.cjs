const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync('.scratch/kingdom-defense-release-art-preview/game-archer-turn-study.js','utf8');
const part=s.slice(s.indexOf('const archerStudyTurns='),s.indexOf('\nfunction drawBattlefield('));
const env={WeakMap,Math};vm.createContext(env);vm.runInContext(part,env);
const a={},b={};function blend(t,d,elapsed,active=true){return env.archerStudyTurnBlend(t,d,elapsed,active)}
assert.equal(blend(a,'east',0).from,null);let v=blend(a,'south',.05);assert.equal(v.from,'east');assert.equal(v.alpha,0);
v=blend(a,'south',.06);assert.ok(Math.abs(v.alpha-.5)<1e-9);assert.equal(blend(b,'west',0).from,null);
v=blend(a,'south',.1,false);assert.ok(Math.abs(v.alpha-.5)<1e-9,'pause should freeze transition');
v=blend(a,'south',.06);assert.equal(v.from,null);assert.equal(v.alpha,1);
blend(a,'north',0);v=blend(a,'west',0);assert.equal(v.from,'north');assert.equal(v.alpha,0);
console.log('initial state, per-tower independence, transition, pause, completion and rapid retarget passed');
