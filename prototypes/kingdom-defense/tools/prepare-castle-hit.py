"""Build a short hand-tinted impact sequence from the original castle sprite."""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
base = Image.open(root / 'assets/castle.png').convert('RGBA')
for index, strength in enumerate((.65, .40, .18), 1):
    tint = Image.new('RGBA', base.size, (255, 184, 77, 255))
    mixed = Image.blend(base, tint, strength)
    mixed.putalpha(base.getchannel('A'))
    # A short impact glint on the side where enemies enter the castle.
    if index <= 2:
        glow = Image.new('RGBA', base.size)
        draw = ImageDraw.Draw(glow)
        x, y = int(base.width*.24), int(base.height*.71)
        r = 26 if index == 1 else 15
        draw.polygon([(x,y-r),(x+int(r*.24),y-int(r*.24)),(x+r,y),(x+int(r*.24),y+int(r*.24)),(x,y+r),(x-int(r*.24),y+int(r*.24)),(x-r,y),(x-int(r*.24),y-int(r*.24))], fill=(255,241,177,230 if index==1 else 140))
        mixed = Image.alpha_composite(mixed, glow)
    mixed.save(root / f'assets/animation/castle-hit-{index}.png')
