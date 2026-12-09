#!/usr/bin/env python3
"""Rebuild four archived archer-study stages in a temporary directory.

Execution is restricted to the four locally reviewed scripts identified by
pinned SHA-256 hashes. This verifies reproducibility of recorded downstream
outputs, not original generation inputs, authorship, or publication rights.
"""
import argparse
import hashlib
import importlib.util
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[3]
INDEX = ROOT / 'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
ARCHIVE = ROOT / 'prototypes/kingdom-defense/evidence/archive/kingdom-archer-study-2026-12-03.zip'
SUBDIR = Path('.scratch/kingdom-defense-original-art-generation')
SCRIPTS = {
    'stabilize-east.py': 'ac354e31c5896ec2d24266545ce2a5bc3155c0d30ca2761cc6f4cf5a2050570b',
    'derive-west.py': '610565b27a6f0ce4dfe3128e372861f51b2ec4936b10dbee3f747dc6db3e53e6',
    'layered-archer-study-v2.py': 'c6fb5a0b85196f6194513eba6d4cf898e43b9b6438a09697fea002ead935eda3',
    'calibrate-layered-study-v2.py': 'a86a15b1b4e97d78146586f364febe9c32c867272d18186924bc829d0d001f86',
}
OUTPUTS = {'archer-east-stable': 4, 'archer-west-derived': 4,
           'archer-layered-study-v2': 16, 'archer-layered-calibrated-v2': 16}

spec = importlib.util.spec_from_file_location('archer_evidence_verify', Path(__file__).with_name('verify-archer-study-evidence.py'))
assert spec and spec.loader
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)

def main() -> int:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, default=ARCHIVE)
    parser.add_argument('--index', type=Path, default=INDEX)
    args=parser.parse_args()
    try:
        errors=verify.verify_archive(args.archive,args.index)
        if errors:
            raise ValueError('; '.join(errors))
        entries=verify.entries_from(args.index)
        with tempfile.TemporaryDirectory(prefix='kingdom-archer-rebuild-') as folder:
            temp=Path(folder)
            with zipfile.ZipFile(args.archive) as z:
                for entry in entries:
                    name=entry['path']
                    if not verify.valid_name(name):
                        raise ValueError(f'invalid archive path: {name}')
                    dst=temp/name
                    dst.parent.mkdir(parents=True,exist_ok=True)
                    dst.write_bytes(z.read(name))
            work=temp/SUBDIR
            for script,digest in SCRIPTS.items():
                data=(work/script).read_bytes()
                if hashlib.sha256(data).hexdigest()!=digest:
                    raise ValueError(f'unreviewed script: {script}')
                subprocess.run([sys.executable,str(work/script)],cwd=work,check=True,timeout=30,stdout=subprocess.DEVNULL)
            selected=[]
            for entry in entries:
                p=Path(entry['path'])
                if p.parent.name in OUTPUTS and p.name.startswith('archer-tower-') and p.suffix=='.png':
                    selected.append(entry)
            if len(selected)!=sum(OUTPUTS.values()):
                raise ValueError(f'expected 40 output frames; found {len(selected)}')
            for folder,count in OUTPUTS.items():
                if sum(Path(e['path']).parent.name==folder for e in selected)!=count:
                    raise ValueError(f'unexpected frame count: {folder}')
            mismatches=[]
            for entry in selected:
                path=temp/entry['path']
                data=path.read_bytes()
                if len(data)!=entry['bytes'] or hashlib.sha256(data).hexdigest()!=entry['sha256']:
                    mismatches.append(entry['path'])
            if mismatches:
                print('\n'.join(f'重建不一致：{p}' for p in mismatches))
                return 1
    except (OSError,ValueError,KeyError,zipfile.BadZipFile,subprocess.SubprocessError) as exc:
        print(f'重建未完成：{exc}')
        return 2
    print('隔离重建 40 张候选帧与快照完全一致；不证明上游生成输入或发行授权。')
    return 0

if __name__=='__main__':
    raise SystemExit(main())
