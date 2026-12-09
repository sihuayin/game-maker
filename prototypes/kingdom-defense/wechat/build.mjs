// The chapter-one adaptation is the default. Preserve the previous campaign
// build as an explicit comparison target with its independent save format.
const mode = process.env.KINGDOM_GAME_MODE ?? 'siege';
if (mode === 'siege') await import('./build-siege.mjs');
else if (mode === 'classic') await import('./build-classic.mjs');
else throw new Error(`未知玩法：${mode}`);
