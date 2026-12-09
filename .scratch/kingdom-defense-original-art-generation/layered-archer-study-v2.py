"""Direction/readability study: reconstructed tower top and one drawn archer rig.
Not a final texture or permission to distribute the generated base image.
"""
from pathlib import Path
from PIL import Image, ImageDraw
R = Path(__file__).resolve().parent
O = R/'archer-layered-study-v2'; O.mkdir(exist_ok=True)
s = 3
base = Image.open(R/'archer-east-stable/archer-tower-east-1.png').convert('RGBA').resize((576,576), Image.Resampling.LANCZOS)
d = ImageDraw.Draw(base)
def poly(points, fill, outline=None, width=1):
 pts=[(x*s,y*s) for x,y in points]; d.polygon(pts,fill=fill)
 if outline: d.line(pts+[pts[0]],fill=outline,width=width*s,joint='curve')
def line(points, fill, width=1): d.line([(x*s,y*s) for x,y in points],fill=fill,width=width*s,joint='curve')
# Replace old figure and reconstruct a visible wooden platform behind new archer.
d.rectangle((75*s,0,125*s,32*s),fill=(0,0,0,0))
poly([(76,32),(84,29),(109,29),(121,35),(116,45),(78,45)], '#76502d', '#352c23')
for y in (34,38,42): line([(78,y),(118,y)], '#a47740')
base.resize((192,192),Image.Resampling.LANCZOS).save(O/'tower-base.png')
for direction in ('east','west','south','north'):
 frames=[]
 for frame in range(4):
  im=Image.new("RGBA", base.size); d=ImageDraw.Draw(im)
  # Shared body proportions and colors; all feet meet the same platform.
  poly([(87,43),(89,31),(94,27),(102,27),(107,31),(109,43),(103,47),(91,47)], '#4b6530','#302b22',1)
  poly([(89,43),(94,42),(95,48),(89,49)], '#5c4027','#302b22')
  poly([(100,42),(105,43),(107,49),(101,48)], '#5c4027','#302b22')
  d.ellipse((89*s,15*s,106*s,32*s),fill='#536b30',outline='#282b1d',width=s)
  if direction != 'north':
   d.ellipse((94*s,21*s,103*s,30*s),fill='#d6aa72',outline='#443324',width=s)
   if direction=='south':
    d.point((96*s,25*s),fill='#292620');d.point((101*s,25*s),fill='#292620')
   else:
    d.point(((101 if direction=='east' else 96)*s,25*s),fill='#292620')
  else:
   line([(94,19),(99,21),(104,19)],'#80924a')
  # A light belt and quiver unify the silhouette against the dark hood.
  poly([(88,38),(107,38),(107,41),(89,41)], '#8e6235','#302b22')
  poly([(95,38),(99,38),(99,41),(95,41)], '#e4c479','#564223')
  if direction != 'north':
   poly([(85,31),(87,24),(90,24),(91,32)], '#80522f','#302b22')
   for x in (86,88,90): line([(x,25),(x+1,21)], '#e7d7a6')
  pull=(1,6,9,2)[frame]
  if direction in ('east','west'):
   sign=1 if direction=='east' else -1
   bx=98+sign*18
   line([(98,36),(bx,34)],'#d0a477',3)
   line([(bx,25),(bx+sign*4,34),(bx,43)],'#4c2b1b',2)
   line([(bx,25),(bx-sign*pull,34),(bx,43)],'#ead8a0',1)
   if frame in (1,2): line([(96-sign*2,34),(bx+sign*5,34)],'#f3d58d',2)
  else:
   sign=1 if direction=='south' else -1
   by=39 if sign==1 else 25
   line([(96,34),(88,by)],'#d0a477',3)
   line([(88,by),(98,by+sign*4),(108,by)],'#4c2b1b',2)
   line([(88,by),(98,by-sign*pull),(108,by)],'#ead8a0',1)
   # The live game draws the projectile along the target vector; avoid a
   # tiny vertical arrow that reads as a marker above the hood.
  # Enlarge only the character layer around the fixed feet point (98,49).
  crop=im.crop((65*s,8*s,131*s,51*s))
  crop=crop.resize((round(66*s*1.22),round(43*s*1.22)),Image.Resampling.LANCZOS)
  composited=base.copy()
  composited.alpha_composite(crop,(round((98-33*1.22)*s),round((49-41*1.22)*s)))
  im=composited.resize((192,192),Image.Resampling.LANCZOS)
  im.save(O/f'archer-tower-{direction}-{frame+1}.png');frames.append(im)
 frames[0].save(O/f'{direction}.gif',save_all=True,append_images=frames[1:],duration=180,loop=0,disposal=2)
out=Image.new('RGB',(768,216),'#292d32');d=ImageDraw.Draw(out)
for n,direction in enumerate(('east','west','south','north')):
 im=Image.open(O/f'archer-tower-{direction}-2.png'); d.text((n*192+4,3),direction.upper(),fill='white');out.paste(im,(n*192,24),im)
out.save(O/'comparison.png')
print(O)
