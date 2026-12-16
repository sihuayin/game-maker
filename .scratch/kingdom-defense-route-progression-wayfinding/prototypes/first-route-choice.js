// Throwaway comparison of the existing trial entry and an optional invitation after Stone Pass.
const entryVariants = [
  {id:'current', label:'现有入口'},
  {id:'invite', label:'过关后邀约'}
];
const entryParams = new URLSearchParams(location.search);
let entryVariant = entryVariants.find(variant => variant.id === entryParams.get('variant')) ?? entryVariants[1];
let trialFromSettlement = false;
const entryOriginal = {open:openKingdomLevel, hud:kingdomHudLayout, draw:drawKingdomHud, hit:kingdomHudTarget, perform:performHud};

async function showStonePassResult() {
  trialFromSettlement = false;
  await entryOriginal.open(2);
  if (game?.i !== 2 || overlay?.type === 'error') return;
  camera.fit = true;
  configureCamera();
  game.wave = game.l.waves;
  finishDefenseGame(game,true);
  reportEvent({kind:'finished',win:true});
  invalidateKingdomView();
}

openKingdomLevel = (index, options) => !game&&index===2?showStonePassResult():entryOriginal.open(index,options);

function entryComparisonDock(ui,width,height,view) {
  const {left=0,right=0,top=0,bottom=0} = view.insets??{};
  const panelWidth = 202, h = 44;
  const low = left+8, high = width-right-panelWidth-8;
  if (low>high) return null;
  const y = height-bottom-h-7;
  const center = Math.max(low,Math.min(high,(width-panelWidth)/2));
  const obstacles = view.overlay
    ? [ui.dialog,ui.levelPanel,ui.scoutPanel,...ui.overlayButtons]
    : [...ui.chrome,ui.gateMarker];
  const columns = view.overlay ? [center,low,high] : [center,low,high,...obstacles.filter(Boolean).flatMap(rect=>[rect.x-panelWidth-5,rect.x+rect.w+5])];
  for (const row of [y,y-h-6,y-2*(h+6)]) {
    if (row<top+54) continue;
    for (const x of columns) {
      if (x<low||x>high) continue;
      const rect = {x,y:row,w:panelWidth,h};
      if (obstacles.every(obstacle=>!obstacle||!kingdomRectOverlap(rect,obstacle))) return rect;
    }
  }
  return null;
}

kingdomHudLayout = (width,height,view) => {
  const ui = entryOriginal.hud(width,height,view);
  if (!view.state||view.overlay?.type==='loading') return ui;
  if (entryVariant.id==='invite'&&view.state.i===2&&view.overlay?.type==='win'&&view.overlay.nextName) {
    const b = ui.dialog;
    const h = 246;
    const y = Math.max(view.insets?.top??0,Math.min(b.y-14,height-(view.insets?.bottom??0)-55-h));
    ui.dialog = {...b,y,h};
    ui.overlayButtons = ui.overlayButtons.map(button=>({...button,y:y+190}));
    ui.entryInvite = {id:'entry-trial',x:b.x+(b.w-210)/2,y:ui.dialog.y+140,w:210,h:44};
    ui.overlayButtons.push(ui.entryInvite);
  }
  const dock = entryComparisonDock(ui,width,height,view);
  if (dock) {
    const {x,y,w,h} = dock;
    ui.entryDock = dock;
    ui.entryControls = [
      {id:'entry-prev',x,y,w:44,h},
      {id:'entry-reset',x:x+44,y,w:w-88,h},
      {id:'entry-next',x:x+w-44,y,w:44,h}
    ];
  }
  return ui;
};

kingdomHudTarget = (ui,x,y) => entryOriginal.hit(ui,x,y)??canvasHudHit(ui.entryControls??[],x,y);

function chooseEntryVariant(direction) {
  const index = entryVariants.indexOf(entryVariant);
  entryVariant = entryVariants[(index+direction+entryVariants.length)%entryVariants.length];
  const url = new URL(location.href);
  url.searchParams.set('variant',entryVariant.id);
  history.replaceState(null,'',url);
  void showStonePassResult();
}

async function returnFromTrial() {
  await entryOriginal.open(3,{back:overlay});
  if (game?.i===3) trialFromSettlement = false;
}

performHud = id => {
  if (id==='entry-prev'||id==='entry-next') return chooseEntryVariant(id==='entry-prev'?-1:1);
  if (id==='entry-reset') return void showStonePassResult();
  if (id==='entry-trial'&&game?.i===2&&overlay?.type==='win') {
    trialFromSettlement = true;
    return void entryOriginal.open(FORD_TRIAL,{back:overlay});
  }
  if (trialFromSettlement&&game?.i===FORD_TRIAL) {
    if (id==='levels') {
      if (overlay?.type==='ford-opening'||game.done) return void returnFromTrial();
      overlay = {type:'confirm',title:'结束试守？',message:'回到战役，开始正式双渡口。',action:{type:'entry-return'}};
      last = 0;
      return invalidateKingdomView();
    }
    if (id==='confirm-accept'&&overlay?.action?.type==='entry-return') return void returnFromTrial();
  }
  return entryOriginal.perform(id);
};

function entryPaintButton(ctx,button,title,pressed,detail,important=false) {
  const {x,y,w,h,id} = button;
  drawKingdomBattlePanel(ctx,x,y,w,h,false,important,pressed===id);
  drawKingdomText(ctx,title,x+w/2,y+(detail?14:h/2),14,important?KINGDOM_UI.gold:KINGDOM_UI.cream,'center',w-12);
  if (detail) drawKingdomText(ctx,detail,x+w/2,y+31,11,KINGDOM_UI.cream,'center',w-12);
}

drawKingdomHud = (ctx,width,height,view,images) => {
  const ui = view.layout??kingdomHudLayout(width,height,view);
  const painted = ui.entryInvite?{...ui,overlayButtons:ui.overlayButtons.filter(button=>button!==ui.entryInvite)}:ui;
  entryOriginal.draw(ctx,width,height,{...view,layout:painted},images);
  if (ui.entryInvite) entryPaintButton(ctx,ui.entryInvite,'试守双渡口',view.pressed,'练习把前后队分到两桥',true);
  if (trialFromSettlement&&view.state?.i===FORD_TRIAL) {
    const accept = view.overlay?.action?.type==='entry-return';
    const controls = view.overlay?ui.overlayButtons:ui.buttons;
    const button = controls.find(item=>item.id===(accept?'confirm-accept':'levels'));
    if (button) entryPaintButton(ctx,button,'继续战役',view.pressed);
  }
  if (ui.entryDock) {
    const {x,y,w,h} = ui.entryDock;
    ctx.save();
    ctx.beginPath();ctx.roundRect(x,y,w,h,9);
    ctx.fillStyle='#111d21f5';ctx.fill();ctx.strokeStyle='#88aaae';ctx.stroke();
    for (const button of ui.entryControls) {
      const center = button.x+button.w/2;
      if (button.id==='entry-reset') {
        drawKingdomText(ctx,entryVariant.label,center,y+13,13,'#c3e2e2');
        drawKingdomText(ctx,'原型 · 重看结算',center,y+31,10,'#dde6e3');
      } else drawKingdomGlyph(ctx,'chevron',center,y+h/2,16,'#c3e2e2',button.id==='entry-prev'?Math.PI:0);
    }
    ctx.restore();
  }
  return ui;
};

canvas.addEventListener('keydown',event => {
  if (event.key==='ArrowLeft'||event.key==='ArrowRight') {
    event.preventDefault();
    chooseEntryVariant(event.key==='ArrowLeft'?-1:1);
  }
});

startEntryPrototype();
