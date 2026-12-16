// Throwaway comparison using the official third wave and the same state for all three presentations.
const feedbackModes = [
  { id: 'current', name: '现版' },
  { id: 'field', name: '分段提示' },
  { id: 'report', name: '侧栏简报' },
];
const feedbackStep = .05;
const feedbackTurnTick = 235;
const feedbackRules = () => ({ tileSize: 60, towers: content.towers, enemies: content.enemies });
const feedbackGold = 10;
let feedbackMode = Math.max(0, feedbackModes.findIndex(({ id }) => id === new URLSearchParams(location.search).get('variant')));
let feedbackPlaying = false, feedbackManual = false, feedbackTick = 0;
let feedbackNotes = [], feedbackPointer = null, feedbackButtons = [];
let feedbackFirstKill, feedbackLastKill;
let feedbackClock = 0, feedbackCarry = 0, feedbackMeasure = null;
let feedbackEnded = false, feedbackKills = 0, feedbackLeaks = 0;
let feedbackReady = false, feedbackFramePending = false;
let feedbackStop = null;

const originalOpen = openKingdomLevel;
const originalReport = reportEvent;
const originalDraw = draw;
const originalHud = performHud;
const originalView = hudView;
const originalMarks = drawKingdomBattleMarks;

loadLevel = () => 3;
saveLevel = () => {};
recordKingdomVictory = () => false;
tutorialComplete = () => true;
kingdomAutoStart = () => false;
function redrawFeedback() {
  if (typeof viewDirty !== 'undefined') viewDirty = true;
  requestFeedbackFrame();
}
if (typeof scheduleKingdomFrame === 'function') {
  if (frameRequested) {
    cancelAnimationFrame(frameRequestId);
    frameRequested = false;
  }
  scheduleKingdomFrame = requestFeedbackFrame;
} else {
  // The published baseline uses a continuous frame loop.
  frame = () => {};
}

openKingdomLevel = async (index, options) => {
  await originalOpen(index, { ...options, shared:kingdomSharedAssetNames(content) });
  if (!game || overlay?.type === 'error') return;
  muted = true;
  seekFeedback(190);
  feedbackReady = true;
  paintFeedback();
  if (typeof viewDirty !== 'undefined') viewDirty = false;
};

function prepareFeedback() {
  reset(3);
  game.levelConfig.countdown = { enabled: false };
  const add = (slot, tower) => tower === 'barracks'
    ? buildBarracks(game, slot, content.barracks)
    : buildTower(game, slot, tower, content.towers);
  const rules = feedbackRules();
  const opening = turn => {
    beginDefenseWave(game);
    for (let tick = 0; game.phase === 'wave'; tick++) {
      if (tick === turn) switchDefenseRouteGate(game);
      advanceDefenseGame(game, feedbackStep, rules);
    }
  };
  add(3, 'barracks'); add(4, 'flame'); opening(20);
  add(0, 'barracks'); add(1, 'ballista'); opening();
  add(2, 'cannon');
  const north = game.barracks.find(barracks => barracks.slot === 0);
  setBarracksRally(game, north, { x: 520, y: 150 }, north.spec);
  feedbackTick = 0;
  feedbackNotes = [];
  feedbackFirstKill = feedbackLastKill = null;
  feedbackEnded = false;
  feedbackKills = 0;
  feedbackLeaks = 0;
  feedbackCarry = 0;
  feedbackStop = null;
  beginDefenseWave(game);
  originalReport({ kind: 'wave-started' });
  game.loot.killsUntilDrop = 8;
  hint = '';
}

// Pin one regular loot roll so switching variant cannot change when the drop is seen.
rollKingdomLoot = (x, y) => {
  if (game.loot.killsUntilDrop <= 0 || --game.loot.killsUntilDrop !== 0) return;
  game.coins += feedbackGold;
  lootAnimations.push({ type: 'gold', label: `+${feedbackGold} 金币袋`, glyph: 'coin',
    color: KINGDOM_LOOT.gold.color, amount: feedbackGold, x, y, elapsed: 0 });
};

const feedbackNow = () => feedbackTick * feedbackStep;
function storeFeedback(note) {
  feedbackNotes.push({ ...note, at: feedbackNow() });
}
reportEvent = event => {
  if (event.kind === 'goal-contact') feedbackLeaks++;
  if ((event.kind === 'hit' || event.kind === 'soldier-hit') && event.hit?.kind === 'enemy-defeated') {
    feedbackKills++;
    feedbackFirstKill ??= feedbackNow();
    feedbackLastKill = feedbackNow();
  }
  if (event.kind === 'multi-kill') {
    const tower = game.towers.find(item => item.type === event.towerType);
    const source = tower ? game.l.slots[tower.slot] : [event.impact.x, event.impact.y];
    storeFeedback({ kind:'multi', tower:event.towerType, count:event.count, x:source[0], y:source[1] });
  }
  if (event.kind !== 'finished') originalReport(event);
};

