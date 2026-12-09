from pathlib import Path
import hashlib,subprocess,sys,tempfile
from PIL import Image
root=Path(__file__).resolve().parents[2];tool=root/'prototypes/kingdom-defense/tools/build-archer-person-study.py';expected=root/'.scratch/kingdom-defense-original-art-generation/archer-generated-person-16'
with tempfile.TemporaryDirectory(prefix='archer-person-check-') as tmp:
 d=Path(tmp); dirs=[d/'one',d/'two']
 for out in dirs:subprocess.run([sys.executable,str(tool),'--output',str(out)],check=True,timeout=60,stdout=subprocess.DEVNULL)
 names={f'archer-tower-{direction}-{i}.png' for direction in ('east','west','north','south') for i in range(1,5)}
 assert {p.name for p in dirs[0].iterdir()}==names
 lower=[]
 for name in sorted(names):
  a=(dirs[0]/name).read_bytes();assert a==(dirs[1]/name).read_bytes()==(expected/name).read_bytes(),name
  with Image.open(dirs[0]/name) as im:
   assert im.size==(192,192) and im.mode=='RGBA' and max(im.getpixel((x,0))[3] for x in range(192))==0
   ground=174 if '-south-' in name else 179;canvas=Image.new('RGBA',(192,220));canvas.alpha_composite(im,(0,200-ground));lower.append(canvas.crop((0,90,192,220)).tobytes())
 assert all(x==lower[0] for x in lower)
 before={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in dirs[0].iterdir()}
 run=subprocess.run([sys.executable,str(tool),'--output',str(dirs[0])],capture_output=True)
 assert run.returncode!=0 and before=={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in dirs[0].iterdir()}
print('two independent builds: 16 identical RGBA frames, transparent top and aligned tower; existing output protected')
