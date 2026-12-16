'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let button,now=0;const calls=[];
class Image{constructor(){this.complete=true;this.naturalWidth=192;}}
const original={name:'original'};
const world=vm.createContext({Image,performance:{now:()=>now},document:{createElement:()=>({style:{}}),body:{appendChild:x=>button=x}},game:{paused:false},images:{'animation/royalunique-attack-1':original},drawKingdomUnit:(frame,...rest)=>calls.push({frame,rest,image:world.images[frame]})});
vm.runInContext(fs.readFileSync(__dirname+'/boss-turn-study.js','utf8'),world);
const draw=(frame,facing)=>world.drawKingdomUnit(frame,20,30,facing,80);
draw('animation/royalunique-attack-1',1);button.onclick();draw('animation/royalunique-attack-1',1);now=1;draw('animation/royalunique-attack-1',-1);
assert.notEqual(calls.at(-1).image,original);assert.equal(world.images['animation/royalunique-attack-1'],original);assert.deepEqual(calls.at(-1).rest,[20,30,-1,80]);
now=120;draw('animation/royalunique-attack-1',-1);assert.equal(calls.at(-1).image,original);
draw('animation/goblin-attack-1',1);assert.equal(calls.at(-1).image,undefined);
now=121;draw('animation/royalunique-attack-1',1);world.game.paused=true;now=500;draw('animation/royalunique-attack-1',1);assert.notEqual(calls.at(-1).image,original);
world.game.paused=false;now=620;draw('animation/royalunique-attack-1',1);assert.equal(calls.at(-1).image,original);
button.onclick();draw('animation/royalunique-attack-1',-1);assert.equal(calls.at(-1).image,original);
console.log('Turn study is isolated, optional, timed, preserves arguments and restores assets.');