performHud = id => {
  if (id === 'gate-confirm' && game?.routeGate && !game.routeGate.used) {
    const gate = kingdomGateView();
    originalHud(id);
    if (game.routeGate.used) {
      const [x, y] = game.levelConfig.routeGate.bridges[gate.next];
      storeFeedback({kind:'gate', from:gate.route, route:gate.next, moved:gate.movable, locked:gate.locked[gate.route], x, y});
    }
  } else originalHud(id);
};

function stepFeedback() {
  if (!feedbackManual && feedbackTick === 205) performHud('gate');
  if (!feedbackManual && feedbackTick === feedbackTurnTick) performHud('gate-confirm');
  if (gatePreview && !defenseGateAvailable(game)) gatePreview = false;
  if (game.phase === 'wave') advanceDefenseGame(game, feedbackStep, feedbackRules(), reportEvent);
  else {
    for (const death of game.deaths) death.time += feedbackStep;
    game.deaths = game.deaths.filter(death => death.time < .7);
    for (const effect of effects) effect.life -= feedbackStep;
    effects = effects.filter(effect => effect.life > 0);
    feedbackEnded = true;
  }
  for (const loot of lootAnimations) loot.elapsed += feedbackStep;
  lootAnimations = lootAnimations.filter(loot => loot.elapsed < KINGDOM_LOOT_DURATION);
  feedbackTick++;
  feedbackNotes = feedbackNotes.filter(note => feedbackNow() - note.at < 2.4);
  if (feedbackStop === 'gate' && feedbackTick >= feedbackTurnTick+7 ||
      feedbackStop === 'multi' && feedbackNotes.some(note=>note.kind==='multi'&&feedbackNow()-note.at>=.25)) {
    feedbackPlaying = false;
    feedbackStop = null;
  }
  if (feedbackEnded && !effects.length && !lootAnimations.length && !game.deaths.length && !feedbackNotes.length) feedbackPlaying = false;
}

function seekFeedback(to, manual = false) {
  feedbackManual = manual;
  prepareFeedback();
  while (feedbackTick < to) stepFeedback();
  feedbackCarry = 0;
  feedbackPlaying = false;
}

// Use the existing screen geometry and keep the replay ribbon off the road and controls.
function feedbackRibbon(box) {
  const left = box.status.x, hud = box.buttons.filter(button => button.id === 'start' || button.id.startsWith('gate') || button.id === 'loot-status');
  const edge = Math.min(screen.width - left, ...hud.map(button => button.x));
  return { x: left, y: box.bottom - 46, w: Math.max(0, edge - left - 5), h: 46 };
}
hudView = (drawMap = false) => {
  const view = originalView(drawMap);
  if (view.state?.wave >= 3) {
    view.hint = '';
    view.repairRoutes = [];
    view.navigation = null;
  }
  return view;
};

const multiName = note => `${content.towers[note.tower].name} · ${note.tower === 'cannon' ? '一炮' : '贯穿'} ${note.count} 杀`;
const gateName = note => `${FORD_BRIDGES[note.route]}改道 ${note.moved} · ${FORD_BRIDGES[note.from]}留 ${note.locked}`;

function stagedMarks() {
  const staged = [];
  const mark = (x,y,text,color,life) => staged.push({x,y,text,color,life,
    width:Array.from(text).reduce((width,glyph)=>width+(glyph.charCodeAt(0)>255?12:7),14)});
  for (const note of feedbackNotes) {
    const age = feedbackNow()-note.at;
    if (note.kind === 'gate' && age < 1.8) {
      const [x,y] = game.levelConfig.routeGate.bridges[note.from];
      mark(x,y,`${FORD_BRIDGES[note.from]} · 留 ${note.locked}`,FORD_LOCK_COLOR,1.8-age);
      mark(note.x,note.y,`${FORD_BRIDGES[note.route]} · 改道 ${note.moved}`,KINGDOM_ROUTES[note.route].color,1.8-age);
    }
    if (note.kind === 'multi' && age >= .15 && age < 1.45) {
      mark(note.x,note.y,multiName(note),KINGDOM_UI.gold,1.45-age);
    }
  }
  return staged;
}

