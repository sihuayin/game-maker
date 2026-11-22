"""Extract generated walk frames with a common canvas and foot alignment."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_propagation

root = Path(__file__).resolve().parents[3]
source = Image.open(root / '.scratch/homestead-quality-plan/rabbit-walk-source.png').convert('RGB')
if source.width != 1536 or source.height != 1024:
    raise ValueError('兔子素材尺寸发生变化，请人工检查切分区域')
output = root / 'prototypes/homestead/assets'
pixels = np.asarray(source).astype(np.float32)
for i in range(4):
    rgb = pixels[270:710, i * 384:(i + 1) * 384].copy()
    distance = np.max(np.abs(rgb - np.array([255, 0, 255], dtype=np.float32)), axis=2)
    candidate = distance < 150
    border = np.zeros(candidate.shape, dtype=bool)
    border[0, :] = border[-1, :] = True
    border[:, 0] = border[:, -1] = True
    background = binary_propagation(candidate & border, mask=candidate)
    alpha = np.where(background, np.clip((distance - 45) / 90, 0, 1), 1)
    edge = background & (alpha > 0) & (alpha < 1)
    rgb[edge] = np.clip((rgb[edge] - (1-alpha[edge, None]) * [255, 0, 255]) / alpha[edge, None], 0, 255)
    image = Image.fromarray(np.dstack((rgb, alpha * 255)).astype(np.uint8), 'RGBA')
    if image.getchannel('A').getbbox() is None:
        raise ValueError(f'第 {i+1} 帧为空')
    image.save(output / f'rabbit-walk-{i+1}.png')
    print(f'第 {i+1} 帧: {image.size}, 内容 {image.getchannel("A").getbbox()}')
