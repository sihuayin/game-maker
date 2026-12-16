from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps

root = Path(__file__).resolve().parents[3]
source = Image.open(root / '.scratch/homestead-quality-plan/forest-tiles-source.png').convert('RGB')
out = root / 'prototypes/homestead/assets'
size = 128
# Mirroring one sampled quadrant makes opposite edges identical for repeats.
grass_quarter = source.crop((20, 20, 212, 212)).resize((64, 64), Image.Resampling.LANCZOS)
grass = Image.new('RGB', (size, size))
grass.paste(grass_quarter, (0, 0))
grass.paste(ImageOps.mirror(grass_quarter), (64, 0))
grass.paste(ImageOps.flip(grass_quarter), (0, 64))
grass.paste(ImageOps.flip(ImageOps.mirror(grass_quarter)), (64, 64))
grass.save(out / 'forest-grass.png')

# All exits share the same width and centre; the antialiased mask is cropped
# from a larger canvas so the road colour extends cleanly to each edge.
road_quarter = source.crop((430, 185, 510, 265)).resize((64, 64), Image.Resampling.LANCZOS)
road_sample = Image.new('RGB', (size, size))
road_sample.paste(road_quarter, (0, 0))
road_sample.paste(ImageOps.mirror(road_quarter), (64, 0))
road_sample.paste(ImageOps.flip(road_quarter), (0, 64))
road_sample.paste(ImageOps.flip(ImageOps.mirror(road_quarter)), (64, 64))
road_colour = Image.new('RGB', (size, size), (249, 213, 147))
road_colour = Image.blend(road_colour, road_sample, .20)
directions = {'n': (64, -128), 'e': (256, 64), 's': (64, 256), 'w': (-128, 64)}
atlas = Image.new('RGBA', (size * 16, size))
for mask in range(16):
    tile = grass.convert('RGBA')
    if mask:
        shape = Image.new('L', (size * 3, size * 3))
        d = ImageDraw.Draw(shape)
        centre = (192, 192)
        for bit, direction in enumerate('nesw'):
            if mask & (1 << bit):
                end = directions[direction]
                d.line((centre, (end[0] + 128, end[1] + 128)), fill=255, width=74)
        d.ellipse((155, 155, 229, 229), fill=255)
        shape = shape.crop((128, 128, 256, 256))
        # Pillow's even-width lines differ by one pixel by direction. Set the
        # outermost pixels explicitly so opposite exits are exactly identical.
        for i in range(size):
            on_road = 255 if 27 <= i < 101 else 0
            shape.putpixel((i, 0), on_road if mask & 1 else 0)
            shape.putpixel((size - 1, i), on_road if mask & 2 else 0)
            shape.putpixel((i, size - 1), on_road if mask & 4 else 0)
            shape.putpixel((0, i), on_road if mask & 8 else 0)
        tile.paste(road_colour, (0, 0), shape)
    atlas.paste(tile, (mask * size, 0))
atlas.save(out / 'forest-tiles.png')
print('Built 16 forest tiles from the generated grass and road samples.')
