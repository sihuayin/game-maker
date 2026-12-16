import hashlib,json,subprocess,sys,tempfile,zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[2]
tool=root/'prototypes/kingdom-defense/tools/rebuild-archer-study-evidence.py'
with tempfile.TemporaryDirectory() as tmp:
 d=Path(tmp);marker=d/'must-not-exist';script=f"from pathlib import Path\nPath({str(marker)!r}).write_text('executed')\n".encode()
 name='.scratch/kingdom-defense-original-art-generation/stabilize-east.py'
 idx=d/'index.json';idx.write_text(json.dumps({'format':'kingdom-archer-study-evidence/v1','files':[{'path':name,'bytes':len(script),'sha256':hashlib.sha256(script).hexdigest()}]}))
 archive=d/'fixture.zip'
 with zipfile.ZipFile(archive,'w') as z:
  z.writestr('archer-study-evidence-2026-12-03.json',idx.read_bytes());z.writestr(name,script)
 run=subprocess.run([sys.executable,str(tool),'--archive',str(archive),'--index',str(idx)],capture_output=True,text=True)
 assert run.returncode==2 and 'unreviewed script' in run.stdout,run.stdout+run.stderr
 assert not marker.exists(),'unreviewed script was executed'
print('modified archive and index cannot authorize an unreviewed script')