// Use the released marker placement, including enemy, health, award and bridge exclusions.
drawKingdomBattleMarks = (focus,healthBars,rewardLabels,marks) => {
  if (feedbackMode === 0) return originalMarks(focus,healthBars,rewardLabels,marks);
  if (feedbackMode !== 1 || !marks.length) return;
  const box = layout(), offset = cameraOffset(), scale = camera.scale;
  const worldRect = ({x,y,w,h}) => ({x:(x-offset.x)/scale,y:(y-offset.y)/scale,w:w/scale,h:h/scale});
  const dock = feedbackRibbon(box);
  focus.zones.push(worldRect(dock),worldRect({x:box.status.x,y:box.status.y+box.status.h+6,w:182,h:44}));
  for (const effect of lootAnimations) {
    if (effect.elapsed >= KINGDOM_LOOT_REVEAL) continue;
    const origin = kingdomLootOrigin(screen.width,screen.height,box,offset.x+effect.x*scale,offset.y+effect.y*scale);
    focus.zones.push(worldRect({x:origin.x-56,y:origin.y-29,w:112,h:79}));
  }
  const originalCount = KINGDOM_BATTLE_MARK_OFFSETS.length;
  KINGDOM_BATTLE_MARK_OFFSETS.push([72,-20],[84,-56],[85,27],[-75,-26],[-83,27],[0,-85],[0,75]);
  try { originalMarks(focus,healthBars,rewardLabels,marks); }
  finally { KINGDOM_BATTLE_MARK_OFFSETS.length = originalCount; }
};

function drawFeedbackEffects(mode, box) {
  if (mode !== 2) return;
  const now = feedbackNow();
  const note = feedbackNotes.findLast(note => now-note.at < 1.65);
  if (!note) return;
  const gate = note.kind === 'gate';
  const label = gate ? gateName(note) : multiName(note);
  const color = gate ? KINGDOM_ROUTES[note.route].color : KINGDOM_UI.gold;
  const w = gate ? 197 : 149, h = 28;
  const x = screen.width-w-box.status.x;
  const y = Math.max(62,box.status.y+box.status.h+8);
  const badge = {x,y,w,h};
  const offset = cameraOffset();
  const units = game.enemies.map(enemy=>{
    const point = positionAlongPath(game.l.paths[enemy.route],enemy.d);
    return {x:offset.x+point.x*camera.scale-16,y:offset.y+point.y*camera.scale-48,w:32,h:56};
  });
  if ([...box.chrome,box.gateMarker,...units].some(zone=>zone&&kingdomRectOverlap(badge,zone))) return;
  drawKingdomBattlePanel(ctx,x,y,w,h,false,true);
  drawKingdomGlyph(ctx,gate?'turn':note.tower==='cannon'?'blast':'pierce',x+15,y+h/2,15,color);
  drawKingdomText(ctx,label,x+28,y+h/2,13,color,'left',w-32);
}

function buttonFeedback(id, name, x, y, w, h, selected = false) {
  feedbackButtons.push({ id, x, y, w, h });
  drawKingdomBattlePanel(ctx, x, y, w, h, false, selected);
  if (id === 'play') drawKingdomGlyph(ctx, feedbackPlaying ? 'pause' : 'play', x + w / 2, y + h / 2, 21);
  else drawKingdomText(ctx, name, x + w / 2, y + h / 2, 14, KINGDOM_UI.cream, 'center', w - 10);
}

function paintFeedback() {
  paintFeedbackBattle();
  if (!game) return;
  const box = layout(), top = box.status.y + box.status.h + 6;
  drawFeedbackEffects(feedbackMode, box);
  feedbackButtons = [];
  const left = box.status.x;
  buttonFeedback('previous', '‹', left, top, 44, 44);
  drawKingdomBattlePanel(ctx, left + 45, top, 92, 44, false, true);
  drawKingdomText(ctx, feedbackModes[feedbackMode].name, left + 91, top + 16, 15);
  drawKingdomText(ctx, `${feedbackMode + 1} / ${feedbackModes.length}`, left + 91, top + 32, 11, KINGDOM_UI.muted);
  buttonFeedback('next', '›', left + 138, top, 44, 44);
  const ribbon = feedbackRibbon(box);
  const choices = [['play', ''], ['gate-clip', '拨闸'], ['fight-clip', '清场'], ['manual', '手动'], ['timing', '测帧']];
  const gap = 3, w = (ribbon.w - 44 - gap * 4) / 4;
  let x = ribbon.x;
  for (const [id, label] of choices) {
    const width = id === 'play' ? 44 : w;
    buttonFeedback(id, label, x, ribbon.y, width, ribbon.h, id === 'manual' && feedbackManual);
    x += width + gap;
  }
  const status = feedbackMeasure ?? (feedbackEnded
    ? `击杀 ${feedbackKills} · 漏怪 ${feedbackLeaks} · ${(feedbackLastKill-feedbackFirstKill).toFixed(1)} 秒`
    : feedbackManual ? `手动 · ${feedbackNow().toFixed(1)} 秒` : `同场对照 · ${feedbackNow().toFixed(1)} 秒`);
  drawKingdomText(ctx, status, ribbon.x + 2, ribbon.y - 10, 12, KINGDOM_UI.cream, 'left', ribbon.w);
}

