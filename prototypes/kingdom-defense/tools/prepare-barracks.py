"""Rebuild the barracks and soldier sprites from retained authoring images."""
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
for name in ('barracks', 'soldier'):
    source = root / f'art/generated/kingdom-new-units/pack/v1/authoring/generated/{name}.png'
    target = root / f'assets/{name}.png'
    pixels = np.array(Image.open(source).convert('RGBA'))
    red, green, blue = (pixels[:, :, index].astype(int) for index in range(3))
    key = (red > 165) & (blue > 140) & (green < 110) & (red - green > 85) & (blue - green > 75)
    pixels[key, 3] = 0
    sprite = Image.fromarray(pixels)
    bounds = sprite.getchannel('A').getbbox()
    if not bounds:
        raise ValueError(f'{name} source contains no visible sprite')
    sprite = sprite.crop(bounds)
    sprite.thumbnail((384, 384), Image.Resampling.LANCZOS)
    target.parent.mkdir(parents=True, exist_ok=True)
    sprite.save(target)
