"""Create candidate terrain color variants from the existing seamless valley tile."""
from pathlib import Path
from PIL import Image, ImageOps

assets = Path(__file__).resolve().parents[1] / 'assets'
source = Image.open(assets / 'ground-valley.png').convert('RGB')
luminance = ImageOps.grayscale(source)
# Recolor the existing tile while retaining its original spatial texture and edges.
for name, shadows, highlights in [
    ('fortress', '#3b4938', '#858c64'),
    ('canyon', '#594a30', '#b29a68'),
    ('wall', '#404b3d', '#929682'),
]:
    variant = ImageOps.colorize(luminance, black=shadows, white=highlights)
    Image.blend(source, variant, .68).save(assets / f'ground-{name}.png', optimize=True)
