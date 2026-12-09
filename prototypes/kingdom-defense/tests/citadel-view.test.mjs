import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const f of ['kingdom-hud.js','citadel/config.js','citadel/view.js'])vm.runInContext(await readFile(new URL('../'+f,import.meta.url),'utf8'),scope);
const {C,V}=vm.runInContext('({C:CitadelConfig,V:CitadelView})',scope),copy=v=>JSON.parse(JSON.stringify(v));
for(const [width,height]of [[568,320],[667,375],[896,414],[1280,720],[390,844]])for(const level of C.levels){
  const insets={left:width>800?34:0,right:0,bottom:4,capsule:{left:width-94,right:width-10,top:4,bottom:32}};
  const camera=V.create(level.home),ui=V.layout(width,height,insets,{level:C.levels.indexOf(level),wave:0},false),v=V.viewport(ui.frame,ui.safe,camera);
  assert.ok(v.k>=.9,'default sprite sizes do not collapse on short screens');assert.equal(v.squash,1,'world is no longer vertically compressed');
  const home=V.project(v,level.home);assert.ok(home.x>=ui.frame.x&&home.x<=ui.frame.x+ui.frame.w);assert.ok(home.y>=ui.frame.y&&home.y<=ui.frame.y+ui.frame.h);
  for(const p of [level.home,{x:77,y:112},{x:1000,y:570}]){const actual=V.unproject(v,V.project(v,p));assert.ok(Math.hypot(actual.x-p.x,actual.y-p.y)<1e-8,'render and hit-test coordinates round trip');}
  const tools=ui.hud.buttons.filter(b=>['pause','speed','sound','zoom'].includes(b.id));
  assert.ok(tools.find(b=>b.id==='pause').x>tools.find(b=>b.id==='sound').x,'published mode tool order');
  assert.ok(ui.hud.buttons.find(b=>b.id==='levels').x<tools.find(b=>b.id==='pause').x);
  for(const b of ui.hud.buttons)assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=width+1&&b.y+b.h<=height+1,'controls remain inside the screen');
  const start={...camera};V.pan(camera,1e5,1e5,ui.frame,ui.safe);let edge=V.viewport(ui.frame,ui.safe,camera);
  assert.ok(edge.x<=ui.frame.x+1e-8,'horizontal panning stops at the world edge');
  if(600*edge.k>=ui.frame.h)assert.ok(edge.y<=ui.frame.y+1e-8,'vertical panning stops at the world edge');
  else assert.ok(Math.abs(edge.y-(ui.frame.y+(ui.frame.h-600*edge.k)/2))<1e-8,'a tall display centers the complete world vertically');
  V.pan(camera,-2e5,-2e5,ui.frame,ui.safe);edge=V.viewport(ui.frame,ui.safe,camera);
  if(600*edge.k>=ui.frame.h)assert.ok(edge.y+600*edge.k>=ui.frame.y+ui.frame.h-1e-8);
  Object.assign(camera,start);const saved=copy(camera);camera.fit=true;const fit=V.viewport(ui.frame,ui.safe,camera);
  assert.ok(fit.k<=v.k);assert.ok(1040*fit.k<=ui.safe.w+1e-8&&600*fit.k<=ui.safe.h+1e-8);
  V.pan(camera,200,100,ui.frame,ui.safe);camera.fit=false;assert.deepEqual(copy(camera),saved,'full-map observation does not overwrite magnified position');
  V.center(camera,{x:500,y:300},ui.frame,ui.safe);assert.equal(camera.fit,false);
}
console.log('Citadel view: shared control placement, readable default scale, pan bounds, reversible full-map view and exact touch projection across fifteen maps passed.');
