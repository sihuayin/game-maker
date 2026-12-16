"""Build an isolated alternative: foreground south arrow with lateral arc."""
from pathlib import Path
root=Path(__file__).resolve().parent.parent.parent
base=root/'.scratch/kingdom-defense-release-art-preview/game-archer-feedback-study.js'
out=root/'.scratch/kingdom-defense-release-art-preview/game-archer-arc-study.js'
s=base.read_text()
old=''' for(const shot of game.shots)if(southArcherShot(shot))drawKingdomShot(shot);'''
assert s.count(old)==1;s=s.replace(old,'')
old=' for(const shot of game.shots)if(!southArcherShot(shot))drawKingdomShot(shot);'
assert s.count(old)==1;s=s.replace(old,' for(const shot of game.shots)drawKingdomShot(shot);')
old=''' }
 return point;
}

function drawKingdomShot(shot){'''
new=''' }
 // Visual-only south arc: steer aside, then rejoin before contact. This
 // speculative comparison does not change the simulated projectile or hit.
 if(shot.type==='archer'&&shot.visualOrigin&&Number.isInteger(shot.sourceSlot)){
  const slot=game.l.slots[shot.sourceSlot],target=shot.target;
  if(slot&&target){
   const dx=shot.visualOrigin.x-slot[0],dy=shot.visualOrigin.y-(slot[1]-7);
   const path=target.route===undefined?game.l.path:game.l.paths?.[target.route];
   const aim=path&&Number.isFinite(target.d)?positionAlongPath(path,target.d):null;
   if(dy>0&&Math.abs(dy)>Math.abs(dx)&&aim){
    const remaining=Math.hypot(aim.x-shot.x,aim.y-shot.y)-(target.a?18:22)-8;
    const fade=Math.max(0,Math.min(1,remaining/24));
    point.x+=55*kingdomTowerScale()*Math.sin(Math.PI*progress)*fade;
   }
  }
 }
 return point;
}

function drawKingdomShot(shot){'''
assert s.count(old)==1;s=s.replace(old,new)
out.write_text('// SCRATCH ONLY: curved south-shot study, not production.\n'+s)
print(out)
