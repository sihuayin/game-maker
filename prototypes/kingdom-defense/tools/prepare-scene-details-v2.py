"""Prepare the generated scene sprites; keep originals and prompts in art/generated."""
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[1]
names={'kingdom-scene-details-v2':['cottage','bush-cluster','rock-cluster','water-pond','haystacks'],'kingdom-bridge-v2':['bridge-crossing']}
for pack,assets in names.items():
 for name in assets:
  source=root/'art'/'generated'/pack/'pack/v1/authoring/generated'/f'{name}.png'
  if not source.exists():
   print(f'尚缺 {name}');continue
  rgb=np.asarray(Image.open(source).convert('RGB')).astype(float).copy()
  distance=np.max(np.abs(rgb-[255,0,255]),axis=2)
  alpha=np.clip((distance-45)/85,0,1)
  edge=(alpha>0)&(alpha<1)
  rgb[edge]=np.clip((rgb[edge]-(1-alpha[edge,None])*[255,0,255])/alpha[edge,None],0,255)
  sprite=Image.fromarray(np.dstack((rgb,alpha*255)).astype('uint8'),'RGBA')
  box=sprite.getchannel('A').getbbox()
  if not box:raise ValueError(f'{name}: empty image')
  sprite=sprite.crop(box);sprite.thumbnail((384,384),Image.Resampling.LANCZOS)
  sprite.save(root/'assets'/f'{name}.png')
  print(name)
