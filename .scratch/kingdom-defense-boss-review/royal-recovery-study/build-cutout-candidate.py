"""Experimental weapon pivot only; preserve the original sprite on disk."""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[3]
source = root / 'prototypes/kingdom-defense/assets/animation/royalunique-attack-3.png'
out = Path(__file__).resolve().parent
sprite = Image.open(source).convert('RGBA')
mask = Image.new('L', sprite.size)
ImageDraw.Draw(mask).polygon([(118, 98), (144, 83), (146, 66), (183, 65), (183, 113), (149, 113), (118, 111)], fill=255)
weapon = Image.new('RGBA', sprite.size)
weapon.paste(sprite, (0, 0), mask)
body = sprite.copy()
body.paste((0, 0, 0, 0), (0, 0, *sprite.size), mask)
turned = weapon.rotate(22, Image.Resampling.BICUBIC, center=(117, 107))
body.alpha_composite(turned)
body.save(out / 'royal-recovery-pivot-candidate.png')
sheet = Image.new('RGB', (576, 192), '#6a8060')
for i, path in enumerate([source, out / 'royal-recovery-pivot-candidate.png', root / 'prototypes/kingdom-defense/assets/animation/royalunique-idle.png']):
    im = Image.open(path).convert('RGBA')
    sheet.paste(im, (i * 192, 0), im)
sheet.resize((1152, 384), Image.Resampling.NEAREST).save(out / 'royal-recovery-pivot-sheet.png')
print('Saved isolated candidate and comparison; formal assets unchanged')
