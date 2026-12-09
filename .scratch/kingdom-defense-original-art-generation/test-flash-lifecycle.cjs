const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('.scratch/kingdom-defense-release-art-preview/game-archer-fade-study.js','utf8');
const report=code.slice(code.indexOf('function reportEvent('),code.indexOf('\nfunction fordTrialBattleHint('));
const result=code.slice(code.indexOf('function kingdomResultAnimating('),code.indexOf('\nfunction frame('));
const towers=[{type:'archer',slot:0,angle:0},{type:'archer',slot:1,angle:Math.PI/2},{type:'cannon',slot:2,angle:0}];
const env={Math,effects:[],game:{phase:'wave',l:{slots:[[0,0],[100,0],[200,0]],path:[[0,0],[300,0]]},levelConfig:{battleArt:true},towers,enemies:[],barracks:[],deaths:[],support:null,done:false,homeHurt:0},
 HIGHLAND_TOWER_SIZE:{archer:[78,88]},kingdomTowerScale:()=>1,advanceKingdomLoot:()=>{},gateAnimation:0,gatePulse:0,hint:'',fordCrossings:null,positionAlongPath:()=>({x:140,y:0}),sound:()=>{},addKingdomBattleMark:()=>{},KINGDOM_UI:{gold:'gold'},overlay:null,lootAnimations:[]};
vm.createContext(env);vm.runInContext(report+'\n'+result,env);
function fire(tower,bonus=false){const shot={attack:'single',target:{d:100},x:20,y:0,spearBonus:bonus};env.reportEvent({kind:'fired',tower,shot});return shot;}
fire(towers[0]);fire(towers[1]);fire(towers[0]);assert.equal(env.effects.length,2,'repeated shot should refresh its own flash rather than stack');assert.notEqual(env.effects[0].x,env.effects[1].x,'flashes use their own source');
fire(towers[2]);assert.equal(env.effects.length,2,'cannon does not create archer flash');
fire(towers[0],true);assert.equal(env.effects.length,2,'bonus shot does not duplicate flash');
env.game.done=true;env.overlay={type:'win'};assert.ok(env.kingdomResultAnimating(),'flash keeps result animation active until it expires');
for(let i=0;i<13;i++)env.reportEvent({kind:'step-start',dt:1/60});assert.equal(env.effects.length,2,'flash survives 13 steps');
env.reportEvent({kind:'step-start',dt:1/60});assert.equal(env.effects.length,0,'flashes expire after 14 steps');assert.ok(!env.kingdomResultAnimating(),'flash alone no longer keeps result animation active');
// Real unrelated effects must remain in the same queue after flashes expire.
env.game.done=false;env.effects.push({kind:'single',life:.5,max:.5});fire(towers[0]);for(let i=0;i<14;i++)env.reportEvent({kind:'step-start',dt:1/60});
assert.equal(env.effects.length,1);assert.equal(env.effects[0].kind,'single');assert.ok(env.effects[0].life>0);
console.log('two towers, unrelated tower, bonus, 0.22s expiry, result animation and unrelated effects passed');
