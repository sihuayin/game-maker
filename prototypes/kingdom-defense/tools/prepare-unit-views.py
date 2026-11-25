"""Prepare standing poses and scout portraits from the existing character art."""

from pathlib import Path
from statistics import median

from PIL import Image


ASSETS = Path(__file__).resolve().parents[1] / 'assets'
PORTRAIT_CROPS = {
    'goblin': (48, 0, 282, 165),
    'raider': (72, 0, 270, 159),
    'brute': (54, 0, 285, 168),
}
FRAME_SIZE = 192
STANDING_GROUND = 174


def silhouette(image):
    return image.getchannel('A').point(lambda value: 255 if value >= 110 else 0).getbbox()


for name in (*PORTRAIT_CROPS, 'soldier'):
    source = Image.open(ASSETS / f'{name}.png').convert('RGBA')
    walk_boxes = [
        silhouette(Image.open(ASSETS / 'animation' / f'{name}-walk-{index}.png').convert('RGBA'))
        for index in range(1, 5)
    ]
    height = round(median(bottom - top for _, top, _, bottom in walk_boxes))
    center = round(median((left + right) / 2 for left, _, right, _ in walk_boxes))
    standing = source.crop(silhouette(source))
    width = round(standing.width * height / standing.height)
    standing = standing.resize((width, height), Image.Resampling.LANCZOS)
    frame = Image.new('RGBA', (FRAME_SIZE, FRAME_SIZE))
    left = max(0, min(FRAME_SIZE - width, center - width // 2))
    frame.alpha_composite(standing, (left, STANDING_GROUND - height))
    frame.save(ASSETS / 'animation' / f'{name}-idle.png', optimize=True)

    if name in PORTRAIT_CROPS:
        portrait = source.crop(PORTRAIT_CROPS[name])
        portrait.thumbnail((68, 62), Image.Resampling.LANCZOS)
        tile = Image.new('RGBA', (72, 64))
        tile.alpha_composite(portrait, ((tile.width - portrait.width) // 2, tile.height - portrait.height))
        tile.save(ASSETS / f'portrait-{name}.png', optimize=True)
