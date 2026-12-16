from pathlib import Path
from PIL import Image, ImageChops
assets=Path(__file__).resolve().parents[1]/'assets'
role='royalunique' if __import__('sys').argv[1:]==['royal'] else 'siegeunique'
frames=['idle']+[f'{a}-{i}' for a in ('walk','attack','hit','death') for i in range(1,5)]
for frame in frames:
    image=Image.open(assets/'animation'/f'{role}-{frame}.png').convert('RGBA')
    assert image.size==(192,192)
    alpha=image.getchannel('A')
    assert alpha.getbbox() and alpha.getbbox()[3]==176, f'ground line inconsistent: {frame}'
    left,top,right,_ = alpha.getbbox()
    assert left>0 and top>0 and right<192, f'frame touches canvas edge: {frame}'
    assert alpha.getextrema()[0]==0, f'not transparent: {frame}'
for action in ('walk','attack','hit','death'):
    images=[Image.open(assets/'animation'/f'{role}-{action}-{i}.png').convert('RGBA') for i in range(1,5)]
    assert all(ImageChops.difference(images[i],images[i+1]).getbbox() for i in range(3)), f'static consecutive frames: {action}'
# A central lower-body proxy excludes most weapon tips; it is not semantic
# foot detection and cannot replace visual inspection of contact in motion.
for action in ('walk','attack','hit'):
    bottoms=[]
    for i in range(1,5):
        alpha=Image.open(assets/'animation'/f'{role}-{action}-{i}.png').getchannel('A')
        bounds=alpha.crop((40,115,135,192)).point(lambda a:255 if a>=128 else 0).getbbox()
        assert bounds, f'missing lower-body pixels: {role} {action} {i}'
        bottoms.append(bounds[3]+115)
    assert max(bottoms)-min(bottoms)<=3, f'large lower-body vertical shift: {role} {action}: {bottoms}'
# Lower central region tracks body contact rather than an extended weapon.
# It is a regression proxy, not semantic segmentation of feet or torso.
if role == 'siegeunique':
    contacts=[]
    for i in range(1,5):
        alpha=Image.open(assets/'animation'/f'{role}-death-{i}.png').getchannel('A')
        bounds=alpha.crop((40,100,135,192)).point(lambda a:255 if a>=128 else 0).getbbox()
        assert bounds
        contacts.append(bounds[3]+100)
    assert max(contacts)-min(contacts)<=3, f'death body contact drift: {contacts}'
assert Image.open(assets/f'portrait-{role}.png').size==(72,64)
print('17 siege frames have transparent backgrounds, aligned lower bounds and distinct successive poses')
