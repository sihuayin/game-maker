// Browser touch replay; run the local server described in eighth-browser-replay.md.
const { chromium } = require(process.env.KINGDOM_PLAYWRIGHT_MODULE || '/Users/sihuayin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function run(browser, repair, mode, seed) {
  const page = await browser.newPage({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });
  const errors = [];
  const actions = [];
  page.on('pageerror', error => errors.push(error.message));
  const config=JSON.parse(fs.readFileSync('prototypes/kingdom-defense/config/game.json','utf8'));
  if(mode==='base')for(const spawn of config.levels[7].waves[1].spawns)if([5.5,5.78,7.5,7.78].includes(spawn.at))spawn.enemy='raider';
  await page.route('**/config/game.json',route=>route.fulfill({json:config}));
  await page.addInitScript(seed => {
    localStorage.setItem('kingdom-defense-progress-v1', JSON.stringify({ version: 3, level: 7, unlocked: 7, cleared: [0,1,2,3,4,5,6], bestLives: {} }));
    localStorage.setItem('kingdom-defense-tutorial-v1', 'done');
    Math.random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  },seed);
  await page.goto(`${process.env.KINGDOM_REPLAY_ORIGIN || 'http://127.0.0.1:4186'}/prototypes/kingdom-defense/`);
  await page.waitForFunction(() => typeof game !== 'undefined' && game && game.i === 7);
  await page.evaluate(() => {
    window.replayEvents=[];
    const old=reportEvent;
    reportEvent=event=>{
      if(['goal-contact','loot-drop','finished'].includes(event.kind))window.replayEvents.push({kind:event.kind,wave:game.wave,contact:event.contact??null});
      old(event);
    };
    const original=showKingdomLootDrop;
    showKingdomLootDrop=(type,x,y)=>{window.replayEvents.push({kind:'drop',wave:game.wave,type});original(type,x,y);};
  });
  async function button(id, isOverlay = false) {
    const item = await page.evaluate(({ id, isOverlay }) => (isOverlay ? layout().overlayButtons : [...layout().buttons, ...layout().options]).find(button => button.id === id), { id, isOverlay });
    assert.ok(item, `missing button ${id}`);
    actions.push({kind:'button',id,overlay:isOverlay,...await page.evaluate(()=>({wave:game.wave,phase:game.phase,clock:game.clock,coins:game.coins,lives:game.lives}))});
    await page.touchscreen.tap(item.x + item.w / 2, item.y + item.h / 2);
  }
  async function tapSlot(index) {
    const point = await page.evaluate(index => { const [x, y] = game.l.slots[index], offset = cameraOffset(); return { x: x * camera.scale + offset.x, y: y * camera.scale + offset.y }; }, index);
    actions.push({kind:'slot',slot:index,...await page.evaluate(()=>({wave:game.wave,phase:game.phase,clock:game.clock,coins:game.coins,lives:game.lives}))});
    await page.touchscreen.tap(point.x, point.y);
  }
  await button('lesson-close', true);
  const plan = repair
    ? [[2,'cannon'],[3,'cannon'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']]
    : [[2,'barracks'],[3,'cannon'],[0,'archer'],[1,'archer'],[4,'archer'],[5,'archer']];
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
    if (await page.evaluate(() => !!overlay?.supportGuide)) await button('lesson-close', true);
    if(repair&&wave===1){
      await button('support');
      const point=await page.evaluate(()=>{const p=positionAlongPath(game.l.path,300),o=cameraOffset();return {x:p.x*camera.scale+o.x,y:p.y*camera.scale+o.y};});
      actions.push({kind:'support-position',pathDistance:300,...await page.evaluate(()=>({wave:game.wave,phase:game.phase,clock:game.clock,coins:game.coins,lives:game.lives}))});
      await page.touchscreen.tap(point.x,point.y);
      assert.equal(await page.evaluate(()=>game.supportCharges),1,'support deployment consumes one charge');
    }
    const timing = await page.evaluate(() => {
      const clockAtAcceleration = game.clock;
      let steps = 0;
      while (game.phase === 'wave' && !game.done && steps++ < 20000)
        advanceDefenseGame(game, .05, { tileSize: 60, towers: content.towers, enemies: content.enemies }, reportEvent);
      if (game.phase === 'wave' && !game.done) throw new Error('wave did not finish');
      return { clockAtAcceleration, steps };
    });
    if (wave === 2) {
      assert.equal(await page.evaluate(() => overlay?.type), 'treasure', 'reward opens after second wave');
      const options = await page.evaluate(() => overlay.options.map(({id,label})=>({id,label})));
      const treasureId=repair&&options.some(item=>item.id==='kit')?'kit':'coins';
      const index = options.findIndex(option => option.id === treasureId);
      assert.ok(index >= 0, 'selected treasure is available');
      const before = await page.evaluate(() => ({ coins: game.coins, held: game.loot.held }));
      await button('treasure:' + index, true);
      const after = await page.evaluate(() => ({ coins: game.coins, held: game.loot.held, overlay: overlay?.type }));
      assert.equal(after.coins, before.coins + (treasureId==='coins'?40:0), 'chosen treasure has correct immediate reward');
      assert.equal(after.held, before.held, 'treasure does not replace loot');
      assert.notEqual(after.overlay, 'treasure', 'reward selection closes');
      states.push({treasureCandidates:options,treasureSelected:treasureId});
    }
    states.push({ ...await page.evaluate(() => ({ wave: game.wave, lives: game.lives, coins: game.coins, barricade: game.barricade.hp, phase: game.phase, done: game.done })), ...timing });
    if (states.at(-1).done) break;
  }
  assert.ok(states.at(-1).done && states.at(-1).lives > 0, 'win');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ repair,mode,seed,viewport:'568x320',plan,actions,states,events:await page.evaluate(()=>window.replayEvents),errors }));
  await page.close();
}
async function failureAndRetry(browser){
  const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true});
  await page.addInitScript(()=>{
    localStorage.setItem('kingdom-defense-progress-v1',JSON.stringify({version:3,level:7,unlocked:7,cleared:[0,1,2,3,4,5,6],bestLives:{}}));
    localStorage.setItem('kingdom-defense-tutorial-v1','done');
  });
  await page.goto(`${process.env.KINGDOM_REPLAY_ORIGIN||'http://127.0.0.1:4186'}/prototypes/kingdom-defense/`);
  await page.waitForFunction(()=>typeof game!=='undefined'&&game&&game.i===7);
  async function tap(id,isOverlay=false){const b=await page.evaluate(({id,isOverlay})=>(isOverlay?layout().overlayButtons:layout().buttons).find(b=>b.id===id),{id,isOverlay});assert.ok(b,`missing ${id}`);await page.touchscreen.tap(b.x+b.w/2,b.y+b.h/2);}
  await tap('lesson-close',true);
  for(let wave=1;wave<=4;wave++){
    await tap('start');
    if(await page.evaluate(()=>!!overlay?.supportGuide))await tap('lesson-close',true);
    await page.evaluate(()=>{let n=0;while(game.phase==='wave'&&!game.done&&n++<20000)advanceDefenseGame(game,.05,{tileSize:60,towers:content.towers,enemies:content.enemies},reportEvent);if(game.phase==='wave')throw Error('wave timeout');});
    if(await page.evaluate(()=>game.done))break;
    if(await page.evaluate(()=>overlay?.type==='treasure')){const i=await page.evaluate(()=>overlay.options.findIndex(x=>x.id==='coins'));await tap('treasure:'+i,true);}
  }
  const before=await page.evaluate(()=>({done:game.done,lives:game.lives,wave:game.wave,overlay:overlay?.type}));
  assert.ok(before.done&&before.lives<=0&&before.overlay==='lose','undefended scenario loses');
  await tap('retry',true);
  const after=await page.evaluate(()=>({wave:game.wave,lives:game.lives,coins:game.coins,done:game.done,towers:game.towers.length,barracks:game.barracks.length}));
  assert.deepEqual(after,{wave:0,lives:10,coins:240,done:false,towers:0,barracks:0});
  console.log(JSON.stringify({scenario:'failure-retry',before,after}));
  await page.close();
}
(async () => {
  const executablePath = process.env.KINGDOM_CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser = await chromium.launch({ headless: true, executablePath });
  try { for(const seed of [20261130,20261131,20261132])for(const mode of ['base','candidate'])await run(browser,seed===20261130,mode,seed);await failureAndRetry(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
