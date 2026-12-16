"""Draw the shot origin and estimated bow center using production formulas.
This is a static geometry diagnostic for a scratch candidate, not combat capture.
"""
from pathlib import Path
from math import cos, sin, pi
from PIL import Image, ImageDraw
R=Path(__file__).resolve().parent
src=R/'archer-layered-calibrated-v2'
game=(R/'../../prototypes/kingdom-defense/game.js').resolve().read_text()
fire=(R/'../../prototypes/homestead/core/tower-fire.js').resolve().read_text()
assert 'archer:62' in game and 'shot.visualBaseY=slot[1]+5' in game
assert '(muzzleHeight+5)*kingdomTowerScale()' in game
assert 'x + Math.cos(tower.angle) * 27' in fire
assert 'Math.abs(dx)>=Math.abs(dy)' in game
# Candidate geometry from layered-archer-study-v2.py, transformed by its
# 1.22x enlargement around (98,49). South was translated up 5px afterward.
bow={'east':(98+18*1.22,49+(34-49)*1.22),
     'west':(98-18*1.22,49+(34-49)*1.22),
     'north':(98,49+(25-49)*1.22),
     'south':(98,49+(39-49)*1.22-5)}
ground={'east':179,'west':179,'north':179,'south':174}
angles={'east':0,'west':pi,'north':-pi/2,'south':pi/2}
# Highland level, towerScale=1, camera scale=1; actual display varies by screen.
width,height=78,88
canvas=Image.new('RGB',(4*240,270),'#292d32');d=ImageDraw.Draw(canvas)
for idx,direction in enumerate(('east','west','north','south')):
 center=idx*240+120; slot_y=200
 im=Image.open(src/f'archer-tower-{direction}-2.png').convert('RGBA').resize((width,height),Image.Resampling.LANCZOS)
 top=slot_y+5-ground[direction]*height/192
 canvas.paste(im,(round(center-width/2),round(top)),im)
 bx=center+(bow[direction][0]-96)*width/192
 by=top+bow[direction][1]*height/192
 sx=center+27*cos(angles[direction]);sy=slot_y+5-67
 for x,y,c in ((bx,by,'#6ee5ff'),(sx,sy,'#ff5368')):
  d.ellipse((x-3,y-3,x+3,y+3),fill=c,outline='black')
 d.line((bx,by,sx,sy),fill='#ffffff',width=1)
 d.text((idx*240+5,8),direction.upper(),fill='white')
 dx,dy=sx-bx,sy-by
 d.text((idx*240+5,27),f'dx {dx:+.1f}, dy {dy:+.1f}',fill='white')
 print(direction, 'bow',round(bx-center,1),round(by-slot_y,1), 'shot',round(sx-center,1),round(sy-slot_y,1),'delta',round(dx,1),round(dy,1))
canvas.save(R/'archer-layered-calibrated-v2/muzzle-diagnostic.png')
