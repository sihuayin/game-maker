"""Build render-only directional crossfade experiment from current game.js."""
from pathlib import Path
root=Path(__file__).resolve().parents[2]
src=root/'prototypes/kingdom-defense/game.js'
dst=root/'.scratch/kingdom-defense-release-art-preview/game-archer-turn-study.js'
s=src.read_text()
needle='function drawBattlefield(bounds,elapsed,hud,gate,roadsReady=false,lootPlacements){'
assert s.count(needle)==1
helper='''// Scratch-only rendering experiment. WeakMap keeps transient visual state out
// of gameplay and releases it when the tower is removed.
const archerStudyTurns=new WeakMap(),ARCHER_STUDY_TURN_SECONDS=.12;
function archerStudyTurnBlend(tower,direction,elapsed,advance){
 let state=archerStudyTurns.get(tower);
 if(!state){state={direction,from:null,remaining:0};archerStudyTurns.set(tower,state);}
 else if(direction!==state.direction){state.from=state.direction;state.direction=direction;state.remaining=ARCHER_STUDY_TURN_SECONDS;}
 else if(advance&&state.remaining>0)state.remaining=Math.max(0,state.remaining-Math.max(0,elapsed));
 return {from:state.remaining>0?state.from:null,alpha:1-state.remaining/ARCHER_STUDY_TURN_SECONDS};
}
'''
s=s.replace(needle,helper+needle)
old='''  sprite(animation.frames[frame],x,y+5+h*(192-ground)/192,w,h);'''
new='''  if(tower.type==='archer'){
   const turn=archerStudyTurnBlend(tower,direction,elapsed,kingdomLiveBattle());
   if(turn.from){
    const previous=content.towers.archer.directions[turn.from];
    const previousGround=TOWER_GROUND_PIXELS.archer[turn.from];
    sprite(previous.frames[Math.min(frame,previous.frames.length-1)],x,y+5+h*(192-previousGround)/192,w,h);
    ctx.save();ctx.globalAlpha*=turn.alpha;
    sprite(animation.frames[frame],x,y+5+h*(192-ground)/192,w,h);
    ctx.restore();
   }else sprite(animation.frames[frame],x,y+5+h*(192-ground)/192,w,h);
  }else sprite(animation.frames[frame],x,y+5+h*(192-ground)/192,w,h);'''
assert s.count(old)==1;s=s.replace(old,new)
dst.write_text('// SCRATCH ONLY: visual turning crossfade; no simulation changes.\n'+s)
print(dst)
