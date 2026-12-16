"""Extract authored sprites without the pack's palette quantization.

Input images are the original images and their prompts preserved in the pack.
For isolated sprites, remove their magenta key, crop to the painted silhouette,
then resize with antialiasing. Ground images are separately prepared as tiles.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets'
SOURCES = {
    'archer-tower': 'kingdom-style-test', 'tree': 'kingdom-style-test',
    'castle': 'kingdom-main', 'cannon-tower': 'kingdom-main', 'mage-tower': 'kingdom-main',
    'goblin': 'kingdom-main', 'raider': 'kingdom-main', 'brute': 'kingdom-main',
    'ground-valley': 'kingdom-main', 'ground-highlands': 'kingdom-main', 'road-texture': 'kingdom-road',
}
OUT.mkdir(exist_ok=True)
for name, pack in SOURCES.items():
    source = ROOT / 'art/generated' / pack / 'pack/v1/authoring/generated' / f'{name}.png'
    if not source.exists():
        matches = sorted((ROOT / 'art/generated' / pack).glob(f'failed-*/authoring/generated/{name}.png'))
        if matches: source = matches[-1]
        else:
            print(f'等待 {name}'); continue
    im = Image.open(source).convert('RGBA')
    if name.startswith('ground-') or name == 'road-texture':
        # Center crop avoids generated margins. Opposite edges are blended to suppress seams.
        side = min(im.size) // 2
        tile = im.crop(((im.width-side)//2,(im.height-side)//2,(im.width+side)//2,(im.height+side)//2)).resize((256,256),Image.Resampling.LANCZOS).convert('RGB')
        import numpy as np
        a=np.asarray(tile).astype(float)
        # Average each opposing edge pair with tapered weights.
        for i in range(32):
            weight=(32-i)/64
            top=a[i,:,:].copy(); bottom=a[-1-i,:,:].copy()
            a[i,:,:]=top*(1-weight)+bottom*weight; a[-1-i,:,:]=bottom*(1-weight)+top*weight
            left=a[:,i,:].copy(); right=a[:,-1-i,:].copy()
            a[:,i,:]=left*(1-weight)+right*weight; a[:,-1-i,:]=right*(1-weight)+left*weight
        Image.fromarray(a.clip(0,255).astype('uint8')).save(OUT/f'{name}.png')
    else:
        import numpy as np
        a=np.array(im); r,g,b=(a[:,:,i].astype(int) for i in range(3))
        mask=(r>165)&(b>140)&(g<110)&(r-g>85)&(b-g>75)
        a[mask,3]=0
        sprite=Image.fromarray(a); bbox=sprite.getchannel('A').getbbox()
        if not bbox: raise ValueError(f'{name}: empty sprite')
        sprite=sprite.crop(bbox); sprite.thumbnail((384,384),Image.Resampling.LANCZOS); sprite.save(OUT/f'{name}.png')
    print(f'已准备 {name}')
