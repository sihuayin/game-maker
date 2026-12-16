"""Archive only listed evidence, without overwriting an existing archive."""
from pathlib import Path
import hashlib,importlib.util,os,tempfile,zipfile
root=Path(__file__).resolve().parents[2]
index=root/'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
dest=root/'prototypes/kingdom-defense/evidence/archive/kingdom-archer-study-2026-12-03.zip'
spec=importlib.util.spec_from_file_location('verify_archer',root/'prototypes/kingdom-defense/tools/verify-archer-study-evidence.py')
verify=importlib.util.module_from_spec(spec);spec.loader.exec_module(verify)
if dest.exists():raise SystemExit(f'归档已存在，未覆盖：{dest}')
errors=verify.verify(root,index)
if errors:raise SystemExit('\n'.join(errors))
dest.parent.mkdir(parents=True,exist_ok=True)
fd,tmp=tempfile.mkstemp(prefix='.archer-study-',suffix='.zip',dir=dest.parent);os.close(fd)
tmp=Path(tmp)
try:
 with zipfile.ZipFile(tmp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  z.writestr(verify.INDEX_MEMBER,index.read_bytes())
  for entry in verify.entries_from(index):
   path=entry['path'];data=(root/path).read_bytes()
   if len(data)!=entry['bytes'] or hashlib.sha256(data).hexdigest()!=entry['sha256']:
    raise ValueError(f'归档时文件变化：{path}')
   z.writestr(path,data)
 errors=verify.verify_archive(tmp,index)
 if errors:raise ValueError('\n'.join(errors))
 # Hard-link fails rather than overwriting a concurrently created destination.
 os.link(tmp,dest)
 print(f'归档已保存：{dest}\n大小：{dest.stat().st_size} 字节\nSHA-256：{hashlib.sha256(dest.read_bytes()).hexdigest()}')
finally:
 tmp.unlink(missing_ok=True)
