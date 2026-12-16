"""Extract four connected, uniformly aligned sprites from a generated sheet."""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_propagation, label

parser = argparse.ArgumentParser()
parser.add_argument('animal', choices=('fox', 'boar'))
args = parser.parse_args()
root = Path(__file__).resolve().parents[3]
source = Image.open(root / f'.scratch/homestead-quality-plan/{args.animal}-walk-source.png').convert('RGB')
rgb = np.asarray(source).astype(np.float32)
distance = np.max(np.abs(rgb - [255, 0, 255]), axis=2)
candidate = distance < 150
border = np.zeros(candidate.shape, dtype=bool)
border[0, :] = border[-1, :] = True
border[:, 0] = border[:, -1] = True
background = binary_propagation(candidate & border, mask=candidate)
# Clear magenta in enclosed gaps between limbs and tail as well.
alpha = np.where(candidate, np.clip((distance - 45) / 90, 0, 1), 1)
edge = candidate & (alpha > 0) & (alpha < 1)
rgb[edge] = np.clip((rgb[edge] - (1-alpha[edge, None]) * [255, 0, 255]) / alpha[edge, None], 0, 255)
labels, count = label(alpha > 0.15)
sizes = np.bincount(labels.ravel())
ids = np.argsort(sizes[1:])[-4:] + 1
if len(ids) != 4 or min(sizes[ids]) < 5000:
    raise ValueError('未检测到四个独立角色，请人工检查原图')
boxes = []
for component in ids:
    yy, xx = np.where(labels == component)
    boxes.append((int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1))
boxes.sort()
width = max(b[2]-b[0] for b in boxes) + 12
height = max(b[3]-b[1] for b in boxes) + 12
for i, (x1, y1, x2, y2) in enumerate(boxes):
    left, top, right, bottom = max(0, x1-3), max(0, y1-3), min(source.width, x2+3), min(source.height, y2+3)
    fragment = Image.fromarray(np.dstack((rgb[top:bottom,left:right], alpha[top:bottom,left:right]*255)).astype(np.uint8), 'RGBA')
    canvas = Image.new('RGBA', (width, height))
    canvas.alpha_composite(fragment, ((width-fragment.width)//2, height-fragment.height-3))
    path = root / f'prototypes/homestead/assets/{args.animal}-walk-{i+1}.png'
    canvas.save(path)
    print(f'{path.name}: {canvas.size}, bbox {canvas.getchannel("A").getbbox()}')
