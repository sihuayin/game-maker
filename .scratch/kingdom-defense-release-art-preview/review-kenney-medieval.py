#!/usr/bin/env python3
"""Inspect a pinned third-party mirror; this is not an authenticity check."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw

commit = '3694c6879e487c108f55677be7dd2ca75b07cc3b'
base = f'https://raw.githubusercontent.com/shorepine/kenney/{commit}/2d/RTS%20Medieval/Structure/'
out = Path(__file__).parent / 'kenney-medieval-review'
out.mkdir(exist_ok=True)

def fetch(number):
    name = f'medievalStructure_{number:02}.png'
    data = subprocess.check_output(['curl', '-fsSL', '--max-time', '30', base + name])
    image = Image.open(io.BytesIO(data)).convert('RGBA')
    (out / name).write_bytes(data)
    return name, image, hashlib.sha256(data).hexdigest()

with ThreadPoolExecutor(max_workers=6) as pool:
    items = list(pool.map(fetch, range(1, 24)))
sheet = Image.new('RGB', (800, 600), '#9baa82')
draw = ImageDraw.Draw(sheet)
for index, (name, image, digest) in enumerate(items):
    x, y = (index % 6) * 133, (index // 6) * 150
    image.thumbnail((120, 112), Image.Resampling.LANCZOS)
    sheet.paste(image, (x + (120-image.width)//2, y), image)
    draw.text((x + 5, y + 115), name.removesuffix('.png'), fill='#182218')
sheet.save(out / 'contact-sheet.png')
(out / 'manifest.json').write_text(json.dumps({
    'mirror_commit': commit,
    'official_page': 'https://kenney.nl/assets/medieval-rts',
    'note': 'Third-party mirror; official archive comparison pending.',
    'files': [{'name': name, 'sha256': digest} for name, _, digest in items],
}, indent=2) + '\n')
print(f'{len(items)} files; {out}')
