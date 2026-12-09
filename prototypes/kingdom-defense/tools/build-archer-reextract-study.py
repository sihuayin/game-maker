#!/usr/bin/env python3
"""Build a NEW scratch-only 16-frame candidate from the evidence archive.

This combines a new key/extraction with four previously reviewed transforms.
It does not reconstruct historic inputs or establish publication rights.
"""
import argparse,hashlib,importlib.util,io,subprocess,sys,tempfile,zipfile
from PIL import Image
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
ARCHIVE=ROOT/'prototypes/kingdom-defense/evidence/archive/kingdom-archer-study-2026-12-03.zip'
INDEX=ROOT/'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
EXTRACTOR=Path(__file__).with_name('extract-archer-study.py')
EXTRACTOR_SHA='d0fb2a864552bd4a7935ac2c2a296356f4945ad57d9e9582de34cf2229f2c7fc'
PREFIX='.scratch/kingdom-defense-original-art-generation/'
INPUTS=('output/kingdom-original-archer-exploration/pack/v1/authoring/generated/original-archer-study.png',
        'output/kingdom-original-archer-east-study/pack/v1/authoring/generated/original-archer-east.attack.png')
SCRIPTS={
 'stabilize-east.py':'ac354e31c5896ec2d24266545ce2a5bc3155c0d30ca2761cc6f4cf5a2050570b',
 'derive-west.py':'610565b27a6f0ce4dfe3128e372861f51b2ec4936b10dbee3f747dc6db3e53e6',
 'layered-archer-study-v2.py':'c6fb5a0b85196f6194513eba6d4cf898e43b9b6438a09697fea002ead935eda3',
 'calibrate-layered-study-v2.py':'a86a15b1b4e97d78146586f364febe9c32c867272d18186924bc829d0d001f86'}
spec=importlib.util.spec_from_file_location('archer_evidence_verify',Path(__file__).with_name('verify-archer-study-evidence.py'))
assert spec and spec.loader
verify=importlib.util.module_from_spec(spec);spec.loader.exec_module(verify)

def clear_faint_top(image):
    if image.size!=(192,192):raise ValueError('unexpected frame size')
    row=[image.getpixel((x,0))[3] for x in range(192)]
    if max(row)>3:raise ValueError('visible pixels touch top edge')
    for x,alpha in enumerate(row):
        if alpha:image.putpixel((x,0),(0,0,0,0))
    return any(row)

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,required=True);p.add_argument('--include-base',action='store_true',help='also export the experimental empty tower base');args=p.parse_args()
 if args.output.exists():p.error('output already exists; choose a new directory')
 try:
  if hashlib.sha256(EXTRACTOR.read_bytes()).hexdigest()!=EXTRACTOR_SHA:raise ValueError('extractor changed or not reviewed')
  errors=verify.verify_archive(ARCHIVE,INDEX)
  if errors:raise ValueError('; '.join(errors))
  # Prepare in a temporary directory. Destination is created only after all
  # reviewed stages succeed; no historical inputs or outputs are overwritten.
  with tempfile.TemporaryDirectory(prefix='kingdom-archer-new-build-') as tmp:
   work=Path(tmp);source=work/'source';extracted=work/'extracted';pipeline=work/'pipeline';pipeline.mkdir()
   with zipfile.ZipFile(ARCHIVE) as z:
    for name in INPUTS:
     dst=source/name;dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(z.read(PREFIX+name))
    for name,sha in SCRIPTS.items():
     data=z.read(PREFIX+name)
     if hashlib.sha256(data).hexdigest()!=sha:raise ValueError(f'unreviewed script: {name}')
     (pipeline/name).write_bytes(data)
   subprocess.run([sys.executable,str(EXTRACTOR),'--source-root',str(source),'--output',str(extracted)],check=True,timeout=30,stdout=subprocess.DEVNULL)
   east=pipeline/'archer-east-frames';east.mkdir()
   for i in range(1,5):(east/f'archer-tower-east-{i}.png').write_bytes((extracted/f'archer-east-{i}.png').read_bytes())
   for name in SCRIPTS:subprocess.run([sys.executable,str(pipeline/name)],cwd=pipeline,check=True,timeout=30,stdout=subprocess.DEVNULL)
   frames=pipeline/'archer-layered-calibrated-v2';files=sorted(frames.glob('archer-tower-*.png'))
   if len(files)!=16:raise ValueError('expected 16 calibrated frames')
   prepared={}
   for file in files:
    image=Image.open(file).convert('RGBA')
    # Only trim near-invisible top-edge antialiasing; reject visible pixels.
    if clear_faint_top(image):
     buffer=io.BytesIO();image.save(buffer,format='PNG');prepared[file.name]=buffer.getvalue()
    else:prepared[file.name]=file.read_bytes()
   if args.include_base:prepared['tower-base.png']=(pipeline/'archer-layered-study-v2/tower-base.png').read_bytes()
   args.output.mkdir(parents=True,exist_ok=False)
   for name,data in prepared.items():(args.output/name).write_bytes(data)
 except (OSError,ValueError,KeyError,zipfile.BadZipFile,subprocess.SubprocessError) as exc:
  print(f'候选构建未完成：{exc}');return 1
 print(f'已生成 16 张新候选：{args.output}；不证明历史输入或发行授权。');return 0
if __name__=='__main__':raise SystemExit(main())
