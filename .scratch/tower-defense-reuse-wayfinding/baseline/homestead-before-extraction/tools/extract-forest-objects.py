"""Extract generated object sprites from the recorded magenta-backed sheet."""
from pathlib import Path
import sys
from PIL import Image

root = Path(__file__).resolve().parents[3]
theme = sys.argv[1] if len(sys.argv) > 1 else 'forest'
if theme not in ('forest', 'snow'):
    raise ValueError('theme must be forest or snow')
source = Image.open(root / f'.scratch/homestead-quality-plan/{theme}-objects-source.png').convert('RGBA')
output = root / 'prototypes/homestead/assets'
objects = (
    (0, 440, f'{theme}-tree-a'),
    (440, 820, f'{theme}-tree-b'),
    (820, 1200, f'{theme}-rock-a'),
    (1200, 1536, f'{theme}-rock-b'),
)
for left, right, name in objects:
    sprite = source.crop((left, 0, right, 1024))
    pixels = sprite.load()
    for y in range(sprite.height):
        for x in range(sprite.width):
            r, g, b, _ = pixels[x, y]
            if r > 170 and b > 140 and g < 100 and r - g > 90 and b - g > 80:
                pixels[x, y] = (0, 0, 0, 0)
    bounds = sprite.getchannel('A').getbbox()
    if bounds is None:
        raise ValueError(f'{name}: empty sprite')
    sprite.crop(bounds).save(output / f'{name}.png')
