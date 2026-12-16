from pathlib import Path
from PIL import Image
import numpy as np
p=Path(__file__).resolve().parent
for name in ('fortress','canyon','wall'):
 src=p/('canyon-ai-muted.png' if name=='canyon' else name+'-ai-256.png')
 im=np.asarray(Image.open(src).convert('RGB'),dtype=np.float32)
 # Periodic overlap: blend across the center of an offset tile, then shift
 # it back. The same operation is applied independently to each axis.
 def stitch(a,axis,band=40):
  n=a.shape[axis];a=np.roll(a,n//2,axis=axis);b=np.roll(a,-n//2,axis=axis)
  coords=np.arange(n);weight=np.clip((coords-(n//2-band))/(2*band),0,1)
  shape=[1,1,1];shape[axis]=n;weight=weight.reshape(shape)
  a=a*(1-weight)+b*weight
  return np.roll(a,n//2,axis=axis)
 result=stitch(stitch(im,0),1)
 out=Image.fromarray(np.uint8(np.clip(result,0,255)))
 out.save(p/(name+'-ai-blend.png'))
 tile=Image.new('RGB',(512,512))
 for x in (0,256):
  for y in (0,256):tile.paste(out,(x,y))
 tile.save(p/(name+'-ai-blend-preview.png'))
