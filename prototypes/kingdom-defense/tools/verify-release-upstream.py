"""Rebuild selected boss and ground inputs from recorded authoring files in isolation."""
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
if len(sys.argv) != 2:
    raise SystemExit('用法：python3 tools/verify-release-upstream.py <新报告.json>')
groups = ('kingdom-main', 'kingdom-style-test', 'kingdom-road', 'kingdom-motion', 'kingdom-combat-motion', 'kingdom-combat-motion-remaining')
scripts = ('prepare-assets.py', 'prepare-motion.py', 'prepare-combat-motion.py', 'prepare-unit-views.py')
sources = {
    'brute': ('art/generated/kingdom-main/failed-2026-11-22T15-11-45-181Z', 'brute.png'),
    'ground-valley': ('art/generated/kingdom-main/failed-2026-11-22T15-11-45-181Z', 'ground-valley.png'),
    'brute-walk': ('art/generated/kingdom-motion/pack/v1', 'brute-walk.walk.png'),
    'goblin-attack': ('art/generated/kingdom-combat-motion/failed-2026-11-23T06-55-01-748Z', 'goblin-attack.attack.png'),
    **{f'brute-{action}': ('art/generated/kingdom-combat-motion-remaining/pack/v1', f'brute-{action}.{action}.png') for action in ('attack', 'hit', 'death')},
}
files = ['assets/brute.png', 'assets/ground-valley.png', 'assets/portrait-brute.png', 'assets/animation/brute-idle.png', 'assets/animation/goblin-attack-4.png'] + [f'assets/animation/brute-{action}-{i}.png' for action in ('walk', 'attack', 'hit', 'death') for i in range(1, 5)]
def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

source_records = []
for target, (folder, image_name) in sources.items():
    image = root / folder / 'authoring/generated' / image_name
    prompt = image.with_name(image.name.replace('.png', '.prompt.txt'))
    ledger = root / folder / 'ledger.json'
    calls = json.loads(ledger.read_text()).get('calls', [])
    if not any(call.get('target') == target for call in calls):
        raise SystemExit(f'账本中缺少目标：{target}')
    source_records.append({'target': target, 'image': str(image.relative_to(root)), 'imageSha256': digest(image), 'prompt': str(prompt.relative_to(root)), 'promptSha256': digest(prompt), 'ledger': str(ledger.relative_to(root)), 'ledgerSha256': digest(ledger)})

with tempfile.TemporaryDirectory(prefix='kingdom-upstream-') as tmp:
    base = Path(tmp)
    shutil.copytree(root / 'assets', base / 'assets')
    (base / 'tools').mkdir()
    (base / 'art/generated').mkdir(parents=True)
    for group in groups:
        source = root / 'art/generated' / group
        if source.exists():
            shutil.copytree(source, base / 'art/generated' / group)
    for script in scripts:
        shutil.copyfile(root / 'tools' / script, base / 'tools' / script)
        subprocess.run([sys.executable, str(base / 'tools' / script)], check=True, stdout=subprocess.DEVNULL)
    results = []
    for name in files:
        expected, rebuilt = digest(root / name), digest(base / name)
        results.append({'asset': name, 'sha256': expected, 'rebuiltSha256': rebuilt, 'match': expected == rebuilt})
    if not all(item['match'] for item in results):
        raise SystemExit('上游素材重建不一致：' + ', '.join(item['asset'] for item in results if not item['match']))

report = {'format': 'kingdom-release-upstream/v1', 'scope': '直接重建重甲与谷地素材，不验证来源许可或其他素材', 'scripts': [{'path': f'tools/{name}', 'sha256': digest(root / 'tools' / name)} for name in scripts], 'sources': source_records, 'outputs': results, 'license': '待逐项核实'}
with open(sys.argv[1], 'x', encoding='utf-8') as output:
    json.dump(report, output, ensure_ascii=False, indent=2)
    output.write('\n')
print(f'{len(results)} 项上游素材重建一致；{len(sources)} 组原图、提示词与账本有对应记录，许可仍待核实。')
