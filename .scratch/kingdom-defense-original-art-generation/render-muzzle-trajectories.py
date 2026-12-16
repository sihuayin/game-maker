"""Render deterministic illustration of the game visual-position formulas.
Not a browser capture; the enemy is a point and the arrow is schematic.
"""
from pathlib import Path
from math import cos, sin, atan2, hypot, pi
from PIL import Image, ImageDraw
R=Path(__file__).resolve().parent
src=R/'archer-layered-calibrated-v2'
out=R/'archer-muzzle-trajectory-study';out.mkdir(exist_ok=True)
bow={'east':(119.96,30.7),'west':(76.04,30.7),'north':(98,19.72),'south':(98,31.8)}
ground={'east':179,'west':179,'north':179,'south':174}
directions={'east':0,'west':pi,'north':-pi/2,'south':pi/2}
W,H=78,88

def frame(fraction):
 canvas=Image.new('RGB',(560,4*240),'#292d32'); d=ImageDraw.Draw(canvas)
 for row,(direction,angle) in enumerate(directions.items()):
  ux,uy=cos(angle),sin(angle)
  for col in range(2):
   center=col*280+140; y=row*240+140
   tower=Image.open(src/f'archer-tower-{direction}-2.png').convert('RGBA').resize((W,H),Image.Resampling.LANCZOS)
   top=y+5-ground[direction]*H/192
   canvas.paste(tower,(round(center-W/2),round(top)),tower)
   # Enemy center shown 18 world units above its ground point.
   origin=(center+ux*27,y-7+uy*27); distance=95
   tx,ty=origin[0]+ux*distance,origin[1]+uy*distance-18
   x=origin[0]+ux*distance*fraction;yshot=origin[1]+uy*distance*fraction
   launch_lift=origin[1]-(y+5)+67
   v_y=yshot-(launch_lift*(1-fraction)+18*fraction)
   if col:
    blend=max(0,1-distance*fraction/min(24,distance))
    bx=center+(bow[direction][0]-96)*W/192
    by=y+5+(bow[direction][1]-ground[direction])*H/192
    x+=(bx-origin[0])*blend;v_y+=(by-(y+5-67))*blend
   d.ellipse((tx-5,ty-5,tx+5,ty+5),fill='#e66b63',outline='#ffe2c9')
   angle2=atan2(ty-v_y,tx-x); ca,sa=cos(angle2),sin(angle2)
   d.line((x-14*ca,v_y-14*sa,x+8*ca,v_y+8*sa),fill='#ffdd8b',width=3)
   d.polygon([(x+10*ca,v_y+10*sa),(x+2*ca-3*sa,v_y+2*sa+3*ca),(x+2*ca+3*sa,v_y+2*sa-3*ca)],fill='#ffefb0')
   d.text((col*280+6,row*240+6),f'{direction.upper()} '+('original' if col==0 else 'corrected'),fill='white')
 return canvas
frames=[frame(i/20) for i in range(21)]
frames[0].save(out/'trajectory.gif',save_all=True,append_images=frames[1:],duration=100,loop=0,optimize=False)
frames[1].save(out/'early.png')
print(out)
