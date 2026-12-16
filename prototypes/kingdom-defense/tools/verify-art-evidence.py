"""Check saved art evidence against current files; this does not verify rights."""
import argparse
import hashlib
import json
from pathlib import Path


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(root):
    evidence = root / 'evidence'
    mapping = json.loads((evidence / 'release-asset-direct-ledger-map-2026-12-03.json').read_text())
    inventory = json.loads((evidence / mapping['inventory']).read_text())
    inventory_by_path = {item['asset']: item for item in inventory['assets']}
    errors = []
    checked = set()

    def check_file(relative, expected=None):
        path = root / relative
        checked.add(relative)
        if not path.is_file():
            errors.append({'path': relative, 'problem': 'missing'})
        elif expected and digest(path) != expected:
            errors.append({'path': relative, 'problem': 'sha256 mismatch'})

    items = mapping['items']
    paths = [item['asset'] for item in items]
    if len(paths) != len(set(paths)) or set(paths) != set(inventory_by_path):
        errors.append({'path': mapping['inventory'], 'problem': 'asset list mismatch'})
    for item in items:
        asset = item['asset']
        original = inventory_by_path.get(asset, {})
        if original.get('sha256') != item['sha256']:
            errors.append({'path': asset, 'problem': 'mapping and inventory disagree'})
        check_file(asset, item['sha256'])
        script = item.get('processing_script')
        if script:
            check_file(script)
        input_path = item.get('direct_input')
        if input_path:
            expected = item.get('input_sha256') or original.get('derivation', {}).get('inputSha256')
            check_file(input_path, expected)
        for dependency in item.get('direct_asset_dependencies', []):
            check_file(dependency['asset'], dependency['sha256'])
        ref = item.get('recipe_asset_reference_resolved')
        if ref:
            check_file(ref, item.get('recipe_asset_reference_sha256'))
        recipe = item.get('recipe')
        if recipe:
            check_file(recipe)
            recipe_path = root / recipe
            if recipe_path.is_file():
                obj = json.loads(recipe_path.read_text())
                if obj.get('referenceImage') != item.get('recipe_reference'):
                    errors.append({'path': recipe, 'problem': f'reference changed for {asset}'})
        ledger = item.get('ledger')
        if ledger:
            check_file(ledger)
            ledger_path = root / ledger
            if ledger_path.is_file():
                obj = json.loads(ledger_path.read_text())
                if not any(call.get('target') == item.get('ledger_target') for call in obj.get('calls', [])):
                    errors.append({'path': ledger, 'problem': f'target missing for {asset}'})
    unique_errors = list({(e['path'], e['problem']): e for e in errors}.values())
    return {'scope': 'current files and saved evidence; does not establish historical inputs or rights',
            'asset_count': len(items), 'file_paths_checked': len(checked), 'errors': unique_errors}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    result = verify(args.root)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    raise SystemExit(bool(result['errors']))
