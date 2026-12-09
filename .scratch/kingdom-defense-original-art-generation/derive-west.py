"""Produce an isolated west-facing exploration from east frames."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent
source, target = root / 'archer-east-stable', root / 'archer-west-derived'
target.mkdir(exist_ok=True)
mask = Image.new('L', (192, 192))
mask.putdata([255 if y < 45 else max(0, round(255 * (57 - y) / 12)) if y < 57 else 0
              for y in range(192) for _ in range(192)])
for number in range(1, 5):
    frame = Image.open(source / f'archer-tower-east-{number}.png').convert('RGBA')
    mirrored = frame.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    Image.composite(mirrored, frame, mask).save(target / f'archer-tower-west-{number}.png')
