"""Key second generated candidate; produce isolated scale variants."""
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[3];here=Path(__file__).resolve().parent
image=Image.open(here/'royal-recovery-cli-v2-raw.png').convert('RGBA')
pixels=np.array(image);rgb=pixels[:,:,:3].astype(int)
mask=(rgb[:,:,0]>160)&(rgb[:,:,2]>145)&(rgb[:,:,1]<115)&(rgb[:,:,0]-rgb[:,:,1]>75)&(rgb[:,:,2]-rgb[:,:,1]>65)
pixels[mask,3]=0
keyed=Image.fromarray(pixels);box=keyed.getchannel('A').getbbox()
if not box:raise ValueError('empty keyed sprite')
crop=keyed.crop(box)
for name,maxsize in [('compact',(145,120)),('tall',(145,145))]:
 part=crop.copy();part.thumbnail(maxsize,Image.Resampling.LANCZOS)
 frame=Image.new('RGBA',(192,192));frame.alpha_composite(part,((192-part.width)//2,176-part.height));frame.save(here/f'royal-recovery-cli-v2-{name}.png')
paths=[root/'prototypes/kingdom-defense/assets/animation/royalunique-attack-3.png',here/'royal-recovery-cli-compact.png',here/'royal-recovery-cli-v2-compact.png',here/'royal-recovery-cli-v2-tall.png',root/'prototypes/kingdom-defense/assets/animation/royalunique-idle.png']
sheet=Image.new('RGB',(960,192),'#668059')
for i,path in enumerate(paths):
 sprite=Image.open(path).convert('RGBA');sheet.paste(sprite,(i*192,0),sprite)
sheet.resize((1920,384),Image.Resampling.NEAREST).save(here/'royal-recovery-cli-v2-comparison.png')
print('Keyed bounds:',box,'; candidates remain isolated')
