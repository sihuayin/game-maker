#!/usr/bin/env python3
"""Rebuild a new experimental archer candidate twice without touching sources."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[3]
TOOL=Path(__file__).with_name('build-archer-reextract-study.py')
RECORD=ROOT/'prototypes/kingdom-defense/evidence/archer-reextract-16-2026-12-03.json'
REVIEWED='11de1faa6985c0f2ab272b6d13d0a7c50384bf09dcad9f0da232a1a3034c8388'
EXPECTED={f'archer-tower-{d}-{i}.png' for d in ('east','west','north','south') for i in range(1,5)}
GROUND={'east':179,'west':179,'north':179,'south':174}
def main():
 try:
  data=json.loads(RECORD.read_text());items=data['outputs']
  if data.get('format')!='kingdom-archer-new-pipeline/v1' or len(items)!=16 or {x['name'] for x in items}!=EXPECTED:raise ValueError('invalid candidate manifest')
  if hashlib.sha256(TOOL.read_bytes()).hexdigest()!=REVIEWED or data['builder_sha256']!=REVIEWED:raise ValueError('builder changed or not reviewed')
  with tempfile.TemporaryDirectory(prefix='kingdom-archer-candidate-check-') as t:
   temp=Path(t);ground_layers=[];edge_count=0;edge_max=0
   for run in ('one','two'):
    dest=temp/run;subprocess.run([sys.executable,str(TOOL),'--output',str(dest)],check=True,timeout=60,stdout=subprocess.DEVNULL)
    for entry in items:
     file=dest/entry['name'];buf=file.read_bytes()
     if len(buf)!=entry['bytes'] or hashlib.sha256(buf).hexdigest()!=entry['sha256']:raise ValueError(f"output mismatch: {entry['name']}")
     if run=='one':
      with Image.open(file) as im:
       if im.size!=(192,192) or im.mode!='RGBA':raise ValueError(f'invalid image: {file.name}')
       direction=file.name.split('-')[2]; canvas=Image.new('RGBA',(192,220));canvas.alpha_composite(im,(0,200-GROUND[direction]));ground_layers.append(canvas.crop((0,80,192,220)).tobytes())
       row=[im.getpixel((x,0))[3] for x in range(192)]
       if any(row):edge_count+=1;edge_max=max(edge_max,max(row))
   if not all(x==ground_layers[0] for x in ground_layers):raise ValueError('tower lower section does not align')
   if edge_count:raise ValueError(f'{edge_count} frames touch the top edge')
 except (OSError,ValueError,KeyError,json.JSONDecodeError,subprocess.SubprocessError) as exc:
  print(f'新候选验证未完成：{exc}');return 1
 print('两次重建 16 帧一致，游戏锚点对齐，顶部首行透明；完整轮廓仍需视觉复核。')
 print('结果不证明历史加工或发行授权。');return 0
if __name__=='__main__':raise SystemExit(main())
