"""Compensate existing per-direction game anchors for this isolated candidate."""
from pathlib import Path
from PIL import Image,ImageChops,ImageDraw
R=Path(__file__).resolve().parent
source=R/'archer-layered-study-v2'; out=R/'archer-layered-calibrated-v2';out.mkdir(exist_ok=True)
ground={'east':179,'west':179,'south':174,'north':179}
rendered=[]
for direction in ground:
 for i in range(1,5):
  im=Image.open(source/f'archer-tower-{direction}-{i}.png').convert('RGBA')
  # game top is y - ground: move south's content up to match other directions
  offset=ground[direction]-ground['east']
  if offset<0:
   assert im.getchannel('A').crop((0,0,192,-offset)).getbbox() is None
  shifted=Image.new('RGBA',im.size);shifted.alpha_composite(im,(0,offset))
  shifted.save(out/f'archer-tower-{direction}-{i}.png')
  # Reproduce the game positioning at native resolution; same world ground line.
  canvas=Image.new('RGBA',(192,220));canvas.alpha_composite(shifted,(0,200-ground[direction]));rendered.append(canvas)
  alpha=shifted.getchannel('A');print(direction,i,'content_bottom',alpha.getbbox()[3]-1,'rendered_bottom',200-ground[direction]+alpha.getbbox()[3]-1)
base=rendered[0].crop((0,80,192,220))
assert all(base.tobytes() == im.crop((0,80,192,220)).tobytes() for im in rendered)
print('rendered lower tower is pixel-identical in every direction/frame')
comparison=Image.new('RGB',(4*88,112),'#292d32');draw=ImageDraw.Draw(comparison)
for i,direction in enumerate(ground):
 im=Image.open(out/f'archer-tower-{direction}-2.png').convert('RGBA').resize((78,88),Image.Resampling.LANCZOS)
 draw.text((i*88+1,1),direction,fill='white');comparison.paste(im,(i*88+5,18),im)
comparison.save(out/'highland-size.png')
