'use strict';

function startKingdomModeMenu(wx,modes,loadAssets){
  const canvas=wx.createCanvas();
  const ctx=kingdomWeChatCanvasContext(canvas);
  const scopes={};
  let active=null,selected='classic',loading=false,message='',visible=true;
  let layout,press;

  function readProgress(key,format){
    try{
      return format(JSON.parse(wx.getStorageSync(key)||'null'));
    }catch{return '读取本地进度';}
  }
  function armyProgress(save){
    const cleared=save?.stars?.length??0;
    const run=save?.run?.state;
    if(save?.run?.version===1&&run?.scene==='campaign'&&!run.challenge&&
      Number.isInteger(run.level)&&run.level>=1&&run.level<=Math.min(20,cleared+1)&&Number.isInteger(run.wave)){
      const wave=run.total===2?Math.max(1,run.wave-1):run.total===4&&run.reinforced?run.wave+1:run.wave;
      return '继续 · 第 '+run.level+' 关 · 第 '+wave+' 波';
    }
    return cleared===20?'20 关已通关 · 王国挑战':'第 '+(cleared+1)+' 关';
  }
  function draw(){
    if(active||!visible)return;
    const info=wx.getWindowInfo?.()??wx.getSystemInfoSync();
    const {windowWidth:w,windowHeight:h}=info;
    const dpr=Math.min(2,info.pixelRatio||1);
    const safe=info.safeArea;
    const safeLandscape=safe&&safe.left>=0&&safe.right<=w+1&&safe.right-safe.left>=w*.6&&safe.bottom<=h+1;
    const left=safeLandscape?safe.left:0,right=safeLandscape?safe.right:w;
    const capsule=wx.getMenuButtonBoundingClientRect?.();
    const top=Math.max(safeLandscape?safe.top:0,capsule?.bottom<h/3?capsule.bottom+2:0);
    const bottom=safeLandscape?safe.bottom:h;
    const scale=Math.min((right-left)/540,(bottom-top)/246);
    layout={scale,x:(left+right-540*scale)/2,y:(top+bottom-246*scale)/2};
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#1a3228';ctx.fillRect(0,0,w,h);
    ctx.setTransform(dpr*scale,0,0,dpr*scale,dpr*layout.x,dpr*layout.y);
    drawKingdomBattlePanel(ctx,12,4,516,238,false);
    drawKingdomText(ctx,'王国边境',270,38,26,KINGDOM_UI.gold);
    const entries=[
      ['classic','经典守卫','布塔守卫王国',readProgress('kingdom-defense-progress-v1',p=>{
        const level=(p?.level??0)+1;
        return Number.isInteger(level)&&level>0?'第 '+level+' 关':'从第一关开始';
      }),'siege-chief'],
      ['army','军团远征','拆车缴获 · 收编反攻',readProgress('kingdom.army.campaign.1',armyProgress),'rally']
    ];
    entries.forEach(([id,title,detail,progress,icon],i)=>{
      const x=35+i*242;
      drawKingdomBattlePanel(ctx,x,63,228,99,false,selected===id);
      drawKingdomGlyph(ctx,icon,x+22,86,22,KINGDOM_UI.gold);
      drawKingdomText(ctx,title,x+117,86,20,KINGDOM_UI.gold);
      drawKingdomText(ctx,detail,x+114,115,13,KINGDOM_UI.cream);
      drawKingdomText(ctx,progress,x+114,138,12,KINGDOM_UI.cream);
    });
    drawKingdomBattlePanel(ctx,159,178,222,45,loading,true);
    drawKingdomText(ctx,message||(loading?'正在加载…':'开始游戏'),270,201,16,KINGDOM_UI.cream,'center',208);
  }
  function hit(event){
    const p=event.changedTouches?.[0];
    if(!p||!layout)return;
    const x=((p.clientX??p.x)-layout.x)/layout.scale;
    const y=((p.clientY??p.y)-layout.y)/layout.scale;
    if(y>=63&&y<=162){
      if(x>=35&&x<=263)return 'classic';
      if(x>=277&&x<=505)return 'army';
    }
    if(y>=178&&y<=223&&x>=159&&x<=381)return 'start';
  }
  function scopeFor(mode){
    const handlers=new Map(),frames=new Map(),scheduled=new Set();
    let nextId=0;
    function schedule(id){
      if(scheduled.has(id))return;
      scheduled.add(id);
      requestAnimationFrame(now=>{
        scheduled.delete(id);
        if(active!==mode||!visible)return;
        const fn=frames.get(id);
        frames.delete(id);
        fn?.(now);
      });
    }
    const scope={
      canvas,
      listen(name,fn){handlers.set(name,fn);},
      fire(name,event){handlers.get(name)?.(event);},
      requestFrame(fn){
        const id=++nextId;
        frames.set(id,fn);
        if(active===mode&&visible)schedule(id);
        return id;
      },
      cancelFrame(id){frames.delete(id);},
      resumeFrames(){
        for(const id of frames.keys())schedule(id);
      }
    };
    return scope;
  }
  function returnToMenu(){
    scopes[active]?.fire('onHide');
    active=null;selected='classic';press=null;draw();
  }
  async function launch(mode){
    loading=true;message='';draw();
    try{
      await loadAssets(mode);
      active=mode;
      let scope=scopes[mode];
      if(!scope){
        scope=scopes[mode]=scopeFor(mode);
        const platform=createKingdomWeChatPlatform(wx,modes[mode].config,scope);
        platform.window.kingdomModeMenu=returnToMenu;
        await modes[mode].start(platform,scope);
        if(!visible)scope.fire('onHide');
      }else if(visible){
        scope.fire('onShow');
        scope.resumeFrames();
      }
    }catch(error){
      console.warn('[kingdom-mode]',mode,error);
      scopes[mode]?.fire('onHide');
      delete scopes[mode];
      active=null;message='加载失败 · 点击重试';
    }finally{loading=false;draw();}
  }
  for(const event of ['onTouchStart','onTouchMove','onTouchEnd','onTouchCancel','onWindowResize','onMemoryWarning','onHide','onShow']){
    wx[event]?.(payload=>{
      if(event==='onHide'){visible=false;press=null;}
      if(event==='onShow')visible=true;
      if(active){
        if(!loading||event==='onShow'||event==='onHide')scopes[active]?.fire(event,payload);
        if(event==='onShow')scopes[active]?.resumeFrames();
        return;
      }
      if(event==='onShow'||event==='onWindowResize'){press=null;draw();return;}
      if(!visible||loading)return;
      if(event==='onTouchStart')press=hit(payload);
      if(event==='onTouchCancel'||event==='onTouchMove'&&hit(payload)!==press)press=null;
      if(event==='onTouchEnd'){
        const id=hit(payload),confirmed=id&&id===press;
        press=null;
        if(confirmed){
          if(id==='start')launch(selected);
          else{selected=id;message='';draw();}
        }
      }
    });
  }
  draw();
}
