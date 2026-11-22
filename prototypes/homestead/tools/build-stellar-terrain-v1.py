"""Build opaque 60px Tiled terrain from the recorded stellar-terrain source images.

The sprite pack's background removal discards the dark tile interiors. Crop the
magenta surround from the original model outputs instead; keep the pack intact.
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root / 'stellar/art/generated/stellar-terrain/pack/v1/authoring/generated'
assets = root / 'assets'
outputs = [assets / 'stellar-ground-v1.png', assets / 'stellar-paving-v1.png',
           assets / 'stellar-playable-tileset-v1.png']
if any(path.exists() for path in outputs):
    raise SystemExit('Refusing to overwrite existing terrain assets')

def tile(name):
    original = Image.open(source / f'stellar-{name}.png').convert('RGB')
    width, height = original.size
    if width != height:
        raise ValueError(f'{name}: expected square source')
    margin = int(width * .05)
    result = original.crop((margin, margin, width - margin, height - margin)).resize((60, 60), Image.Resampling.LANCZOS)
    pixels = result.tobytes()
    if any(pixels[i] > 180 and pixels[i + 2] > 150 and pixels[i + 1] < 80 for i in range(0, len(pixels), 3)):
        raise ValueError(f'{name}: magenta background remains in crop')
    return result

ground, road = tile('ground'), tile('road')
ground_image = Image.new('RGB', (960, 600))
for y in range(10):
    for x in range(16):
        ground_image.paste(ground, (x * 60, y * 60))
atlas = Image.new('RGB', (960, 660))
for x in range(16):
    atlas.paste(road, (x * 60, 0))
atlas.paste(ground_image, (0, 60))
for image, path in zip((ground_image, road, atlas), outputs):
    image.save(path)
    print(path)
