#!/usr/bin/env python3
"""Verify current files or a local archive against an evidence snapshot.

This checks only recorded file bytes. It does not prove historic inputs,
identify a service provider, or grant permission to distribute an output.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path, PurePosixPath
import zipfile

DEFAULT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_INDEX = DEFAULT_ROOT / 'prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json'
INDEX_MEMBER = 'archer-study-evidence-2026-12-03.json'

def entries_from(index: Path) -> list[dict]:
    data = json.loads(index.read_text(encoding='utf-8'))
    if data.get('format') != 'kingdom-archer-study-evidence/v1':
        raise ValueError('unsupported evidence format')
    if not isinstance(data.get('files'), list) or not data['files']:
        raise ValueError('evidence file list is empty or invalid')
    return data['files']

def valid_name(name: str) -> bool:
    path = PurePosixPath(name)
    return bool(name) and not path.is_absolute() and '..' not in path.parts and '\\' not in name

def verify(root: Path, index: Path) -> list[str]:
    root = root.resolve()
    errors, seen = [], set()
    for entry in entries_from(index):
        name = entry['path']
        path = (root / name).resolve()
        if not valid_name(name) or not path.is_relative_to(root) or name in seen:
            errors.append(f'invalid or duplicate path: {name}')
            continue
        seen.add(name)
        if not path.is_file():
            errors.append(f'missing: {name}')
            continue
        content = path.read_bytes()
        if len(content) != entry['bytes'] or hashlib.sha256(content).hexdigest() != entry['sha256']:
            errors.append(f'changed: {name}')
    return errors

def verify_archive(archive: Path, index: Path) -> list[str]:
    entries = entries_from(index)
    errors, names = [], set()
    with zipfile.ZipFile(archive) as zf:
        counts = Counter(zf.namelist())
        if any(count != 1 for count in counts.values()):
            errors.append('archive contains duplicate member names')
        if INDEX_MEMBER not in counts:
            errors.append('archive index missing')
        elif zf.read(INDEX_MEMBER) != index.read_bytes():
            errors.append('embedded index differs from external snapshot')
        for entry in entries:
            name = entry['path']
            if not valid_name(name) or name in names or name == INDEX_MEMBER:
                errors.append(f'invalid or duplicate index path: {name}')
                continue
            names.add(name)
            if name not in counts:
                errors.append(f'missing: {name}')
                continue
            info = zf.getinfo(name)
            if info.file_size != entry['bytes']:
                errors.append(f'changed size: {name}')
                continue
            digest = hashlib.sha256()
            with zf.open(info) as f:
                for chunk in iter(lambda: f.read(1024 * 1024), b''):
                    digest.update(chunk)
            if digest.hexdigest() != entry['sha256']:
                errors.append(f'changed: {name}')
        for name in sorted(set(counts) - names - {INDEX_MEMBER}):
            errors.append(f'unexpected archive member: {name}')
    return errors

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=DEFAULT_ROOT)
    parser.add_argument('--index', type=Path, default=DEFAULT_INDEX)
    parser.add_argument('--archive', type=Path, help='verify ZIP without extracting')
    args = parser.parse_args()
    try:
        errors = verify_archive(args.archive, args.index) if args.archive else verify(args.root, args.index)
    except (ValueError, KeyError, OSError, json.JSONDecodeError, zipfile.BadZipFile) as exc:
        print(f'无法读取证据清单或归档：{exc}')
        return 2
    if errors:
        for error in errors:
            print(error)
        print(f'{len(errors)} 个问题；未验证历史输入或发行许可。')
        return 1
    print('文件与快照哈希一致；不证明历史输入、服务商或发行许可。')
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
