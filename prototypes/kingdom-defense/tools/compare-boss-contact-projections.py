#!/usr/bin/env python3
"""Display approximate support marks against the production entity anchor.

This is a diagnostic composite, not evidence that a mark touches the ground.
"""
from pathlib import Path
from collections import defaultdict
import hashlib
import json
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
report = json.loads((root / 'evidence/boss-contact-projection-2026-12-05.json').read_text())
groups = defaultdict(list)
for row in report['rows']:
    if row['facing'] == 1:
        boss, action, index = row['frame'].split('-')
        groups[(boss, action)].append((int(index), row))

if len(groups) != 8 or any(len(rows) != 4 for rows in groups.values()):
    raise ValueError('Expected four frames for each of eight action groups')
out = root / 'evidence/boss-contact-projection-comparison-2026-12-05'
out.mkdir(exist_ok=True)
font = ImageFont.load_default()
for (boss, action), frames in sorted(groups.items()):
    sheet = Image.new('RGB', (768, 244), '#617659')
    draw = ImageDraw.Draw(sheet)
    for index, row in sorted(frames):
        path = root / 'assets/animation' / (row['frame'] + '.png')
        if hashlib.sha256(path.read_bytes()).hexdigest() != row['sha256']:
            raise ValueError(f'Asset differs from projection report: {path}')
        sprite = Image.open(path).convert('RGBA')
        if sprite.size != (192, 192):
            raise ValueError(f'Unexpected sprite size: {path}')
        left = (index - 1) * 192
        sheet.paste(sprite, (left, 26), sprite)
        x, y = row['source']
        # The production renderer's +3 world-unit offset shifts the object
        # anchor to source y=176 - 3*192/size.
        anchor_y = 26 + 176 - 3 * 192 / row['spriteSizeWorld']
        draw.line((left, anchor_y, left + 191, anchor_y), fill='#f15b5b', width=1)
        draw.ellipse((left+x-3, 26+y-3, left+x+3, 26+y+3), fill='#19eeee', outline='black')
        draw.text((left+4, 4), f'{boss} {action} {index}', fill='white', font=font)
        draw.text((left+4, 222), f"mark dy {row['estimatedPointRelativeToEntity'][1]:+.2f} world", fill='white', font=font)
    sheet.save(out / f'{boss}-{action}.png')
print(f'Wrote {len(groups)} comparison sheets to {out}')
