import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const generated = new URL('../../../prototypes/kingdom-defense/dist-wechat/game.js', import.meta.url);
const args = process.argv.slice(2);
const source = await readFile(args.find(arg => !arg.startsWith('--')) ?? generated, 'utf8');
const verifyTowerEdge = args.includes('--verify-tower-edge');
const skipMapBounds = args.includes('--diagnostic-skip-map-bounds');
const startup = '\nstartKingdomGame();\n';
assert.ok(source.includes(startup), '找到微信包的正式启动入口');
const mapBounds = ' if(point.x<0||point.x>1000||point.y<0||point.y>550)return;';
if (skipMapBounds) assert.ok(source.includes(mapBounds), '找到战场点击的地图边界检查');
const probe = `
const gameReady = startKingdomGame();
royalTouchProbe({
 ready: gameReady,
 state: () => ({level:game.i,phase:game.phase,speed:game.speed,fit:camera.fit,
  slot:selected,tools:layout().options.map(item=>item.id),towers:game.towers.map(tower=>tower.slot)}),
 pads: () => game.l.slots.map(([mapX,mapY],slot)=>{
  const offset=cameraOffset(),x=offset.x+mapX*camera.scale,y=offset.y+mapY*camera.scale;
  const ui=layout();
  return {slot,x,y,control:kingdomHudTarget(ui,x,y)?.id,
   visible:x>screen.insets.left+20&&x<screen.width-screen.insets.right-20&&y>65&&y<screen.height-75};
 }),
 resolve: (x,y) => {
  const offset=cameraOffset(),point={x:(x-offset.x)/camera.scale,y:(y-offset.y)/camera.scale};
  const occupied=[...game.towers,...game.barracks].map(building=>building.slot);
  return {point,hit:kingdomHudTarget(layout(),x,y)?.id??null,
   nearest:nearestBuildSlot(game.l.slots,point,1000*camera.scale,1000,occupied,kingdomTowerScale())};
 },
 control: id => {
  const ui=layout();
  const item=[...ui.buttons,...ui.options,ui.closeSelection].find(item=>item?.id===id);
  if(item)return {x:item.x+item.w/2,y:item.y+item.h/2};
 }
});
`;

const probedSource = source.replace(startup, probe);
// Change one condition in the VM copy to check causation. The bundle on disk is untouched.
const runtimeSource = skipMapBounds ? probedSource.replace(mapBounds, '') : probedSource;
const handlers = {};
const frames = [];
const windowInfo = { windowWidth: 844, windowHeight: 390, pixelRatio: 2,
  safeArea: { left: 47, right: 797, top: 0, bottom: 369 } };
