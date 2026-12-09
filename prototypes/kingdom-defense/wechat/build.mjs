// Permanent home defense is the default. Previous chapters remain explicit
// comparison builds, each with its independent save format.
const mode = process.env.KINGDOM_GAME_MODE ?? 'citadel';
if (mode === 'citadel') await import('./build-citadel.mjs');
else if (mode === 'siege') await import('./build-siege.mjs');
else if (mode === 'classic') await import('./build-classic.mjs');
else throw new Error(`未知玩法：${mode}`);
