'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const nodes=[],draws=[],candidate={id:'candidate'},formal={complete:true,naturalWidth:192};let now=1;
function element(){const children=new Map();return {style:{},textContent:'',getContext(){return {drawImage(){}};},querySelector(k){if(!children.has(k))children.set(k,element());return children.get(k);}};}
const world=vm.createContext({document:{createElement:element,body:{appendChild:n=>nodes.push(n)}},Image:function(){return formal},URLSearchParams,location:{search:'?royalRecovery=cli-v2-tall'},
 canvas:{width:1280,height:720},ctx:{save(){},restore(){},setTransform(){},clearRect(){},drawImage(){}},screen:{dpr:1},camera:{scale:1},cameraOffset:()=>({x:0,y:0}),performance:{now:()=>now},
 recoveryStudyEnabled:false,recoveryStudyButton:{},images:{'animation/royalunique-attack-4':candidate},
 drawKingdomUnit:(...args)=>draws.push(['actual',args[0],world.images['animation/royalunique-attack-4']]),
 originalPaintUnit:(...args)=>draws.push(['comparison',args[0],world.images['animation/royalunique-attack-4']])});
vm.runInContext(fs.readFileSync(__dirname+'/royal-paired-capture.js','utf8'),world);
nodes[2].onclick();world.drawKingdomUnit('animation/royalunique-attack-4',100,200,-1,96);
assert.equal(draws[0][2],candidate);assert.equal(draws[1][2],formal);assert.equal(world.images['animation/royalunique-attack-4'],candidate);
now=2;world.drawKingdomUnit('animation/royalunique-idle',100,200,-1,96);now=502;world.drawKingdomUnit('animation/royalunique-idle',100,200,-1,96);
assert.equal(nodes[3].style.display,'block');assert.match(nodes[3].querySelector('[data-sequence-info]').textContent,/正式帧为反事实/);
console.log('CLI paired comparison uses formal and candidate images from the same draw and restores the candidate.');
