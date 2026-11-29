import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root='prototypes/kingdom-defense/';
const config=JSON.parse(fs.readFileSync(root+'config/game.json','utf8'));
for(const [kind,entries,prop] of [['enemy',config.enemies,'walk'],['tower',config.towers,'animation']]) for(const [id,spec] of Object.entries(entries)){
  const anim=spec[prop];assert.equal(anim.frames.length,4,`${id} frames`);assert(anim.fps>0);for(const name of anim.frames)assert(fs.existsSync(root+'assets/'+name+'.png'),`${kind} ${id}: ${name}`);
}
const context=vm.createContext({});vm.runInContext(fs.readFileSync('prototypes/homestead/enemy-animation.js','utf8'),context);
for(const e of Object.values(config.enemies)){
 assert.equal(context.enemyWalkFrame(e,0),e.walk.frames[0]);
 assert.equal(context.enemyWalkFrame(e,1/e.walk.fps),e.walk.frames[1]);
 assert.equal(context.enemyWalkFrame(e,4/e.walk.fps),e.walk.frames[0]);
}
for(const [name,actions] of Object.entries(config.actions)) for(const [action,animation] of Object.entries(actions)){
 assert.equal(animation.frames.length,4,`${name}/${action} 需要四帧`);
 const frames=animation.frames.map(frame=>fs.readFileSync(root+'assets/'+frame+'.png'));
 assert.ok(frames.some(frame=>!frame.equals(frames[0])),`${name}/${action} 帧不能完全相同`);
}
for(const [name,tower] of Object.entries(config.towers)) for(const direction of ['east','west','south','north']) {
 const frames=tower.directions[direction].frames;
 assert.equal(frames.length,4,`${name}/${direction} 四帧`);
 const poses=frames.map(frame=>fs.readFileSync(root+'assets/'+frame+'.png'));
 if(tower.unlockAt)for(const [index,pose] of poses.entries()){
  assert.ok(poses.slice(0,index).every(previous=>!pose.equals(previous)),`${name}/${direction} 每帧使用独立姿态`);
  assert.deepEqual([pose.readUInt32BE(16),pose.readUInt32BE(20)],[192,192]);
 }
}
for(const [names,prefix,suffix,width,height] of [
 [[...new Set(Object.values(config.enemies).map(enemy=>enemy.sprite))],'portrait-','',72,64],
 [[...new Set(Object.values(config.enemies).map(enemy=>enemy.sprite)),'soldier'],'animation/','-idle',192,192]
])for(const name of names){
 const png=fs.readFileSync(`${root}assets/${prefix}${name}${suffix}.png`);
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height],`${name} 的占位尺寸与实际 PNG 一致`);
}
console.log('动作资源引用、帧数及行走循环检查通过；视觉质量仍需游戏内验收');
