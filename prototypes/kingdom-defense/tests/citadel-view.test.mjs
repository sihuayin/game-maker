import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const f of ['kingdom-hud.js','citadel/config.js','citadel/view.js'])vm.runInContext(await readFile(new URL('../'+f,import.meta.url),'utf8'),scope);
const {C,V}=vm.runInContext('({C:CitadelConfig,V:CitadelView})',scope),copy=v=>JSON.parse(JSON.stringify(v));
const placements=[];
for(const [width,height]of [[568,320],[667,375],[896,414],[1280,720],[390,844]])for(const level of C.levels){
  const insets={left:width>800?34:0,right:0,bottom:4,capsule:{left:width-94,right:width-10,top:4,bottom:32}};
  const camera=V.create(level.home),ui=V.layout(width,height,insets,{level:C.levels.indexOf(level),wave:0},false),v=V.viewport(ui.frame,ui.safe,camera);
  assert.ok(v.k>=.9,'default sprite sizes do not collapse on short screens');assert.equal(v.squash,1,'world is no longer vertically compressed');
  const home=V.project(v,level.home);assert.ok(home.x>=ui.frame.x&&home.x<=ui.frame.x+ui.frame.w);assert.ok(home.y>=ui.frame.y&&home.y<=ui.frame.y+ui.frame.h);
  if(!level.lanes.includes('west'))assert.ok(home.x-ui.safe.x>=70*v.k&&home.x-ui.safe.x<=130*v.k,'castle docks beside the empty left side with room for its full body');
  if(!level.lanes.includes('east'))assert.ok(ui.safe.x+ui.safe.w-home.x>=70*v.k&&ui.safe.x+ui.safe.w-home.x<=130*v.k,'empty right side gives its width to incoming roads');
  if(!level.lanes.includes('south'))assert.ok(ui.safe.y+ui.safe.h-home.y>=110*v.k&&ui.safe.y+ui.safe.h-home.y<=140*v.k,'castle and label stay above the bottom controls');
  placements.push({width,height,level:C.levels.indexOf(level)+1,scale:v.k,castle:home,dock:copy(camera.dock),arena:copy(camera.arena)});
  for(const p of [level.home,{x:77,y:112},{x:1000,y:570}]){const actual=V.unproject(v,V.project(v,p));assert.ok(Math.hypot(actual.x-p.x,actual.y-p.y)<1e-8,'render and hit-test coordinates round trip');}
  const tools=ui.hud.buttons.filter(b=>['pause','speed','sound','zoom'].includes(b.id));
  assert.ok(tools.find(b=>b.id==='pause').x>tools.find(b=>b.id==='sound').x,'published mode tool order');
  assert.ok(ui.hud.buttons.find(b=>b.id==='levels').x<tools.find(b=>b.id==='pause').x);
  for(const b of ui.hud.buttons)assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=width+1&&b.y+b.h<=height+1,'controls remain inside the screen');
  const start={...camera};V.pan(camera,1e5,1e5,ui.frame,ui.safe);let edge=V.viewport(ui.frame,ui.safe,camera);
  const a=camera.arena,horizontal=camera.dock.x?ui.safe:ui.frame,vertical=camera.compact||camera.dock.y?ui.safe:ui.frame;
  assert.ok(V.bounds(edge,horizontal).left<=a.left+1e-8,'panning reaches the occupied field left edge');
  assert.ok(V.bounds(edge,vertical).top<=a.top+1e-8,'panning reaches the occupied field top edge');
  V.pan(camera,-2e5,-2e5,ui.frame,ui.safe);edge=V.viewport(ui.frame,ui.safe,camera);
  assert.ok(V.bounds(edge,horizontal).right>=a.right-1e-8,'rightmost road remains reachable');
  assert.ok(V.bounds(edge,vertical).bottom>=a.bottom-1e-8,'bottom road remains reachable');
  Object.assign(camera,start);const saved=copy(camera);camera.fit=true;const fit=V.viewport(ui.frame,ui.safe,camera);
  assert.ok(fit.k<=v.k);assert.ok(a.w*fit.k<=ui.safe.w+1e-8&&a.h*fit.k<=ui.safe.h+1e-8,'full map fits actual occupied roads, rather than empty land');
  const shown=V.bounds(fit,ui.safe);assert.ok(shown.left<=a.left+1e-8&&shown.right>=a.right-1e-8&&shown.top<=a.top+1e-8&&shown.bottom>=a.bottom-1e-8);
  V.pan(camera,200,100,ui.frame,ui.safe);camera.fit=false;assert.deepEqual(copy(camera),saved,'full-map observation does not overwrite magnified position');
  V.center(camera,{x:500,y:300},ui.frame,ui.safe);assert.equal(camera.fit,false);
  V.center(camera,level.home,ui.frame,ui.safe);assert.deepEqual(copy(V.project(V.viewport(ui.frame,ui.safe,camera),level.home)),copy(home),'return-home restores directional framing after a pan');
}
// Future top-entry variants use the same rule without changing game geometry.
const top=V.create({x:520,y:300},['west','east','south']),ui=V.layout(667,375,{},{level:0,wave:0},false),v=V.viewport(ui.frame,ui.safe,top);
assert.equal(top.dock.y,'top');assert.ok(V.project(v,top.home).y-ui.safe.y<=220*v.k,'top docking reserves the horizontal roads that curve behind the castle');
await writeFile(new URL('../evidence/citadel-space-view-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'75 deterministic viewport and inverse-touch layouts, five screen shapes × fifteen existing maps; no combat relocation, physical device or human preference results',checks:['castle docks toward empty sides','space reserved for full castle and bottom label','occupied roads remain reachable by dragging','full map crops only empty land and keeps its old zoom position','project/unproject round trip','return-home restores directional docking','opposite top-entry variant'],placements},null,2)+'\n');
console.log('Citadel view: 75 directional layouts, empty-side docking, occupied field pan/fit, home reset and exact touch projection passed.');
