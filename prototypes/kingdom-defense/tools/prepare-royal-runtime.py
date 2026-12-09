"""Create candidate royal commander runtime frames from generated 2x2 sheets."""
from pathlib import Path
import numpy as np
from PIL import Image
from royal_recovery_pivot import recovery_pivot
root = Path(__file__).resolve().parents[1]
out = root / 'assets/animation'
out.mkdir(parents=True, exist_ok=True)
sheets = {a:root/f'art/generated/kingdom-royal-actions-candidate-v1/pack/v1/authoring/generated/royal-commander-{a}.{a}.png' for a in ('walk','hit','death')}
sheets['attack'] = root/'art/generated/kingdom-royal-attack-v3/pack/v1/authoring/generated/royal-commander-attack.attack.png'
for action,path in sheets.items():
    sheet=Image.open(path).convert('RGBA')
    if sheet.width%2 or sheet.height%2: raise ValueError(f'non-divisible sheet: {path}')
    w,h=sheet.width//2,sheet.height//2
    for i in range(4):
        frame=sheet.crop(((i%2)*w,(i//2)*h,(i%2+1)*w,(i//2+1)*h))
        # In attack v3 the third pose's blade crosses into the left margin of
        # the fourth cell. Recover the complete blade, then remove its fragment
        # from the otherwise empty margin of frame four.
        if action=='attack' and i==2:
            frame=sheet.crop((0,h,w+int(w*.1),2*h)).resize((w,h),Image.Resampling.LANCZOS)
        if action=='attack' and i==3:
            frame.paste((255,0,255,255),(0,0,int(w*.1),h))
        a=np.array(frame);r,g,b=(a[:,:,j].astype(int) for j in range(3))
        a[(r>165)&(b>140)&(g<110)&(r-g>85)&(b-g>75),3]=0
        small=Image.fromarray(a).resize((172,172),Image.Resampling.LANCZOS)
        frame=Image.new('RGBA',(192,192));frame.alpha_composite(small,(10,10))
        bounds=frame.getchannel('A').getbbox()
        if not bounds: raise ValueError(f'empty frame: {action} {i+1}')
        shift=176-bounds[3]
        if bounds[1]+shift<0: raise ValueError(f'frame would be clipped: {action} {i+1}')
        aligned=Image.new('RGBA',(192,192));aligned.alpha_composite(frame,(0,shift))
        if action=='attack' and i==3:
            aligned=recovery_pivot(aligned)
        aligned.save(out/f'royalunique-{action}-{i+1}.png',optimize=True)
        if action=='walk' and i==0:
            aligned.save(out/'royalunique-idle.png',optimize=True)
            portrait=aligned.resize((64,64),Image.Resampling.LANCZOS)
            canvas=Image.new('RGBA',(72,64));canvas.alpha_composite(portrait,(4,0));canvas.save(root/'assets/portrait-royalunique.png',optimize=True)
