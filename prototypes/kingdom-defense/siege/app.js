'use strict';

// One canvas application is used by both the webpage and the native mini game.
const KingdomSiegeApp = (() => {
  const livePhases = ['approach', 'wave', 'recover', 'installing'];
  const choices = {
    pierce: ['长臂弩架', '沿箭路贯穿多个结构'], fan: ['三联弩架', '多弩分别瞄准不同目标'],
    return: ['回旋符文', '重箭折返，再次命中'], split: ['裂箭符文', '命中后分出追踪副箭'],
  };

  function start({document, window, Image: ImageCtor, localStorage, requestAnimationFrame: requestFrame,
    assetPath = file => `assets/${file}`, onControls = () => {}, now = () => Date.now()}) {
    const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
    const store = KingdomSiegeProgress.create(localStorage);
    let progress, game, screen = 'loading', paused = false, error = null, failedOperation = null;
    let ready = false, soundOn = true, controls = [], pointer = null, lastTime = null;
    let width = 0, height = 0, insets = {}, framePending = false, generation = 0, accumulator = 0;
    let runSerial = 0, lastSound = 0, webAudio, confirmIndex = null;
    let assetAttempt = 0, renderSignature = '', lastCheckpoint = 0;

    function level() { return KingdomSiegeCampaign.levels[game?.levelIndex ?? 0]; }
    function fresh(index) {
      const seed = (now() + (++runSerial * 2654435761)) >>> 0;
      return KingdomSiegeModel.create({levelIndex: index, seed, runId: `${now()}-${runSerial}-${seed}`});
    }
    function sound(kind) {
      if (!soundOn || document.hidden) return;
      if (window.kingdomAudio) { window.kingdomAudio.sound(kind); return; }
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        webAudio ??= new Audio();
        webAudio.resume?.();
        const [from, to, type, duration] = KINGDOM_SOUND_PROFILES[kind] || KINGDOM_SOUND_PROFILES.hit;
        const t = webAudio.currentTime, oscillator = webAudio.createOscillator(), gain = webAudio.createGain();
        oscillator.type = type; oscillator.frequency.setValueAtTime(from, t); oscillator.frequency.exponentialRampToValueAtTime(to, t + duration);
        gain.gain.setValueAtTime(.07, t); gain.gain.exponentialRampToValueAtTime(.001, t + duration);
        oscillator.connect(gain); gain.connect(webAudio.destination); oscillator.start(); oscillator.stop(t + duration);
      } catch { /* Audio availability does not block local play. */ }
    }
    function music() { window.kingdomAudio?.music(soundOn && screen === 'battle' && !paused && !error && !document.hidden && livePhases.includes(game?.phase)); }

    function save() {
      try {
        progress = store.save(game, {muted: !soundOn});
        error = null; failedOperation = null;
        return true;
      } catch (cause) {
        error = cause.message; paused = true; failedOperation = save;
        return false;
      }
    }
    function readProgress() {
      try {
        progress = store.load(); soundOn = !progress.muted;
        game = progress.active ? KingdomSiegeModel.restore(progress.active) : fresh(progress.currentLevel);
        screen = 'battle'; paused = livePhases.includes(game.phase);
        error = null; failedOperation = null;
        return true;
      } catch (cause) {
        screen = 'storage'; error = cause.message; failedOperation = readProgress;
        return false;
      }
    }
    function newLevel(index) {
      if (!Number.isInteger(index) || index < 0 || index > progress.unlocked) return;
      game = fresh(index); paused = false; screen = 'battle'; accumulator = 0; lastTime = null;
      confirmIndex = null; renderSignature = ''; lastCheckpoint = 0; lastSound = 0;
      save();
    }
    function begin() {
      if (KingdomSiegeModel.begin(game)) { KingdomSiegeModel.start(game); paused = false; save(); sound('wave'); }
    }
    function hasLiveSave() { return game && !['intro', 'won', 'lost'].includes(game.phase); }
    function dispatch(id) {
      if (!ready && id !== 'assets-retry') return;
      window.kingdomAudio?.unlock();
      if (error && !['save-retry', 'backup-restore'].includes(id)) return;
      if (id === 'assets-retry') { loadAssets(); return; }
      if (id === 'save-retry') { failedOperation?.(); }
      else if (id === 'backup-restore') {
        try { store.restoreBackup(); readProgress(); } catch (cause) { error = cause.message; }
      }
      else if (id === 'begin' && game.phase === 'intro') begin();
      else if (id === 'pause' && screen === 'battle' && livePhases.includes(game.phase)) { paused = !paused; accumulator = 0; lastTime = null; save(); }
      else if (id === 'resume') { screen = 'battle'; paused = false; accumulator = 0; lastTime = null; }
      else if (id === 'sound') { soundOn = !soundOn; if (save() && soundOn) sound('build'); }
      else if (id === 'levels') { if (save()) { screen = 'levels'; paused = true; } }
      else if (id === 'menu-back') { screen = 'battle'; }
      else if (id.startsWith('level:') && screen === 'levels') {
        const index = Number(id.slice(6));
        if (index <= progress.unlocked && index >= 0 && Number.isInteger(index)) {
          if (hasLiveSave()) { confirmIndex = index; screen = 'confirm'; }
          else newLevel(index);
        }
      }
      else if (id === 'confirm-start' && confirmIndex !== null) newLevel(confirmIndex);
      else if (id === 'confirm-cancel') { screen = 'levels'; confirmIndex = null; }
      else if (id === 'restart') {
        if (hasLiveSave()) { confirmIndex = game.levelIndex; screen = 'confirm'; }
        else newLevel(game.levelIndex);
      }
      else if (id === 'next' && game.phase === 'won' && game.levelIndex < 4) newLevel(game.levelIndex + 1);
      else if (id.startsWith('equip:') && screen === 'battle') {
        if (KingdomSiegeModel.equip(game, id.slice(6))) { paused = false; accumulator = 0; lastTime = null; save(); sound('build'); }
      }
      else if (id.startsWith('target:') && screen === 'battle' && !paused) {
        if (KingdomSiegeModel.prioritize(game, id.slice(7))) save();
      }
      draw(); ensureFrame();
    }

    function advance(dt) {
      if (error || paused || screen !== 'battle' || document.hidden || !livePhases.includes(game.phase)) return;
      const beforePhase = game.phase, beforeWave = game.wave;
      const beforeShots = game.stats.shots, beforeParts = game.stats.partsBroken, beforeEvolved = game.evolved;
      KingdomSiegeModel.advance(game, dt);
      if (game.stats.shots > beforeShots && game.clock - lastSound > .08) { lastSound = game.clock; sound('shoot-archer'); }
      if (game.stats.partsBroken > beforeParts) sound('hit');
      if (!beforeEvolved && game.evolved) sound('build');
      if (game.phase !== beforePhase || game.wave !== beforeWave) {
        if (game.phase === 'won' || game.phase === 'lost') sound(game.phase === 'won' ? 'win' : 'lose');
        save();
      }
      // A bounded periodic checkpoint complements saves on every phase transition.
      if (game.clock - lastCheckpoint >= 5) { lastCheckpoint = game.clock; save(); }
    }
    function ensureFrame() {
      music();
      if (framePending || document.hidden || error || paused || screen !== 'battle' || !livePhases.includes(game?.phase)) return;
      framePending = true;
      const token = generation;
      requestFrame(time => {
        if (token !== generation) return;
        framePending = false;
        const dt = lastTime === null ? 0 : Math.min(.08, Math.max(0, (time - lastTime) / 1000));
        lastTime = time; accumulator += dt;
        while (accumulator >= .02 && !error && !paused && livePhases.includes(game.phase)) { advance(.02); accumulator -= .02; }
        if (!livePhases.includes(game.phase)) accumulator = 0;
        draw(); ensureFrame();
      });
    }

    function rounded(x, y, w, h, radius = 8, fill = '#e9e4cc', stroke = '#b09b66') {
      ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fillStyle = fill; ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    }
    function text(value, x, y, size = 14, color = '#344638', align = 'left', weight = 500) {
      ctx.font = `${weight} ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(String(value), x, y);
    }
    function fitted(value, x, y, maxWidth, size = 14, color = '#344638') {
      ctx.font = `500 ${size}px "PingFang SC", sans-serif`;
      let output = String(value);
      while (output.length > 1 && ctx.measureText(output).width > maxWidth) output = output.slice(0, -2) + '…';
      text(output, x, y, size, color);
    }
    function button(id, label, x, y, w, h = 46, {primary = false, selected = false, disabled = false, detail} = {}) {
      rounded(x, y, w, h, 7, disabled ? '#d5d6c5' : primary ? '#344f40' : selected ? '#e8c77d' : '#f1ecd6', disabled ? '#a9ad99' : '#b29a63');
      text(label, x + w / 2, y + (detail ? h * .38 : h / 2), 14, disabled ? '#8a9280' : primary ? '#fff0c9' : '#344638', 'center', 600);
      if (detail) text(detail, x + w / 2, y + h * .7, 11, disabled ? '#8a9280' : '#67745b', 'center');
      controls.push({id, label, x, y, w, h, disabled, selected});
    }
    function panel(h = 266, w = 580) {
      const pw = Math.min(w, width - insets.left - insets.right - 28), ph = Math.min(h, height - insets.top - insets.bottom - 20);
      const x = insets.left + (width - insets.left - insets.right - pw) / 2;
      const y = insets.top + (height - insets.top - insets.bottom - ph) / 2;
      ctx.fillStyle = '#182e24b8'; ctx.fillRect(0, 0, width, height);
      rounded(x, y, pw, ph, 12, '#e8e4cd', '#c8b071');
      return {x, y, w: pw, h: ph};
    }
    function header() {
      const left = insets.left + 12;
      const right = Math.min(width - insets.right - 10, insets.capsule?.left ? insets.capsule.left - 8 : width);
      const y = insets.top + 5;
      rounded(left - 5, y, width - insets.left - insets.right - 14, 44, 6, '#2c4437ef', null);
      fitted(`第${game.levelIndex + 1}关 · ${level().name}`, left + 6, y + 15, right - left - 166, 15, '#fff0c6');
      text(`${game.wave ? `第${game.wave}/4队` : '第一章'} · 城防 ${game.lives}/${game.maxLives}`, left + 6, y + 32, 11, '#c3d0ab');
      const ids = [['levels', '关卡'], ['sound', soundOn ? '音效' : '静音'], ['pause', paused ? '继续' : '暂停']];
      ids.forEach(([id, label], i) => button(id, label, right - (3 - i) * 49, y, 44, 44, {disabled: id === 'pause' && !livePhases.includes(game.phase)}));
    }
    function battleFooter() {
      const x = insets.left + 12, right = width - insets.right - 12, y = height - insets.bottom - 85;
      rounded(x - 5, y - 7, right - x + 10, 87, 7, '#d9dec6f5', null);
      fitted(KingdomSiegeModel.weaponName(game), x + 3, y + 7, right - x - 130, 14);
      text(game.investment === 'helper' ? '支援连弩自动清兵' : '城墙弓手自动清兵', right - 3, y + 7, 11, '#637459', 'right');
      const bw = Math.min(136, (right - x - 10) / 2), buttonX = right - bw * 2 - 7;
      const parts = KingdomSiegeModel.machineParts(game), active = ['approach', 'wave'].includes(game.phase) && !game.boss?.dead;
      const hasPods = parts.some(p => p.kind === 'pod');
      button('target:hull', '打车架', buttonX, y + 26, bw, 46, {selected: game.priority === 'hull', disabled: !active});
      button('target:pods', '打号角', buttonX + bw + 7, y + 26, bw, 46, {selected: game.priority === 'pods', disabled: !active || !hasPods});
      const shield = parts.find(p => p.kind === 'shield'), hull = game.boss?.parts.find(p => p.kind === 'hull');
      if (buttonX - x > 120) {
        const max = buttonX - x - 10;
        fitted(game.boss?.dead ? '攻城车已停工' : shield ? `木盾 ${Math.ceil(shield.hp / shield.maxHp * 100)}% · 车架 ${Math.ceil(hull.hp / hull.maxHp * 100)}%` : hull ? `车架 ${Math.ceil(hull.hp / hull.maxHp * 100)}%` : '自动射击 · 缴获成长', x + 2, y + 38, max, 12);
        const pods = KingdomSiegeModel.activePods(game);
        fitted(game.phase === 'approach' ? '敌军正在接近' : pods.length ? `${pods.length}座号角 · ${Math.min(...pods.map(p => p.spawnIn)).toFixed(1)}秒后增援` : '增援已停止', x + 2, y + 59, max, 11, '#68745c');
      }
    }
    function intro() {
      const p = panel(270);
      text(`第一章 · 第${game.levelIndex + 1}关`, p.x + 22, p.y + 28, 12, '#7e754e');
      text(level().name, p.x + 22, p.y + 61, 26, '#344638', 'left', 700);
      fitted(level().subtitle, p.x + 22, p.y + 95, p.w - 44, 13, '#627358');
      text('弩炮自动开火，点选目标改变方向。', p.x + 22, p.y + 124, 13);
      text('守军自动清兵，击毁敌车缴获零件。', p.x + 22, p.y + 147, 13);
      KingdomSiegeArt.weapon(ctx, game, p.x + 100, p.y + p.h - 54, .72, Math.PI, 0);
      button('begin', game.levelIndex === 0 ? '守住绿谷' : '开始守城', p.x + p.w - 190, p.y + p.h - 67, 166, 48, {primary: true});
    }
    function choicePanel() {
      const isBarrel = game.phase === 'choose-barrel', ids = isBarrel ? ['pierce', 'fan'] : ['return', 'split'];
      const p = panel(282, 620), cardW = (p.w - 54) / 2, cardY = p.y + 72, cardH = p.h - 122;
      text(`${game.pendingLoot.name}已送达`, p.x + 22, p.y + 24, 12, '#7b714e');
      text(isBarrel ? '用缴获的零件改装' : '给弩架嵌入符文', p.x + 22, p.y + 49, 21, '#344638', 'left', 700);
      ids.forEach((id, i) => {
        const x = p.x + 20 + i * (cardW + 14);
        button(`equip:${id}`, choices[id][0], x, cardY, cardW, cardH);
        // The card remains a single large control; the drawing previews the assembly.
        rounded(x + 1, cardY + 1, cardW - 2, cardH - 2, 6, '#f2eed9', null);
        text(choices[id][0], x + cardW / 2, cardY + 20, 17, '#344638', 'center', 700);
        const visual = {...game, barrel: isBarrel ? id : game.barrel, core: isBarrel ? null : id, evolved: false, barrelAngles: null};
        KingdomSiegeArt.weapon(ctx, visual, x + cardW * .62, cardY + cardH * .53, Math.min(.65, cardW / 280), Math.PI, 0);
        text(choices[id][1], x + cardW / 2, cardY + cardH - 17, cardW < 200 ? 11 : 13, '#64735a', 'center');
      });
      const next = game.encounters[game.wave].machine;
      fitted(`下一队：${next.name} · ${next.pods}座号角${next.shield ? ' · 木盾' : ''}`, p.x + 22, p.y + p.h - 23, p.w - 44, 12, '#667457');
    }
    function resultPanel() {
      const won = game.phase === 'won', final = game.levelIndex === 4;
      const p = panel(282, 600);
      text(`第${game.levelIndex + 1}关 · ${level().name}`, p.x + 22, p.y + 25, 12, '#7c714a');
      text(won ? final ? '绿谷合围已破！' : '守住了！' : '城堡失守了', p.x + 22, p.y + 58, 26, '#344638', 'left', 700);
      KingdomSiegeArt.weapon(ctx, game, p.x + p.w * .67, p.y + 101, .72, Math.PI, 0);
      text(KingdomSiegeModel.weaponName(game), p.x + 22, p.y + 105, 14);
      text(`城防 ${game.lives}/${game.maxLives}    击毁 ${game.stats.machinesKilled}台    缴获 ${game.loot.length}件`, p.x + 22, p.y + 151, 14);
      text(`漏兵 ${game.stats.leaks} · 受投石 ${game.stats.castleHits} · 拆掉号角 ${game.stats.podsBroken}`, p.x + 22, p.y + 177, 12, '#64735a');
      const bw = (p.w - 54) / 2;
      button(won ? final ? 'levels' : 'next' : 'restart', won ? final ? '第一章完成 · 选关' : `前往第${game.levelIndex + 2}关` : '再试一次', p.x + 20, p.y + p.h - 69, bw, 48, {primary: true});
      button(won ? 'restart' : 'levels', won ? '换装再战' : '返回选关', p.x + 34 + bw, p.y + p.h - 69, bw, 48);
    }
    function levelsPanel() {
      const availableW = width - insets.left - insets.right - 32, cols = availableW >= 520 ? 3 : 2;
      const cardW = Math.min(220, (availableW - (cols - 1) * 12) / cols), cardH = height < 360 ? 66 : 78;
      const rows = Math.ceil(5 / cols), totalW = cols * cardW + (cols - 1) * 12;
      const startX = insets.left + (availableW + 32 - totalW) / 2;
      const startY = Math.max(insets.top + 65, (height - rows * (cardH + 12)) / 2 + 16);
      ctx.fillStyle = '#263d32ec'; ctx.fillRect(0, 0, width, height);
      text('第一章 · 绿谷边境', insets.left + 20, insets.top + 29, 20, '#fff0c6', 'left', 700);
      const backRight = Math.min(width - insets.right - 20, insets.capsule?.left ? insets.capsule.left - 8 : width);
      button('menu-back', hasLiveSave() ? '返回战斗' : '返回', backRight - 94, insets.top + 7, 94, 44);
      KingdomSiegeCampaign.levels.forEach((item, i) => {
        const cleared = progress.cleared.includes(i), locked = i > progress.unlocked;
        const detail = locked ? '通关前一关解锁' : cleared ? `已守住 · 最佳城防 ${progress.bestLives[i]}/${item.lives}` : '准备迎敌';
        button(`level:${i}`, `${i + 1}  ${item.name}`, startX + (i % cols) * (cardW + 12), startY + Math.floor(i / cols) * (cardH + 12), cardW, cardH, {disabled: locked, detail});
      });
    }
    function pausePanel() {
      const p = panel(258, 460);
      text('战斗已暂停', p.x + 22, p.y + 33, 23, '#344638', 'left', 700);
      text('当前进度已保存在本机。', p.x + 22, p.y + 65, 13, '#657358');
      button('resume', '继续战斗', p.x + 22, p.y + 91, p.w - 44, 46, {primary: true});
      button('restart', '重新开始', p.x + 22, p.y + 147, (p.w - 56) / 2, 46);
      button('levels', '返回选关', p.x + 34 + (p.w - 56) / 2, p.y + 147, (p.w - 56) / 2, 46);
    }
    function confirmPanel() {
      const p = panel(218, 500);
      text('开始新的守城？', p.x + 22, p.y + 37, 23, '#344638', 'left', 700);
      text('当前战斗将从头开始，通关记录保留。', p.x + 22, p.y + 78, 13, '#64735a');
      button('confirm-start', '重新出战', p.x + 22, p.y + p.h - 75, (p.w - 56) / 2, 46, {primary: true});
      button('confirm-cancel', '返回', p.x + 34 + (p.w - 56) / 2, p.y + p.h - 75, (p.w - 56) / 2, 46);
    }
    function storagePanel() {
      const p = panel(236, 510);
      text('进度暂时无法保存', p.x + 22, p.y + 35, 22, '#344638', 'left', 700);
      fitted(error, p.x + 22, p.y + 78, p.w - 44, 13, '#805343');
      text('原有记录会保留，请重试。', p.x + 22, p.y + 105, 13, '#64735a');
      button('save-retry', screen === 'storage' ? '重新读取' : '重试保存', p.x + 22, p.y + 148, (p.w - 56) / 2, 46, {primary: true});
      if (screen === 'storage') button('backup-restore', '恢复上次备份', p.x + 34 + (p.w - 56) / 2, p.y + 148, (p.w - 56) / 2, 46);
    }
    function draw() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      width = rect.width; height = rect.height;
      insets = {left: 0, right: 0, top: 0, bottom: 0, ...window.kingdomInsets?.()};
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) { canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#73856a'; ctx.fillRect(0, 0, width, height); controls = [];
      if (!ready) {
        text(screen === 'asset-error' ? '资源准备失败，请重试' : '正在准备绿谷守军…', width / 2, height / 2 - 25, 18, '#fff0c6', 'center');
        if (screen === 'asset-error') button('assets-retry', '重新加载', width / 2 - 75, height / 2 + 12, 150, 48, {primary: true});
      } else if (screen === 'levels') levelsPanel();
      else {
        if (game) {
          KingdomSiegeArt.battle(ctx, game, {x: insets.left + 4, y: insets.top + 53, w: width - insets.left - insets.right - 8, h: Math.max(70, height - insets.top - insets.bottom - 151)}, {paused});
          header(); battleFooter();
        }
        if (screen === 'confirm') { controls = []; confirmPanel(); }
        else if (!error && screen !== 'storage') {
          if (game.phase === 'intro') { controls = []; intro(); }
          else if (['won', 'lost'].includes(game.phase)) { controls = []; resultPanel(); }
          else if (['choose-barrel', 'choose-core'].includes(game.phase)) { controls = []; choicePanel(); }
          else if (paused) { controls = []; pausePanel(); }
        }
      }
      // A modal replaces every background hit region, even when action IDs match.
      if (error) { controls = []; storagePanel(); }
      const summary = error || (game ? `第${game.levelIndex + 1}关 ${level().name}，城防${game.lives}/${game.maxLives}，${game.phase === 'won' ? '守城成功' : game.phase === 'lost' ? '城堡失守' : game.phase.startsWith('choose-') ? '选择装配' : paused ? '已暂停' : `第${game.wave}/4队`}` : '正在准备');
      canvas.setAttribute?.('aria-label', summary);
      const signature = JSON.stringify([controls, summary]);
      if (signature !== renderSignature) { renderSignature = signature; onControls(controls.map(c => ({...c})), summary); }
      music();
    }

    function point(event) { const r = canvas.getBoundingClientRect(); return {x: event.clientX - r.left, y: event.clientY - r.top}; }
    canvas.addEventListener('pointerdown', event => {
      const p = point(event); pointer = {...p, id: event.pointerId, control: [...controls].reverse().find(c => !c.disabled && p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h)?.id};
      canvas.setPointerCapture?.(event.pointerId);
    });
    canvas.addEventListener('pointerup', event => {
      if (!pointer || event.pointerId !== pointer.id) return;
      const p = point(event), pressed = pointer; pointer = null;
      if (Math.hypot(p.x - pressed.x, p.y - pressed.y) > 18) return;
      const control = controls.find(c => c.id === pressed.control && !c.disabled && p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
      if (control) dispatch(control.id);
    });
    canvas.addEventListener('pointercancel', () => { pointer = null; });
    window.addEventListener('resize', () => { pointer = null; draw(); });
    document.addEventListener('visibilitychange', () => {
      generation++; framePending = false; lastTime = null; accumulator = 0; pointer = null;
      if (document.hidden) {
        if (game && livePhases.includes(game.phase)) paused = true;
        if (ready && game && !error) save();
        window.kingdomAudio?.close(); webAudio?.suspend?.();
      } else { draw(); ensureFrame(); }
    });

    async function loadAssets() {
      screen = 'loading'; ready = false; draw();
      const attempt = ++assetAttempt;
      try {
        const entries = await Promise.all(Object.entries(KingdomSiegeCampaign.assets).map(([name, file]) => new Promise((resolve, reject) => {
          const image = new ImageCtor(); image.onload = () => resolve([name, image]); image.onerror = reject; image.src = assetPath(file);
        })));
        if (attempt !== assetAttempt) return;
        KingdomSiegeArt.setAssets(Object.fromEntries(entries)); ready = true; readProgress(); draw(); ensureFrame();
      } catch { if (attempt === assetAttempt) { screen = 'asset-error'; draw(); } }
    }
    loadAssets();
    return {dispatch, draw};
  }
  return {start};
})();
