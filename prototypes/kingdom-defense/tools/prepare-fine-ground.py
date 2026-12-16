"""Rebuild selected ground images from preserved CLI outputs."""
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[1]
for name in ('fortress','canyon','wall'):
 img=Image.open(root/'art/ground-fine-source'/f'{name}-fine-raw.png').convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
 a=np.asarray(img,dtype=np.float64); h,w=a.shape[:2]; v=np.zeros_like(a)
 v[0]+=a[-1]-a[0];v[-1]+=a[0]-a[-1];v[:,0]+=a[:,-1]-a[:,0];v[:,-1]+=a[:,0]-a[:,-1]
 denom=2*np.cos(2*np.pi*np.arange(h)/h)[:,None]+2*np.cos(2*np.pi*np.arange(w)/w)[None,:]-4
 denom[0,0]=1
 smooth=np.fft.ifft2(np.fft.fft2(v,axes=(0,1))/denom[:,:,None],axes=(0,1)).real
 smooth-=smooth.mean(axis=(0,1))
 result=Image.fromarray(np.uint8(np.clip(a-smooth,0,255))).resize((512,512),Image.Resampling.LANCZOS)
 result.save(root/'assets'/f'ground-{name}.png',optimize=True)
