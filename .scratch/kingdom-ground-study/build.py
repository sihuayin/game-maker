from PIL import Image,ImageDraw,ImageFilter
from pathlib import Path
import random
p=Path(__file__).resolve().parent
for name,base,ink in [('fortress',(91,99,77),(57,70,56)),('canyon',(145,113,75),(112,79,49)),('wall',(113,120,101),(79,91,77))]:
 random.seed({'fortress':11,'canyon':12,'wall':15}[name]);size=256
 im=Image.new('RGB',(size,size),base);layer=Image.new('RGBA',(size,size));d=ImageDraw.Draw(layer)
 for _ in range(1100):
  x=random.randrange(size);y=random.randrange(size);r=random.choice([1,1,2,3]); c=tuple(max(0,min(255,v+random.randint(-17,17))) for v in base)+(random.randrange(15,48),)
  for ox in [-size,0,size]:
   for oy in [-size,0,size]: d.ellipse((x+ox-r,y+oy-r,x+ox+r,y+oy+r),fill=c)
 if name=='canyon':
  for i in range(17):
   x=random.randrange(size);y=random.randrange(size);w=random.randrange(12,36)
   for ox in [-size,0,size]:
    for oy in [-size,0,size]:d.line([(x+ox,y+oy),(x+w//2+ox,y-3+oy),(x+w+ox,y+oy)],fill=ink+(48,),width=2)
 else:
  for row in range(0,size,32):
   off=16 if row//32%2 else 0
   for x in range(-32+off,size,48):
    for ox in [-size,0,size]:
     for oy in [-size,0,size]:
      d.line([(x+ox,row+oy),(x+48+ox,row+oy)],fill=ink+(40,),width=1)
      d.line([(x+ox,row+oy),(x+ox,row+14+oy)],fill=ink+(32,),width=1)
 im=Image.alpha_composite(im.convert('RGBA'),layer).convert('RGB');im.save(p/(name+'.png'))
 preview=Image.new('RGB',(512,512));
 for x in [0,256]:
  for y in [0,256]:preview.paste(im,(x,y))
 preview.save(p/(name+'-tile-preview.png'))
