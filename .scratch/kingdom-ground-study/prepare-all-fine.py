from pathlib import Path
from PIL import Image,ImageOps
import numpy as np
p=Path(__file__).resolve().parent
for n in ('fortress-fine','canyon-fine','wall-fine'):
 img=Image.open(p/(n+'-raw.png')).convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
 if n=='canyon':img=Image.blend(img,ImageOps.colorize(ImageOps.grayscale(img),'#553c2b','#a98a60'),.72)
 a=np.asarray(img,dtype=np.float64); h,w=a.shape[:2];v=np.zeros_like(a)
 v[0]+=a[-1]-a[0];v[-1]+=a[0]-a[-1];v[:,0]+=a[:,-1]-a[:,0];v[:,-1]+=a[:,0]-a[:,-1]
 denom=2*np.cos(2*np.pi*np.arange(h)/h)[:,None]+2*np.cos(2*np.pi*np.arange(w)/w)[None,:]-4
 denom[0,0]=1
 smooth=np.fft.ifft2(np.fft.fft2(v,axes=(0,1))/denom[:,:,None],axes=(0,1)).real
 smooth-=smooth.mean(axis=(0,1))
 out=Image.fromarray(np.uint8(np.clip(a-smooth,0,255)));out.save(p/(n+'-periodic1024.png'))
 tile=Image.new('RGB',(2048,2048))
 for x in (0,1024):
  for y in (0,1024):tile.paste(out,(x,y))
 tile.resize((1024,1024),Image.Resampling.LANCZOS).save(p/(n+'-periodic1024-preview.png'))
