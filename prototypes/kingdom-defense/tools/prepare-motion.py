"""Prepare generated 2x2 animation sheets while retaining a shared frame canvas."""
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[1]
src=root/'art/generated/kingdom-motion/pack/v1/authoring/generated'
out=root/'assets/animation'
out.mkdir(parents=True,exist_ok=True)
for name,action in [('goblin','walk'),('raider','walk'),('brute','walk'),('archer-tower','attack'),('cannon-tower','attack'),('mage-tower','attack')]:
    path=src/f'{name}-{action}.{action}.png'
    im=Image.open(path).convert('RGB'); w,h=im.size
    if w%2 or h%2: raise ValueError(f'{path.name}: expected even 2x2 sheet')
    for n in range(4):
        x=(n%2)*w//2; y=(n//2)*h//2
        rgb=np.asarray(im.crop((x,y,x+w//2,y+h//2))).astype(float).copy()
        dist=np.max(np.abs(rgb-[255,0,255]),axis=2)
        alpha=np.clip((dist-45)/85,0,1)
        if name == 'archer-tower':
            r,g,b=rgb[:,:,0],rgb[:,:,1],rgb[:,:,2]
            alpha[(r>75)&(b>70)&(r>g*1.6)&(b>g*1.5)] = 0
        edge=(alpha>0)&(alpha<1)
        rgb[edge]=np.clip((rgb[edge]-(1-alpha[edge,None])*[255,0,255])/alpha[edge,None],0,255)
        frame=Image.fromarray(np.dstack((rgb,alpha*255)).astype('uint8'),'RGBA').resize((192,192),Image.Resampling.LANCZOS)
        if not frame.getchannel('A').getbbox(): raise ValueError(f'{path.name} frame {n+1} empty')
        frame.save(out/f'{name}-{action}-{n+1}.png')
    print(name,action,'4 frames')
