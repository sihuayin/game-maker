import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {model} from './helpers/citadel-simulation.mjs';
const {C,M,P}=await model(),copy=x=>JSON.parse(JSON.stringify(x));
const armed={...P.empty(),attack:6,speed:5,heads:3,weapon:'base',core:'none',item:'none',battery:'bows'};
function battle(gear={}){const s=M.create(3,{...armed,...gear},'feedback');s.routeVersion=1;s.phase='wave';s.wave=1;s.cooldown=999;s.guardCooldown=999;s.queue=[{at:999,lane:'west',hp:1}];return s;}
function car(s,lane='west',extra={}){const m=M.makeMachine(s,{type:'supply',lane,d:M.route(s,lane).length-220,hp:50000,shield:5000,horn:5000,...extra});m.speed=0;return m;}
const tick=(s,n=1)=>{for(let i=0;i<n;i++)M.advance(s,.02);};
const part=(m,kind)=>m.parts.find(p=>p.kind===kind);

const blocked=battle(),front=car(blocked);tick(blocked,2);const other=car(blocked,'west',{d:M.route(blocked,'west').length-260});
const before=copy(blocked),aims=M.aiming(blocked);assert.ok(aims.length);assert.ok(aims.every(a=>a.target.id===part(front,'hull').id));
assert.ok(aims.every(a=>a.shield?.id===part(front,'shield').id&&!a.through));assert.match(M.aimNotice(blocked).text,/瞄准车架 · 木盾挡路/);
assert.ok(!aims.some(a=>a.target.id===part(other,'hull').id),'unassigned same-kind components are never presented as aimed');
for(const a of aims){const dx=a.intercept.x-a.shield.x,dy=a.intercept.y-a.shield.y,c=Math.cos(-a.shield.angle),v=Math.sin(-a.shield.angle);assert.ok(Math.abs(dx*c-dy*v)<=a.shield.w/2+2.000001&&Math.abs(dx*v+dy*c)<=a.shield.h/2+2.000001,'shield marker lies on actual rotated collision rectangle');}
for(let i=0;i<5;i++){M.aiming(blocked);M.aimNotice(blocked);}assert.deepEqual(copy(blocked),before,'reading markers changes no combat or RNG');
M.damage(blocked,part(front,'shield'),1e6,{kind:'guard'});tick(blocked);
assert.ok(M.aiming(blocked).filter(a=>a.target.id===part(front,'hull').id).every(a=>!a.shield));assert.match(M.dismantleNotice(blocked).text,/盾已破/);
const rounded=copy(blocked);rounded.clock=2.299999999;rounded.events=[{kind:'part-destroyed',part:'shield',lane:'west',at:2.3}];assert.match(M.dismantleNotice(rounded).text,/盾已破/,'centisecond event rounding cannot hide the first feedback frame');rounded.events[0].at=2.32;assert.equal(M.dismantleNotice(rounded),null,'actual future events remain hidden');

// Prospective collision and subsequent real projectile agree: ordinary arrows
// stop on wood, while the first evolved piercing rail reaches the chassis.
for(const [weapon,through]of [['base',false],['pierce',true]]){
 const s=battle({weapon}),m=car(s);tick(s,5);const a=M.aiming(s)[0];assert.equal(a.through,through);
 s.cooldown=0;let saw=false;for(let i=0;i<70;i++){tick(s);if(s.bullets.length){saw=true;s.cooldown=999;}}
 assert.ok(saw);assert.ok(part(m,'shield').hp<5000);assert.equal(part(m,'hull').hp<50000,through);
}
const cannon=battle({battery:'mixed',weapon:'pierce'});car(cannon);cannon.cannonReadyAt=999;tick(cannon);
assert.equal(M.aiming(cannon).find(a=>a.head===0).through,false,'cannon does not inherit the equipped bow piercing rule');
const legacyMissile=battle({weapon:'pierce',rockets:{version:1,ammo:3,rng:2,misses:0,boxes:1}});car(legacyMissile);tick(legacyMissile);assert.equal(M.aiming(legacyMissile).find(a=>a.head===0).through,false);

