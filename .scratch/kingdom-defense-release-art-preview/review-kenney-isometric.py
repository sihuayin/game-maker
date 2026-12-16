#!/usr/bin/env python3
"""Contact sheet of a pinned, unverified third-party mirror sample."""
import hashlib
import io
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw

commit = '3694c6879e487c108f55677be7dd2ca75b07cc3b'
base = f'https://raw.githubusercontent.com/shorepine/kenney/{commit}/2d/Isometric%20Tower%20Defense/'
out = Path(__file__).parent / 'kenney-isometric-review'
out.mkdir(exist_ok=True)

def fetch(n):
    name = f'towerDefense_{n:03}_0.png'
    data = subprocess.check_output(['curl', '-fsSL', '--max-time', '12', base + name])
    image = Image.open(io.BytesIO(data)).convert('RGBA')
    (out / name).write_bytes(data)
    return name, image, hashlib.sha256(data).hexdigest()

with ThreadPoolExecutor(max_workers=6) as pool:
    items = list(pool.map(fetch, range(1, 9)))
sheet = Image.new('RGB', (900, 750), '#a9b59b')
draw = ImageDraw.Draw(sheet)
for index, (name, image, _) in enumerate(items):
    x, y = (index % 6) * 150, (index // 6) * 150
    image.thumbnail((130, 115), Image.Resampling.LANCZOS)
    sheet.paste(image, (x + (130-image.width)//2, y), image)
    draw.text((x+4, y+118), name.removesuffix('.png'), fill='#182218')
sheet.save(out / 'contact-sheet.png')
(out / 'manifest.json').write_text(json.dumps({
    'mirror_commit': commit, 'official_page': 'https://kenney.nl/assets/tower-defense',
    'note': 'Sample from third-party mirror; matching official archive has not been established.',
    'files': [{'name': name, 'sha256': digest} for name, _, digest in items],
}, indent=2) + '\n')
print(f'{len(items)} sample files; {out}')
