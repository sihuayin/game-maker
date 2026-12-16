"""Build connected forest road tiles from the existing generated paving art."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

root = Path(__file__).resolve().parents[1]
assets = root / 'assets'
tile = 60
scale = 3
size = tile * scale

# Mirror a border-free portion of the generated paving so opposite tile edges
# have the same colour. The original grass remains untouched in rows 2–11.
paving = Image.open(assets / 'forest-paving.png').convert('RGBA')
quarter = paving.crop((28, 28, 100, 100)).resize((size // 2, size // 2), Image.Resampling.LANCZOS)
texture = Image.new('RGBA', (size, size))
texture.paste(quarter, (0, 0))
texture.paste(ImageOps.mirror(quarter), (size // 2, 0))
texture.paste(ImageOps.flip(quarter), (0, size // 2))
texture.paste(ImageOps.flip(ImageOps.mirror(quarter)), (size // 2, size // 2))
texture.putalpha(255)

atlas = Image.new('RGBA', (960, 660))
directions = ((size // 2, -size), (2 * size, size // 2),
              (size // 2, 2 * size), (-size, size // 2))

def road_shape(mask: int, width: int) -> Image.Image:
    shape = Image.new('L', (size * 3, size * 3))
    draw = ImageDraw.Draw(shape)
    center = (size + size // 2, size + size // 2)
    radius = width // 2
    if mask:
        draw.ellipse((center[0] - radius, center[1] - radius,
                      center[0] + radius, center[1] + radius), fill=255)
        for bit, (x, y) in enumerate(directions):
            if mask & (1 << bit):
                draw.line((center, (size + x, size + y)), fill=255, width=width)
    return shape.crop((size, size, 2 * size, 2 * size))

for mask in range(16):
    outer = road_shape(mask, 48 * scale)
    inner = road_shape(mask, 44 * scale)
    tile_image = Image.new('RGBA', (size, size))
    tile_image.paste(Image.new('RGBA', (size, size), (184, 131, 68, 210)), (0, 0), outer)
    tile_image.paste(texture, (0, 0), inner)
    atlas.alpha_composite(tile_image.resize((tile, tile), Image.Resampling.LANCZOS), (mask * tile, 0))

ground = Image.open(assets / 'forest-ground-fine.png').convert('RGBA')
if ground.size != (960, 600):
    raise ValueError('森林地面尺寸应为 960×600')
atlas.alpha_composite(ground, (0, tile))
atlas.save(assets / 'forest-connected-tileset.png')
print('已生成 16 种连通道路及森林地面图集')
