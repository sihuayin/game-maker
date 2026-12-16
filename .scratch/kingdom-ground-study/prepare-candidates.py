from PIL import Image,ImageOps
from pathlib import Path
p=Path(__file__).resolve().parent
for name in ('fortress','canyon','wall'):
 source=p/('canyon-ai-muted.png' if name=='canyon' else name+'-ai-256.png')
 im=Image.open(source).convert('RGB')
 # Mirror each adjoining tile so opposite edge pixels meet; avoid geometric rotation.
 out=Image.new('RGB',(512,512))
 out.paste(im,(0,0));out.paste(ImageOps.mirror(im),(256,0))
 out.paste(ImageOps.flip(im),(0,256));out.paste(ImageOps.flip(ImageOps.mirror(im)),(256,256))
 out.save(p/(name+'-ai-mirror512.png'),optimize=True)
