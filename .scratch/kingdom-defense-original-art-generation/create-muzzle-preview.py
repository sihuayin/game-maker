"""Build isolated game.js variant with visual-only archer launch correction."""
from pathlib import Path
R=Path(__file__).resolve().parent
root=(R/'../..').resolve()
src=root/'prototypes/kingdom-defense/game.js'
dest=root/'.scratch/kingdom-defense-release-art-preview/game-archer-muzzle-study.js'
text=src.read_text()
old=' return {x:shot.x,y:shot.y-(launchLift*(1-progress)+targetLift*progress)};'
new=''' const point={x:shot.x,y:shot.y-(launchLift*(1-progress)+targetLift*progress)};
 // Scratch-only experiment: begin at the candidate bow, then blend back to
 // the existing simulation trajectory within 24 world units or by impact.
 if(shot.type==='archer'&&Number.isInteger(shot.sourceSlot)){
  const slot=game.l.slots[shot.sourceSlot];
  if(slot){
   const dx=shot.visualOrigin.x-slot[0],dy=shot.visualOrigin.y-(slot[1]-7);
   const direction=Math.abs(dx)>=Math.abs(dy)?(dx>=0?'east':'west'):(dy>=0?'south':'north');
   const bow={east:[119.96,30.7],west:[76.04,30.7],north:[98,19.72],south:[98,31.8]}[direction];
   const ground={east:179,west:179,north:179,south:174}[direction];
   const [w,h]=game.levelConfig.battleArt?HIGHLAND_TOWER_SIZE.archer:[88,88];
   const scale=kingdomTowerScale(),distance=Math.hypot(shot.x-shot.visualOrigin.x,shot.y-shot.visualOrigin.y);
   let blend=Math.max(0,1-distance/Math.min(24,shot.visualDistance));
   // Collision happens at the target boundary, not its center. Fade any
   // remaining offset as a moving target approaches that boundary.
   const target=shot.target;
   const path=target?.route===undefined?game.l.path:game.l.paths?.[target.route];
   const aim=target && path && Number.isFinite(target.d)?positionAlongPath(path,target.d):null;
   if(aim){
    const radius=target.a?18:22;
    // Keep an 8-unit buffer so a near impact in a typical simulation step
    // is already back on the existing trajectory before the next draw.
    const remaining=Math.hypot(aim.x-shot.x,aim.y-shot.y)-radius-8;
    blend=Math.min(blend,Math.max(0,Math.min(1,remaining/24)));
   }
   const bx=slot[0]+(bow[0]-96)*w/192*scale;
   const by=slot[1]+5+(bow[1]-ground)*h/192*scale;
   const initialY=slot[1]+5-(TOWER_MUZZLE_HEIGHT.archer+5)*scale;
   point.x+=(bx-shot.visualOrigin.x)*blend;
   point.y+=(by-initialY)*blend;
  }
 }
 return point;'''
assert text.count(old)==1
# Mark the copy clearly and regenerate from the current source every time.
dest.write_text('// SCRATCH PREVIEW ONLY: regenerate with create-muzzle-preview.py\n'+text.replace(old,new))
print(dest)
