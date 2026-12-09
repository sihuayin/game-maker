// Disposable engine experiment, not production code or a visual playtest.
import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import vm from 'node:vm';
const shared=new URL('../../../prototypes/homestead/',import.meta.url),root=new URL('../../../prototypes/kingdom-defense/',import.meta.url);
const files=['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'];
const opts=JSON.parse(process.argv[2]||'{}'),world=vm.createContext({}),hashes={};
for(const file of files){let s=await readFile(new URL(file,shared),'utf8');hashes[file]=createHash('sha256').update(s).digest('hex');
 if(file==='core/enemy-rules.js'){const old='if (!enemy.blockedBy) enemy.d += enemy.a.speed * dt * factor;';if(!s.includes(old))throw Error('移动规则已变化');s=s.replace(old,'testbedMove(state,enemy,dt,factor);');}
 if(file==='core/combat-rules.js'){const old='target.hp -= combatDamageAmount(isEnemy ? target.a : null, shot);';if(!s.includes(old))throw Error('伤害规则已变化');s=s.replace(old,'target.hp -= testbedDamage(target,shot,isEnemy);');}
 if(file==='core/game-runtime.js'){const old="if (state.barracks.length) advanceBarracks(state, dt, positionOf, emit);";if(!s.includes(old))throw Error('运行时规则已变化');s=s.replace(old,'testbedMark(state,dt,positionOf);\n  '+old);
 const direct='for (const [index, target] of targets.entries()) {',splash='for (const target of targets) {';
 if(!s.includes(direct)||!s.includes(splash))throw Error('攻击结算已变化');
 s=s.replace(direct,'testbedSnapshot(state,targets,positionOf);\n    '+direct).replace(splash,'testbedSnapshot(state,targets,positionOf);\n    '+splash);
 s=s.replaceAll("if (defeated > 1) emit({ kind: 'multi-kill'","testbedSnapshotClear();\n    if (defeated > 1) emit({ kind: 'multi-kill'");}
 vm.runInContext(s,world,{filename:file});}
