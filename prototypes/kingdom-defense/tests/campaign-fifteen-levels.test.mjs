import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import vm from 'node:vm';
const c=JSON.parse(await readFile(new URL('../config/game.json',import.meta.url)));assert.equal(c.levels.length,15);
const e=vm.createContext({});for(const f of ['wave-schedule.js','collision-geometry.js','enemy-animation.js','home-damage.js','core/combat-rules.js','core/tower-actions.js','core/wave-rules.js','core/projectile-rules.js','core/outcome-rules.js','core/enemy-rules.js','core/tower-fire.js','core/barracks-rules.js','core/game-runtime.js'])vm.runInContext(await readFile(new URL('../../homestead/'+f,import.meta.url),'utf8'),e);
for(const [i,l] of c.levels.slice(5).entries()){
 const s=e.createDefenseState(i+5,{...l,cells:[],obstacles:[],waves:l.waves.length},l),rules={tileSize:60,towers:c.towers,enemies:c.enemies};
 for(const w of l.waves)for(const spawn of w.spawns){assert.ok(c.enemies[spawn.enemy]);if(spawn.route)assert.ok(l.paths?.[spawn.route]);}
 while(!s.done){if(s.phase==='build'){for(let k=0;k<l.slots.length;k++){if(s.coins>=60&&!s.towers.some(t=>t.slot===k))e.buildTower(s,k,'archer',c.towers);}assert.ok(e.beginDefenseWave(s));}let steps=0;while(s.phase==='wave'&&!s.done&&steps++<12000)e.advanceDefenseGame(s,.05,rules);assert.ok(steps<12000,`${l.name} stuck`);}
 assert.ok(s.done,`${l.name} terminates`);
 for(const [route,path] of Object.entries(l.paths??{main:l.path})){
  const ghost={a:{speed:100},d:e.defensePathGeometry(path).total-45,slow:0,facing:1,...(l.paths?{route}:{})};
  const contact={l:{path:l.path,paths:l.paths},levelConfig:l,enemies:[ghost],lives:10,done:false};
  e.advanceDefenseEnemies(contact,.5,60);assert.equal(contact.lives,9,`${l.name} ${route} 到达城堡扣血`);
 }
}
console.log('十关引擎模拟可结束；不代表平衡或真机验收');
