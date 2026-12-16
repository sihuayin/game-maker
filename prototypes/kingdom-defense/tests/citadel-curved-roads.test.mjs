import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const scope=vm.createContext({});for(const f of ['config','model','progress'])vm.runInContext(await readFile(new URL(`../citadel/${f}.js`,import.meta.url),'utf8'),scope);
const {C,M,P}=vm.runInContext('({C:CitadelConfig,M:CitadelModel,P:CitadelProgress})',scope),copy=v=>JSON.parse(JSON.stringify(v));
const roads=[];
for(const level of C.levels)for(const lane of level.lanes){
  const r=C.route(level.home,lane,4),old=C.route(level.home,lane,1);
  assert.ok(r.length>old.length*1.03,'curves add real walking room');if(['west','east'].includes(lane)&&!(level===C.levels[0]&&lane==='west'))assert.deepEqual(copy(r.start),copy(old.start));assert.deepEqual(copy(r.end),copy(level.home));
  let cumulative=0;
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i];assert.ok(b.x>=20&&b.x<=1020&&b.y>=22&&b.y<=578,'roads stay within the battlefield');
    cumulative+=Math.hypot(b.x-a.x,b.y-a.y);assert.ok(Math.abs(cumulative-r.lengths[i])<1e-8);
    const at=C.sampleRoute(r,(r.lengths[i]+r.lengths[i-1])/2);
    assert.ok(C.routeDistance(r,at).distance<1e-7,'rendered road and touch selection share the actual centerline');
  }
  for(const radius of [70,205,260,280,345,355]){
    const d=C.entryDistance(r,radius),at=C.sampleRoute(r,d);
    if(Math.hypot(r.start.x-r.end.x,r.start.y-r.end.y)>radius)assert.ok(Math.abs(Math.hypot(at.x-r.end.x,at.y-r.end.y)-radius)<1e-7,'spawn and catapult positions use actual radius');
    else assert.equal(d,0);
  }
  roads.push({level:level.id,lane,straight:old.length,curved:r.length});
}

// The opening must read as two separate approaches. Test the whole road width,
// rather than only checking that their centre lines never mathematically cross.
const opening=C.levels[0],clearances=[];
for(const version of [3,4,C.routeVersion]){
  const west=C.route(opening.home,'west',version),north=C.route(opening.home,'north',version);let gap=Infinity;
  for(let d=0;d<west.length;d++){
    const p=C.sampleRoute(west,d);if(Math.hypot(p.x-opening.home.x,p.y-opening.home.y)>110)gap=Math.min(gap,C.routeDistance(north,p).distance);
  }
  clearances.push({version,centerlineGap:gap,grassGap:gap-68});
}
assert.ok(clearances[0].grassGap<0,'fixture reproduces the previous overlapping road surfaces');
assert.ok(clearances[1].grassGap>=24,'a visible grass strip separates the two approaches outside the keep');
assert.ok(clearances[2].grassGap>=24,'shortening unused road does not reintroduce surface overlap');
for(const level of C.levels)for(const lane of level.lanes)if(level!==opening||lane!=='west')assert.deepEqual(copy(C.route(level.home,lane,4)),copy(C.route(level.home,lane,3)),'v4 retained the other roads for old saves');
const oldOpening=M.create(0,P.empty(),'opening-v3',2);oldOpening.routeVersion=3;oldOpening.phase='wave';oldOpening.wave=1;oldOpening.cooldown=oldOpening.guardCooldown=999;oldOpening.queue=[{at:999,lane:'west',hp:1}];
const oldWest=M.route(oldOpening,'west'),oldD=C.entryDistance(oldWest,240);
M.spawn(oldOpening,{lane:'west',d:oldD,hp:900});M.makeMachine(oldOpening,{type:'ram',lane:'west',d:oldD-40,hp:900,shield:200,horn:0});
const oldRaw=copy(oldOpening),oldResume=M.restore(oldRaw);assert.deepEqual(copy(oldResume),oldRaw);
for(let i=0;i<80;i++){M.advance(oldOpening,.02);M.advance(oldResume,.02);}assert.deepEqual(copy(oldResume),copy(oldOpening));assert.equal(oldResume.routeVersion,3);
assert.ok(C.routeDistance(oldWest,oldResume.enemies[0]).distance<1e-7,'a saved v3 unit continues down its original overlapping curve');
oldResume.phase='workshop';M.equip(oldResume,P.empty());M.begin(oldResume,P.empty());assert.equal(oldResume.routeVersion,C.routeVersion);
assert.deepEqual(copy(M.route(oldResume,'west').start),copy(C.route(opening.home,'west').start));
const s=M.create(4,{...P.empty(),item:'frost'},'curve');s.phase='wave';s.wave=1;s.cooldown=s.guardCooldown=999;s.queue=[{at:999,lane:'west',hp:1}];
const r=M.route(s,'west'),d=r.length*.4,m=M.makeMachine(s,{type:'ram',lane:'west',d,hp:500,shield:200,horn:0}),startAngle=m.theta;
M.spawn(s,{lane:'west',d:d-50,hp:500});M.damage(s,m.parts.find(p=>p.kind==='shield'),1,{kind:'main',shot:1});
for(let i=0;i<50;i++)M.advance(s,.02);
assert.ok(Math.abs(m.d-d-18)<1e-7,'whole-car frost changes arc-length travel by 40 percent');assert.ok(Math.abs(m.theta-startAngle)>.01,'vehicle turns through the bend');
for(const p of m.parts){assert.equal(p.angle,m.theta);assert.ok(Math.abs(p.x-m.x-Math.cos(m.theta)*p.a+Math.sin(m.theta)*p.b)<1e-7);assert.ok(Math.abs(p.y-m.y-Math.sin(m.theta)*p.a-Math.cos(m.theta)*p.b)<1e-7);}
assert.ok(C.routeDistance(r,s.enemies[0]).distance<1e-7,'infantry stays on its actual curve');
const resumed=M.restore(copy(s));for(let i=0;i<100;i++){M.advance(s,.02);M.advance(resumed,.02);}assert.deepEqual(copy(s),copy(resumed));assert.ok(M.valid(s));

