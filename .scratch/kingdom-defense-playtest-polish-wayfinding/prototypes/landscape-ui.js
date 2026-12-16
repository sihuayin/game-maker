// Throwaway comparison of the shipping tray, a compact anchored grid, and a fixed bottom tray.
const variants = [
  {id:'current', label:'现版布局'},
  {id:'anchor', label:'地基旁'},
  {id:'edge', label:'底部横栏'},
];
const params = new URLSearchParams(location.search);
let variant = variants.find(item => item.id === params.get('variant')) ?? variants[0];
const original = { layout:kingdomHudLayout, hit:kingdomHudTarget, tap:handleTap, draw, open:openKingdomLevel,
  perform:performHud };
const notch = params.get('safe') === 'notch';
let scene = params.get('scene') === 'fords' ? 3 : 4;
let comparisonLoading = false, freezeFords = false;
const requestComparisonPaint = () => {
  if (typeof invalidateKingdomView === 'function') invalidateKingdomView();
};

if (notch) window.kingdomInsets = () => {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(rect.width,rect.height);
  return {left:47,right:47,bottom:21,capsule:{left:width-90,right:width-8,top:8,bottom:40}};
};
loadLevel = () => scene;
saveLevel = () => {};
recordKingdomVictory = () => false;
tutorialComplete = () => true;
kingdomProgress = () => ({level:scene,unlocked:4,cleared:[0,1,2,3],bestLives:{}});
if (typeof kingdomLiveBattle === 'function') {
  const live = kingdomLiveBattle;
  kingdomLiveBattle = () => !freezeFords && live();
} else {
  // The archived campaign uses a continuous frame loop.
  const advance = advanceDefenseGame;
  advanceDefenseGame = (...args) => { if (!freezeFords) advance(...args); };
}

openKingdomLevel = async (index, options) => {
  comparisonLoading = true;
  freezeFords = false;
  await original.open(index,{...options,shared:kingdomSharedAssetNames(content)});
  if (game?.i === index && !overlay) {
    scene = index;
    game.countdown = null;
    camera.fit = true;
    configureCamera();
    muted = true;
    if (index === 4) {
      buildTower(game,8,'archer',content.towers);
      hint = '';
    }
    if (index === 3) {
      game.wave = 2;
      buildBarracks(game,3,content.barracks);
      buildTower(game,4,'flame',content.towers);
      original.perform('start');
      const rules = {tileSize:60,towers:content.towers,enemies:content.enemies};
      for(let i=0;i<235;i++) advanceDefenseGame(game,.05,rules,reportEvent);
      freezeFords = true;
      hint = '';
    }
  }
  comparisonLoading = false;
  requestComparisonPaint();
};

function comparisonDock(ui, width, height, insets) {
  const margin = 8, left = margin+(insets.left??0), right = width-margin-(insets.right??0);
  const bottom = height-margin-(insets.bottom??0), w = 224, h = 44;
  const blockers = [...ui.buttons,ui.map,ui.gateMarker,ui.tray].filter(Boolean);
  const clamp = x => Math.max(left,Math.min(right-w,x));
  const starts = [clamp((left+right-w)/2),left,right-w,...blockers.flatMap(b=>[clamp(b.x-w-5),clamp(b.x+b.w+5)])];
  for (const y of [bottom-h,bottom-h-52,bottom-h-104]) {
    const panel = starts.map(x=>({x,y,w,h})).find(box=>blockers.every(b=>!kingdomRectOverlap(b,box)));
    if (panel) return panel;
  }
  return null;
}

function moveTray(ui, width, height, view) {
  const old = ui.tray;
  if (!old || !kingdomLandscape(width,height)) return;
  const margin = height<350 ? 8 : 12, safe = view.insets??{};
  const left = margin+(safe.left??0), right = width-margin-(safe.right??0);
  const upper = Math.max(ui.status.y+ui.status.h,...ui.buttons.filter(button=>['pause','sound','speed','levels'].includes(button.id)).map(button=>button.y+button.h))+4;
  const lower = Math.min(...ui.buttons.filter(button=>['start','gate-confirm'].includes(button.id)).map(button=>button.y))-5;
  const managing = Boolean(ui.options[0].glyph), count = ui.options.length, lines = view.buildingInfo?.detailLines?.length??0;
  const columns = variant.id === 'anchor' && count > 4 ? 3 : count;
  const rows = Math.ceil(count/columns), gap = 5;
  const cardWidth = Math.min(variant.id === 'edge' ? 64 : 60,
    Math.floor((right-left-16-(columns-1)*gap)/columns));
  const cardHeight = managing ? 48 : 54;
  const header = lines ? 48+lines*16 : 43;
  const h = header+rows*(cardHeight+gap)-gap+7;
  const w = Math.min(right-left,Math.max(managing?(lines?264:221):columns*(cardWidth+gap)-gap+16,180));
  if (cardWidth < 44 || lower-upper < h) return;
  const obstacles = [ui.map,ui.loot,ui.gateMarker,...ui.buttons.filter(button=>button.route)].filter(Boolean);
  const anchor = view.anchor;
  let tray;
  if (variant.id === 'anchor') {
    tray = kingdomBuildTray(w,h,anchor,{x:left,y:upper,w:right-left,h:lower-upper},obstacles,view.roadMarks??[]);
  } else {
    // One stable shelf. If the tactical map takes space at this height, lift the shelf by its overlap.
    const x = (left+right-w)/2;
    const preferred = {x,y:lower-h,w,h};
    const overlapping = obstacles.filter(box=>kingdomRectOverlap(preferred,box));
    const y = Math.max(upper,overlapping.length?Math.min(preferred.y,...overlapping.map(box=>box.y-h-5)):preferred.y);
    tray = {...preferred,y};
  }
  if (obstacles.some(box=>kingdomRectOverlap(tray,box))) return;
  ui.tray = tray;
  ui.closeSelection = {id:'close-selection',x:tray.x+tray.w-46,y:tray.y,w:44,h:44};
  ui.options = ui.options.map((item,index)=>{
    const row = Math.floor(index/columns), col = index%columns;
    const rowCount = Math.min(columns,count-row*columns);
    const rowWidth = rowCount*(cardWidth+gap)-gap;
    return {...item,x:tray.x+(tray.w-rowWidth)/2+col*(cardWidth+gap),y:tray.y+header+row*(cardHeight+gap),w:cardWidth,h:cardHeight};
  });
  ui.chrome = ui.chrome.map(box=>box===old?tray:box);
}

