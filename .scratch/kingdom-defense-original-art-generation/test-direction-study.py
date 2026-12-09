from pathlib import Path
from PIL import Image
import hashlib,subprocess,sys,tempfile
root=Path(__file__).resolve().parents[2];tool=root/'prototypes/kingdom-defense/tools/build-archer-direction-study.py';reference=root/'.scratch/kingdom-defense-original-art-generation/archer-direction-study-v3';earlier=root/'.scratch/kingdom-defense-original-art-generation/archer-generated-person-16'
with tempfile.TemporaryDirectory(prefix='archer-direction-check-') as tmp:
 dirs=[Path(tmp)/'one',Path(tmp)/'two']
 for d in dirs:subprocess.run([sys.executable,str(tool),'--output',str(d)],check=True,timeout=60,stdout=subprocess.DEVNULL)
 layers=[]
 for direction in ('east','west','north','south'):
  values=[]
  for i in range(1,5):
   name=f'archer-tower-{direction}-{i}.png';raw=(dirs[0]/name).read_bytes();assert raw==(dirs[1]/name).read_bytes()==(reference/name).read_bytes();values.append(hashlib.sha256(raw).digest())
   if direction in ('east','west'):assert raw==(earlier/name).read_bytes()
   with Image.open(dirs[0]/name) as im:
    assert im.mode=='RGBA' and im.size==(192,192) and max(im.getpixel((x,0))[3] for x in range(192))==0
    ground=174 if direction=='south' else 179;canvas=Image.new('RGBA',(192,220));canvas.alpha_composite(im,(0,200-ground));layers.append(canvas.crop((0,90,192,220)).tobytes())
  assert len(set(values))==4,direction
 assert all(x==layers[0] for x in layers)
 assert subprocess.run([sys.executable,str(tool),'--output',str(dirs[0])],capture_output=True).returncode!=0
print('two builds match, 16 unique-direction frames, transparent top and aligned lower tower; east/west unchanged; overwrite rejected')
