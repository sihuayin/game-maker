// Default here is the development preview for mode two. The published mode
// remains an explicit classic build; the future mode-selection UI is deferred.
const mode = process.env.KINGDOM_GAME_MODE ?? 'citadel';
if (mode === 'citadel') await import('./build-citadel.mjs');
else if (mode === 'army') await import('./build-army.mjs');
else if (mode === 'dual') await import('./build-classic.mjs');
else if (mode === 'siege') await import('./build-siege.mjs');
else if (mode === 'classic') await import('./build-classic.mjs');
else throw new Error(`未知玩法：${mode}`);
