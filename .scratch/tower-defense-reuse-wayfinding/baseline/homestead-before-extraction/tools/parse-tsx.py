"""Read the supported subset of a Tiled TSX atlas using Python's XML parser."""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def fail(message):
    raise ValueError(message)


def parse(source):
    text = Path(source).read_text(encoding='utf-8-sig')
    if re.search(r'<!\s*(?:DOCTYPE|ENTITY)', text, re.IGNORECASE):
        fail('不支持 XML 文档类型或实体声明')
    try:
        root = ET.fromstring(text)
    except ET.ParseError:
        fail('TSX XML 格式无效')
    if root.tag != 'tileset':
        fail('需要 tileset 根元素')
    images = root.findall('./image')
    if len(images) != 1 or root.findall('./tile/image'):
        fail('仅支持单张图集图片，不支持图片集合')
    if root.findall('./tile/animation'):
        fail('暂不支持瓦片动画')
    offset = root.find('./tileoffset')
    if offset is not None:
        for axis in ('x', 'y'):
            try:
                if float(offset.get(axis, '0')) != 0:
                    fail('暂不支持瓦片偏移')
            except ValueError:
                fail('暂不支持瓦片偏移')
    if 'trans' in images[0].attrib:
        fail('暂不支持透明色键，请使用透明 PNG')

    def integer(name, default=None):
        value = root.get(name)
        if value is None and default is not None:
            return default
        if value is None or not re.fullmatch(r'[0-9]+', value):
            fail(f'属性 {name} 无效')
        return int(value)

    return {'name': root.get('name'), 'tilewidth': integer('tilewidth'), 'tileheight': integer('tileheight'),
            'tilecount': integer('tilecount'), 'columns': integer('columns'), 'margin': integer('margin', 0),
            'spacing': integer('spacing', 0), 'image': images[0].get('source')}


try:
    if len(sys.argv) != 2:
        fail('用法: python3 parse-tsx.py <文件.tsx>')
    print(json.dumps(parse(sys.argv[1]), ensure_ascii=False))
except (OSError, ValueError) as error:
    print(str(error), file=sys.stderr)
    sys.exit(1)
