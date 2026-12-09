from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
import numpy as np
p=Path(__file__).resolve().parent
root=p.parents[2]
sheet=Image.new('RGB',(1152,410),'#b99760'); d=ImageDraw.Draw(sheet)
for row,(name,role) in enumerate([('siege','siegeunique'),('royal','royalunique')]):
 original=Image.open(root/'prototypes/kingdom-defense/assets/animation'/f'{role}-idle.png').convert('RGBA')
 raw=Image.open(p/f'{name}-v2-raw.png').convert('RGBA'); arr=np.array(raw); rgb=arr[:,:,:3].astype(int)
 mask=(rgb[:,:,0]>160)&(rgb[:,:,2]>145)&(rgb[:,:,1]<115)&(rgb[:,:,0]-rgb[:,:,1]>75)&(rgb[:,:,2]-rgb[:,:,1]>65)
 arr[mask,3]=0; keyed=Image.fromarray(arr); box=keyed.getchannel('A').getbbox()
 if not box: raise ValueError(name)
 crop=keyed.crop(box); obox=original.getchannel('A').getbbox(); w=obox[2]-obox[0];h=obox[3]-obox[1]
 crop.thumbnail((w,h),Image.Resampling.LANCZOS)
 out=Image.new('RGBA',(192,192));out.alpha_composite(crop,((192-crop.width)//2,obox[3]-crop.height));out.save(p/f'{name}-v2-candidate.png')
 for i,(label,im) in enumerate([('original right',original),('candidate',out),('original left',ImageOps.mirror(original))]):
  x=i*384; y=row*205; d.text((x+8,y+3),name+' '+label,fill='white'); im=im.resize((192,192),Image.Resampling.NEAREST);sheet.paste(im,(x+96,y+12),im)
sheet.save(p/'turn-v2-comparison.png')
