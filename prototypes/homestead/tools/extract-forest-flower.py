"""Extract a small flower from the project's generated forest concept art."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

root = Path(__file__).resolve().parents[3]
source = Image.open(root / '.scratch/homestead-quality-plan/forest-concept.png').convert('RGBA')
flower = source.crop((408, 607, 485, 697))
scale = 4
mask = Image.new('L', (77 * scale, 90 * scale))
draw = ImageDraw.Draw(mask)
shapes = [
    [(27,24),(29,18),(34,15),(37,12),(39,8),(44,5),(52,6),(58,11),(60,17),(65,17),(71,21),(72,27),(69,32),(65,34),(63,40),(60,43),(54,44),(50,41),(45,43),(40,40),(37,36),(32,35),(28,31)],
    [(35,72),(28,74),(21,73),(15,69),(9,64),(7,59),(6,53),(3,48),(5,41),(8,37),(6,34),(8,29),(13,26),(18,26),(21,30),(26,31),(31,36),(35,43),(40,51),(43,64)],
    [(32,72),(40,73),(48,72),(56,69),(62,64),(67,59),(69,52),(72,45),(71,39),(68,35),(64,37),(60,41),(55,45),(48,47),(43,52)],
]
for shape in shapes:
    draw.polygon([(x * scale, y * scale) for x, y in shape], fill=255)
flower.putalpha(mask.resize((77, 90), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(.5)))
flower.crop((2, 5, 74, 76)).save(root / 'prototypes/homestead/assets/forest-flower.png')
