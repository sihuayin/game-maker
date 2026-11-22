"""Extract the three generated tier-2 tower bases from their magenta sheet."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_propagation

root = Path(__file__).resolve().parents[3]
source = Image.open(root / '.scratch/homestead-quality-plan/tower-upgrade-bases-source.png').convert('RGB')
output = root / 'prototypes/homestead/assets'
pixels = np.asarray(source).astype(np.float32)
for index, name in enumerate(('seed', 'berry', 'ice')):
    left, right = index * source.width // 3, (index + 1) * source.width // 3
    rgb = pixels[:, left:right, :].copy()
    distance = np.max(np.abs(rgb - np.array([255, 0, 255], dtype=np.float32)), axis=2)
    candidate = distance < 150
    border = np.zeros(candidate.shape, dtype=bool)
    border[0, :] = border[-1, :] = True
    border[:, 0] = border[:, -1] = True
    background = binary_propagation(candidate & border, mask=candidate)
    alpha = np.where(background, np.clip((distance - 45) / 90, 0, 1), 1)
    # Remove magenta contamination from antialiased edge pixels.
    edge = background & (alpha > 0) & (alpha < 1)
    rgb[edge] = np.clip((rgb[edge] - (1-alpha[edge, None]) * [255, 0, 255]) / alpha[edge, None], 0, 255)
    rgba = np.dstack((rgb, alpha * 255)).astype(np.uint8)
    image = Image.fromarray(rgba, 'RGBA')
    bbox = image.getchannel('A').getbbox()
    if not bbox:
        raise ValueError(f'{name}: sprite has no opaque pixels')
    image = image.crop(bbox)
    image.save(output / f'{name}-base-level2.png')
    print(f'{name}: {image.width}x{image.height}')