// Focus is an intention, not a promise to ignore urgent infantry or geometry.
const focus=battle({weapon:'pierce'}),vehicle=car(focus);tick(focus,3);M.focus(focus,'horn');
assert.equal(M.aiming(focus).length,0,'old aim is omitted during a target change');tick(focus);
assert.ok(M.aiming(focus).every(a=>a.target.kind==='horn'));assert.match(M.aimNotice(focus).text,/转向号角/);
tick(focus,40);assert.match(M.aimNotice(focus).text,/瞄准号角/);
M.damage(focus,part(vehicle,'horn'),1e6,{kind:'guard'});tick(focus);
assert.ok(M.aiming(focus).every(a=>a.target.kind==='hull'));assert.match(M.dismantleNotice(focus).text,/停止增援/);
M.spawn(focus,{lane:'west',d:M.route(focus,'west').length-90,hp:1000});focus.enemies.at(-1).speed=0;tick(focus);
assert.ok(M.aiming(focus).every(a=>!a.target.kind),'nearest troops actually retake the guns');assert.equal(M.aimNotice(focus),null);
focus.phase='workshop';assert.deepEqual(copy(M.aiming(focus)),[]);

// Both cannon target selection and the drawing-only observer must leave every
// saved field exactly equal to the prior release, including deterministic IDs.
const oldScope=vm.createContext({});for(const name of ['config','model','progress'])vm.runInContext(execFileSync('git',['show',`5bc5c440:prototypes/kingdom-defense/citadel/${name}.js`],{encoding:'utf8'}),oldScope);
const old=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',oldScope),continuations=[];
for(const battery of ['bows','mixed'])for(const level of [8,6,14]){
 const p={...old.P.empty(),attack:9,speed:8,heads:4,...old.C.loadouts.control,battery,rockets:{...old.C.rocketStock(2),boxes:1}};
 const a=old.M.create(level,p,'frozen',2);old.M.begin(a,p);for(let i=0;i<700;i++)old.M.advance(a,.02);const b=M.restore(copy(a));
 for(let i=0;i<1800;i++){M.aiming(b);M.aimNotice(b);old.M.advance(a,.02);tick(b);assert.deepEqual(copy(b),copy(a),`${battery}/${level+1}, frame ${i}`);}
 continuations.push({formation:battery,level:level+1,frames:1800});
}

const scope=vm.createContext({});for(const f of ['citadel/config','citadel/model','citadel/progress','kingdom-ui-skin','siege/art','citadel/art'])vm.runInContext(await readFile(new URL(`../${f}.js`,import.meta.url),'utf8'),scope);
const A=vm.runInContext('CitadelArt',scope),labels=[],ctx=new Proxy({measureText:t=>({width:String(t).length*7}),createPattern:()=>({}),fillText(t){labels.push(String(t));}},{get:(o,k)=>o[k]??(()=>{})});
for(const state of [blocked,cannon,focus])for(const reduced of [false,true]){const prior=copy(state);A.battle(ctx,state,{x:0,y:0,w:568,h:320},{view:{x:0,y:0,k:1,squash:1},reduced});assert.deepEqual(copy(state),prior);}
const out=new URL('../evidence/citadel-battle-feedback-validation-2026-12-10/',import.meta.url);await mkdir(out,{recursive:true});
await writeFile(new URL('aim-feedback.json',out),JSON.stringify({method:'Rotated collision fixtures, actual arrows, focus/urgent-target transitions, read-only rendering and framewise comparison to 5bc5c440. No human comprehension or phone claim.',continuations,checks:['only current head targets receive aim markers','same-kind unassigned machine is unmarked','block marker intersects actual rotated shield geometry','ordinary versus piercing collision agrees with real damage','cannon and v1 missile never inherit piercing','target change and turn omit stale aim, destroyed horn falls back','urgent infantry retake weapons without misleading part highlight','markers, notices and reduced-effects renderer never mutate battle','six prior-release continuations remain framewise exact']},null,2)+'\n');
console.log('Citadel battle feedback: factual aim/occlusion, physical arrows, target switches and six frozen live continuations passed.');