function paintFeedbackBattle() {
  if (feedbackMode !== 1) return originalDraw();
  const staged = stagedMarks().map(mark=>({...mark,kind:'battle-mark'}));
  const originalEffects = effects;
  effects = [...effects.filter(effect=>effect.kind!=='battle-mark'),...staged];
  try { originalDraw(); }
  finally { effects = originalEffects; }
}

function frameFeedback(now) {
  feedbackFramePending = false;
  if (document.hidden) { feedbackClock = 0; return; }
  const wasPlaying = feedbackPlaying;
  const elapsed = feedbackClock ? Math.min(.08, (now - feedbackClock) / 1000) : 0;
  feedbackClock = now;
  if (feedbackPlaying) {
    feedbackCarry += elapsed * (gatePreview ? .5 : game.speed);
    while (feedbackCarry + 1e-9 >= feedbackStep && feedbackPlaying) {
      stepFeedback();
      feedbackCarry -= feedbackStep;
    }
  }
  if (wasPlaying || typeof viewDirty === 'undefined' || viewDirty) {
    if (typeof viewDirty !== 'undefined') viewDirty = false;
    paintFeedback();
  }
  if (feedbackPlaying) requestFeedbackFrame();
  else feedbackClock = 0;
}

function requestFeedbackFrame() {
  if (!feedbackReady || feedbackFramePending || document.hidden) return;
  feedbackFramePending = true;
  requestAnimationFrame(frameFeedback);
}

function measureFeedback() {
  const samples = feedbackModes.map(() => []);
  const previousMode = feedbackMode;
  for (const tick of [235,440]) {
    seekFeedback(tick);
    for (let index = 0; index < 26; index++) {
      const box = layout();
      for (let order = 0; order < feedbackModes.length; order++) {
        feedbackMode = (index+order)%feedbackModes.length;
        const start = performance.now();
        paintFeedbackBattle();
        drawFeedbackEffects(feedbackMode,box);
        if (index >= 4) samples[feedbackMode].push(performance.now()-start);
      }
      stepFeedback();
    }
  }
  feedbackMode = previousMode;
  const p95 = samples.map(values => values.sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1].toFixed(2));
  feedbackMeasure = `绘制 P95（ms） · 现版 ${p95[0]} / 分段 ${p95[1]} / 简报 ${p95[2]}`;
  seekFeedback(190);
}

function actFeedback(id) {
  if (id !== 'timing') feedbackMeasure = null;
  if (id === 'next' || id === 'previous') {
    feedbackMode = (feedbackMode + (id === 'next' ? 1 : 2)) % feedbackModes.length;
    const url = new URL(location.href);
    url.searchParams.set('variant', feedbackModes[feedbackMode].id);
    history.replaceState(null, '', url);
  } else if (id === 'play' || id === 'pause') {
    if (feedbackEnded) seekFeedback(190);
    feedbackPlaying = !feedbackPlaying;
  } else if (id === 'gate-clip' || id === 'fight-clip' || id === 'manual') {
    seekFeedback(id === 'fight-clip' ? 420 : 190, id === 'manual');
    feedbackStop = id === 'gate-clip' ? 'gate' : id === 'fight-clip' ? 'multi' : null;
    feedbackPlaying = true;
  } else if (id === 'timing') measureFeedback();
  else if (feedbackManual && (id === 'gate' || id === 'gate-confirm')) performHud(id);
  else if (id === 'speed' || id === 'sound' || id === 'zoom') originalHud(id);
  redrawFeedback();
}

function feedbackTarget(point) {
  if (!point || !game) return null;
  return feedbackButtons.find(box => point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h)
    ?.id ?? kingdomHudTarget(layout(), point.x, point.y)?.id;
}
canvas.addEventListener('pointerdown', event => {
  event.stopImmediatePropagation();
  if (event.isPrimary === false) return;
  feedbackPointer = { id: event.pointerId, action: feedbackTarget(pointerPoint(event)) };
  canvas.setPointerCapture?.(event.pointerId);
}, true);
canvas.addEventListener('pointerup', event => {
  event.stopImmediatePropagation();
  const action = feedbackTarget(pointerPoint(event));
  if (action && feedbackPointer?.id === event.pointerId && feedbackPointer.action === action) actFeedback(action);
  feedbackPointer = null;
}, true);
canvas.addEventListener('pointercancel', () => { feedbackPointer = null; }, true);
canvas.addEventListener('keydown', event => {
  const action = { ArrowLeft: 'previous', ArrowRight: 'next', ' ': 'play' }[event.key];
  if (!game) return;
  event.stopImmediatePropagation();
  if (!action) return;
  event.preventDefault();
  actFeedback(action);
}, true);
document.addEventListener('visibilitychange', () => {
  if (!game) return;
  if (document.hidden) feedbackPlaying = false;
  else {
    game.paused = false;
    redrawFeedback();
  }
});
startFeedbackPrototype();
