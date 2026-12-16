'use strict';
// Preview-only assisted input. The game still spends a normal support charge
// and resolves targeting, damage and combat through the production rules.
const assistButton=document.createElement('button');
assistButton.textContent='预约首领后方支援';
Object.assign(assistButton.style,{position:'fixed',top:'532px',right:'12px',zIndex:'20',padding:'8px',background:'#d7eee2',color:'#172819',border:'0',borderRadius:'6px'});
document.body.appendChild(assistButton);
let assistArmed=false;
assistButton.onclick=()=>{assistArmed=!assistArmed;assistButton.textContent=assistArmed?'等待首领进入拦截区（点击取消）':'预约首领后方支援';};
function assistTick(){
 if(assistArmed&&game&&!game.done&&!game.paused&&game.phase==='wave'){
  const boss=game.enemies.find(enemy=>enemy.a.boss&&['siegeunique','royalunique'].includes(enemy.a.visualSprite));
  if(boss){
   const path=boss.route===undefined?game.l.path:game.l.paths[boss.route];
   const current=positionAlongPath(path,boss.d);
   const inZone=boss.a.visualSprite==='siegeunique'
    ?current.x>=235&&current.x<=330&&current.y>=180&&current.y<=350
    :current.x>=300&&current.x<=380&&current.y>=150&&current.y<=260;
   if(inZone){
    const point=positionAlongPath(path,Math.max(0,boss.d-20));
    performHud('support');
    if(game.supportSelecting){
     const result=deployDefenseSupport(game,point,content.barracks);
     if(result.ok){game.supportSelecting=false;hint='援军已部署';sound('build');assistArmed=false;assistButton.textContent=`已自动部署普通支援 · 路程 ${Math.round(boss.d)} · 落点 ${Math.round(point.x)},${Math.round(point.y)}`;}
     else{game.supportSelecting=false;assistArmed=false;assistButton.textContent=`普通支援部署失败：${result.reason}`;}
    }else if(!game.supportCharges||game.support){assistArmed=false;assistButton.textContent='普通支援不可用';}
   }
  }
 }
 requestAnimationFrame(assistTick);
}
requestAnimationFrame(assistTick);
