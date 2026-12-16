import hashlib,importlib.util,json,tempfile,zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('verify_archer',root/'prototypes/kingdom-defense/tools/verify-archer-study-evidence.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
with tempfile.TemporaryDirectory() as tmp:
 p=Path(tmp); index=p/'index.json'; payload=b'original'
 item={'path':'data/frame.png','bytes':len(payload),'sha256':hashlib.sha256(payload).hexdigest()}
 index.write_text(json.dumps({'format':'kingdom-archer-study-evidence/v1','files':[item]}))
 def make(data,extra=False,embedded=None):
  path=p/'case.zip'
  with zipfile.ZipFile(path,'w') as z:
   z.writestr(m.INDEX_MEMBER,index.read_bytes() if embedded is None else embedded)
   z.writestr('data/frame.png',data)
   if extra:z.writestr('../unwanted',b'x')
  return path
 assert m.verify_archive(make(payload),index)==[]
 assert any('changed' in x for x in m.verify_archive(make(b'changed!'),index))
 assert any('unexpected' in x for x in m.verify_archive(make(payload,True),index))
 assert any('embedded index differs' in x for x in m.verify_archive(make(payload,embedded=b'bad'),index))
print('archive unchanged, modified, unexpected member and altered index checks passed')
