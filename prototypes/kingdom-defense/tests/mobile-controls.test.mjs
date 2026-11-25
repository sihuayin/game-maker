import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const world=vm.createContext({});
vm.runInContext(await readFile(new URL('../../homestead/core/barracks-rules.js',import.meta.url),'utf8'),world);
vm.runInContext(await readFile(new URL('../touch-controls.js',import.meta.url),'utf8'),world);
const rect={left:-200,top:90,width:660,height:363};
const point=world.mapPointFromClient(70.6,245.1,rect,1000,550);
assert.ok(Math.abs(point.x-410)<1 && Math.abs(point.y-235)<1,'横向滚动后仍正确映射战场坐标');
assert.equal(world.nearestBuildSlot([[400,235],[425,235]],point,660,1000),0,'触摸区域重叠时选最近的建造位');
assert.equal(world.nearestBuildSlot([[400,235]],{x:430,y:235},390,1000),0,'缩小显示时保持手指可点范围');
assert.equal(world.nearestBuildSlot([[400,235]],{x:500,y:235},390,1000),-1,'远离建造位不应误选');
assert.equal(world.nearestBuildSlot([[400,235]],{x:404,y:179},950,1000,[0]),0,'放大时点塔身上部也可以选中建筑');
assert.equal(world.nearestBuildSlot([[400,235]],{x:404,y:179},950,1000),-1,'空地只响应地基本身');
for(const scale of [.29,.44,.73,1.16]){
 assert.equal(world.nearestBuildSlot([[400,235]],{x:400+21/scale,y:235},1000*scale,1000),0,'横屏地块接受中心以外 21 个屏幕像素的点按');
 assert.equal(world.nearestBuildSlot([[400,235]],{x:400+37/scale,y:235},1000*scale,1000),-1,'明显远离地块时不会误选');
}
assert.equal(world.mapPointFromClient(0,0,{left:0,top:0,width:0,height:0},1000,550),null);
const state={l:{path:[[0,100],[500,100]]}};
const near=world.mobileRallyPoint(state,{x:200,y:140},390,1000);
assert.equal(near.y,100,'手机点击道路附近可吸附到道路');
const far=world.mobileRallyPoint(state,{x:200,y:180},390,1000);
assert.equal(far.y,180,'远离道路的点击不应被吸附');
console.log('手机战场坐标、触摸目标与集结吸附通过');
