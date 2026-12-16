// Browser touch replay; run the local server described in eighth-browser-replay.md.
const { chromium } = require(process.env.KINGDOM_PLAYWRIGHT_MODULE || '/Users/sihuayin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');

async function run(browser, repair) {
  const page = await browser.newPage({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('kingdom-defense-progress-v1', JSON.stringify({ version: 3, level: 7, unlocked: 7, cleared: [0,1,2,3,4,5,6], bestLives: {} }));
    localStorage.setItem('kingdom-defense-tutorial-v1', 'done');
    localStorage.setItem('kingdom-defense-support-guide-v1', 'done');
    let seed = 20261130;
    Math.random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  });
  await page.goto(`${process.env.KINGDOM_REPLAY_ORIGIN || 'http://127.0.0.1:4186'}/.scratch/kingdom-defense-tactical-sample-wayfinding/prototype/eighth-sample.html?mode=candidate`);
  await page.waitForFunction(() => typeof game !== 'undefined' && game && game.i === 7);
  await page.getByRole('button',{name:'进入当前版本'}).click();
  async function button(id, isOverlay = false) {
    const item = await page.evaluate(({ id, isOverlay }) => (isOverlay ? layout().overlayButtons : [...layout().buttons, ...layout().options]).find(button => button.id === id), { id, isOverlay });
    if(!item)console.log('MISSING',id,await page.evaluate(()=>({overlay:overlay?.type,paused:game.paused,phase:game.phase,done:game.done,buttons:layout().buttons.map(x=>x.id),selected,slots:game.towers.map(t=>t.slot),camera:{...camera},label:document.querySelector('#sample-label')?.textContent})));assert.ok(item, `missing button ${id}`);
    const rect=await page.locator('canvas').boundingBox(); await page.touchscreen.tap(rect.x+item.x + item.w / 2, rect.y+item.y + item.h / 2);
  }
  async function tapSlot(index) {
    const point = await page.evaluate(index => { const [x, y] = game.l.slots[index], offset = cameraOffset(); return { x: x * camera.scale + offset.x, y: y * camera.scale + offset.y }; }, index);
    const rect=await page.locator('canvas').boundingBox(); await page.touchscreen.tap(rect.x+point.x, rect.y+point.y);
  }
  await button('lesson-close', true);
  const plan = repair
    ? [[2,'cannon'],[3,'cannon'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']]
    : [[4,'archer'],[0,'mage'],[1,'ballista'],[2,'archer'],[3,'archer'],[5,'archer']];
  let next = 0;
  const states = [];
  for (let wave = 1; wave <= 4; wave++) {
    if (repair && await page.evaluate(() => game.barricade.hp < game.barricade.max)) {
      const before = await page.evaluate(() => ({ coins: game.coins, cost: game.barricade.repairCost }));
      await button('barricade-repair'); await button('confirm-accept', true);
      const after = await page.evaluate(() => ({ coins: game.coins, hp: game.barricade.hp, max: game.barricade.max }));
      assert.equal(after.hp, after.max, 'repair restores barricade');
      assert.equal(after.coins, before.coins - before.cost, 'repair charges displayed cost');
    }
    while (next < plan.length) {
      const [slot, type] = plan[next];
      const affordable = await page.evaluate(type => game.coins >= (type === 'barracks' ? content.barracks.cost : content.towers[type].cost), type);
      if (!affordable) break;
      await tapSlot(slot); await button('build:' + type);
      assert.ok(await page.evaluate(slot => game.towers.some(t => t.slot === slot) || game.barracks.some(b => b.slot === slot), slot), `build slot ${slot}`);
      next++;
    }
    await button('start');
    if(await page.evaluate(()=>overlay?.supportGuide))await button('lesson-close',true);
    const timing = await page.evaluate(() => {
      const clockAtAcceleration = game.clock;
      let steps = 0;
      while (game.phase === 'wave' && !game.done && steps++ < 20000)
        advanceDefenseGame(game, .05, { tileSize: 60, towers: content.towers, enemies: content.enemies }, reportEvent);
      if (game.phase === 'wave' && !game.done) throw new Error('wave did not finish');
      return { clockAtAcceleration, steps };
    });
    if (wave === 2) {
      console.log('TRACE',await page.evaluate(()=>({overlay:overlay?.type,wave:game.wave,phase:game.phase,done:game.done,lives:game.lives,treasureWave:game.levelConfig.treasureWave,paused:game.paused}))); assert.equal(await page.evaluate(() => overlay?.type), 'treasure', 'reward opens after second wave');
      console.log('实际候选',JSON.stringify(await page.evaluate(()=>overlay.options.map(({id,label})=>({id,label})))));
      const index = await page.evaluate(() => overlay.options.findIndex(option => option.id === 'coins'));
      assert.ok(index >= 0, 'gold fallback is available');
      const before = await page.evaluate(() => ({ coins: game.coins, held: game.loot.held }));
      await button('treasure:' + index, true);
      const after = await page.evaluate(() => ({ coins: game.coins, held: game.loot.held, overlay: overlay?.type }));
      assert.equal(after.coins, before.coins + 40, 'gold fallback is awarded');
      assert.equal(after.held, before.held, 'treasure does not replace loot');
      assert.notEqual(after.overlay, 'treasure', 'reward selection closes');
    }
    states.push({ ...await page.evaluate(() => ({ wave: game.wave, lives: game.lives, coins: game.coins, barricade: game.barricade.hp, phase: game.phase, done: game.done })), ...timing });
    if (states.at(-1).done) break;
  }
  assert.ok(states.at(-1).done && states.at(-1).lives > 0, 'win');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ repair, seed: 20261130, viewport: '568x320', plan, treasure: '金币补给', states, errors }));
  await page.close();
}
(async () => {
  const executablePath = process.env.KINGDOM_CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser = await chromium.launch({ headless: true, executablePath });
  try { await run(browser, true); await run(browser, false); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
