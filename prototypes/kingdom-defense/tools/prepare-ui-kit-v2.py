"""Extract the generated UI art while retaining the original pack and prompts."""
from pathlib import Path
from PIL import Image
import numpy as np

root = Path(__file__).resolve().parents[1]
source_dir = root / 'art/generated/kingdom-ui-kit-v2/pack/v1/authoring/generated'
for name in ('ui-frame', 'ui-plaque', 'ui-parchment'):
    rgb = np.asarray(Image.open(source_dir / f'{name}.png').convert('RGB')).astype(float).copy()
    distance = np.max(np.abs(rgb - [255, 0, 255]), axis=2)
    alpha = np.clip((distance - 45) / 85, 0, 1)
    edge = (alpha > 0) & (alpha < 1)
    rgb[edge] = np.clip((rgb[edge] - (1 - alpha[edge, None]) * [255, 0, 255]) / alpha[edge, None], 0, 255)
    sprite = Image.fromarray(np.dstack((rgb, alpha * 255)).astype('uint8'), 'RGBA')
    box = sprite.getchannel('A').getbbox()
    if not box:
        raise ValueError(f'{name}: empty image')
    sprite = sprite.crop(box)
    sprite.thumbnail((512, 512), Image.Resampling.LANCZOS)
    sprite.save(root / 'assets' / f'{name}.png')
    print(name, sprite.size)
