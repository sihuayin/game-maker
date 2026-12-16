import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const file of ['citadel/config','citadel/model','citadel/progress','kingdom-ui-skin','siege/art','citadel/art'])vm.runInContext(await readFile(new URL(`../${file}.js`,import.meta.url),'utf8'),scope);
const {C,M,P,A}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress,A:CitadelArt})',scope),copy=x=>JSON.parse(JSON.stringify(x));

// Feedback names must describe earned changes, including the chosen weapon.
const growth={from:{attack:2,speed:2,heads:1},to:{attack:2,speed:2,heads:2}};
assert.equal(C.growthReward(growth,{weapon:'pierce'}).title,'双弩就位');
assert.deepEqual(copy(C.growthReward(growth,{weapon:'pierce'}).lines),['弩头 1 → 2座']);
assert.equal(C.growthReward(growth,{weapon:'pierce'}).sound,'win');
const evolution={from:{attack:2,speed:2,heads:2},to:{attack:3,speed:2,heads:2}};
assert.ok(C.growthReward(evolution,{weapon:'pierce'}).lines.includes('贯穿 1 → 2轨'));
assert.ok(C.growthReward(evolution,{weapon:'fan'}).lines.includes('散射 3 → 5联'));
assert.equal(C.growthReward({from:growth.to,to:growth.to},{weapon:'pierce'}),null);
assert.equal(C.growthReward({from:{attack:6,speed:6,heads:4},to:{attack:7,speed:6,heads:4}},{weapon:'pierce'}).sound,'build');
assert.deepEqual([0,3,6,10,12].map(attack=>C.appearance({attack,speed:0}).tier),[0,1,2,3,3]);
assert.deepEqual(copy(C.growthReward(evolution,{weapon:'pierce'}).levels),['攻击 Lv.3 → Lv.4']);
const reload={from:{attack:3,speed:1,heads:2},to:{attack:3,speed:2,heads:2}};
assert.deepEqual(copy(C.growthReward(reload,{weapon:'fan'}).levels),['攻速 Lv.2 → Lv.3']);
assert.deepEqual(copy(C.growthReward(growth,{weapon:'pierce'}).levels),[],'head count is not a fabricated combined level');
assert.equal(C.weaponPattern({attack:2,speed:2,weapon:'fan'}),'三联散射');
assert.equal(C.weaponPattern({attack:3,speed:2,weapon:'fan'}),'五联散射');
assert.equal(C.weaponPattern({attack:3,speed:1,weapon:'pierce'}),'单轨贯穿');
assert.equal(C.weaponPattern({attack:3,speed:2,weapon:'pierce'}),'双轨贯穿');
assert.equal(C.weaponPattern({attack:18,speed:18,weapon:'base'}),'单发弩');
assert.deepEqual([6,10,15,18].map(attack=>C.cannonForm({attack}).name),['守城炮','包铁重炮','远征重炮','王旗重炮']);
assert.equal(C.growthReward({from:{attack:9,speed:9,heads:4},to:{attack:10,speed:9,heads:4}},{weapon:'pierce'}).title,'包铁重炮成型');
assert.equal(C.growthReward({from:{attack:5,speed:5,heads:3},to:{attack:6,speed:5,heads:3}},{weapon:'pierce',battery:'bows'}).title,'守城炮已解锁','retaining bows must not announce an equipped cannon');

