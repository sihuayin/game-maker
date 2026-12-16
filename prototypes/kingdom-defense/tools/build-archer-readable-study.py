#!/usr/bin/env python3
"""Explore larger, readable four-direction archer attack poses.

The resulting hybrid is not a final animation, a historic reconstruction or
proof of publication rights. Output is isolated and must not already exist.
"""
import argparse,hashlib,importlib.util,io,subprocess,sys,tempfile,zipfile
from pathlib import Path
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[3];TOOLS=Path(__file__).parent
ARCHIVE=ROOT/'prototypes/kingdom-defense/evidence/archive/kingdom-archer-study-2026-12-03.zip'
INDEX=ROOT/'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
PERSON=TOOLS/'build-archer-person-study.py';TOWER=TOOLS/'build-archer-reextract-study.py';EXTRACTOR=TOOLS/'extract-archer-study.py'
PINS={PERSON:'0b2abfbe8d72e397cc783782362b6993e506b4aa839d6b5c436a1515a952c142',TOWER:'11de1faa6985c0f2ab272b6d13d0a7c50384bf09dcad9f0da232a1a3034c8388',EXTRACTOR:'d0fb2a864552bd4a7935ac2c2a296356f4945ad57d9e9582de34cf2229f2c7fc'}
PREFIX='.scratch/kingdom-defense-original-art-generation/'
def load(name,path):
 spec=importlib.util.spec_from_file_location(name,path);assert spec and spec.loader
 mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod

def render(base,head,direction,frame):
 S=3;im=base.resize((576,576),Image.Resampling.LANCZOS);draw=ImageDraw.Draw(im)
 def poly(points,fill,outline='#302922'):
  points=[(round(x*S),round(y*S)) for x,y in points];draw.polygon(points,fill=fill);draw.line(points+[points[0]],fill=outline,width=S,joint='curve')
 def line(points,fill,width):draw.line([(round(x*S),round(y*S)) for x,y in points],fill=fill,width=width*S,joint='curve')
 poly([(86,45),(88,31),(93,27),(102,27),(107,31),(110,45),(104,51),(90,51)],'#4c692f')
 poly([(89,46),(94,46),(95,53),(89,53)],'#66462a');poly([(100,46),(105,46),(107,53),(101,53)],'#66462a')
 im.alpha_composite(head.resize((25*S,19*S),Image.Resampling.LANCZOS),(85*S,9*S));draw=ImageDraw.Draw(im)
 # Runtime displays frame 2 as soon as a projectile is fired, then 3/4.
 # Give the release and recovery visibly different arm and string positions.
 pull=(7,1,4,6)[frame]
 if direction in ('east','west'):
  sign=1 if direction=='east' else -1;bx=98+sign*20
  rear=(95-sign*pull,35);hand=(bx,34)
  line([(93,36),rear],'#26341e',6);line([(93,36),rear],'#d7ad78',3)
  line([(101,36),hand],'#26341e',6);line([(101,36),hand],'#d7ad78',3)
  line([(bx,22),(bx+sign*6,34),(bx,46)],'#3b271a',3)
  line([(bx,22),rear,(bx,46)],'#f5dca4',2)
 elif direction=='south':
  rear=(96,34-pull);line([(89,34),rear],'#26341e',6);line([(89,34),rear],'#d7ad78',3)
  line([(105,34),(110,39)],'#26341e',6);line([(105,34),(110,39)],'#d7ad78',3)
  line([(80,38),(96,43),(112,38)],'#3b271a',3);line([(80,38),rear,(112,38)],'#f5dca4',2)
 else:
  rear=(96,32+pull);line([(89,32),rear],'#26341e',6);line([(89,32),rear],'#d7ad78',3)
  line([(105,32),(110,27)],'#26341e',6);line([(105,32),(110,27)],'#d7ad78',3)
  line([(80,28),(96,23),(112,28)],'#3b271a',3);line([(80,28),rear,(112,28)],'#f5dca4',2)
 image=im.resize((192,192),Image.Resampling.LANCZOS)
 # Preserve the exact tower base beneath the animation area.
 image.paste(base.crop((0,65,192,192)),(0,65))
 if direction=='south':
  if image.getchannel('A').crop((0,0,192,5)).getbbox():raise ValueError('south shift would clip top')
  shifted=Image.new('RGBA',(192,192));shifted.alpha_composite(image,(0,-5));image=shifted
 return image

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
 if args.output.exists():parser.error('output already exists; choose a new directory')
 try:
  for path,digest in PINS.items():
   if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise ValueError(f'unreviewed tool: {path.name}')
  verify=load('archer_verify',TOOLS/'verify-archer-study-evidence.py');errors=verify.verify_archive(ARCHIVE,INDEX)
  if errors:raise ValueError('; '.join(errors))
  extractor=load('archer_extract',EXTRACTOR)
  with tempfile.TemporaryDirectory(prefix='kingdom-direction-study-') as tmp:
   tmp=Path(tmp);people=tmp/'people';tower=tmp/'tower'
   subprocess.run([sys.executable,str(PERSON),'--output',str(people)],check=True,timeout=60,stdout=subprocess.DEVNULL)
   subprocess.run([sys.executable,str(TOWER),'--include-base','--output',str(tower)],check=True,timeout=60,stdout=subprocess.DEVNULL)
   base=Image.open(tower/'tower-base.png').convert('RGBA');heads={}
   with zipfile.ZipFile(ARCHIVE) as z:
    for direction in ('south','north'):
     name=PREFIX+f'output/kingdom-independent-archer-person-{direction}/pack/v1/authoring/generated/archer-person-{direction}.attack.png'
     with Image.open(io.BytesIO(z.read(name))) as sheet:
      cell=extractor.remove_magenta(sheet.crop((0,0,627,627)))
      heads[direction]=cell.crop((155,125,385,300) if direction=='south' else (185,135,385,300))
   prepared={}
   for direction in ('east','west','north','south'):
    for i in range(1,5):
     name=f'archer-tower-{direction}-{i}.png'
     head=heads['north' if direction=='north' else 'south']
     if direction=='west':head=head.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
     image=render(base,head,direction,i-1);buf=io.BytesIO();image.save(buf,format='PNG');prepared[name]=buf.getvalue()
   args.output.mkdir(parents=True,exist_ok=False)
   for name,data in prepared.items():(args.output/name).write_bytes(data)
 except (OSError,ValueError,KeyError,zipfile.BadZipFile,subprocess.SubprocessError) as exc:
  print(f'方向样板构建失败：{exc}');return 1
 print(f'已制作 16 张隔离方向候选：{args.output}；方向、画风和权利仍需验证。');return 0
if __name__=='__main__':raise SystemExit(main())
