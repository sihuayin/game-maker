#!/usr/bin/env python3
"""Verify repeatability of isolated generated-person archer composites."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[3]
TOOL=Path(__file__).with_name('build-archer-person-study.py')
RECORD=ROOT/'prototypes/kingdom-defense/evidence/archer-generated-person-16-2026-12-03.json'
REVIEWED='0b2abfbe8d72e397cc783782362b6993e506b4aa839d6b5c436a1515a952c142'
EXPECTED={f'archer-tower-{d}-{i}.png' for d in ('east','west','north','south') for i in range(1,5)}
def main():
 try:
  data=json.loads(RECORD.read_text());items=data['outputs']
  if data.get('format')!='kingdom-archer-person-study/v1' or len(items)!=16 or {x['name'] for x in items}!=EXPECTED:raise ValueError('invalid output manifest')
  if hashlib.sha256(TOOL.read_bytes()).hexdigest()!=REVIEWED or data['builder_sha256']!=REVIEWED:raise ValueError('builder changed or not reviewed')
  with tempfile.TemporaryDirectory(prefix='kingdom-person-candidate-check-') as tmp:
   aligned=[]
   for run in ('one','two'):
    out=Path(tmp)/run;subprocess.run([sys.executable,str(TOOL),'--output',str(out)],check=True,timeout=60,stdout=subprocess.DEVNULL)
    for item in items:
     file=out/item['name'];content=file.read_bytes()
     if len(content)!=item['bytes'] or hashlib.sha256(content).hexdigest()!=item['sha256']:raise ValueError(f"output mismatch: {item['name']}")
     if run=='one':
      with Image.open(file) as image:
       if image.mode!='RGBA' or image.size!=(192,192) or any(image.getpixel((x,0))[3] for x in range(192)):raise ValueError(f'invalid image: {file.name}')
       ground=174 if '-south-' in file.name else 179;canvas=Image.new('RGBA',(192,220));canvas.alpha_composite(image,(0,200-ground));aligned.append(canvas.crop((0,90,192,220)).tobytes())
   if any(layer!=aligned[0] for layer in aligned):raise ValueError('tower base does not align')
 except (OSError,ValueError,KeyError,json.JSONDecodeError,subprocess.SubprocessError) as exc:
  print(f'人物样板验证未完成：{exc}');return 1
 print('两次重建 16 帧一致，顶部首行透明且塔身下部对齐；方向和发行授权未通过验证。');return 0
if __name__=='__main__':raise SystemExit(main())