// Record actual drawing operations to prove visual differences, settle the
// assembly at the saved mounting points, and respect reduced motion.
function recorder(){
  const operations=[],ctx=new Proxy({measureText:t=>({width:String(t).length*7}),createPattern:()=>({})},{
    get:(o,k)=>o[k]??((...args)=>operations.push([k,...args])),
    set(o,k,v){operations.push(['style',k,v]);o[k]=v;return true;},
  });return {ctx,operations};
}
const base={...P.empty(),attack:0,speed:0,heads:1},royal={...base,attack:12,speed:12};
const low=recorder(),high=recorder();A.weapon(low.ctx,base,0,0);A.weapon(high.ctx,royal,0,0);
assert.notDeepEqual(low.operations,high.operations,'earned metal, braces and ratchets change the actual renderer');
assert.ok(high.operations.some(o=>o[0]==='style'&&o[1]==='fillStyle'&&o[2]===C.appearance(royal).metal));
const next=recorder();A.weapon(next.ctx,{...base,attack:1},0,0);
assert.notDeepEqual(low.operations,next.operations,'an ordinary strength upgrade adds visible weapon mass');
const K=vm.runInContext('KingdomSiegeArt',scope),sharedWeapon=K.weapon,shown=[];
try{K.weapon=(c,state)=>shown.push(copy(state));A.weapon(recorder().ctx,{...royal,weapon:'base'},0,0);A.weapon(recorder().ctx,{...royal,weapon:'pierce'},0,0);}
finally{K.weapon=sharedWeapon;}
assert.equal(shown[0].evolved,false,'base weapon never displays a second rail without a second projectile');
assert.equal(shown[1].evolved,true,'earned piercing evolution displays the real two rails');
const p={...base,...growth.to,weapon:'pierce'},heads=Array.from({length:2},()=>({angle:0,firedAt:-10}));
const frame=t=>{const r=recorder();A.weapon(r.ctx,p,0,0,1,0,heads,1,{growth,build:t});return r.operations;};
assert.notDeepEqual(frame(0),frame(1),'the second head unfolds instead of instantly appearing');
const reducedFrame=clock=>{const r=recorder();A.weapon(r.ctx,royal,0,0,1,0,[{angle:0,firedAt:clock}],clock,{growth,build:0,reduced:true});return r.operations;};
assert.deepEqual(reducedFrame(1),reducedFrame(2),'reduced motion freezes ratchets, recoil, flash and assembly');
const cannonFrame=attack=>{const r=recorder();A.weapon(r.ctx,M.loadout({...royal,heads:3,attack}),0,0,1,0,null,0,{reduced:true});return r.operations;};
assert.notDeepEqual(cannonFrame(6),cannonFrame(10));assert.notDeepEqual(cannonFrame(10),cannonFrame(15));assert.notDeepEqual(cannonFrame(15),cannonFrame(18),'earned cannon stages change the actual silhouette');

// All rendering operates on the saved real battle, never on damage/range rules.
const s=M.create(3,{...P.empty(),attack:7,speed:7,heads:3,weapon:'pierce',core:'return',item:'bomb'},'growth-feedback');
s.phase='wave';s.wave=1;M.spawn(s,{lane:'west',hp:500});M.makeMachine(s,{lane:'east',type:'supply',hp:900,horn:200});
for(let i=0;i<400;i++)M.advance(s,.02);
const before=copy(s),rect={x:0,y:0,w:667,h:375},view={x:0,y:0,k:1,squash:1};
for(const reduced of [false,true])A.battle(recorder().ctx,s,rect,{view,reduced});
assert.deepEqual(copy(s),before);
const planning=copy(s);planning.phase='workshop';planning.growth=growth;const planned=copy(planning);
for(const t of [1,.9,.5,.1,0])for(const reduced of [false,true])A.battle(recorder().ctx,planning,rect,{view,planning:true,growthFlash:t,reduced});
assert.deepEqual(copy(planning),planned);
const recovery=copy(s);recovery.phase='recovery';recovery.lastReward=80;recovery.transition=.7;const saved=copy(recovery);
A.battle(recorder().ctx,recovery,rect,{view});A.battle(recorder().ctx,recovery,rect,{view,reduced:true});assert.deepEqual(copy(recovery),saved);
await writeFile(new URL('../evidence/citadel-growth-feedback-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'renderer operation comparison, synthetic earned-change descriptions and real-model render immutability; not human enjoyment or physical-device performance',forms:[0,3,6,10].map(attack=>({attack,...C.appearance({attack,speed:attack})})),checks:['small upgrades and milestones have distinct factual feedback','weapon-specific evolution descriptions','four persistent arrow-strength appearances','new-head assembly differs then settles without mutating mounts','reduced motion freezes mechanical movement, recoil and flash','actual battle, recovery and assembly drawing leave saved combat exact']},null,2)+'\n');
console.log('Citadel growth feedback: earned forms, assembly, truthful changes, reduced motion and exact combat state passed.');
