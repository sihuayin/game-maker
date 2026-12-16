/* Tiled subset for the independent slice, not the shared runtime contract. */
// Tiled stores flip flags in the high bits of an unsigned GID.
function decodeTiledTile(raw, where) {
  const fail = message => { throw new Error(`${where}: ${message}`); };
  if (!Number.isInteger(raw) || raw < 0 || raw > 0xffffffff) fail('瓦片编号必须是无符号整数');
  const bits = raw >>> 0;
  const gid = bits & 0x0fffffff;
  const horizontal = Boolean(bits & 0x80000000), vertical = Boolean(bits & 0x40000000), diagonal = Boolean(bits & 0x20000000);
  // Bit 29 is a hexagonal rotation flag; Tiled requires it to be ignored on orthogonal maps.
  if (!gid && (horizontal || vertical || diagonal)) fail('空瓦片不能包含翻转标记');
  return { gid, horizontal, vertical, diagonal };
}
function drawTiledTile(ctx, atlas, tileset, raw, x, y, size) {
  const tile = decodeTiledTile(raw, '瓦片');
  if (!tile.gid) return;
  const index = tile.gid - (tileset.firstgid ?? 1);
  const sx = (tileset.margin ?? 0) + (index % tileset.columns) * (tileset.width + (tileset.spacing ?? 0));
  const sy = (tileset.margin ?? 0) + Math.floor(index / tileset.columns) * (tileset.height + (tileset.spacing ?? 0));
  if (tile.horizontal || tile.vertical || tile.diagonal) {
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.scale(tile.horizontal ? -1 : 1, tile.vertical ? -1 : 1);
    if (tile.diagonal) ctx.transform(0, 1, 1, 0, 0, 0);
    ctx.drawImage(atlas, sx, sy, tileset.width, tileset.height, -size / 2, -size / 2, size, size);
    ctx.restore();
  } else {
    ctx.drawImage(atlas, sx, sy, tileset.width, tileset.height, x, y, size, size);
  }
}
function tilesetForGid(tilesets, gid) {
  for (let i = tilesets.length - 1; i >= 0; i--) {
    const tile = tilesets[i];
    if (gid >= tile.firstgid) return gid < tile.firstgid + tile.count ? tile : null;
  }
  return null;
}

function bindThemeTilesets(level, theme, source) {
  return level.tilesets.map((tile, index) => {
    let atlasName;
    if (index === 0) atlasName = tile.count === 16 && theme.legacyTileAtlas ? theme.legacyTileAtlas : theme.tileAtlas;
    else {
      const match = typeof tile.image === 'string' && tile.image.match(/^\.\.\/assets\/([\w-]+)\.png$/);
      atlasName = (theme.tilesets && Object.hasOwn(theme.tilesets, tile.name) ? theme.tilesets[tile.name] : null) || (match && match[1]);
      if (!atlasName) throw new Error(`${source}: 瓦片集 ${tile.name} 需要在主题中映射或引用 ../assets/ 下的 PNG`);
    }
    return { ...tile, atlasName };
  });
}

// A map may pin a theme variant for each obstacle; absent means legacy placement.
function obstacleSprite(obstacle, theme, source) {
  const variants = theme.objects?.[obstacle.kind];
  if (!Array.isArray(variants) || variants.length === 0) throw new Error(`${source}: objects ${obstacle.id}: 主题缺少 ${obstacle.kind} 素材`);
  const index = obstacle.variant === undefined ? (obstacle.y * 3 + obstacle.x) % variants.length : obstacle.variant;
  if (!Number.isSafeInteger(index) || index < 0 || index >= variants.length) throw new Error(`${source}: objects ${obstacle.id}: variant ${index} 超出主题 ${obstacle.kind} 素材范围（0–${variants.length - 1}）`);
  return variants[index];
}

function bindObstacleSprites(level, theme, source) {
  return level.obstacles.map(obstacle => ({ ...obstacle, sprite: obstacleSprite(obstacle, theme, source) }));
}

