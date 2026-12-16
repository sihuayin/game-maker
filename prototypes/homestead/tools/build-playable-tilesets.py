"""Slice existing playable art into Tiled atlases; no new source art is generated."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
assets = root / 'assets'
for theme, ground_name in [('forest', 'forest-ground-fine'), ('snow', 'snow-ground-v2')]:
    ground = Image.open(assets / (ground_name + '.png')).convert('RGBA')
    paving = Image.open(assets / (theme + '-paving.png')).convert('RGBA')
    assert ground.size == (960, 600)
    atlas = Image.new('RGBA', (960, 660))
    # The first row retains the path GID layout (mask + 1); path shapes use
    # the same square paving art, transparent outside the original tile.
    paving = paving.resize((58, 58), Image.Resampling.LANCZOS)
    for column in range(16):
        atlas.alpha_composite(paving, (column * 60 + 1, 1))
    # The remaining 160 GIDs preserve the existing 16 x 10 ground image.
    atlas.alpha_composite(ground, (0, 60))
    atlas.save(assets / (theme + '-playable-tileset.png'))
    print(f'{theme}: {atlas.width}x{atlas.height}, 176 tiles')
