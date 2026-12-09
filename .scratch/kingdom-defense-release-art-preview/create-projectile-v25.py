#!/usr/bin/env python3
"""Build an isolated projectile rendering experiment from the current game."""
from pathlib import Path

root = Path(__file__).resolve().parents[2]
source = (root / 'prototypes/kingdom-defense/game.js').read_text()
old = """ ctx.save();
 ctx.translate(point.x,point.y);
 if(aim)ctx.rotate(Math.atan2(aim.y-kingdomEnemyTargetLift(target)-point.y,aim.x-point.x));"""
new = """ ctx.save();
 // Preview only: mask the lower body of the firing tower when shooting south.
 // This changes only drawing, not projectile position, targeting or damage.
 if(shot.type==='archer'&&shot.visualOrigin&&aim&&aim.y>shot.visualBaseY){
  const s=kingdomTowerScale(),x=shot.visualOrigin.x,y=shot.visualBaseY;
  ctx.beginPath();ctx.rect(-100000,-100000,200000,200000);
  ctx.rect(x-34*s,y-48*s,68*s,55*s);ctx.clip('evenodd');
 }
 ctx.translate(point.x,point.y);
 if(aim)ctx.rotate(Math.atan2(aim.y-kingdomEnemyTargetLift(target)-point.y,aim.x-point.x));"""
shape = """  ctx.moveTo(10,0);ctx.lineTo(-7,-2.5);ctx.lineTo(-3,0);ctx.lineTo(-7,2.5);ctx.closePath();"""
replacement = """  ctx.moveTo(10,0);ctx.lineTo(3,-3);ctx.lineTo(3,-1.2);ctx.lineTo(-7,-1.2);ctx.lineTo(-7,1.2);ctx.lineTo(3,1.2);ctx.lineTo(3,3);ctx.closePath();"""
assert source.count(old) == 1 and source.count(shape) == 1
output = source.replace(old, new).replace(shape, replacement)
(Path(__file__).parent / 'game-archer-projectile-v25.js').write_text(output)
print('Wrote isolated projectile v25')