function bindDecorations(level, theme, source) {
  return (level.decorations || []).map(item => {
    const sprite = theme.decorations?.[item.kind];
    if (typeof sprite !== 'string' || !/^[\w-]+$/.test(sprite)) throw new Error(`${source}: decorations ${item.id}: 主题缺少 ${item.kind} 素材`);
    return { ...item, sprite };
  });
}

function tilesetImageMinimum(tile) {
  const rows = Math.ceil(tile.count / tile.columns);
  return { width: tile.margin * 2 + tile.columns * tile.width + (tile.columns - 1) * tile.spacing,
    height: tile.margin * 2 + rows * tile.height + (rows - 1) * tile.spacing };
}

// Parse only Tiled image-atlas TSX metadata; animations, offsets and image
// collections are rejected instead of silently rendering incorrect tiles.
function parseTiledTsx(text, source) {
  const fail = message => { throw new Error(`${source}: ${message}`); };
  if (/<!\s*(?:DOCTYPE|ENTITY)/i.test(text)) fail('不支持 XML 文档类型或实体声明');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) fail('TSX XML 格式无效');
  const root = doc.documentElement;
  if (!root || root.tagName !== 'tileset') fail('需要 tileset 根元素');
  const images = Array.from(root.children).filter(child => child.tagName === 'image');
  if (images.length !== 1 || root.querySelector('tile > image')) fail('仅支持单张图集图片，不支持图片集合');
  if (root.querySelector('tile > animation')) fail('暂不支持瓦片动画');
  const offset = Array.from(root.children).find(child => child.tagName === 'tileoffset');
  if (offset && (Number(offset.getAttribute('x') || 0) !== 0 || Number(offset.getAttribute('y') || 0) !== 0)) fail('暂不支持瓦片偏移');
  if (images[0].hasAttribute('trans')) fail('暂不支持透明色键，请使用透明 PNG');
  const required = key => { const value=root.getAttribute(key);if(value===null || !/^[0-9]+$/.test(value)) fail(`属性 ${key} 无效`);return Number(value) };
  const optional = key => { const value=root.getAttribute(key);if(value===null)return 0;if(!/^[0-9]+$/.test(value))fail(`属性 ${key} 无效`);return Number(value) };
  return { name:root.getAttribute('name'), tilewidth:required('tilewidth'), tileheight:required('tileheight'),
    tilecount:required('tilecount'), columns:required('columns'), margin:optional('margin'), spacing:optional('spacing'),
    image:images[0].getAttribute('source') };
}

// readTileset is supplied by the browser or CLI; paths and image rules are shared.
async function resolveExternalTilesets(map, mapUrl, readTileset) {
  if (!Array.isArray(map.tilesets)) return map;
  const assetsUrl = new URL('../assets/', mapUrl);
  const tilesets = await Promise.all(map.tilesets.map(async entry => {
    if (!entry.source) return entry;
    if (typeof entry.source !== 'string' || !/^(?:[\w-]+\.(?:tsj|tsx)|\.\.\/tilesets\/[\w-]+\.(?:tsj|tsx)|tilesets\/[\w-]+\.(?:tsj|tsx))$/.test(entry.source)) {
      throw new Error(`${mapUrl}: 外部瓦片集路径无效或格式不支持：${entry.source}`);
    }
    const tilesetUrl = new URL(entry.source, mapUrl);
    let external;
    try { external = await readTileset(tilesetUrl.href, entry.source.endsWith('.tsx') ? 'tsx' : 'tsj'); }
    catch (error) { throw new Error(`${mapUrl}: 无法读取外部瓦片集 ${entry.source}：${error.message}`); }
    if (!external || typeof external !== 'object' || Array.isArray(external) || external.source || typeof external.image !== 'string') {
      throw new Error(`${mapUrl}: 外部瓦片集 ${entry.source} 需要图集图片`);
    }
    const imageUrl = new URL(external.image, tilesetUrl);
    const filename = imageUrl.href.startsWith(assetsUrl.href) ? imageUrl.href.slice(assetsUrl.href.length) : '';
    if (!/^[\w-]+\.png$/.test(filename)) throw new Error(`${mapUrl}: 外部瓦片集 ${entry.source} 的图片必须位于 assets/`);
    return { ...external, firstgid: entry.firstgid, image: `../assets/${filename}` };
  }));
  return { ...map, tilesets };
}

