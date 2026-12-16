// Check the isolated arena's movement patch; this is not a full-engine integration test.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const html=fs.readFileSync('.scratch/kingdom-defense-15-level-wayfinding/prototypes/barricade-arena-prototype.html','utf8');
const fn=html.match(/function testbedMove\(s,e,dt,factor\)\{[^\n]+/)?.[0];
assert.ok(fn,'找不到试验补丁');
const events=[];const world=vm.createContext({record:(kind,data)=>events.push({kind,...data})});vm.runInContext(fn,world);
const move=world.testbedMove,enemy=(sprite='goblin')=>({d:9,a:{speed:10,sprite,attackInterval:1}});
const state={testBarrier:{hp:20,distance:10,normalDamage:10,engineerDamage:25}},a=enemy(),b=enemy();
move(state,a,.1,1);assert.equal(state.testBarrier.hp,10);move(state,b,.1,1);assert.equal(state.testBarrier.hp,0);
assert.equal(events.filter(e=>e.kind==='路障损坏').length,1);move(state,a,.1,1);assert.ok(a.d>10);
const blocked=enemy();blocked.blockedBy={};state.testBarrier.hp=20;move(state,blocked,.1,1);assert.equal(blocked.d,9);assert.equal(state.testBarrier.hp,20);
state.testBarrier.hp=120;const c=enemy();move(state,c,.1,1);move(state,c,.1,1);assert.equal(state.testBarrier.hp,110,'攻击间隔生效');
state.testBarrier.hp=120;const engineer=enemy('engineer');move(state,engineer,.1,1);assert.equal(state.testBarrier.hp,95);
console.log(JSON.stringify({arenaSha256:createHash('sha256').update(html).digest('hex'),checks:['两名敌人同时接触只触发一次损坏','损坏后放行','士兵拦截时不攻击路障','单敌攻击冷却','工兵使用占位破障伤害'],events},null,2));