kingdomHudLayout = (width, height, view) => {
  const insets = view.insets??{};
  const ui = original.layout(width,height,view);
  if (!view.state || view.overlay || comparisonLoading) return ui;
  if (variant.id !== 'current') moveTray(ui,width,height,view);
  // The actual gate button remains in the game's action row. The comparison switches avoid it.
  const panel = comparisonDock(ui,width,height,insets);
  if (panel) {
    const {x,y,h} = panel;
    ui.comparePanel = panel;
    ui.compareControls = [
      {id:'compare:prev',x,y,w:44,h},
      {id:'compare:next',x:x+124,y,w:44,h},
      {id:'compare:scene',x:x+168,y,w:56,h},
    ];
    ui.chrome.push(panel);
  }
  return ui;
};
kingdomHudTarget = (ui,x,y) => {
  const picked = original.hit(ui,x,y);
  if (picked) return picked;
  const control = canvasHudHit(ui.compareControls??[],x,y);
  return control ?? (ui.comparePanel && canvasHudHit([{...ui.comparePanel,id:'selection-panel'}],x,y));
};

handleTap = (ui,target,x,y) => {
  if (variant.id !== 'current' && !target && !kingdomActiveOverlay() && game && !game.done &&
      !settingRally && !game.loot.placing && y>=ui.top && y<=ui.bottom &&
      !canvasHudHit([ui.status,ui.title].filter(rect=>rect?.w>=44),x,y)) {
    const offset = cameraOffset();
    const mapPoint = {x:(x-offset.x)/camera.scale,y:(y-offset.y)/camera.scale};
    const outside = mapPoint.x<0 || mapPoint.x>1000 || mapPoint.y<0 || mapPoint.y>550;
    if (outside) {
      const occupied = [...game.towers,...game.barracks].map(building=>building.slot);
      const scale = kingdomTowerScale();
      const slot = occupied.filter(index=>{
        const [px,py] = game.l.slots[index];
        return Math.abs(mapPoint.x-px)<=24*scale && mapPoint.y>=py+5-67*scale && mapPoint.y<py-22;
      }).sort((a,b)=>game.l.slots[b][1]-game.l.slots[a][1])[0];
      gatePreview = false;
      selected = slot??null;
      detailedBuilding = buildPreview = null;
      hint = '';
      return;
    }
  }
  original.tap(ui,target,x,y);
};

function updateCompareUrl() {
  const url = new URL(location.href);
  url.searchParams.set('variant',variant.id);
  url.searchParams.set('scene',scene===3?'fords':'royal');
  history.replaceState(null,'',url);
}
function cycleCompare(direction) {
  variant = variants[(variants.indexOf(variant)+direction+variants.length)%variants.length];
  updateCompareUrl();
  requestComparisonPaint();
}
performHud = id => {
  if (id === 'compare:prev' || id === 'compare:next') {
    cycleCompare(id.endsWith('next') ? 1 : -1);
  } else if (id === 'compare:scene') {
    scene = scene === 3 ? 4 : 3;
    updateCompareUrl();
    void openKingdomLevel(scene);
  } else original.perform(id);
};
canvas.addEventListener('keydown',event=>{
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    cycleCompare(event.key === 'ArrowRight' ? 1 : -1);
  }
});

draw = elapsed => {
  original.draw(elapsed);
  if (!game || kingdomActiveOverlay()) return;
  const {comparePanel:panel,compareControls:controls} = layout();
  if (!panel) return;
  drawKingdomBattlePanel(ctx,panel.x,panel.y,panel.w,panel.h,false,true);
  for (const button of controls) {
    const {x,y,w,h,id} = button;
    drawKingdomBattlePanel(ctx,x+2,y+3,w-4,h-6,false,id==='compare:scene');
    if (id === 'compare:scene') {
      drawKingdomText(ctx,scene===4?'双渡口':'王城',x+w/2,y+h/2,12,KINGDOM_UI.cream);
    } else drawKingdomGlyph(ctx,'chevron',x+w/2,y+h/2,18,KINGDOM_UI.gold,id.endsWith('prev')?Math.PI:0);
  }
  drawKingdomText(ctx,variant.label,panel.x+84,panel.y+14,12,KINGDOM_UI.gold);
  drawKingdomText(ctx,freezeFords?'原型 · 定格':'原型对照',panel.x+84,panel.y+29,10,KINGDOM_UI.cream);
};

if (notch) resize(true);
startLandscapePrototype();