const context = new Proxy({ createPattern: () => ({}) }, {
  get: (target, key) => target[key] ?? (() => {}),
});
const storage = new Map();
const wx = {
  createCanvas: () => ({ getContext: () => context }),
  getWindowInfo: () => windowInfo,
  getMenuButtonBoundingClientRect: () => ({ left: 754, right: 836, top: 8, bottom: 40 }),
  getStorageSync: key => storage.get(key),
  setStorageSync: (key, value) => storage.set(key, value),
  loadSubpackage: ({ success }) => success(),
  createImage: () => ({
    width: 192, height: 192,
    set src(_asset) { queueMicrotask(() => this.onload?.()); },
  }),
};
for (const name of ['onTouchStart', 'onTouchEnd', 'onTouchMove', 'onTouchCancel']) {
  wx[name] = handler => { handlers[name] = handler; };
}
let game;
let now;
async function startRoyal() {
  frames.length = 0;
  now = 20;
  storage.clear();
  storage.set('kingdom-defense-progress-v1', JSON.stringify({ version: 2, level: 4, unlocked: 4, cleared: [0, 1, 2, 3] }));
  storage.set('kingdom-defense-tutorial-v1', 'done');
  vm.runInNewContext(runtimeSource, {
    wx, console, requestAnimationFrame: callback => frames.push(callback),
    royalTouchProbe: snapshot => { game = snapshot; },
  });
  await game.ready;
  assert.equal(game.state().level, 4);
  assert.equal(game.state().speed, 1);
  frame();
}
function frame(elapsed = 16) {
  now += elapsed;
  frames.shift()?.(now);
}
function tap({x, y}, field = 'client') {
  const touch = field === 'client' ? { identifier: 1, clientX: x, clientY: y } : { identifier: 1, x, y };
  handlers.onTouchStart({ changedTouches: [touch] });
  handlers.onTouchEnd({ changedTouches: [touch] });
  frame();
}
function tapControl(id) {
  const control = game.control(id);
  assert.ok(control, `画布控件 ${id} 应可点按`);
  tap(control);
}
function pad() {
  const towerSlots = game.state().towers;
  const candidates = game.pads().filter(item => item.visible && !item.control && !towerSlots.includes(item.slot));
  const nearest = candidates.sort((left, right) =>
    Math.hypot(left.x - 388, left.y - 158) - Math.hypot(right.x - 388, right.y - 158))[0];
  assert.ok(nearest, '战场中部有可点空地基');
  return nearest;
}
function checkEmpty(phase, fit, touchField, target) {
  assert.equal(game.state().phase, phase);
  assert.equal(game.state().fit, fit);
  tap(target, touchField);
  assert.equal(game.state().slot, target.slot, '触摸空地基后选中正确格');
  assert.ok(game.state().tools.includes('build:archer'), '建造菜单已打开');
}
function checkBuild(phase, fit, touchField, target = pad()) {
  checkEmpty(phase, fit, touchField, target);
  tapControl('build:archer');
  assert.ok(game.state().towers.includes(target.slot), '通过菜单成功建塔');
  const body = {...target, y:target.y - (fit ? 16 : 24)};
  assert.equal(game.resolve(body.x,body.y).hit, null, '塔身主测试点避开画布控件');
  tap(body, touchField);
  assert.equal(game.state().slot, target.slot, '点塔身后选中原地基');
  assert.ok(game.state().tools.includes('upgrade'), '塔身打开升级菜单');
  tapControl('close-selection');
  console.log(`${phase} ${fit ? '全图' : '近景'} ${touchField} 地基 ${target.slot} (${target.x.toFixed(1)}, ${target.y.toFixed(1)}) 建造与升塔通过`);
  if (fit && phase === 'wave') {
    const highPoint = {...target, y:target.y - 24};
    const {point,hit:control,nearest} = game.resolve(highPoint.x,highPoint.y);
    tap(highPoint, touchField);
    const opened = game.state().tools.includes('upgrade');
    console.log(`北侧塔身触点 屏幕(${highPoint.x.toFixed(1)}, ${highPoint.y.toFixed(1)}) 世界(${point.x.toFixed(1)}, ${point.y.toFixed(1)}) 控件=${control ?? '无'} 地基命中=${nearest} 升塔菜单=${opened}`);
    if (verifyTowerEdge) {
      assert.ok(opened, '全图可见的北侧塔身触点应打开升塔菜单');
      tapControl('close-selection');
      const blank={x:highPoint.x+46,y:highPoint.y};
      const blankHit=game.resolve(blank.x,blank.y);
      assert.ok(blankHit.point.y<0&&!blankHit.hit, '地图外对照触点避开画布控件');
      tap(blank,touchField);
      assert.equal(game.state().slot,null,'地图外空白不会选中地基');
    }
  }
}

for (const phase of ['build', 'wave']) {
  for (const fit of [false, true]) {
    await startRoyal();
    if (fit) tapControl('zoom');
    if (phase === 'wave') frame(8200);
    if (fit) {
      const slot = phase === 'build' ? 0 : 8;
      checkBuild(phase, true, 'local', game.pads().find(item => item.slot === slot));
    } else {
      const target = pad();
      assert.equal(target.slot, 1);
      checkEmpty(phase, false, 'client', {...target, x:388, y:158});
      tapControl('close-selection');
      console.log(`${phase} 近景 client 历史触点估算 (388, 158) 命中空地基 1`);
      checkBuild(phase, false, 'client', target);
    }
  }
}
