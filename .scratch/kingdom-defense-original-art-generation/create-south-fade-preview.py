"""Build isolated south-shot transparency test; combat state is unchanged."""
from pathlib import Path
root=Path(__file__).resolve().parent.parent.parent
base=root/'.scratch/kingdom-defense-release-art-preview/game-archer-feedback-study.js'
out=root/'.scratch/kingdom-defense-release-art-preview/game-archer-fade-study.js'
s=base.read_text()
old=' for(const shot of game.shots)if(southArcherShot(shot))drawKingdomShot(shot);';assert s.count(old)==1;s=s.replace(old,'')
old=' for(const shot of game.shots)if(!southArcherShot(shot))drawKingdomShot(shot);';assert s.count(old)==1;s=s.replace(old,' for(const shot of game.shots)drawKingdomShot(shot);')
a=s.index('function drawKingdomShot(shot){');b=s.index('\nfunction drawKingdomCombatEffect(',a);fn=s[a:b]
old=''' const point=kingdomShotVisualPoint(shot),target=shot.target;
 const route='''
new=''' const point=kingdomShotVisualPoint(shot),target=shot.target;
 // In this candidate only, soften the south arrow while its center crosses
 // the source tower body, then restore opacity outside it.
 let studyAlpha=1;
 if(shot.type==='archer'&&shot.visualOrigin&&Number.isInteger(shot.sourceSlot)){
  const slot=game.l.slots[shot.sourceSlot];
  if(slot&&game.towers.some(tower=>tower.slot===shot.sourceSlot&&tower.type==='archer')){
   const dx=shot.visualOrigin.x-slot[0],dy=shot.visualOrigin.y-(slot[1]-7);
   if(dy>0&&Math.abs(dy)>Math.abs(dx)){
    const scale=kingdomTowerScale(),[w,h]=game.levelConfig.battleArt?HIGHLAND_TOWER_SIZE.archer:[88,88];
    const half=w*scale*.37,top=slot[1]+5-(174-45)*h/192*scale,bottom=slot[1]+5-(174-178)*h/192*scale;
    const inset=Math.min(half-Math.abs(point.x-slot[0]),point.y-top,bottom-point.y);
    studyAlpha=1-.72*Math.max(0,Math.min(1,inset/(6*scale)));
   }
  }
 }
 const route='''
assert fn.count(old)==1;fn=fn.replace(old,new)
assert fn.count(' ctx.globalAlpha=.48;')==1 and fn.count(' ctx.globalAlpha=1;')==1
fn=fn.replace(' ctx.globalAlpha=.48;', ' ctx.globalAlpha=.48*studyAlpha;').replace(' ctx.globalAlpha=1;', ' ctx.globalAlpha=studyAlpha;')
s=s[:a]+fn+s[b:]
out.write_text('// SCRATCH ONLY: south arrow transparency comparison, not production.\n'+s)
print(out)