// A previously saved straight-road battle resumes on its saved geometry.
const legacy=copy(M.create(1,P.empty(),'legacy'));delete legacy.routeVersion;legacy.phase='wave';legacy.wave=1;legacy.cooldown=legacy.guardCooldown=999;legacy.queue=[{at:999,lane:'west',hp:1}];
M.spawn(legacy,{lane:'west',d:100,hp:500});const saved=copy(legacy),restored=M.restore(saved);assert.deepEqual(copy(restored),saved);
const enemy=restored.enemies[0],oldPosition={x:enemy.x,y:enemy.y};M.advance(restored,.02);assert.ok(Math.hypot(enemy.x-oldPosition.x,enemy.y-oldPosition.y)<1,'legacy resume never jumps onto the new road');
restored.phase='workshop';M.equip(restored,P.empty());assert.equal(restored.routeVersion,C.routeVersion);M.begin(restored,P.empty());assert.equal(restored.routeVersion,C.routeVersion);
const malformed=copy(s);malformed.routeVersion=7;assert.equal(M.valid(malformed),false);

// Different bends can reverse road distance versus actual proximity to home.
const near=M.create(0,P.empty(),'near');near.routeVersion=2;
for(const [lane,remaining]of [['west',200],['north',198]])M.spawn(near,{lane,d:M.route(near,lane).length-remaining,hp:500});
assert.ok(near.enemies[0].length-near.enemies[0].d>near.enemies[1].length-near.enemies[1].d);
assert.ok(Math.hypot(near.enemies[0].x-near.home.x,near.enemies[0].y-near.home.y)<Math.hypot(near.enemies[1].x-near.home.x,near.enemies[1].y-near.home.y));
assert.equal(M.threatLane(near),'west','nearest-home scheduling uses real proximity despite a longer bend');

// Same spacing and same view: quantify geometric capacity, not human play.
const visible=p=>p.x>220&&p.x<850&&p.y>165&&p.y<520,capacity=[];
for(const version of [1,2]){
  const route=C.route(C.levels[4].home,'west',version);let visibleLength=0,units=0;
  for(let d=0;d<route.length;d++)if(visible(C.sampleRoute(route,d)))visibleLength++;
  for(let i=0;i<24;i++){const d=route.length-430+i*15;if(d>=0&&d<route.length-46&&visible(C.sampleRoute(route,d)))units++;}
  capacity.push({version,visibleLength,units});
}
assert.ok(capacity[1].units>capacity[0].units);assert.ok(capacity[1].visibleLength>capacity[0].visibleLength);
await writeFile(new URL('../evidence/citadel-curved-roads-2026-12-09.json',import.meta.url),JSON.stringify({date:'2026-12-10',method:'deterministic geometry, actual infantry/vehicle motion and save replay; capacity is a synthetic equally spaced 24-unit comparison within a fixed world rectangle, not a live-wave or phone metric',capacity,clearances,roads,checks:['all current maps','opening road surfaces separated by a grass strip','only the first west road changes from v3','shared rendered/hit-test centerline','radial entry and catapult stop','car tangent, rotating parts and whole-car frost','identical turning snapshot resume','legacy live straight and opening-v3 route retention','safe workshop route transition']},null,2)+'\n');
console.log('Citadel curved roads: true route length, actual movement/turning, shared touch geometry, viewport capacity and legacy resume passed.');
