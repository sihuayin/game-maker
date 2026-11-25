"""Extract four directional attack sequences from authored 4×4 tower sheets."""
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[1]
source=root/'art/generated/kingdom-tower-directions/pack/v1/authoring/generated'
out=root/'assets/animation'
for name in ('archer-tower','cannon-tower','mage-tower'):
    image=Image.open(source/f'{name}-aim.attack.png').convert('RGB')
    for row,direction in enumerate(('east','west','south','north')):
        for col in range(4):
            left=round(col*image.width/4);right=round((col+1)*image.width/4)
            top=round(row*image.height/4);bottom=round((row+1)*image.height/4)
            rgb=np.asarray(image.crop((left,top,right,bottom))).astype(float).copy()
            dist=np.max(np.abs(rgb-[255,0,255]),axis=2);alpha=np.clip((dist-45)/85,0,1)
            edge=(alpha>0)&(alpha<1)
            rgb[edge]=np.clip((rgb[edge]-(1-alpha[edge,None])*[255,0,255])/alpha[edge,None],0,255)
            frame=Image.fromarray(np.dstack((rgb,alpha*255)).astype('uint8'),'RGBA').resize((192,192),Image.Resampling.LANCZOS)
            frame.save(out/f'{name}-{direction}-{col+1}.png')
    print(f'{name}: four directions × four frames')
