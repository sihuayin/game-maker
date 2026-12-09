// Replays the same Double Fords fight through the shipping renderer and assets.
const feedbackModes = [
  { id: 'current', name: '现版' },
  { id: 'field', name: '战场标记' },
  { id: 'report', name: '行动简报' },
];
const feedbackStep = .05;
const feedbackTurnTick = 235;
const feedbackRules = () => ({ tileSize: 60, towers: content.towers, enemies: content.enemies });
const feedbackGold = 10;
let feedbackMode = Math.max(0, feedbackModes.findIndex(({ id }) => id === new URLSearchParams(location.search).get('variant')));
let feedbackPlaying = false, feedbackManual = false, feedbackTick = 0;
let feedbackNotes = [], feedbackAction = null, feedbackPointer = null, feedbackButtons = [];
let feedbackClock = 0, feedbackCarry = 0, feedbackMeasure = null;
let feedbackEnded = false, feedbackKills = 0, feedbackLeaks = 0;
let feedbackReady = false, feedbackFramePending = false;

const originalOpen = openKingdomLevel;
const originalReport = reportEvent;
const originalHit = resolveCombatHit;
const originalDraw = draw;
const originalHud = performHud;
const originalView = hudView;

loadLevel = () => 3;
saveLevel = () => {};
recordKingdomVictory = () => false;
if (frameRequested) {
  cancelAnimationFrame(frameRequestId);
  frameRequested = false;
}
scheduleKingdomFrame = requestFeedbackFrame;

openKingdomLevel = async index => {
  await originalOpen(index);
  if (!game || overlay?.type === 'error') return;
  muted = true;
  seekFeedback(190);
  feedbackReady = true;
  paintFeedback();
  viewDirty = false;
};

