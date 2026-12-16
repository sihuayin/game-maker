"""Explore rotating only the formal recovery weapon, preserving the body."""
from pathlib import Path
from PIL import Image, ImageDraw

root=Path(__file__).resolve().parents[3]
here=Path(__file__).resolve().parent
original=Image.open(root/'prototypes/kingdom-defense/assets/animation/royalunique-attack-4.png').convert('RGBA')
mask=Image.new('L',original.size)
ImageDraw.Draw(mask).polygon([(119,29),(151,29),(151,96),(131,101),(130,171),(119,171),(120,117),(119,97),(114,83),(114,54),(119,49)],fill=255)
weapon=Image.new('RGBA',original.size);weapon.paste(original,(0,0),mask)
body=original.copy();body.paste((0,0,0,0),(0,0,192,192),mask)
turned=weapon.rotate(-15,Image.Resampling.BICUBIC,center=(126,109))
body.alpha_composite(turned)
handmask=Image.new('L',original.size)
ImageDraw.Draw(handmask).polygon([(119,101),(130,101),(132,106),(132,115),(127,118),(120,116)],fill=255)
body.paste(original,(0,0),handmask)
body.save(here/'royal-formal-pivot-candidate.png')
sheet=Image.new('RGB',(768,192),'#668059')
files=[root/'prototypes/kingdom-defense/assets/animation/royalunique-attack-3.png',root/'prototypes/kingdom-defense/assets/animation/royalunique-attack-4.png',here/'royal-formal-pivot-candidate.png',root/'prototypes/kingdom-defense/assets/animation/royalunique-idle.png']
for i,f in enumerate(files):
 im=Image.open(f).convert('RGBA');sheet.paste(im,(i*192,0),im)
sheet.resize((1536,384),Image.Resampling.NEAREST).save(here/'royal-formal-pivot-comparison.png')
print('Created reversible formal-weapon pivot study')
