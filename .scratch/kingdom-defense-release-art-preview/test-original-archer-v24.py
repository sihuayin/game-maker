"""Verify only deterministic output and base alignment, not visual quality or rights."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import shutil
import subprocess
import sys
from PIL import Image, ImageChops

script = Path(__file__).resolve().parent / 'create-original-archer-v24.py'
out = script.parent / 'original-archer-v24'
with TemporaryDirectory(prefix='archer-v24-check-') as tmp:
    copy = Path(tmp) / script.name
    shutil.copyfile(script, copy)
    subprocess.run([sys.executable, str(copy)], check=True)
    for direction in ('east', 'west', 'north', 'south'):
        digests = set()
        for index in range(1, 5):
            name = f'archer-tower-{direction}-{index}.png'
            current = (out / name).read_bytes()
            assert current == (copy.parent / 'original-archer-v24' / name).read_bytes(), name
            digests.add(hashlib.sha256(current).hexdigest())
            with Image.open(out / name) as frame:
                assert frame.mode == 'RGBA' and frame.size == (192, 192), name
        assert len(digests) == 4, direction
    with Image.open(out / 'archer-tower-east-1.png') as east, Image.open(out / 'archer-tower-south-1.png') as south:
        assert ImageChops.difference(east.crop((0, 110, 192, 180)), south.crop((0, 105, 192, 175))).getbbox() is None
print('16 frames rebuilt exactly; south base aligned with east after ground offset')
