#!/usr/bin/env python3
"""Synthetic projectile shape comparison: no physics or production rendering."""
from pathlib import Path
from PIL import Image, ImageDraw
from math import sin, cos, pi
p=Path(__file__).resolve().parent
out=Image.new('RGB',(800,490),'#b6a77f')
d=ImageDraw.Draw(out)
for row,direction in enumerate(('north','south')):
 for col,style in enumerate(('current','slender')):
  d.text((col*400+4,row*245+4),direction+' '+style,fill='black')
  for i in range(4):
   # Approximate only; real camera and ballistic positions vary in game.
   tile=Image.new('RGBA',(96,96),(182,167,127,255))
   sprite=Image.open(p/'original-archer-v24'/f'archer-tower-{direction}-2.png').resize((72,72),Image.Resampling.LANCZOS)
   tile.alpha_composite(sprite,(12,12))
   dr=ImageDraw.Draw(tile)
   x=48; y=(29-i*7 if direction=='north' else 33+i*9)
   sign=-1 if direction=='north' else 1
   if style=='current':
    # Scaled analogue of production's outlined V and faded trail.
    dr.line((x,y,x,y-sign*12),fill='#d3bc76',width=1)
    dr.polygon([(x,y+sign*5),(x-2,y-sign*3),(x,y-sign*1),(x+2,y-sign*3)],fill='#d1ab5d',outline='#4c3522')
   else:
    # Shaft plus a small rounded tip and offset fletching, avoiding a V/A.
    dr.line((x,y-sign*6,x,y+sign*3),fill='#4c3522',width=2)
    dr.line((x,y-sign*6,x,y+sign*2),fill='#efd18c',width=1)
    dr.ellipse((x-1,y+sign*3-1,x+1,y+sign*3+1),fill='#f6e6bc')
    dr.line((x,y-sign*5,x+3,y-sign*7),fill='#6a5136',width=1)
   ox=col*400+i*98;oy=row*245+20
   out.paste(tile,(ox,oy))
   small=tile.resize((48,48),Image.Resampling.LANCZOS)
   out.paste(small,(ox+24,oy+105))
out.save(p/'archer-v24-projectile-synthetic.png')
print(p/'archer-v24-projectile-synthetic.png')
