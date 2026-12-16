import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const root=new URL('../../homestead/',import.meta.url);
const config=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url),'utf8'));
const engine=vm.createContext({assert,config});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js']){
 vm.runInContext(await readFile(new URL(file,root),'utf8'),engine);
}
vm.runInContext(`
const basePath=[[0,100],[900,100]],paths={main:basePath,near:[[0,123],[900,123]],far:[[0,166],[900,166]]};
const fixture={initialCoins:1000,initialLives:10,hpMultiplier:1,waves:[{reward:0,spawns:[]}],
 enemyModifiers:{brute:{damageReductionByAttribute:{piercing:.3}}}};
const rules={tileSize:60,towers:config.towers,enemies:config.enemies};
let game;
function resetFixture(){
 game=createDefenseState(0,{path:basePath,paths,slots:[[70,100],[100,200]],cells:[],obstacles:[],waves:1},fixture);
}
function enemy(distance,id='brute',route='main'){
 const unit=spawnDefenseEnemy(game,{...config.enemies[id],speed:0},route);
 unit.d=distance;
 return unit;
}
const delta=1/60;
const close=(actual,expected,message)=>assert.ok(Math.abs(actual-expected)<1e-8,message);
for(const [type,spec] of Object.entries(config.towers)){
 resetFixture();
 const built=buildTower(game,0,type,config.towers);
 assert.ok(built.ok);
 assert.equal(spec.levels.length,3);
 assert.ok(spec.levels.every(level=>level.range>0&&level.interval>0&&(level.attack==='mark'?level.markMultiplier>1:level.attribute&&level.damage>0)));
 for(const level of spec.levels.slice(1)) assert.ok(upgradeTower(game,built.tower,config.towers).ok);
 assert.equal(game.coins,1000-spec.cost-spec.levels[1].upgradeCost-spec.levels[2].upgradeCost);
 assert.equal(upgradeTower(game,built.tower,config.towers).reason,'max-level');
}

resetFixture();
const near=enemy(104),middle=enemy(146),last=enemy(170),further=enemy(193),outside=enemy(130,'brute','far');
const {tower}=buildTower(game,0,'ballista',config.towers);
const bolts=[];
stepDefenseGame(game,delta,rules,event=>{if(event.kind==='direct-hit')bolts.push(event);});
assert.equal(bolts.length,2,'一级弩炮只命中线上最近两敌');
close(near.hp,190-34*.895,'弩炮穿透重甲的 65% 穿刺抗性');
close(middle.hp,190-34*.45*.895,'贯穿后续目标为 45% 伤害');
assert.equal(last.hp,190);
assert.equal(outside.hp,190,'直线范围之外的敌人不受伤');
upgradeTower(game,tower,config.towers);upgradeTower(game,tower,config.towers);
tower.cool=0;bolts.length=0;
stepDefenseGame(game,delta,rules,event=>{if(event.kind==='direct-hit')bolts.push(event);});
assert.equal(bolts.length,3,'三级弩炮最多命中三敌');
assert.ok(last.hp<190);
assert.equal(further.hp,190);

resetFixture();
const center=enemy(150),wing=enemy(145,'raider','near'),outsideCone=enemy(150,'brute','far'),behind=enemy(40,'raider');
buildTower(game,0,'flame',config.towers);
stepDefenseGame(game,delta,rules,()=>{});
assert.equal(center.hp,182,'喷火每次命中扣 8，穿刺抗性不减免火焰');
assert.equal(wing.hp,87,'扇内同时命中多个敌人');
assert.equal(behind.hp,95,'扇形只打前方');
assert.equal(outsideCone.hp,190);
stepDefenseGame(game,.399,rules,()=>{});
assert.equal(center.hp,182,'0.4 秒之前未重复结算');
wing.d=22;
stepDefenseGame(game,.001,rules,()=>{});
assert.equal(center.hp,174,'喷火每 0.4 秒结算');
assert.equal(wing.hp,87,'离开喷射范围以后不会持续掉血');

resetFixture();
const primary=enemy(140),left=enemy(130),right=enemy(153,'brute','near'),spared=enemy(151,'brute','far');
game.focus=primary;
const mage=buildTower(game,0,'mage',config.towers).tower;
upgradeTower(game,mage,config.towers);upgradeTower(game,mage,config.towers);
for(let frame=0;frame<45;frame++)stepDefenseGame(game,delta,rules,()=>{});
assert.equal(primary.hp,167,'冰霜属性不受穿刺抗性影响');
assert.ok(primary.slow>0&&left.nearbySlow>0&&right.nearbySlow>0,'第三级给主目标强减速并波及周围敌人');
assert.equal(left.hp,190);
assert.equal(right.hp,190,'波及只减速');
assert.equal(spared.nearbySlow,undefined);

resetFixture();
const barracks=buildBarracks(game,1,config.barracks).barracks;
barracks.pending.push({index:2,remaining:3});barracks.soldiers.pop();
for(const upgrade of config.barracks.upgrades)assert.ok(upgradeBarracks(game,barracks,upgrade).ok);
assert.equal(barracks.level,2);
assert.equal(barracks.spec.respawnTime,4);
assert.equal(barracks.pending[0].remaining,2,'已在等待的士兵按剩余进度加快补员');
`,engine);

console.log('五塔三级、穿刺抗性与破甲、直线衰减、喷火节奏、冰霜扩散和兵营补员通过');
