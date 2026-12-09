"""Create candidate siege boss runtime frames from the generated source sheets."""
from pathlib import Path
import numpy as np
from PIL import Image
root = Path(__file__).resolve().parents[1]
out = root / 'assets/animation'
out.mkdir(parents=True, exist_ok=True)
sheets = {'walk': root/'art/generated/kingdom-siege-walk-candidate-v1/pack/v1/authoring/generated/siege-warlord-walk.walk.png', **{a:root/f'art/generated/kingdom-siege-actions-candidate-v1/pack/v1/authoring/generated/siege-warlord-{a}.{a}.png' for a in ('attack','hit','death')}}
sheets['death'] = root/'art/generated/kingdom-siege-death-ground-v1/pack/v1/authoring/generated/siege-warlord-death.death.png'
for action,path in sheets.items():
    sheet=Image.open(path).convert('RGBA')
    if sheet.width%2 or sheet.height%2: raise ValueError(f'non-divisible sheet: {path}')
    w,h=sheet.width//2,sheet.height//2
    for i in range(4):
        frame=sheet.crop(((i%2)*w,(i//2)*h,(i%2+1)*w,(i//2+1)*h))
        a=np.array(frame);r,g,b=(a[:,:,j].astype(int) for j in range(3))
        a[(r>165)&(b>140)&(g<110)&(r-g>85)&(b-g>75),3]=0
        small=Image.fromarray(a).resize((172,172),Image.Resampling.LANCZOS)
        frame=Image.new('RGBA',(192,192));frame.alpha_composite(small,(10,10))
        bounds=frame.getchannel('A').getbbox()
        if not bounds: raise ValueError(f'empty frame: {action} {i+1}')
        shift=176-bounds[3]
        if bounds[1]+shift<0: raise ValueError(f'frame would be clipped: {action} {i+1}')
        aligned=Image.new('RGBA',(192,192));aligned.alpha_composite(frame,(0,shift))
        aligned.save(out/f'siegeunique-{action}-{i+1}.png',optimize=True)
        if action=='walk' and i==0:
            aligned.save(out/'siegeunique-idle.png',optimize=True)
            portrait=aligned.resize((64,64),Image.Resampling.LANCZOS)
            canvas=Image.new('RGBA',(72,64));canvas.alpha_composite(portrait,(4,0));canvas.save(root/'assets/portrait-siegeunique.png',optimize=True)
