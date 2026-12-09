from pathlib import Path
from PIL import Image
import numpy as np
p=Path(__file__).resolve().parent
for name in ('fortress','canyon','wall'):
 a=np.asarray(Image.open(p/(name+'-ai-periodic512.png')).convert('RGB'),dtype=np.float32)
 n=1024; y,x=np.indices((n,n)); output=np.zeros((n,n,3),dtype=np.float32); total=np.zeros((n,n),dtype=np.float32)
 # Periodic overlapping windows with deterministic offsets; original details retain their scale.
 shifts=[(0,0),(133,207),(291,83),(71,319)]
 for cy in range(2):
  for cx in range(2):
   dx=np.abs((x-cx*512+512)%1024-512);dy=np.abs((y-cy*512+512)%1024-512)
   wx=np.maximum(0,1-dx/512);wy=np.maximum(0,1-dy/512);weight=wx*wy
   sx,sy=shifts[cy*2+cx];output+=a[(y+sy)%512,(x+sx)%512]*weight[:,:,None];total+=weight
 result=Image.fromarray(np.uint8(np.clip(output/total[:,:,None],0,255)))
 result.save(p/(name+'-ai-varied1024.png'),optimize=True)
