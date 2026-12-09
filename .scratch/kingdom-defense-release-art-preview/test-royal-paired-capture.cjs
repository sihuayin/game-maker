'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let button,panel,draws=[],copies=0,restores=0,nodes=[];
function element(type){const children=new Map();return {type,style:{},textContent:'',getContext(){return {drawImage(){copies++;}};},querySelector(k){if(!children.has(k))children.set(k,element(k));return children.get(k);}};}
const world=vm.createContext({document:{createElement:element,body:{appendChild:n=>{nodes.push(n);if(nodes.length===1)button=n;if(nodes.length===2)panel=n;}}},
 canvas:{width:1280,height:720},ctx:{save(){},restore(){},setTransform(){},clearRect(){restores++;},drawImage(){}},
 screen:{dpr:1},camera:{scale:1},cameraOffset:()=>({x:0,y:0}),recoveryStudyEnabled:false,recoveryStudyButton:{textContent:''},
 drawKingdomUnit:(...a)=>{draws.push(['actual',...a]);},originalPaintUnit:(...a)=>{draws.push(['candidate',...a]);}});
vm.runInContext(fs.readFileSync(__dirname+'/royal-paired-capture.js','utf8'),world);
world.drawKingdomUnit('animation/royalunique-attack-4',100,200,-1,96);assert.equal(draws.length,1);
button.onclick();world.drawKingdomUnit('animation/siegeunique-attack-4',100,200,1,96);assert.equal(draws.length,2);
world.drawKingdomUnit('animation/royalunique-attack-4',100,200,-1,96);
assert.deepEqual(draws.slice(2).map(a=>a.slice(0,2)),[['actual','animation/royalunique-attack-4'],['candidate','animation/royalunique-attack-2']]);
assert.deepEqual(draws[2].slice(2),draws[3].slice(2),'same coordinates, direction and size');
assert.equal(restores,2,'background restored before alternate and original restored afterwards');
assert.equal(copies,5,'background, original, alternate and two panel images copied');
assert.equal(panel.style.display,'block');
world.drawKingdomUnit('animation/royalunique-attack-4',100,200,-1,96);assert.equal(draws.length,5,'one shot only');
console.log('Paired capture uses the same draw state and restores the original canvas.');
const sequenceButton=nodes[2],sequencePanel=nodes[3];let now=100;
world.performance={now:()=>now};
sequenceButton.onclick();world.drawKingdomUnit('animation/royalunique-attack-1',100,200,-1,96);
now=200;world.drawKingdomUnit('animation/royalunique-attack-4',100,200,-1,96);
now=300;world.drawKingdomUnit('animation/royalunique-idle',100,200,-1,96);
now=701;world.drawKingdomUnit('animation/royalunique-idle',100,200,-1,96);
assert.equal(sequencePanel.style.display,'block');
assert.match(sequencePanel.querySelector('[data-sequence-info]').textContent,/1\/4.*attack-1/);
assert.equal(draws.at(-5)[1],'animation/royalunique-attack-2','only fourth pose is replaced in alternate');
console.log('Sequence includes attack and post-attack same-state frames.');
