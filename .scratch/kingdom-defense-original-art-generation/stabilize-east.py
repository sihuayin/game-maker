"""Stabilize the tower base in an isolated generated-animation exploration."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent
source, target = root / 'archer-east-frames', root / 'archer-east-stable'
target.mkdir(exist_ok=True)
base = Image.open(source / 'archer-tower-east-1.png').convert('RGBA')
for number in range(1, 5):
    frame = Image.open(source / f'archer-tower-east-{number}.png').convert('RGBA')
    # Only archer and nearby battlement use the generated frame; retain the
    # first frame's tower below, with a short blend to avoid a horizontal seam.
    mask = Image.new('L', frame.size)
    mask.putdata([255 if y < 45 else max(0, round(255 * (57 - y) / 12)) if y < 57 else 0
                  for y in range(192) for _ in range(192)])
    Image.composite(frame, base, mask).save(target / f'archer-tower-east-{number}.png')
