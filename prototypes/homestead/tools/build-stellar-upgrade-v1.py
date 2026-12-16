"""Extract upgrade bases from model originals using their magenta key color."""
import argparse
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('tower', choices=('pulse', 'nova', 'cryo'))
parser.add_argument('--out', type=Path)
args = parser.parse_args()
out = args.out or root / f'assets/stellar-{args.tower}-base-level2-v1.png'
if out.exists():
    raise SystemExit(f'Refusing to overwrite: {out}')
source = root / f'stellar/art/generated/stellar-{args.tower}-upgrade/pack/v1/authoring/generated/stellar-{args.tower}-base-level2.png'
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
im.thumbnail((122, 122), Image.Resampling.LANCZOS)
result = Image.new('RGBA', (128, 128))
result.alpha_composite(im, ((128 - im.width) // 2, (128 - im.height) // 2))
result.save(out)
print(out)
