from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
p=Path(__file__).resolve().parent
root=p.parents[2]
for boss in ('siege','royal'):
 original=Image.open(root/'prototypes/kingdom-defense/assets/animation'/f'{boss}unique-idle.png').convert('RGBA')
 mid=Image.open(p/f'{boss}-v2-candidate.png').convert('RGBA')
 frames=[]
 for idx in (0,1,2,2,1,0):
  sheet=Image.new('RGB',(768,240),'#b99760');d=ImageDraw.Draw(sheet)
  d.text((12,8),'Current mirror',fill='white');d.text((396,8),'Candidate intermediate',fill='white')
  source=[original,ImageOps.mirror(original),ImageOps.mirror(original)][idx]
  candidate=[original,mid,ImageOps.mirror(original)][idx]
  sheet.paste(source,(96,30),source);sheet.paste(candidate,(480,30),candidate);frames.append(sheet)
 frames[0].save(p/f'{boss}-v2-turn-comparison.gif',save_all=True,append_images=frames[1:],duration=[260,110,260,260,110,260],loop=0,optimize=False)
