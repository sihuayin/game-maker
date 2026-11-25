// Presentation only: draw the game's controls in the same canvas as the map.
const GAME_HUD_TOP = 66;
const GAME_HUD_BOTTOM = 58;
function canvasHudLayout(width, mapHeight, menu) {
  const bottom = GAME_HUD_TOP + mapHeight;
  const buttons = [
    { id:'pause', x:width-177, y:12, w:45, h:42 },
    { id:'speed', x:width-123, y:12, w:52, h:42 },
    { id:'sound', x:width-62, y:12, w:50, h:42 },
    { id:'start', x:width-166, y:bottom+8, w:154, h:42 }
  ];
  let options = [];
  if (menu && menu.items.length) {
    const gap = 5, size = 48, w = menu.items.length * size + (menu.items.length-1)*gap + 12;
    const x = Math.max(4, Math.min(width-w-4, menu.x-w/2));
    const y = Math.max(GAME_HUD_TOP+4, Math.min(bottom-60, GAME_HUD_TOP+menu.y-70));
    options = menu.items.map((item,i)=>({ ...item, x:x+6+i*(size+gap), y:y+6, w:size, h:48 }));
  }
  return { bottom, buttons, options };
}
function canvasHudHit(rects, x, y) {
  return rects.find(r => x >= r.x && x <= r.x+r.w && y >= r.y && y <= r.y+r.h);
}
function drawCanvasHud(ctx, view) {
  const { width, mapHeight, state, menu, overlay, labels, iconFor } = view;
  const layout = canvasHudLayout(width, mapHeight, menu);
  const panel = (x,y,w,h,fill,stroke,r=12) => { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=fill; ctx.fill(); ctx.lineWidth=2; ctx.strokeStyle=stroke; ctx.stroke(); };
  const text = (value,x,y,size=17,color='#fff8d7',align='center') => {ctx.fillStyle=color;ctx.font=`800 ${size}px ui-rounded, system-ui, sans-serif`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(value,x,y);};
  ctx.save();
  ctx.fillStyle='#174e43';ctx.fillRect(0,0,width,GAME_HUD_TOP);ctx.fillRect(0,layout.bottom,width,GAME_HUD_BOTTOM);
  panel(10,12,105,42,'#2c7058','#b3dc9c');text(`♥ ${state?.lives ?? '—'}`,62,33,20,'#ffe2d0');
  panel(122,12,118,42,'#82602b','#eacb75');text(`✦ ${state?.coins ?? '—'}`,181,33,20,'#fff1a8');
  panel(247,12,Math.max(72,Math.min(125,width-435)),42,'#366b61','#b8ded0');text(state?`${state.wave} / ${state.l.waves}`:'—',247+Math.max(72,Math.min(125,width-435))/2,33,18);
  for (const b of layout.buttons) {
    const disabled = !state || (b.id==='start' && (state.phase!=='build'||state.done||state.paused)) || (b.id==='pause'&&state.done);
    panel(b.x,b.y,b.w,b.h,disabled?'#57786b':b.id==='start'?'#e79a45':'#3d8067',disabled?'#83a89b':b.id==='start'?'#ffdf92':'#b5e6bf');
    const value = b.id==='pause'?(state?.paused?'▶':'Ⅱ'):b.id==='speed'?`${state?.speed||1}×`:b.id==='sound'?(view.muted?'♪×':'♪'):state?.phase==='wave'?'战斗中':state?.done?'结束':state?.countdown!==null&&state?.countdown!==undefined?`第 ${(state?.wave||0)+1} 波 · ${Math.ceil(state.countdown)}s`:`▶  第 ${(state?.wave||0)+1} 波`;
    text(value,b.x+b.w/2,b.y+b.h/2,b.id==='start'?15:20);
  }
  ctx.save();ctx.beginPath();ctx.rect(10,layout.bottom+5,Math.max(0,width-185),48);ctx.clip();
  text(labels.hint || '', 14, layout.bottom+29, 13, '#e1f3ca','left');ctx.restore();
  if (layout.options.length) {
    const first=layout.options[0],last=layout.options.at(-1);panel(first.x-6,first.y-6,last.x+last.w-first.x+12,60,'#285d4df2','#cde8aa',19);
    for(const item of layout.options){panel(item.x,item.y,item.w,item.h,item.disabled?'#84938a':'#a8d780',item.disabled?'#a9b6ad':'#fff0ad',23);
      const icon=iconFor(item); if(icon?.complete&&icon.naturalWidth)ctx.drawImage(icon,item.x+4,item.y+2,40,36);else text(item.icon||'×',item.x+24,item.y+21,24,'#704d28');
      if(item.price!==undefined){panel(item.x+7,item.y+34,34,16,'#efc675','#a8733e',8);text(String(item.price),item.x+24,item.y+42,10,'#623d27');}}
  }
  if (overlay.visible) {
    ctx.fillStyle='#082e29c9';ctx.fillRect(0,0,width,layout.bottom+GAME_HUD_BOTTOM);
    const w=Math.min(430,width-30),h=200,x=(width-w)/2,y=(layout.bottom+GAME_HUD_BOTTOM-h)/2;
    panel(x,y,w,h,'#fff0c9','#bb824f',24);text(overlay.title,x+w/2,y+40,23,'#694a31');
    const message=overlay.message.trim();
    text(message.slice(0,27),x+w/2,y+75,14,'#755b42');
    if(message.length>27)text(message.slice(27,54),x+w/2,y+95,14,'#755b42');
    panel(x+w/2-90,y+120,180,48,overlay.disabled?'#a7b5a5':'#e99947','#c37a37',15);text(overlay.button,x+w/2,y+144,17);
    layout.overlayButton={x:x+w/2-90,y:y+120,w:180,h:48,id:'next',disabled:overlay.disabled};
  }
  ctx.restore();
  return layout;
}
