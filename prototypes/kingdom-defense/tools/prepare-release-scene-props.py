"""Cut out generated scenery candidates for levels 12 and 15."""
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]
for name in ('canyon-rock-v1','royal-wall-v1'):
 path=root/f'art/generated/kingdom-release-scene-props-v1/pack/v1/authoring/generated/{name}.png'
 a=np.array(Image.open(path).convert('RGBA'));r,g,b=(a[:,:,i].astype(int) for i in range(3))
 a[(r>165)&(b>140)&(g<110)&(r-g>85)&(b-g>75),3]=0
 im=Image.fromarray(a);bounds=im.getchannel('A').getbbox()
 if not bounds:raise ValueError(f'empty prop: {name}')
 im=im.crop(bounds);im.thumbnail((384,384),Image.Resampling.LANCZOS);im.save(root/f'assets/{name}.png',optimize=True)
 print(name, im.size)
