import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const engine=vm.createContext({});
for(const file of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])
 vm.runInContext(await readFile(new URL('../../homestead/'+file,import.meta.url),'utf8'),engine);
const level={path:[[0,0],[300,0]],slots:[[0,0]],initialCoins:200,initialLives:10,hpMultiplier:1,waves:[{reward:0,spawns:[]}]};
function setup(attack){
 const game=engine.createDefenseState(0,{...level,cells:[],obstacles:[],waves:1},level);
 const towers={test:{cost:0,levels:[attack]}};
 const tower=engine.buildTower(game,0,'test',towers).tower;tower.spearShots=2;game.spearTower=tower;
 const enemies=[50,70].map(d=>{const enemy=engine.spawnDefenseEnemy(game,{sprite:'goblin',hp:1000,speed:0,reward:0});enemy.d=d;return enemy;});
 return {game,towers,enemies};
}
const direct=setup({attack:'pierce',attribute:'piercing',damage:20,range:200,interval:1,pierce:{halfWidth:30,targets:2,secondaryDamage:.5}});
const fired=[];engine.advanceDefenseGame(direct.game,.01,{tileSize:60,towers:direct.towers,enemies:{}},event=>fired.push(event));
assert.deepEqual(direct.enemies.map(enemy=>enemy.hp),[970,985],'穿刺塔本次普通攻击与额外一击分别按首目标和次目标伤害结算');
assert.equal(direct.game.spearStats.damage,15,'只归因额外一击造成的实际伤害');
assert.equal(fired.filter(event=>event.kind==='fired'&&event.shot.spearBonus).length,1);
const splash=setup({attack:'splash',attribute:'blast',damage:20,range:200,interval:1,projectileSpeed:1000,projectileLifetime:3,splashRadius:40});
const flag=engine.spawnDefenseEnemy(splash.game,{sprite:'flag',hp:1000,speed:0,reward:0,bannerProtection:{range:100,reduction:.3}});flag.d=90;
const events=[];for(let tick=0;tick<30;tick++)engine.advanceDefenseGame(splash.game,.01,{tileSize:60,towers:splash.towers,enemies:{}},event=>events.push(event));
assert.ok(events.some(event=>event.kind==='impact'&&event.shot.spearBonus),'额外炮弹独立命中并产生爆炸');
assert.ok(Math.abs(splash.enemies[0].hp-979)<1e-8&&Math.abs(splash.enemies[1].hp-979)<1e-8,'普通与额外爆炸均按旗手保护结算');
assert.ok(Math.abs(splash.game.spearStats.damage-24)<1e-8,'额外爆炸伤害包括受保护敌人及旗手，不计普通炮弹');
console.log('黄金枪穿刺与范围攻击结算通过');
