"""Verify new extraction twice from archived raw images; no writes to sources."""
from pathlib import Path
import hashlib,importlib.util,subprocess,sys,tempfile,zipfile
from PIL import Image
root=Path(__file__).resolve().parents[2]
tool=root/'prototypes/kingdom-defense/tools/extract-archer-study.py'
archive=root/'prototypes/kingdom-defense/evidence/archive/kingdom-archer-study-2026-12-03.zip'
index=root/'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
spec=importlib.util.spec_from_file_location('verify_archer',root/'prototypes/kingdom-defense/tools/verify-archer-study-evidence.py');v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
assert v.verify_archive(archive,index)==[]
paths=['output/kingdom-original-archer-exploration/pack/v1/authoring/generated/original-archer-study.png','output/kingdom-original-archer-east-study/pack/v1/authoring/generated/original-archer-east.attack.png']
prefix='.scratch/kingdom-defense-original-art-generation/'
expected=root/'.scratch/kingdom-defense-original-art-generation/archer-reextract-study-v3'
names=['archer-static-new.png']+[f'archer-east-{i}.png' for i in range(1,5)]
with tempfile.TemporaryDirectory() as tmp:
 d=Path(tmp);source=d/'source';one=d/'one';two=d/'two'
 with zipfile.ZipFile(archive) as z:
  for p in paths:
   dest=source/p;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(z.read(prefix+p))
 for out in (one,two):subprocess.run([sys.executable,str(tool),'--source-root',str(source),'--output',str(out)],check=True,stdout=subprocess.DEVNULL)
 for name in names:
  data=(one/name).read_bytes();assert data==(two/name).read_bytes()==(expected/name).read_bytes(),name
  with Image.open(one/name) as im:
   assert im.mode=='RGBA' and im.size==(192,192) and im.getchannel('A').getbbox() and im.getpixel((0,0))[3]==0
 before={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in one.iterdir()}
 repeat=subprocess.run([sys.executable,str(tool),'--source-root',str(source),'--output',str(one)],capture_output=True)
 assert repeat.returncode!=0 and before=={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in one.iterdir()}
print('archived raw inputs: two independent runs match 5 new PNGs; repeat refuses overwrite')
