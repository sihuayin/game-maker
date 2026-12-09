"""Rebuild declared candidate derivations in isolation; this does not verify licenses."""
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
if len(sys.argv) != 2:
    raise SystemExit('用法：python3 tools/verify-release-derivations.py <素材清单.json>')
report = json.loads(Path(sys.argv[1]).read_text())
if report.get('format') != 'kingdom-release-asset-inventory/v1':
    raise SystemExit('不支持的清单格式')
items = [item for item in report['assets'] if item.get('derivation')]
if not items:
    raise SystemExit('清单没有可验证的派生记录')

def inside(base, relative):
    path = (base / relative).resolve()
    if not path.is_relative_to(base.resolve()):
        raise ValueError(f'路径超出目录：{relative}')
    return path

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

with tempfile.TemporaryDirectory(prefix='kingdom-provenance-') as tmp:
    base = Path(tmp)
    for item in items:
        for key, hash_key in [('script', 'scriptSha256'), ('input', 'inputSha256')]:
            relative = item['derivation'][key]
            src = inside(root, relative)
            if digest(src) != item['derivation'][hash_key]:
                raise SystemExit(f'清单记录与当前文件不一致：{relative}')
            dest = inside(base, relative)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dest)
    for name in sorted({item['derivation']['script'] for item in items}):
        subprocess.run([sys.executable, str(inside(base, name))], check=True)
    for item in items:
        if digest(inside(base, item['asset'])) != item['sha256']:
            raise SystemExit(f'派生输出与清单不一致：{item["asset"]}')
print(f'{len(items)} 项派生素材重建哈希一致；原始来源和授权仍需核实。')
