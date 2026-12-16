"""Snapshot already-existing local exploration evidence; no provenance inference."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[2]
scratch=Path('.scratch/kingdom-defense-original-art-generation')
base=root/scratch
files={}
def add(p,role):
 p=p.resolve(); rel=p.relative_to(root.resolve()).as_posix(); data=p.read_bytes()
 if rel in files:
  files[rel]['roles'].append(role)
 else:
  files[rel]={'path':rel,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'roles':[role]}
for p in sorted(base.glob('*-recipe.json')): add(p,'local_recipe')
add(base/'style.json','text_style_configuration')
for ledger in sorted((base/'output').glob('*/pack/v1/ledger.json')):
 pack=ledger.parent
 add(ledger,'pack_ledger')
 for name in ('manifest.json','authoring/stylespec.json'):
  p=pack/name
  if p.exists():add(p,'pack_manifest' if name=='manifest.json' else 'generated_style_snapshot')
 for p in sorted((pack/'authoring/generated').glob('*')):
  if p.is_file() and p.suffix in ('.png','.txt'):add(p,'raw_generated_output' if p.suffix=='.png' else 'generated_prompt')
for name in ('archer-static-candidate.png','stabilize-east.py','derive-west.py','layered-archer-study-v2.py','calibrate-layered-study-v2.py'):
 add(base/name,'intermediate_or_transform')
for folder in ('archer-east-frames','archer-east-stable','archer-west-derived','archer-layered-study-v2','archer-layered-calibrated-v2'):
 for p in sorted((base/folder).glob('archer-tower-*.png')):add(p,'exploratory_frame')
index={
 'format':'kingdom-archer-study-evidence/v1',
 'snapshot_date':'2026-12-03',
 'scope':'Local scratch archer experiments only; not the shipping build',
 'limitations':[
  'Snapshot records current bytes; it does not establish what was actually transmitted in historic requests.',
  'A protocol label and model name do not identify the commercial service operator or establish applicable license terms.',
  'The generation outputs and experimental derived assets remain unverified for distribution.',
  'Static candidate cutout and initial east-frame extraction are not reproduced by a retained script in this snapshot.',
  'The text style configuration has not been established as independently authored or licensed.',
  'Failed WebP response from the first north-person attempt was not retained and is not present in this snapshot.',
  'Scratch evidence is local and may be deleted; archive it explicitly before relying on long-term access.'
 ],
 'files':[files[k] for k in sorted(files)]
}
out=root/'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
out.write_text(json.dumps(index,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'{len(files)} files recorded in {out}')
