function validateGameConfig(config, files = {}) {
  let currentFile = 'manifest.json';
  const fail = message => { throw new Error(`config/${currentFile}: ${message}`); };
  const positive = (v, name, allowZero = false) => { if (!Number.isFinite(v) || (allowZero ? v < 0 : v <= 0)) fail(`${name} 数值无效`); };
  if (!config || config.version !== 1 || !config.towers || typeof config.towers!=='object' || Array.isArray(config.towers) || !config.enemies || typeof config.enemies!=='object' || Array.isArray(config.enemies) || !Array.isArray(config.levels) || !config.levels.length) fail('版本、塔、怪物或关卡无效');
  if (!Object.keys(config.towers).length || !Object.keys(config.enemies).length) fail('塔和怪物不能为空');
  const asset = (v, name) => { if (typeof v !== 'string' || !/^[\w-]+$/.test(v)) fail(`${name} 素材标识无效`); };
  currentFile = files.towers || 'towers.json';
  for (const [id, tower] of Object.entries(config.towers)) {
    asset(id, '塔'); if (!tower || typeof tower !== 'object' || Array.isArray(tower)) fail(`塔 ${id} 配置无效`); if (typeof tower.name !== 'string' || !tower.name || typeof tower.icon !== 'string' || !/^assets\/[\w-]+\.png$/.test(tower.icon)) fail(`塔 ${id} 名称或图标无效`); positive(tower.cost, `${id}.cost`, true);
    if (!Array.isArray(tower.levels) || !tower.levels.length) fail(`塔 ${id} 没有等级`);
    tower.levels.forEach((level, index) => { const key=`${id}.levels[${index}]`; if(!level||typeof level!=='object'||Array.isArray(level))fail(`${key} 配置无效`); for (const p of ['range','damage','interval','projectileSpeed','projectileLifetime']) positive(level[p],`${key}.${p}`); if (index) positive(level.upgradeCost,`${key}.upgradeCost`,true); for (const p of ['base','barrel']) asset(level[p],`${key}.${p}`); if (!['single','splash','slow'].includes(level.attack) || typeof level.canAttackObstacles !== 'boolean' || !/^#[0-9a-f]{6}$/i.test(level.color)) fail(`${key} 攻击类型、颜色或目标能力无效`); if(level.targetMode!==undefined&&!['first','strongest','fastest'].includes(level.targetMode))fail(`${key}.targetMode 无效`);if(level.slowEffect!==undefined){const effect=level.slowEffect;if(level.attack==='slow'||!effect||typeof effect!=='object'||Array.isArray(effect)||Object.keys(effect).some(p=>!['duration','factor'].includes(p)))fail(`${key}.slowEffect 无效`);positive(effect.duration,`${key}.slowEffect.duration`);positive(effect.factor,`${key}.slowEffect.factor`);if(effect.factor>1)fail(`${key}.slowEffect.factor 必须不大于 1`)}if(level.attack==='splash')positive(level.splashRadius,`${key}.splashRadius`); if(level.attack==='slow'){positive(level.slowDuration,`${key}.slowDuration`);positive(level.slowFactor,`${key}.slowFactor`);if(level.slowFactor>1)fail(`${key}.slowFactor 必须不大于 1`)} });
  }
  currentFile = files.enemies || 'enemies.json';
  for (const [id,e] of Object.entries(config.enemies)){asset(id,'怪物');if(!e||typeof e!=='object'||Array.isArray(e))fail(`怪物 ${id} 配置无效`);asset(e.sprite,`${id}.sprite`);if(typeof e.name!=='string'||!e.name)fail(`怪物 ${id} 名称无效`);for(const p of ['hp','speed'])positive(e[p],`${id}.${p}`);positive(e.reward,`${id}.reward`,true);if(e.damageReduction!==undefined&&(!Number.isFinite(e.damageReduction)||e.damageReduction<0||e.damageReduction>=1))fail(`${id}.damageReduction 必须大于等于 0 且小于 1`);if(e.slowResistance!==undefined&&(!Number.isFinite(e.slowResistance)||e.slowResistance<0||e.slowResistance>1))fail(`${id}.slowResistance 必须在 0 到 1 之间`);if(e.homeDamage!==undefined&&(!Number.isSafeInteger(e.homeDamage)||e.homeDamage<1))fail(`${id}.homeDamage 必须是正整数`);if(e.walk!==undefined){if(!e.walk||typeof e.walk!=='object'||Array.isArray(e.walk)||!Array.isArray(e.walk.frames)||!e.walk.frames.length)fail(`${id}.walk.frames 需要至少一张图片`);e.walk.frames.forEach((name,index)=>asset(name,`${id}.walk.frames[${index}]`));positive(e.walk.fps,`${id}.walk.fps`);if(e.walk.fps>60)fail(`${id}.walk.fps 不能超过 60`)}}
  currentFile = files.levels || 'levels.json';
  const ids=new Set();for(const level of config.levels){if(!level||typeof level!=='object'||Array.isArray(level))fail('关卡配置无效');asset(level.id,'关卡');if(ids.has(level.id))fail(`重复关卡 ${level.id}`);ids.add(level.id);if(level.name!==undefined&&(typeof level.name!=='string'||!level.name.trim()))fail(`${level.id}.name 无效`);if(typeof level.map!=='string'||!/^maps\/[\w-]+\.json$/.test(level.map))fail(`${level.id}.map 无效`);for(const p of ['initialCoins','waveReward'])positive(level[p],`${level.id}.${p}`,true);for(const p of ['initialLives','hpMultiplier','spawnInterval'])positive(level[p],`${level.id}.${p}`);if(!Number.isInteger(level.initialLives))fail(`${level.id}.initialLives 必须是正整数`);if(!Array.isArray(level.waves)||!level.waves.length)fail(`${level.id} 没有波次`);for(const [index,wave] of level.waves.entries()){const key=`${level.id}.waves[${index}]`;if(Array.isArray(wave)){if(!wave.length||wave.some(id=>!Object.hasOwn(config.enemies,id)))fail(`${key} 波次中存在未知怪物`)}else{if(!wave||!Array.isArray(wave.groups)||!wave.groups.length)fail(`${key}.groups 无效`);positive(wave.reward,`${key}.reward`,true);wave.groups.forEach((g,i)=>{const name=`${key}.groups[${i}]`;if(!g||!Object.hasOwn(config.enemies,g.enemy))fail(`${name}.enemy 未知怪物`);if(!Number.isInteger(g.count)||g.count<1)fail(`${name}.count 必须是正整数`);positive(g.interval,`${name}.interval`,true);positive(g.after,`${name}.after`,true)})}}}
  for (const level of config.levels) {
    if (level.killRewardMultiplier !== undefined) positive(level.killRewardMultiplier, `${level.id}.killRewardMultiplier`, true);
    if (level.ui !== undefined) {
      if (!level.ui || typeof level.ui !== 'object' || Array.isArray(level.ui)) fail(`${level.id}.ui 必须是对象`);
      for (const key of ['waveIcon', 'battleLabel', 'buildHint']) if (level.ui[key] !== undefined && (typeof level.ui[key] !== 'string' || !level.ui[key].trim() || level.ui[key].length > 80)) fail(`${level.id}.ui.${key} 必须是 1–80 个字符`);
    }
    const countdown = level.countdown;
    if (countdown === undefined) continue;
    if (!countdown || typeof countdown !== 'object' || Array.isArray(countdown) || typeof countdown.enabled !== 'boolean') fail(`${level.id}.countdown.enabled 必须是布尔值`);
    for (const key of ['firstWaveSeconds', 'betweenWavesSeconds']) positive(countdown[key], `${level.id}.countdown.${key}`, true);
  }
  return config;
}

function validateMapThemes(themes, filename = 'themes.json') {
  const fail = message => { throw new Error(`config/${filename}: ${message}`); };
  const validAsset = name => typeof name === 'string' && /^[\w-]+$/.test(name);
  if (!themes || typeof themes !== 'object' || Array.isArray(themes) || !Object.keys(themes).length) fail('主题不能为空');
  for (const [id, theme] of Object.entries(themes)) {
    if (!validAsset(id) || !theme || !validAsset(theme.ground) || !validAsset(theme.paving) || !validAsset(theme.tileAtlas)) fail(`${id}: 地面、道路或瓦片集素材无效`);
    if (theme.legacyTileAtlas !== undefined && !validAsset(theme.legacyTileAtlas)) fail(`${id}.legacyTileAtlas: 瓦片集素材无效`);
    if (theme.goal !== undefined && !validAsset(theme.goal)) fail(`${id}.goal: 守护目标素材无效`);
    if (theme.tilesets !== undefined) {
      if (!theme.tilesets || typeof theme.tilesets !== 'object' || Array.isArray(theme.tilesets)) fail(`${id}.tilesets: 需要名称到素材的映射`);
      for (const [name, asset] of Object.entries(theme.tilesets)) if (!name || !validAsset(asset)) fail(`${id}.tilesets.${name}: 素材无效`);
    }
    for (const kind of ['tree', 'rock']) {
      const variants = theme.objects?.[kind];
      if (!Array.isArray(variants) || !variants.length || !variants.every(validAsset)) fail(`${id}.objects.${kind}: 请提供有效素材列表`);
    }
    if (theme.decorations !== undefined) {
      if (!theme.decorations || typeof theme.decorations !== 'object' || Array.isArray(theme.decorations)) fail(`${id}.decorations: 需要名称到素材的映射`);
      for (const [kind, asset] of Object.entries(theme.decorations)) if (!validAsset(kind) || !validAsset(asset)) fail(`${id}.decorations.${kind}: 素材无效`);
    }
  }
  return themes;
}
