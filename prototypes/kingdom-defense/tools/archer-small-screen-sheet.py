#!/usr/bin/env python3
"""Make a synthetic 44-pixel inspection sheet; this is not a battle capture."""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[3]
source = root / '.scratch/kingdom-defense-original-art-generation/archer-readable-study'
output = root / '.scratch/kingdom-defense-original-art-generation/archer-small-screen-contact-sheet.png'
sheet = Image.new('RGB', (600, 520), '#b6a77f')
draw = ImageDraw.Draw(sheet)
draw.text((10, 5), 'Isolated study 20 | 44 x 44 physical pixels | enlarged 2x for inspection', fill='black')
for row, direction in enumerate(('east', 'west', 'north', 'south')):
    draw.text((4, 40 + row * 115), direction, fill='black')
    for col in range(4):
        with Image.open(source / f'archer-tower-{direction}-{col + 1}.png') as image:
            frame = image.convert('RGBA').resize((44, 44), Image.Resampling.LANCZOS)
        x, y = 70 + col * 130, 35 + row * 115
        sheet.paste(frame, (x, y), frame)
        enlarged = frame.resize((88, 88), Image.Resampling.NEAREST)
        sheet.paste(enlarged, (x + 48, y), enlarged)
sheet.save(output)
print(output)
