"""Extract the generated fortress-ruin candidate without palette quantization."""
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root / 'art/generated/kingdom-fortress-ruin-candidate-v1/pack/v1/authoring/generated/fortress-ruin.png'
rgba = np.asarray(Image.open(source).convert('RGBA')).copy()
r, g, b = (rgba[:, :, i].astype(int) for i in range(3))
mask = (r > 165) & (b > 140) & (g < 110) & (r-g > 85) & (b-g > 75)
rgba[mask, 3] = 0
image = Image.fromarray(rgba)
bounds = image.getchannel('A').getbbox()
if not bounds:
    raise ValueError('残墙图片为空')
image = image.crop(bounds)
image.thumbnail((384, 384), Image.Resampling.LANCZOS)
image.save(root / 'assets/fortress-ruin-v1.png', optimize=True)
