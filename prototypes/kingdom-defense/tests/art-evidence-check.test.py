"""Check that evidence validation detects changed assets and ledger targets."""
import hashlib
import importlib.util
import json
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('art_evidence', root / 'tools/verify-art-evidence.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

with tempfile.TemporaryDirectory() as directory:
    fixture = Path(directory)
    for name in ('assets', 'art', 'tools', 'evidence'):
        (fixture / name).mkdir()
    (fixture / 'assets/example.png').write_bytes(b'original')
    (fixture / 'art/input.png').write_bytes(b'input')
    (fixture / 'tools/process.py').write_text('# process\n')
    (fixture / 'art/recipe.json').write_text(json.dumps({'referenceImage': 'ref.png'}))
    (fixture / 'art/ledger.json').write_text(json.dumps({'calls': [{'target': 'example'}]}))
    asset_hash = hashlib.sha256(b'original').hexdigest()
    item = {'asset': 'assets/example.png', 'sha256': asset_hash,
            'direct_input': 'art/input.png', 'input_sha256': hashlib.sha256(b'input').hexdigest(),
            'processing_script': 'tools/process.py', 'ledger': 'art/ledger.json',
            'ledger_target': 'example', 'recipe': 'art/recipe.json', 'recipe_reference': 'ref.png'}
    (fixture / 'evidence/inventory.json').write_text(json.dumps({'assets': [item]}))
    (fixture / 'evidence/release-asset-direct-ledger-map-2026-12-03.json').write_text(
        json.dumps({'inventory': 'inventory.json', 'items': [item]}))
    assert not module.verify(fixture)['errors']
    (fixture / 'assets/example.png').write_bytes(b'changed')
    assert any(error['problem'] == 'sha256 mismatch' for error in module.verify(fixture)['errors'])
    (fixture / 'assets/example.png').write_bytes(b'original')
    (fixture / 'art/ledger.json').write_text(json.dumps({'calls': []}))
    assert any('target missing' in error['problem'] for error in module.verify(fixture)['errors'])
print('素材证据检查：正常、素材变更和账本目标缺失均通过')
