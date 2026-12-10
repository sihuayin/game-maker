import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});
for(const file of ['kingdom-hud.js','citadel/config.js','citadel/model.js','citadel/progress.js','citadel/view.js'])vm.runInContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),scope);
const {C,M,P,V}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress,V:CitadelView})',scope),copy=x=>JSON.parse(JSON.stringify(x));
const capacity=[];
for(const [index,level]of C.levels.entries())for(const lane of level.lanes.filter(id=>['north','south'].includes(id))){
  const r=C.route(level.home,lane,3),tip=C.sampleRoute(r,r.length-.1);
  assert.ok(r.start.x===25||r.start.x===1015,'vertical roads enter from the long side of the battlefield');
  assert.ok(Math.abs(tip.x-level.home.x)<1e-7);assert.ok(lane==='north'?tip.y<level.home.y:tip.y>level.home.y,'the final segment still enters from the named side');
  for(const radius of [355]){
    const previous=C.route(level.home,lane,2),a=C.sampleRoute(previous,C.vehicleEntry(level.home,lane,radius,2)),b=C.sampleRoute(r,C.vehicleEntry(level.home,lane,radius,3));
    assert.ok(Math.abs(Math.hypot(a.x-level.home.x,a.y-level.home.y)-Math.hypot(b.x-level.home.x,b.y-level.home.y))<1e-7,'vehicles preserve opening radial distance instead of adding empty marching time');
  }
  for(const [width,height]of [[568,320],[667,375],[896,414]]){
    const comparison=[2,3].map(version=>{
      const road=C.route(level.home,lane,version),camera=V.create(level.home,level.lanes,version),ui=V.layout(width,height,{bottom:4,capsule:{left:width-94,right:width-10,top:4,bottom:32}},{level:index,wave:0},false),view=V.viewport(ui.frame,ui.safe,camera);
      const visible=d=>{const p=V.project(view,C.sampleRoute(road,d));return p.x>=ui.safe.x&&p.x<=ui.safe.x+ui.safe.w&&p.y>=ui.safe.y&&p.y<=ui.safe.y+ui.safe.h;};
      const start=C.entryDistance(road,345),end=road.length-46;let length=0,units=0;
      for(let d=start;d<end;d++)if(visible(d))length++;
      for(let d=start;d<end;d+=18)if(visible(d))units++;
      return {version,visibleLength:length,units,castle:V.project(view,level.home)};
    });
    assert.ok(comparison[1].visibleLength>comparison[0].visibleLength*1.5,'the real near-castle path, rather than offscreen decoration, gains room');
    assert.ok(comparison[1].units>=comparison[0].units+3,'same-spaced test squads have more visible positions');
    capacity.push({level:index+1,lane,width,height,comparison});
  }
}

// A saved v2 convoy keeps its precise old curve until the next workshop.
const legacy=M.create(2,P.empty(),'legacy-round-road',1);legacy.routeVersion=2;legacy.phase='wave';legacy.wave=1;legacy.cooldown=legacy.guardCooldown=999;legacy.queue=[{at:999,lane:'north',hp:1}];
const oldRoad=M.route(legacy,'north');M.spawn(legacy,{lane:'north',d:oldRoad.length*.35,hp:900});M.makeMachine(legacy,{type:'supply',lane:'north',d:oldRoad.length*.25,hp:900,shield:100,horn:100,stop:225,spawnIn:999});
const raw=copy(legacy),restored=M.restore(raw);assert.deepEqual(copy(restored),raw);
for(let i=0;i<50;i++){M.advance(legacy,.02);M.advance(restored,.02);}assert.deepEqual(copy(legacy),copy(restored));
assert.equal(restored.routeVersion,2);assert.equal(restored.machines[0].stopD,undefined,'old deployment is not rewritten while fighting');
restored.phase='workshop';M.equip(restored,P.empty());M.begin(restored,P.empty());assert.equal(restored.routeVersion,C.routeVersion);assert.deepEqual(copy(M.route(restored,'north').start),copy(C.route(restored.home,'north').start));

// Sideways batteries must expose their actual parts before bombardment starts.
const deployments=[];
for(const [index,level]of C.levels.entries())for(const lane of level.lanes){
  const s=M.create(index,P.empty(),'deployment',1);s.phase='wave';s.wave=1;s.cooldown=s.guardCooldown=999;s.queue=[{at:999,lane,hp:1}];
  const m=M.makeMachine(s,{type:'siege',lane,d:C.entryDistance(M.route(s,lane),355),hp:900,shield:100,horn:100,fire:1,cannonHp:100,stop:260,spawnIn:999});
  for(let n=0;n<1500&&m.d<m.stopD-1e-6;n++)M.advance(s,.02);
  assert.ok(Math.abs(m.d-m.stopD)<1e-6);assert.ok(m.parts.every(p=>M.withinRange(s,p)),'no live horn, shield or cannon can stay outside the fixed attack range at deployment');
  assert.equal(s.stats.castleHits,0);assert.ok(M.valid(s));
  const saved=M.restore(copy(s));for(let n=0;n<20;n++){M.advance(s,.02);M.advance(saved,.02);}assert.deepEqual(copy(s),copy(saved),'deployment distance and mounted parts survive reload');
  deployments.push({level:index+1,lane,homeDistance:Math.hypot(m.x-s.home.x,m.y-s.home.y),parts:m.parts.map(p=>({kind:p.kind,distance:Math.hypot(p.x-s.home.x,p.y-s.home.y)}))});
}
await writeFile(new URL('../evidence/citadel-landscape-roads-2026-12-10.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'actual route geometry and viewport projection; same-spaced synthetic units compare visible capacity, not human play or phone performance. Real model checks old-v2 resume and targetable v3 deployment.',capacity,deployments,checks:['top/bottom roads use the wide axis and retain their final approach direction','near-castle visible arc increases on every existing vertical road in three landscape sizes','unchanged test-unit spacing yields more visible positions','saved v2 queues, poses and deployment remain exact','v3 geometry begins at the next safe preparation','all live parked components can be targeted within fixed range before the first shot','parked state and parts restore exactly']},null,2)+'\n');
console.log('Citadel landscape: horizontal detours, three landscape viewports, v2 resume and reachable parked components passed.');
