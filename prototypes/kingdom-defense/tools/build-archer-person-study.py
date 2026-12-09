#!/usr/bin/env python3
"""Compose isolated generated-person studies onto a rebuilt empty tower.

These are visual experiments, not historical reconstructions or licensed
release assets. The generator views and attack directions need review.
"""
import argparse,hashlib,importlib.util,io,subprocess,sys,tempfile,zipfile
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[3]
ARCHIVE=ROOT/'prototypes/kingdom-defense/evidence/archive/kingdom-archer-study-2026-12-03.zip'
INDEX=ROOT/'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
TOOLS=Path(__file__).parent
EXTRACTOR=TOOLS/'extract-archer-study.py';BUILDER=TOOLS/'build-archer-reextract-study.py'
EXTRACTOR_SHA='d0fb2a864552bd4a7935ac2c2a296356f4945ad57d9e9582de34cf2229f2c7fc'
BUILDER_SHA='11de1faa6985c0f2ab272b6d13d0a7c50384bf09dcad9f0da232a1a3034c8388'
PREFIX='.scratch/kingdom-defense-original-art-generation/'
RAW={d: f'output/kingdom-independent-archer-person-{d}/pack/v1/authoring/generated/archer-person-{d}.attack.png' for d in ('south','north')}
def load_module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);assert spec and spec.loader
 module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module

def sprites(sheet,extractor):
 if sheet.size!=(1254,1254):raise ValueError('unexpected person sheet dimensions')
 w=h=627
 cells=[extractor.remove_magenta(sheet.crop(((i%2)*w,(i//2)*h,(i%2+1)*w,(i//2+1)*h))) for i in range(4)]
 bbox=extractor.union_bbox(cells);bw,bh=bbox[2]-bbox[0],bbox[3]-bbox[1]
 scale=min(50/bw,48/bh);size=(max(1,round(bw*scale)),max(1,round(bh*scale)))
 return [cell.crop(bbox).resize(size,Image.Resampling.LANCZOS) for cell in cells]

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
 if args.output.exists():parser.error('output already exists; choose a new directory')
 try:
  for p,expected in ((EXTRACTOR,EXTRACTOR_SHA),(BUILDER,BUILDER_SHA)):
   if hashlib.sha256(p.read_bytes()).hexdigest()!=expected:raise ValueError(f'unreviewed tool: {p.name}')
  verify=load_module('archer_evidence_verify',TOOLS/'verify-archer-study-evidence.py');errors=verify.verify_archive(ARCHIVE,INDEX)
  if errors:raise ValueError('; '.join(errors))
  extractor=load_module('archer_extractor',EXTRACTOR)
  with tempfile.TemporaryDirectory(prefix='kingdom-person-study-') as tmp:
   d=Path(tmp);built=d/'tower';subprocess.run([sys.executable,str(BUILDER),'--include-base','--output',str(built)],check=True,timeout=60,stdout=subprocess.DEVNULL)
   base=Image.open(built/'tower-base.png').convert('RGBA');people={}
   with zipfile.ZipFile(ARCHIVE) as z:
    for direction,name in RAW.items():
     with Image.open(io.BytesIO(z.read(PREFIX+name))) as sheet:people[direction]=sprites(sheet,extractor)
   prepared={}
   for direction in ('east','west','south','north'):
    images=people['north' if direction=='north' else 'south']
    for i,person in enumerate(images,1):
     if direction=='west':person=person.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
     frame=base.copy();frame.alpha_composite(person,((192-person.width)//2,54-person.height))
     if direction=='south':
      if frame.getchannel('A').crop((0,0,192,5)).getbbox():raise ValueError('south shift would clip visible sprite')
      shifted=Image.new('RGBA',(192,192));shifted.alpha_composite(frame,(0,-5));frame=shifted
     buffer=io.BytesIO();frame.save(buffer,format='PNG');prepared[f'archer-tower-{direction}-{i}.png']=buffer.getvalue()
   args.output.mkdir(parents=True,exist_ok=False)
   for name,data in prepared.items():(args.output/name).write_bytes(data)
 except (OSError,ValueError,KeyError,zipfile.BadZipFile,subprocess.SubprocessError) as exc:
  print(f'人物合成未完成：{exc}');return 1
 print(f'已制作 16 张隔离候选：{args.output}；方向、连贯性及发行权利尚未确认。');return 0
if __name__=='__main__':raise SystemExit(main())
