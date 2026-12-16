'use strict';

const KingdomSiegeProgress = (() => {
  const key = 'kingdom-defense-siege-progress-v1';
  const backupKey = key + '-backup';
  const copy = value => JSON.parse(JSON.stringify(value));
  const validIndex = n => Number.isInteger(n) && n >= 0 && n < KingdomSiegeCampaign.levels.length;
  const empty = () => ({version: 1, revision: 0, currentLevel: 0, unlocked: 0, cleared: [], bestLives: {}, builds: {}, muted: false, active: null});

  function validate(value) {
    if (!value || value.version !== 1 || !Number.isInteger(value.revision) || value.revision < 0 ||
        !validIndex(value.currentLevel) || !validIndex(value.unlocked) || value.currentLevel > value.unlocked ||
        !Array.isArray(value.cleared) || value.cleared.some(n => !validIndex(n) || n > value.unlocked) ||
        new Set(value.cleared).size !== value.cleared.length || typeof value.muted !== 'boolean') return false;
    for (const field of ['bestLives', 'builds']) if (!value[field] || typeof value[field] !== 'object' || Array.isArray(value[field])) return false;
    for (const [id, lives] of Object.entries(value.bestLives)) {
      if (!value.cleared.includes(Number(id)) || !Number.isInteger(lives) || lives < 1 || lives > KingdomSiegeCampaign.levels[id]?.lives) return false;
    }
    for (const [id, builds] of Object.entries(value.builds)) {
      if (!value.cleared.includes(Number(id)) || !Array.isArray(builds) || builds.some(build => !['pierce-return', 'pierce-split', 'fan-return', 'fan-split'].includes(build))) return false;
    }
    if (value.active && (!KingdomSiegeModel.validSnapshot(value.active) || value.active.levelIndex > value.unlocked)) return false;
    return true;
  }

  function create(storage) {
    let current;
    function load() {
      let raw;
      try { raw = storage.getItem(key); }
      catch { throw new Error('无法读取存档，请重试。'); }
      if (raw == null || raw === '') { current = empty(); return copy(current); }
      let parsed;
      try { parsed = JSON.parse(raw); } catch { throw new Error('存档无法读取，原始内容已保留。'); }
      if (!validate(parsed)) throw new Error('存档内容不完整，原始内容已保留。');
      current = parsed;
      return copy(current);
    }
    function write(next) {
      if (!validate(next)) throw new Error('此次进度无法保存，战斗已暂停。');
      const raw = JSON.stringify(next);
      try {
        const previous = storage.getItem(key);
        if (previous != null) {
          storage.setItem(backupKey, previous);
          if (storage.getItem(backupKey) !== previous) throw new Error('backup');
        }
        storage.setItem(key, raw);
        if (storage.getItem(key) !== raw) throw new Error('verification');
      } catch { throw new Error('存档写入失败，战斗已暂停。请重试保存。'); }
      current = copy(next);
      return copy(current);
    }
    function save(state, {muted = current?.muted ?? false} = {}) {
      if (!current) load();
      const next = copy(current);
      next.revision++;
      next.muted = muted;
      if (state) {
        if (!KingdomSiegeModel.validSnapshot(state) || state.levelIndex > next.unlocked) throw new Error('关卡进度无法保存。');
        next.active = KingdomSiegeModel.snapshot(state);
        next.currentLevel = state.levelIndex;
        if (state.phase === 'won') {
          if (!next.cleared.includes(state.levelIndex)) next.cleared.push(state.levelIndex);
          next.cleared.sort((a, b) => a - b);
          next.unlocked = Math.max(next.unlocked, Math.min(state.levelIndex + 1, KingdomSiegeCampaign.levels.length - 1));
          next.bestLives[state.levelIndex] = Math.max(next.bestLives[state.levelIndex] ?? 0, state.lives);
          const builds = next.builds[state.levelIndex] ??= [];
          const build = state.barrel + '-' + state.core;
          if (!builds.includes(build)) builds.push(build);
        }
      }
      return write(next);
    }
    function restoreBackup() {
      let backup, old;
      try { backup = storage.getItem(backupKey); old = storage.getItem(key); } catch { throw new Error('无法读取备份，请重试。'); }
      let parsed;
      try { parsed = JSON.parse(backup); } catch { throw new Error('暂时没有可恢复的备份。'); }
      if (!validate(parsed)) throw new Error('暂时没有完整的备份。');
      try {
        // Preserve the unreadable primary record before an explicit recovery.
        const archiveKey = key + '-before-recovery';
        if (old != null && storage.getItem(archiveKey) == null) {
          storage.setItem(archiveKey, old);
          if (storage.getItem(archiveKey) !== old) throw new Error('archive');
        }
        storage.setItem(key, backup);
        if (storage.getItem(key) !== backup) throw new Error('verification');
      } catch { throw new Error('恢复失败，原始存档与备份仍保留，请重试。'); }
      current = parsed;
      return copy(current);
    }
    return {load, save, restoreBackup, value: () => copy(current ?? empty())};
  }
  return {key, backupKey, create, validate};
})();
