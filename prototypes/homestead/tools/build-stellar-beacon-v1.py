"""Rebuild the early stellar beacon asset from its preserved generated source."""
import argparse
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--out', type=Path, default=root / 'assets/stellar-beacon-v1.png')
out = parser.parse_args().out
if out.exists():
    raise SystemExit(f'Refusing to overwrite: {out}')
source = root / 'stellar/art/partial-beacon-v1/source.png'
im = Image.open(source).convert('RGBA')
pixels = im.load()
for y in range(im.height):
    for x in range(im.width):
        r, g, b, a = pixels[x, y]
        if r > 200 and b > 180 and g < 85:
            pixels[x, y] = (0, 0, 0, 0)
bounds = im.getchannel('A').getbbox()
if not bounds:
    raise ValueError('No foreground remains after background removal')
im = im.crop(bounds)
im.thumbnail((118, 118), Image.Resampling.LANCZOS)
result = Image.new('RGBA', (128, 128))
result.alpha_composite(im, ((128 - im.width) // 2, (128 - im.height) // 2))
result.save(out)
print(out)
