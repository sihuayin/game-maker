#!/usr/bin/env python3
"""Recreate the NEW archer extraction twice from archived raw images.

A match does not establish the historic processing, generation inputs,
service identity or rights to distribute the generated source images.
"""
import hashlib,importlib.util,json,subprocess,sys,tempfile,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
ARCHIVE=ROOT/'prototypes/kingdom-defense/evidence/archive/kingdom-archer-study-2026-12-03.zip'
INDEX=ROOT/'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
RECORD=ROOT/'prototypes/kingdom-defense/evidence/archer-reextract-2026-12-03.json'
TOOL=Path(__file__).with_name('extract-archer-study.py')
REVIEWED_TOOL='d0fb2a864552bd4a7935ac2c2a296356f4945ad57d9e9582de34cf2229f2c7fc'
PREFIX='.scratch/kingdom-defense-original-art-generation/'
INPUTS=('output/kingdom-original-archer-exploration/pack/v1/authoring/generated/original-archer-study.png',
        'output/kingdom-original-archer-east-study/pack/v1/authoring/generated/original-archer-east.attack.png')
OUTPUTS={'archer-static-new.png',*[f'archer-east-{i}.png' for i in range(1,5)]}
spec=importlib.util.spec_from_file_location('archer_evidence_verify',Path(__file__).with_name('verify-archer-study-evidence.py'))
assert spec and spec.loader
verify=importlib.util.module_from_spec(spec);spec.loader.exec_module(verify)
def main():
 try:
  record=json.loads(RECORD.read_text(encoding='utf-8'))
  if record.get('format')!='kingdom-archer-reextract/v1':raise ValueError('unexpected record format')
  actual=hashlib.sha256(TOOL.read_bytes()).hexdigest()
  if actual!=REVIEWED_TOOL or record['tool']['sha256']!=REVIEWED_TOOL:raise ValueError('extractor changed or not reviewed')
  errors=verify.verify_archive(ARCHIVE,INDEX)
  if errors:raise ValueError('; '.join(errors))
  outputs=record['outputs']
  if len(outputs)!=5 or {e['name'] for e in outputs}!=OUTPUTS:raise ValueError('unexpected output list')
  inputs=record['inputs'];baseline={e['path']:e for e in verify.entries_from(INDEX)}
  if {e['path'] for e in inputs}!={PREFIX+p for p in INPUTS} or len(inputs)!=2:raise ValueError('unexpected input list')
  if any(e['sha256']!=baseline[e['path']]['sha256'] for e in inputs):raise ValueError('input records disagree')
  with tempfile.TemporaryDirectory(prefix='kingdom-archer-reextract-') as tmp:
   d=Path(tmp);source=d/'source'
   with zipfile.ZipFile(ARCHIVE) as z:
    for path in INPUTS:
     dst=source/path;dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(z.read(PREFIX+path))
   for name in ('one','two'):
    out=d/name
    subprocess.run([sys.executable,str(TOOL),'--source-root',str(source),'--output',str(out)],check=True,timeout=30,stdout=subprocess.DEVNULL)
    for e in outputs:
     data=(out/e['name']).read_bytes()
     if len(data)!=e['bytes'] or hashlib.sha256(data).hexdigest()!=e['sha256']:raise ValueError(f"output mismatch: {e['name']}")
 except (OSError,ValueError,KeyError,json.JSONDecodeError,zipfile.BadZipFile,subprocess.SubprocessError) as exc:
  print(f'新提取验证未完成：{exc}');return 1
 print('从归档原图独立重跑两次，5 张新候选与记录一致；不证明历史加工或发行授权。');return 0
if __name__=='__main__':raise SystemExit(main())
