"""Extract the generated snow paving slab against its magenta backdrop."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[3]
image = Image.open(root / '.scratch/homestead-quality-plan/snow-paving-source.png').convert('RGBA')
pixels = image.load()
for y in range(image.height):
    for x in range(image.width):
        r, g, b, _ = pixels[x, y]
        if r > 170 and b > 140 and g < 100 and r - g > 90 and b - g > 80:
            pixels[x, y] = (0, 0, 0, 0)
bounds = image.getchannel('A').getbbox()
if not bounds:
    raise ValueError('Generated paving has no visible content')
image.crop(bounds).resize((128, 128), Image.Resampling.LANCZOS).save(root / 'prototypes/homestead/assets/snow-paving.png')
