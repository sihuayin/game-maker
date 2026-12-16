"""Create a separate playable configuration demo without changing the game files."""
import argparse
import copy
import json
import shutil
from pathlib import Path

parser = argparse.ArgumentParser(description='创建可独立运行的塔、怪物和波次配置演示。')
parser.add_argument('destination', type=Path, help='必须不存在的目标目录')
args = parser.parse_args()
source = Path(__file__).resolve().parents[1]
destination = args.destination.resolve()
if destination == source or source in destination.parents:
    parser.error('目标目录不能位于原试玩目录内')
if destination.exists():
    parser.error('目标目录已存在，请指定不存在的路径')
destination.mkdir()
for name in ('assets', 'config', 'maps', 'core'):
    shutil.copytree(source / name, destination / name)
for name in ('playable-slice-prototype.html', 'canvas-hud.js', 'tiled-slice.js', 'config-validator.js',
             'wave-schedule.js', 'map-scale.js', 'home-damage.js', 'collision-geometry.js', 'enemy-animation.js', 'tower-info.js'):
    shutil.copy2(source / name, destination / name)

def edit(name, transform):
    path = destination / 'config' / name
    data = json.loads(path.read_text(encoding='utf-8'))
    transform(data)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

def towers(data):
    if 'pine' in data:
        raise ValueError('演示塔 ID pine 已存在，请更换演示 ID')
    tower = copy.deepcopy(data['seed'])
    tower.update(name='松果炮', cost=25)
    tower['levels'][0].update(targetMode='strongest', slowEffect={'duration': 1.5, 'factor': 0.7})
    tower['levels'][1]['upgradeCost'] = 10
    tower['levels'][1].update(targetMode='strongest', slowEffect={'duration': 2, 'factor': 0.6})
    tower['levels'].append(copy.deepcopy(tower['levels'][1]))
    tower['levels'][2].update(upgradeCost=15, damage=60, base='berry-base-level2')
    data['pine'] = tower

def enemies(data):
    if 'silver' in data:
        raise ValueError('演示怪物 ID silver 已存在，请更换演示 ID')
    data['silver'] = copy.deepcopy(data['fox'])
    data['silver'].update(name='银狐', reward=22, damageReduction=0.2, slowResistance=0.5)

def levels(data):
    data[0]['map'] = 'maps/forest-wide-90.json'
    data[0]['name'] = '扩展配置验证'
    data[0]['waves'][0] = {'reward': 17, 'groups': [
        {'enemy': 'rabbit', 'count': 1, 'interval': 0.5, 'after': 0.5},
        {'enemy': 'silver', 'count': 1, 'interval': 0.5, 'after': 0},
    ]}

def create_wide_map():
    """Pad the forest map and change its grid size without changing its path."""
    old = json.loads((source / 'maps' / 'forest.json').read_text(encoding='utf-8'))
    if (old['width'], old['height'], old['tilewidth'], old['tileheight']) != (16, 10, 60, 60):
        raise ValueError('森林源地图尺寸已变化，演示地图需重新生成')
    width, height, tile = 20, 12, 90
    dx, dy, scale = 2, 1, tile / 60
    old['width'], old['height'] = width, height
    old['tilewidth'] = old['tileheight'] = tile
    for layer in old['layers']:
        if layer['type'] == 'tilelayer':
            fill = 17 if layer['name'] == 'ground' else 0
            data = [fill] * (width * height)
            for y in range(10):
                for x in range(16):
                    data[(y + dy) * width + x + dx] = layer['data'][y * 16 + x]
            layer['width'], layer['height'], layer['data'] = width, height, data
        elif layer['type'] == 'objectgroup':
            for obj in layer['objects']:
                obj['x'] = obj.get('x', 0) * scale + dx * tile
                obj['y'] = obj.get('y', 0) * scale + dy * tile
                for field in ('width', 'height'):
                    if field in obj:
                        obj[field] *= scale
                for point in obj.get('polyline', []):
                    point['x'] *= scale
                    point['y'] *= scale
    road = next(layer for layer in old['layers'] if layer['name'] == 'road')['data']
    path = {(i % width, i // width) for i, gid in enumerate(road) if gid}
    for x, y in path:
        mask = sum(bit for bit, sx, sy in ((1, 0, -1), (2, 1, 0), (4, 0, 1), (8, -1, 0))
                   if (x + sx, y + sy) in path or (bit == 2 and x == width - 1) or (bit == 8 and x == 0))
        road[y * width + x] = mask + 1
    target = destination / 'maps' / 'forest-wide-90.json'
    target.write_text(json.dumps(old, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

create_wide_map()
edit('towers.json', towers)
edit('enemies.json', enemies)
edit('levels.json', levels)
print(f'演示副本已创建：{destination}')
print(f'启动：python3 -m http.server 4180 --bind 127.0.0.1 --directory {destination}')
print('访问：http://127.0.0.1:4180/playable-slice-prototype.html')
