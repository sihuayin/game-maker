"""Make edge-compatible terrain variants from recorded generated artwork."""
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[3]
assets = root / 'prototypes/homestead/assets'
forest_source = Image.open(root / '.scratch/homestead-quality-plan/forest-tiles-source.png').convert('RGB')
snow_source = Image.open(root / '.scratch/homestead-quality-plan/snow-ground-source.png').convert('RGB')
base_atlas = Image.open(assets / 'forest-tiles.png').convert('RGB').crop((0, 0, 2048, 128))
base_grass = Image.open(assets / 'forest-grass.png').convert('RGB')

def mirrored(source, box):
    quarter = source.crop(box).resize((64, 64), Image.Resampling.LANCZOS)
    tile = Image.new('RGB', (128,128))
    tile.paste(quarter,(0,0));tile.paste(ImageOps.mirror(quarter),(64,0))
    tile.paste(ImageOps.flip(quarter),(0,64));tile.paste(ImageOps.flip(ImageOps.mirror(quarter)),(64,64))
    return tile

def variations(source, boxes):
    return [mirrored(source, box) for box in boxes]

forest_variants=variations(forest_source, [(20,20,212,212),(60,70,250,260),(80,190,270,380),(120,30,310,220)])
snow_variants=variations(snow_source, [(0,0,384,384),(250,40,634,424),(500,250,884,634),(800,500,1184,884)])

# One map-wide background avoids repeating a small mirrored patch in every
# cell. Road artwork is a transparent overlay; grid semantics remain separate.
forest_source.crop((0,0,380,510)).resize((960,600),Image.Resampling.LANCZOS).save(assets / 'forest-ground-v2.png')
snow_source.resize((960,600),Image.Resampling.LANCZOS).save(assets / 'snow-ground-v2.png')

for theme,variants in [('forest',forest_variants),('snow',snow_variants)]:
    atlas=Image.new('RGB',(2048,512))
    common=base_grass if theme=='forest' else variants[0]
    for variant in range(4):
        for mask in range(16):
            original=base_atlas.crop((mask*128,0,(mask+1)*128,128))
            output=Image.new('RGB',(128,128))
            for y in range(128):
                for x in range(128):
                    road=original.getpixel((x,y))!=base_grass.getpixel((x,y))
                    if road:
                        colour=original.getpixel((x,y)) if theme=='forest' else (160,201,217)
                    else:
                        a=common.getpixel((x,y));b=variants[variant].getpixel((x,y))
                        # Keep common borders untouched so all variants meet.
                        factor=min(1, max(0,(min(x,y,127-x,127-y)-4)/22))
                        colour=tuple(round(a[k]*(1-factor)+b[k]*factor) for k in range(3))
                    output.putpixel((x,y),colour)
            atlas.paste(output,(mask*128,variant*128))
    atlas.save(assets / f'{theme}-tiles-v2.png')
    roads=Image.new('RGBA',(2048,128))
    for mask in range(16):
        original=base_atlas.crop((mask*128,0,(mask+1)*128,128))
        for y in range(128):
            for x in range(128):
                pixel=original.getpixel((x,y))
                if pixel!=base_grass.getpixel((x,y)):
                    roads.putpixel((mask*128+x,y),(*pixel,255) if theme=='forest' else (160,201,217,255))
    roads.save(assets / f'{theme}-roads.png')
    # Tiled's tileset dimensions match the map grid (the game uses 128px art).
    editor=Image.new('RGB',(960,60))
    for mask in range(16):
        editor.paste(atlas.crop((mask*128,0,(mask+1)*128,128)).resize((60,60),Image.Resampling.LANCZOS),(mask*60,0))
    editor.save(assets / f'{theme}-tiled.png')
