"""Decode all PNGs in a generated inventory and verify their actual contents."""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
if len(sys.argv) != 3:
    raise SystemExit('用法：python3 tools/check-release-assets.py <素材清单.json> <新报告.json>')
inventory = json.loads(Path(sys.argv[1]).read_text())
if inventory.get('format') != 'kingdom-release-asset-inventory/v1':
    raise SystemExit('不支持的清单格式')
results = []
for item in inventory['assets']:
    path = (root / item['asset']).resolve()
    if not path.is_relative_to((root / 'assets').resolve()):
        raise SystemExit(f'素材路径越界：{item["asset"]}')
    data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if digest != item['sha256']:
        raise SystemExit(f'素材与清单不一致：{item["asset"]}')
    with Image.open(path) as img:
        img.load()
        if img.format != 'PNG' or not img.width or not img.height:
            raise SystemExit(f'PNG 格式或尺寸无效：{item["asset"]}')
        rgba = img.convert('RGBA')
        bounds = rgba.getchannel('A').getbbox()
        if bounds is None:
            raise SystemExit(f'素材完全透明：{item["asset"]}')
        results.append({'asset': item['asset'], 'size': list(img.size), 'mode': img.mode, 'alphaBounds': list(bounds), 'sha256': digest})
report = {'format': 'kingdom-png-decode-check/v1', 'inventorySha256': hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest(), 'scope': 'Pillow 解码、尺寸、非全透明和哈希；不证明画面、许可或微信设备兼容', 'assets': results}
with open(sys.argv[2], 'x', encoding='utf-8') as output:
    json.dump(report, output, ensure_ascii=False, indent=2)
    output.write('\n')
print(f'{len(results)} 个 PNG 解码、哈希和非全透明检查通过。')