function prepareFeedback() {
  reset(3);
  game.levelConfig.countdown = { enabled: false };
  const wave = game.levelConfig.waves[2];
  const times = { brute: [0, .62], goblin: [5.75, 5.96, 6.17, 6.38, 6.59, 6.8, 7.01], raider: [8, 8.73] };
  game.levelConfig.waves = game.levelConfig.waves.map((entry, i) => i !== 2 ? entry : {
    ...wave, spawns: wave.spawns.map(spawn => spawn.route ? spawn : { ...spawn, at: times[spawn.enemy].shift() }),
  });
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
  feedbackAction = null;
  feedbackEnded = false;
  feedbackKills = 0;
  feedbackLeaks = 0;
  feedbackCarry = 0;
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
function finishFeedbackAction() {
  if (feedbackAction?.kills >= 2) storeFeedback({ kind: 'multi', ...feedbackAction });
  feedbackAction = null;
}
reportEvent = event => {
  if ((event.kind === 'fired' && event.shot.direct) || event.kind === 'impact') {
    finishFeedbackAction();
    const { shot } = event;
    const [x, y] = event.tower ? game.l.slots[event.tower.slot] : [event.impact.x, event.impact.y];
    feedbackAction = { tower: shot.type, x, y, kills: 0 };
  } else if (event.kind === 'step-end') finishFeedbackAction();
  else if (event.kind === 'goal-contact') feedbackLeaks++;
  if (event.kind !== 'finished') originalReport(event);
};

resolveCombatHit = (state, target, shot, size) => {
  const hit = originalHit(state, target, shot, size);
  const armor = target?.a?.damageReductionByAttribute?.[shot.attribute] ?? 0;
  if (hit && state === game && state.wave === 3 && target.a) {
    const point = positionAlongPath(state.l.paths[target.route], target.d);
    if (point && shot.armorPierce > 0 && armor > 0) storeFeedback({ kind: 'armor', ...point });
    if (hit.kind === 'enemy-defeated') {
      feedbackKills++;
      if (feedbackAction && feedbackAction.tower === shot.type) {
        if (!feedbackAction.kills && point) Object.assign(feedbackAction, { x: point.x, y: point.y });
        feedbackAction.kills++;
      }
    }
  }
  return hit;
};

performHud = id => {
  if (id === 'gate-confirm' && game?.routeGate && !game.routeGate.used) {
    const gate = kingdomGateView();
    originalHud(id);
    if (game.routeGate.used) {
      const [x, y] = game.levelConfig.routeGate.bridges[gate.next];
      storeFeedback({ kind: 'gate', route: gate.next, moved: gate.movable, locked: gate.locked[gate.route], x, y });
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
  feedbackNotes = feedbackNotes.filter(note => feedbackNow() - note.at < 2.2);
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

function feedbackLabel(note) {
  if (note.kind === 'multi') return `${content.towers[note.tower].name} · ${note.tower === 'cannon' ? '一炮' : '一击'} ${note.kills} 杀`;
  if (note.kind === 'armor') return '弩炮塔 · 穿甲';
  return `${FORD_BRIDGES[note.route]} +${note.moved} 主力 · ${note.locked} 留原路`;
}
const feedbackIcon = note => ({ gate: 'turn', armor: 'pierce', multi: 'blast' })[note.kind];
const feedbackTint = note => ({ gate: '#f6ca88', armor: '#cde8ef', multi: '#ffcf7c' })[note.kind];

function drawFeedbackEffects(mode, box) {
  if (mode === 0) return;
  const notes = feedbackNotes.filter(note => feedbackNow() - note.at < (note.kind === 'armor' ? .85 : 1.55));
  if (!notes.length) return;
  const offset = cameraOffset();
  const screenPoint = note => ({ x: offset.x + note.x * camera.scale, y: offset.y + note.y * camera.scale });
  const { width, height } = screen;
  for (const note of notes) {
    const point = screenPoint(note), age = feedbackNow() - note.at;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / (note.kind === 'armor' ? .3 : .42));
    if (note.kind === 'armor') {
      const x = point.x + 5, y = point.y - 16;
      ctx.strokeStyle = '#d8effb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [dx, dy] of [[14,-9],[12,4],[0,-15],[-10,-9],[-12,3]]) {
        ctx.moveTo(x + dx * .3, y + dy * .3); ctx.lineTo(x + dx, y + dy);
      }
      ctx.stroke();
    } else if (note.kind === 'multi') {
      ctx.strokeStyle = '#ffe7a5';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, 14 + 36 * age, 7 + 20 * age, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  const note = notes.findLast(note => note.kind !== 'armor') ?? notes.at(-1);
  const point = screenPoint(note), label = feedbackLabel(note);
  const w = note.kind === 'gate' ? 204 : 141, h = 28;
  const top = Math.max(61, box.status.y + box.status.h + 6);
  const ribbon = feedbackRibbon(box);
  const bounds = { x: 8, y: top, w: width - 16, h: height - top - 62 };
  const zones = [...box.chrome, box.gateMarker, ribbon,
    { x: box.status.x, y: top, w: 182, h: 44 },
    ...game.enemies.map(enemy => {
      const p = screenPoint(positionAlongPath(game.l.paths[enemy.route], enemy.d));
      return { x:p.x - 13, y:p.y - 30, w:26, h:33 };
    }),
  ].filter(Boolean);
  const placements = mode === 2
    ? [[width - w - 12, top]]
    : [[point.x - w / 2, point.y - 61], [point.x - w / 2, point.y + 23], [point.x - w - 22, point.y - 30]];
  const badge = placements.map(([x, y]) => ({ x: Math.max(bounds.x, Math.min(width - w - 8, x)), y, w, h }))
    .find(rect => rect.y >= bounds.y && rect.y + h <= bounds.y + bounds.h && zones.every(zone => !kingdomRectOverlap(rect, zone)));
  if (!badge) return;
  drawKingdomBattlePanel(ctx, badge.x, badge.y, w, h, false, note.kind === 'multi');
  drawKingdomGlyph(ctx, feedbackIcon(note), badge.x + 15, badge.y + h / 2, 15, feedbackTint(note));
  drawKingdomText(ctx, label, badge.x + 28, badge.y + h / 2, 13, feedbackTint(note), 'left', w - 32);
}

function buttonFeedback(id, name, x, y, w, h, selected = false) {
  feedbackButtons.push({ id, x, y, w, h });
  drawKingdomBattlePanel(ctx, x, y, w, h, false, selected);
  if (id === 'play') drawKingdomGlyph(ctx, feedbackPlaying ? 'pause' : 'play', x + w / 2, y + h / 2, 21);
  else drawKingdomText(ctx, name, x + w / 2, y + h / 2, 14, KINGDOM_UI.cream, 'center', w - 10);
}

function paintFeedback() {
  originalDraw();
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
  const choices = [['play', ''], ['gate-clip', '重看拨闸'], ['fight-clip', '重看清场'], ['manual', '手动试拨'], ['timing', '测帧']];
  const gap = 3, w = (ribbon.w - 44 - gap * 4) / 4;
  let x = ribbon.x;
  for (const [id, label] of choices) {
    const width = id === 'play' ? 44 : w;
    buttonFeedback(id, label, x, ribbon.y, width, ribbon.h, id === 'manual' && feedbackManual);
    x += width + gap;
  }
  const status = feedbackMeasure ?? (feedbackEnded
    ? `本波击杀 ${feedbackKills} · 漏怪 ${feedbackLeaks}`
    : feedbackManual ? `手动 · ${feedbackNow().toFixed(1)} 秒` : `同场对照 · ${feedbackNow().toFixed(1)} 秒`);
  drawKingdomText(ctx, status, ribbon.x + 2, ribbon.y - 10, 12, KINGDOM_UI.cream, 'left', ribbon.w);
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
  if (wasPlaying || viewDirty) {
    viewDirty = false;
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
  seekFeedback(300);
  const samples = feedbackModes.map(() => []);
  for (let index = 0; index < 70; index++) {
    const box = layout();
    for (let order = 0; order < feedbackModes.length; order++) {
      const mode = (index + order) % feedbackModes.length;
      const start = performance.now();
      originalDraw();
      drawFeedbackEffects(mode, box);
      if (index >= 10) samples[mode].push(performance.now() - start);
    }
    for (let step = 0; step < 3; step++) stepFeedback();
  }
  const p95 = samples.map(values => values.sort((a, b) => a - b)[Math.ceil(values.length * .95) - 1].toFixed(2));
  feedbackMeasure = `绘制 P95（ms） · 现版 ${p95[0]} / 标记 ${p95[1]} / 简报 ${p95[2]}`;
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
    seekFeedback(id === 'fight-clip' ? 300 : 190, id === 'manual');
    feedbackPlaying = true;
  } else if (id === 'timing') measureFeedback();
  else if (feedbackManual && (id === 'gate' || id === 'gate-confirm')) performHud(id);
  else if (id === 'speed' || id === 'sound' || id === 'zoom') originalHud(id);
  invalidateKingdomView();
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
    invalidateKingdomView();
  }
});
startFeedbackPrototype();
