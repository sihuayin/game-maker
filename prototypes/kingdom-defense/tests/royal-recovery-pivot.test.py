"""The recovery keeps the formal body and can be rebuilt from its saved input."""
from pathlib import Path
import hashlib
import json
import sys
from PIL import Image
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from royal_recovery_pivot import recovery_pivot
before=Image.open(root/'evidence/royal-attack-4-before-pivot-2026-12-05.png').convert('RGBA')
actual=Image.open(root/'assets/animation/royalunique-attack-4.png').convert('RGBA')
assert recovery_pivot(before).tobytes()==actual.tobytes(), 'runtime frame must match reproducible pivot'
assert actual.size==(192,192) and actual.getchannel('A').getbbox()[3]==before.getchannel('A').getbbox()[3], 'baseline must stay unchanged'
for y in range(120,192):
 for x in range(115):
  if before.getpixel((x,y))[3]==255:
   assert before.getpixel((x,y))==actual.getpixel((x,y)), f'leg or cape changed at {x},{y}'
assert before.tobytes()!=actual.tobytes(), 'weapon should actually change'
annotations=json.loads((root/'evidence/boss-contact-manual-estimates-2026-12-03.json').read_text())
mark=annotations['contacts']['royalunique-attack-4']
note=annotations['notes']['royalunique-attack-4']
assert note['sha256']==hashlib.sha256((root/'assets/animation/royalunique-attack-4.png').read_bytes()).hexdigest(), 'contact annotation must match current asset'
assert note['previous_sha256']==hashlib.sha256((root/'evidence/royal-attack-4-before-pivot-2026-12-05.png').read_bytes()).hexdigest(), 'previous frame provenance must match'
x,y=mark['x'],mark['y']
box=(x-10,y-10,x+11,y+10)
assert before.crop(box).tobytes()==actual.crop(box).tobytes(), 'old approximate foot mark must remain locally unchanged'
print('Royal recovery is reproducible and preserves body and baseline.')
