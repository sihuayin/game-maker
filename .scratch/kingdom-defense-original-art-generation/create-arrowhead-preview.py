"""Experimental arrowhead silhouette; no change to projectile simulation."""
from pathlib import Path
root=Path(__file__).resolve().parents[2]
src=root/'prototypes/kingdom-defense/game.js';out=root/'.scratch/kingdom-defense-release-art-preview/game-archer-arrowhead-study.js'
s=src.read_text();old='''  ctx.moveTo(10,0);ctx.lineTo(-7,-2.5);ctx.lineTo(-3,0);ctx.lineTo(-7,2.5);ctx.closePath();'''
new='''  // Scratch comparison: filled triangular head with an attached shaft,
  // designed to remain recognizable when rotated vertically.
  ctx.moveTo(10,0);ctx.lineTo(0,-4);ctx.lineTo(0,-1.25);ctx.lineTo(-9,-1.25);
  ctx.lineTo(-9,1.25);ctx.lineTo(0,1.25);ctx.lineTo(0,4);ctx.closePath();'''
assert s.count(old)==1;out.write_text('// SCRATCH ONLY: arrowhead silhouette study.\n'+s.replace(old,new));print(out)
