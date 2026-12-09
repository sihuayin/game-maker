"""Create reproducible sprite-based review animations; these are not gameplay recordings."""
from pathlib import Path
from hashlib import sha256
import json
from PIL import Image, ImageDraw, ImageOps
root=Path(__file__).resolve().parents[1]
out=root/'evidence/boss-animation-record-2026-12-03'
out.mkdir(parents=True,exist_ok=True)
config=json.loads((root/'config/game.json').read_text())
roles={'siegeunique':'siege_boss','royalunique':'final_boss'}
manifest={'scope':'PNG frames composited offline; not gameplay or device recording','fps':{},'files':{}}
for role,enemy in roles.items():
 for mode,sequence in {'transition':['walk','attack','walk'],'hitdeath':['hit','death']}.items():
  for facing in ('right','left'):
   frames=[];durations=[]
   for action in sequence:
    fps=config['enemies'][enemy]['walk']['fps'] if action=='walk' else config['actions']['brute'][action]['fps']
    manifest['fps'][action]=fps
    for i in range(1,5):
     path=root/'assets/animation'/f'{role}-{action}-{i}.png'
     manifest['files'][str(path.relative_to(root))]=sha256(path.read_bytes()).hexdigest()
     im=Image.open(path).convert('RGBA')
     if facing=='left':im=ImageOps.mirror(im)
     base=Image.new('RGBA',(192,192),'#667f56');ImageDraw.Draw(base).line((0,173,191,173),fill='#ef524e',width=1)
     base.alpha_composite(im,(0,-3))
     frames.append(base.convert('RGB'));durations.append(200 if action=='death' and i==4 else round(1000/fps))
   dest=out/f'{role}-{mode}-{facing}.gif'
   frames[0].save(dest,save_all=True,append_images=frames[1:],duration=durations,loop=0,disposal=2)
manifest['files']['config/game.json']=sha256((root/'config/game.json').read_bytes()).hexdigest()
manifest['files']['game.js']=sha256((root/'game.js').read_bytes()).hexdigest()
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('已生成 8 份素材帧合成预览及哈希；非实战录像')