vm.runInContext(`var experimentState=null,experimentTime=0,experimentEvents=[],experimentSnapshot=null;
function testbedSnapshot(s,targets,positionOf){const flags=s.enemies.filter(e=>!e.remove&&e.hp>0&&e.a.sprite==='banner').map(e=>positionOf(e));experimentSnapshot=new Map(targets.map(t=>{if(!t.a||t.a.sprite==='banner')return [t,false];const p=positionOf(t);return [t,!!p&&flags.some(f=>f&&Math.hypot(f.x-p.x,f.y-p.y)<=s.testParameters.bannerRange)]}));}
function testbedSnapshotClear(){experimentSnapshot=null;}
function testbedMove(s,e,dt,factor){const b=s.testBarrier;if(e.blockedBy)return;const speed=e.a.speed*dt*factor;if(b.hp>0&&e.d<=b.distance&&e.d+speed>=b.distance){e.d=b.distance;e.barrierCooldown=(e.barrierCooldown??0)-dt;if(e.barrierCooldown<=0){e.barrierCooldown=e.a.attackInterval??1;const old=b.hp;b.hp=Math.max(0,b.hp-(e.a.sprite==='engineer'?b.engineerDamage:b.normalDamage));experimentEvents.push({time:experimentTime,kind:b.hp?'barrier-hit':'barrier-broken',enemy:e.a.sprite,old,hp:b.hp});}}else e.d+=speed;}
function testbedMark(s,dt,positionOf){for(const e of s.enemies)e.mark=Math.max(0,(e.mark??0)-dt);for(const t of s.testMarkers){t.cool-=dt;if(t.cool>0)continue;const [x,y]=s.l.slots[t.slot];const target=selectCombatTarget(null,s.enemies,e=>{if(!e||e.remove)return false;const p=positionOf(e);return p&&Math.hypot(p.x-x,p.y-y)<=s.testParameters.markRange});if(target){target.mark=s.testParameters.markDuration;t.cool=s.testParameters.markInterval;experimentEvents.push({time:experimentTime,kind:'mark',target:target.a.sprite,d:target.d});}}}
function testbedDamage(target,shot,isEnemy){let base=combatDamageAmount(isEnemy?target.a:null,shot);if(!isEnemy||!experimentState)return base;const s=experimentState,path=target.route===undefined?s.l.path:s.l.paths[target.route],p=positionAlongPath(path,target.d);const protectedBy=experimentSnapshot?.has(target)?experimentSnapshot.get(target):target.a.sprite!=='banner'&&p&&s.enemies.some(e=>{if(e===target||e.remove||e.hp<=0||e.a.sprite!=='banner')return false;const ep=positionAlongPath(e.route===undefined?s.l.path:s.l.paths[e.route],e.d);return ep&&Math.hypot(ep.x-p.x,ep.y-p.y)<=s.testParameters.bannerRange});const marked=target.mark>0;const damage=base*(protectedBy?1-s.testParameters.bannerReduction:1)*(marked?s.testParameters.markMultiplier:1);experimentEvents.push({time:experimentTime,kind:'damage',target:target.a.sprite,source:shot.type??'soldier',base,protected:!!protectedBy,marked,damage,hpBefore:target.hp,hpAfter:target.hp-damage});return damage;}
`,world);
const data=await readFile(new URL('config/game.json',root),'utf8'),content=JSON.parse(data);hashes.config=createHash('sha256').update(data).digest('hex');hashes.testbed=createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex');
const p={bannerRange:opts.bannerRange??100,bannerReduction:opts.bannerReduction??.3,markRange:opts.markRange??150,markDuration:opts.markDuration??2,markInterval:opts.markInterval??1,markMultiplier:opts.markMultiplier??1.3,engineerDamage:opts.engineerDamage??25};
const original=content.levels[0],wave={reward:50,spawns:opts.spawns??[{enemy:'banner',at:0},{enemy:'goblin',at:.2},{enemy:'engineer',at:1},{enemy:'raider',at:2}]};
const waves=opts.waves??[wave];const level={...original,initialCoins:300,initialLives:10,hpMultiplier:1,waves,countdown:{enabled:false},cleanWaveBonus:0};const base={path:level.path,slots:level.slots,cells:[],obstacles:[],waves:waves.length};
const enemies={...content.enemies,banner:{...content.enemies.raider,sprite:'banner'},engineer:{...content.enemies.raider,sprite:'engineer'}};const rules={tileSize:60,towers:content.towers,enemies};
const specs=opts.scenarios??['archer','archer-marker','cannon','barracks'];let results=[];
for(const scenario of specs){const s=world.createDefenseState(0,base,level);s.testBarrier={distance:250,hp:120,normalDamage:10,engineerDamage:p.engineerDamage};s.testParameters=p;s.testMarkers=[];s.coins-=40;
 const type=scenario==='cannon'?'cannon':'archer';let result=world.buildTower(s,0,type,content.towers);if(!result.ok)throw Error('无法建塔');
 if(scenario==='archer-marker'){if(s.coins<100)throw Error('金币不足');s.coins-=100;s.testMarkers.push({slot:1,cool:0});}
 if(scenario==='archer-pair'){result=world.buildTower(s,1,'archer',content.towers);if(!result.ok)throw Error('无法建第二箭塔');}
 if(scenario==='barracks'){result=world.buildBarracks(s,1,content.barracks);if(!result.ok)throw Error('无法建兵营');}
 world.experimentEvents=[];world.experimentTime=0;world.experimentState=s;
 for(let waveIndex=0;waveIndex<waves.length&&!s.done;waveIndex++){
 if(!world.beginDefenseWave(s))throw Error('无法开波');
 for(let i=0;i<20000&&s.phase==='wave'&&!s.done;i++){world.experimentTime+=.05;world.advanceDefenseGame(s,.05,rules,e=>{if(['fired','goal-contact','soldier-hurt','soldier-hit','wave-ended','finished'].includes(e.kind))world.experimentEvents.push({time:world.experimentTime,wave:s.wave,kind:e.kind,target:e.target?.a?.sprite??e.enemy?.a?.sprite,targetHp:e.target?.hp??e.enemy?.hp,soldierHp:e.soldier?.hp,source:e.tower?.type,lives:s.lives,coins:s.coins,barrier:s.testBarrier.hp});});}}
 if(!s.done)throw Error('试验未结束');results.push({scenario,lives:s.lives,coins:s.coins,barrier:s.testBarrier.hp,events:world.experimentEvents});}
console.log(JSON.stringify({notice:'隔离内存补丁，参数和敌人均为测试占位；没有正式视觉与触控。标记优先最高行进距离；伤害先算现有抗性，再计算旗手减伤及标记倍率，仅作候选。',parameters:p,hashes,results},null,2));
