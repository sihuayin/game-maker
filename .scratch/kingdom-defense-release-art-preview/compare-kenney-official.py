#!/usr/bin/env python3
"""Compare isolated mirror samples with the official archive, without extracting it."""
import hashlib
import io
import json
from pathlib import Path
from zipfile import ZipFile
from PIL import Image

root = Path(__file__).parent
archive = root / 'kenney-official-tower-defense/kenney_tower-defense.zip'
mirror = root / 'kenney-isometric-review'

def describe(data):
    with Image.open(io.BytesIO(data)) as image:
        rgba = image.convert('RGBA')
        return hashlib.sha256(data).hexdigest(), rgba.size, hashlib.sha256(rgba.tobytes()).hexdigest()

with ZipFile(archive) as z:
    official = [(name, *describe(z.read(name))) for name in z.namelist()
                if name.startswith('PNG/') and name.endswith('.png')]
    assert z.testzip() is None
results = []
for path in sorted(mirror.glob('towerDefense_*.png')):
    digest, size, pixels = describe(path.read_bytes())
    results.append({'file': path.name, 'sha256': digest,
                    'exact': [name for name, h, _, _ in official if h == digest],
                    'pixel_matches': [name for name, _, s, p in official if s == size and p == pixels]})
report = {'archive_sha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
          'official_png_count': len(official), 'mirror_results': results,
          'scope': 'Exact bytes or same dimensions and decoded RGBA pixels only; transformations are not compared.'}
(root / 'kenney-official-tower-defense/comparison.json').write_text(json.dumps(report, indent=2) + '\n')
print(f'{len(official)} official PNGs; {len(results)} mirror samples compared')