// Normalize Tiled's base64 tile layers to unsigned little-endian GIDs.
// The caller supplies bounded decompression so browser and CLI share validation.
async function decodeTiledLayers(map, source, decompress) {
  if (!Number.isInteger(map.width) || !Number.isInteger(map.height) || map.width < 2 || map.width > 40 || map.height < 2 || map.height > 30) throw new Error(`${source}: 地图尺寸无效`);
  const expected = map.width * map.height * 4;
  const layers = await Promise.all((map.layers || []).map(async layer => {
    if (layer.type !== 'tilelayer') return layer;
    const where = `${source}: 图层 ${layer.name || layer.id || '?'} `;
    if (Array.isArray(layer.data)) {
      if (layer.encoding || layer.compression) throw new Error(`${where}: 数组数据不能声明编码或压缩`);
      return layer;
    }
    if (layer.encoding !== 'base64' || typeof layer.data !== 'string') throw new Error(`${where}: 只支持整数数组或 base64 数据`);
    if (layer.compression && !['gzip', 'zlib'].includes(layer.compression)) throw new Error(`${where}: 不支持压缩方式 ${layer.compression}`);
    const encoded = layer.data.replace(/\s/g, '');
    if (!encoded || encoded.length > 1048576 || encoded.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw new Error(`${where}: base64 数据无效`);
    let binary;
    try { binary = atob(encoded); } catch { throw new Error(`${where}: base64 数据无效`); }
    let bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    if (layer.compression) {
      try { bytes = await decompress(bytes, layer.compression, expected); }
      catch (error) { throw new Error(`${where}: ${layer.compression} 解压失败或数据过大：${error.message}`); }
    }
    if (bytes.length !== expected) throw new Error(`${where}: 解码后应有 ${expected} 字节，实际 ${bytes.length}`);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const data = Array.from({length: expected / 4}, (_, i) => view.getUint32(i * 4, true));
    const normalized = { ...layer, data };
    delete normalized.encoding; delete normalized.compression;
    return normalized;
  }));
  return { ...map, layers };
}

async function decompressTiledBrowser(bytes, compression, limit) {
  if (typeof DecompressionStream !== 'function') throw new Error('当前浏览器不支持解压，请导出为 JSON 数组');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(compression === 'zlib' ? 'deflate' : 'gzip'));
  const reader = stream.getReader();
  const chunks = []; let length = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) { await reader.cancel(); throw new Error('解压数据超过地图尺寸'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}

function importSliceMap(map, source) {
  const fail = message => { throw new Error(`${source}: ${message}`); };
  const W = map.width, H = map.height, T = map.tilewidth;
  if (map.type !== 'map' || map.orientation !== 'orthogonal' || map.infinite || !Number.isInteger(W) || !Number.isInteger(H) || W < 2 || H < 2 || W > 40 || H > 30 || !Number.isInteger(T) || T < 32 || T > 120 || map.tileheight !== T) fail('需要有限正交地图（宽 2–40 格，高 2–30 格），正方形瓦片大小为 32–120 像素');
  const layers = new Map();
  for (const layer of map.layers || []) {
    const semantic = layer.properties?.find(p => p.name === 'semantic')?.value;
    if (!semantic) continue;
    if (layers.has(semantic)) fail(`图层语义重复: ${semantic}`);
    if ((layer.offsetx ?? 0) !== 0 || (layer.offsety ?? 0) !== 0 || (layer.x ?? 0) !== 0 || (layer.y ?? 0) !== 0) fail(`图层 ${semantic}: 暂不支持图层偏移，请将对象和瓦片放在实际位置`);
    if (layer.type === 'tilelayer' && (layer.opacity ?? 1) !== 1) fail(`图层 ${semantic}: 暂不支持瓦片层透明度`);
    layers.set(semantic, layer);
  }
  for (const name of ['ground','road','objects','collision','buildable','path','landmarks']) if (!layers.has(name)) fail(`缺少图层语义: ${name}`);
  for (const name of ['ground','road']) if (layers.get(name).type !== 'tilelayer' || !Array.isArray(layers.get(name).data) || layers.get(name).data.length !== W*H) fail(`${name}: 无效瓦片数据`);
  for (const name of ['objects','collision','buildable','path','landmarks']) if (layers.get(name).type !== 'objectgroup' || !Array.isArray(layers.get(name).objects)) fail(`${name}: 需要对象图层`);
  if (!Array.isArray(map.tilesets) || !map.tilesets.length) fail('tilesets: 需要至少一个内嵌瓦片集');
  const names = new Set();
  const tilesets = map.tilesets.map((item, index) => {
    if (item.source) fail(`tilesets: 第 ${index + 1} 个瓦片集使用外部文件，当前需要内嵌瓦片集`);
    if (item.tileoffset && ((item.tileoffset.x ?? 0) !== 0 || (item.tileoffset.y ?? 0) !== 0)) fail(`tilesets: ${item.name || index + 1}: 暂不支持瓦片偏移`);
    if (item.transparentcolor !== undefined) fail(`tilesets: ${item.name || index + 1}: 暂不支持透明色键，请使用透明 PNG`);
    if (item.tiles !== undefined && !Array.isArray(item.tiles)) fail(`tilesets: ${item.name || index + 1}: tiles 无效`);
    for (const tile of item.tiles || []) {
      if (tile.animation !== undefined) fail(`tilesets: ${item.name || index + 1}: 瓦片 ${tile.id}: 暂不支持瓦片动画`);
      if (tile.image !== undefined) fail(`tilesets: ${item.name || index + 1}: 瓦片 ${tile.id}: 不支持图片集合`);
    }
    const margin = item.margin ?? 0, spacing = item.spacing ?? 0;
    if (typeof item.name !== 'string' || !item.name || names.has(item.name)) fail(`tilesets: 第 ${index + 1} 个瓦片集名称为空或重复`);
    names.add(item.name);
    if (!Number.isInteger(item.firstgid) || item.firstgid < 1 || !Number.isInteger(item.tilewidth) || item.tilewidth < 1 || !Number.isInteger(item.tileheight) || item.tileheight < 1 || !Number.isInteger(item.columns) || item.columns < 1 || !Number.isInteger(item.tilecount) || item.tilecount < 1 || !Number.isInteger(margin) || margin < 0 || !Number.isInteger(spacing) || spacing < 0) fail(`tilesets: ${item.name} 的尺寸或编号无效`);
    return { name:item.name, firstgid:item.firstgid, width:item.tilewidth, height:item.tileheight, columns:item.columns, count:item.tilecount, image:item.image, margin, spacing };
  }).sort((a,b) => a.firstgid - b.firstgid);
  if (tilesets[0].firstgid !== 1 || tilesets[0].count < 16) fail('tilesets: 首个瓦片集必须从 1 开始并包含至少 16 个道路瓦片');
  for (let i=1;i<tilesets.length;i++) if (tilesets[i].firstgid < tilesets[i-1].firstgid + tilesets[i-1].count) fail(`tilesets: ${tilesets[i].name} 与上一瓦片集编号重叠`);
  const tileset = tilesets[0];
  const ground = layers.get('ground').data;
  for (let i=0;i<ground.length;i++) {const where=`ground (${i%W},${Math.floor(i/W)})`,tile=decodeTiledTile(ground[i],`${source}: ${where}`);if(!tile.gid||!tilesetForGid(tilesets,tile.gid))fail(`${where}: 瓦片编号无效`);}

  const cell = (x,y,where) => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= W*T || y >= H*T || x % T !== T/2 || y % T !== T/2) fail(`${where}: 坐标必须位于地图内格子中心`);
    return [Math.floor(x/T),Math.floor(y/T)];
  };
  const objects = layers.get('path').objects;
  if (objects.length !== 1 || !Array.isArray(objects[0].polyline) || objects[0].polyline.length < 2) fail('path: 需要一条至少两个点的折线');
  if ((objects[0].rotation ?? 0) !== 0) fail('path: 不支持旋转路径，请直接编辑折线节点');
  const route = objects[0].polyline.map(p => cell(objects[0].x+p.x,objects[0].y+p.y,'path'));
  const path = [], seen = new Set();
  for (let i=0;i<route.length;i++) {
    let [x,y]=route[i];
    if (i) {
      const [px,py]=route[i-1];
      if ((x===px)===(y===py)) fail(`path: 第 ${i+1} 个点必须与前一点不同且正交`);
      const dx=Math.sign(x-px),dy=Math.sign(y-py); x=px+dx;y=py+dy;
      while (true) { const key=`${x},${y}`; if(seen.has(key)) fail(`path: 重复格 ${key}`); seen.add(key);path.push([x,y]);if(x===route[i][0]&&y===route[i][1])break;x+=dx;y+=dy; }
    } else { seen.add(`${x},${y}`);path.push([x,y]); }
  }
  const road = layers.get('road').data;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++) {
    const on=seen.has(`${x},${y}`), tile=decodeTiledTile(road[y*W+x],`${source}: road (${x},${y})`), gid=tile.gid;
    if (gid>16 || Boolean(gid)!==on) fail(`road: 道路与路径不一致 (${x},${y})`);
    if(on){let mask=0;for(const [bit,dx,dy] of [[1,0,-1],[2,1,0],[4,0,1],[8,-1,0]])if(seen.has(`${x+dx},${y+dy}`)||(bit===2&&x===W-1)||(bit===8&&x===0))mask|=bit;let exits=gid-1;if(tile.diagonal)exits=((exits&1)<<3)|((exits&2)<<1)|((exits&4)>>1)|((exits&8)>>3);if(tile.horizontal)exits=(exits&5)|((exits&2)<<2)|((exits&8)>>2);if(tile.vertical)exits=(exits&10)|((exits&1)<<2)|((exits&4)>>2);if(tileset.count===16&&exits!==mask)fail(`road: 接口不匹配 (${x},${y})`);}
  }
  const occupied=new Set(), obstacles=[], obstacleData=[], ids=new Set();
  const offsets=(value,where)=>{if(typeof value!=='string'||!value.length)fail(`${where}: 缺少格子偏移`);return value.split(';').map(part=>{if(!/^-?\d+,-?\d+$/.test(part))fail(`${where}: 格子偏移无效`);return part.split(',').map(Number)})};
  for(const o of layers.get('objects').objects){
    if(!o.point||!['tree','rock'].includes(o.name)||!Number.isInteger(o.id)||ids.has(o.id))fail(`objects: 对象 ${o.id} 类型或编号无效`);ids.add(o.id);
    const [x,y]=cell(o.x,o.y,`objects ${o.id}`),props=Object.fromEntries((o.properties||[]).map(p=>[p.name,p.value]));
    const clearable=props.clearable===true;if(props.clearable!==undefined&&typeof props.clearable!=='boolean')fail(`objects: 对象 ${o.id} clearable 无效`);
    if(props.variant!==undefined&&(!Number.isSafeInteger(props.variant)||props.variant<0))fail(`objects: 对象 ${o.id} variant 必须是非负整数`);
    if(clearable&&(!Number.isFinite(props.hp)||props.hp<=0||!Number.isInteger(props.reward)||props.reward<0))fail(`objects: 对象 ${o.id} 清障属性无效`);
    const cells=offsets(props.occupied,`objects ${o.id}`).map(([dx,dy])=>[x+dx,y+dy]);
    for(const [cx,cy] of cells){const key=`${cx},${cy}`;if(cx<0||cx>=W||cy<0||cy>=H||seen.has(key)||occupied.has(key))fail(`objects: 对象 ${o.id} 占用冲突 ${key}`);occupied.add(key);obstacles.push([cx,cy])}
    if(!cells.some(([cx,cy])=>cx===x&&cy===y))fail(`objects: 对象 ${o.id} 占用必须包含锚点`);
    const post=props.buildCells!==undefined?offsets(props.buildCells,`objects ${o.id} buildCells`).map(([dx,dy])=>[x+dx,y+dy]):props.buildAfter===true?[[x,y]]:[];
    const postKeys=new Set();for(const [cx,cy] of post){const key=`${cx},${cy}`;if(!clearable||postKeys.has(key)||!cells.some(([ax,ay])=>ax===cx&&ay===cy))fail(`objects: 对象 ${o.id} 清除后建造格无效 ${key}`);postKeys.add(key)}
    obstacleData.push({id:o.id,x,y,kind:o.name,variant:props.variant,clearable,hp:props.hp||0,reward:props.reward||0,cells,buildCells:post});
  }
  const collision=layers.get('collision').objects;
  if(collision.length!==occupied.size)fail('collision: 必须为每个障碍提供一个碰撞格');
  const collSet=new Set();for(const o of collision){if((o.rotation??0)!==0||o.ellipse||o.polygon||o.polyline||o.point||o.gid)fail(`collision: 对象 ${o.id} 必须是未旋转的矩形`);if(o.width!==T||o.height!==T||o.x%T||o.y%T)fail(`collision: 对象 ${o.id} 必须为完整格子`);const key=`${o.x/T},${o.y/T}`;if(!occupied.has(key)||collSet.has(key))fail(`collision: 不匹配 ${key}`);collSet.add(key);}
  const builds=[];for(const o of layers.get('buildable').objects){if(!o.point)fail(`buildable: 对象 ${o.id} 必须是点`);const [x,y]=cell(o.x,o.y,`buildable ${o.id}`),key=`${x},${y}`;if(seen.has(key)||occupied.has(key))fail(`buildable: 格子冲突 ${key}`);occupied.add(key);builds.push([x,y]);}
  const decorationLayer=layers.get('decorations'),decorations=[];
  if(decorationLayer){
    if(decorationLayer.type!=='objectgroup'||!Array.isArray(decorationLayer.objects))fail('decorations: 需要对象图层');
    const decorationCells=new Set();
    for(const o of decorationLayer.objects){
      if(!o.point||!Number.isSafeInteger(o.id)||ids.has(o.id)||typeof o.name!=='string'||!/^\w[\w-]*$/.test(o.name))fail(`decorations: 对象 ${o.id} 类型或编号无效`);
      ids.add(o.id);const [x,y]=cell(o.x,o.y,`decorations ${o.id}`),key=`${x},${y}`;
      if(seen.has(key)||occupied.has(key)||decorationCells.has(key))fail(`decorations: 格子冲突 ${key}`);
      decorationCells.add(key);decorations.push({id:o.id,x,y,kind:o.name});
    }
  }
  const landmarks=layers.get('landmarks').objects;for(const [name,expected] of [['entrance',route[0]],['home',route.at(-1)]]){const matches=landmarks.filter(o=>o.name===name);if(matches.length!==1||!matches[0].point)fail(`landmarks: 需要唯一 ${name}`);const p=cell(matches[0].x,matches[0].y,`landmarks ${name}`);if(p[0]!==expected[0]||p[1]!==expected[1])fail(`landmarks: ${name} 与路径端点不一致`);}
  const properties=Object.fromEntries((map.properties||[]).map(p=>[p.name,p.value]));
  if(typeof properties.title!=='string'||!Number.isInteger(properties.waves)||properties.waves<1||typeof properties.theme!=='string'||!properties.theme)fail('地图属性 title、waves 或 theme 无效');
  const level=makeLevel(properties.title,route,builds,obstacles,properties.waves,W,H,T);level.theme=properties.theme;level.obstacles=obstacleData;level.decorations=decorations;level.groundTiles=ground.slice();level.roadTiles=road.slice();level.tilesets=tilesets;level.tileset=tilesets[0];return level;
}
