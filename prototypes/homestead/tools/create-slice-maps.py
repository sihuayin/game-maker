"""Create the initial editable Tiled JSON maps for the standalone slice."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
W, H, TILE = 16, 10, 60
LEVELS = [
    ('forest', '第一关 · 林间小径', [[0,2],[4,2],[4,5],[10,5],[10,2],[15,2]], [[1,1],[3,3],[5,3],[6,6],[8,4],[9,6],[11,3],[12,1],[13,3]], [[0,0],[2,0],[4,0],[6,0],[8,0],[10,0],[14,0],[15,1],[0,4],[2,4],[6,2],[8,2],[12,5],[14,5],[0,7],[2,8],[4,7],[7,8],[10,8],[12,7],[14,8]], 3),
    ('snow', '第二关 · 冰雪小径', [[0,1],[3,1],[3,4],[7,4],[7,7],[11,7],[11,4],[15,4]], [[1,2],[4,2],[5,5],[6,3],[8,5],[9,8],[10,6],[12,5],[13,3]], [[2,6],[5,7],[9,1],[14,7]], 4),
]

def prop(name, value, kind='string'):
    return {'name': name, 'type': kind, 'value': value}

def expand(route):
    result = [tuple(route[0])]
    for (x, y), (tx, ty) in zip(route, route[1:]):
        assert x == tx or y == ty
        dx, dy = (tx > x) - (tx < x), (ty > y) - (ty < y)
        while (x, y) != (tx, ty):
            x, y = x + dx, y + dy
            result.append((x, y))
    return result

def layer(name, typ, **kwargs):
    return {'id': len(layers) + 1, 'name': name, 'type': typ, 'visible': True, 'opacity': 1, 'x': 0, 'y': 0, 'properties': [prop('semantic', name)], **kwargs}

for slug, title, route, builds, obstacles, waves in LEVELS:
    path = expand(route)
    path_set = set(path)
    assert len(path) == len(path_set)
    masks = []
    for y in range(H):
        for x in range(W):
            mask = 0
            if (x, y) in path_set:
                for bit, (dx, dy) in enumerate(((0,-1),(1,0),(0,1),(-1,0))):
                    if (x + dx, y + dy) in path_set or (bit == 1 and x == W - 1) or (bit == 3 and x == 0): mask |= 1 << bit
            masks.append(mask + 1 if mask else 0)
    layers = []
    layers.append(layer('ground', 'tilelayer', width=W, height=H, data=[1] * (W * H)))
    layers.append(layer('road', 'tilelayer', width=W, height=H, data=masks))
    layers.append(layer('buildable', 'objectgroup', objects=[{'id': i+1, 'name': 'build', 'point': True, 'x': (x+.5)*TILE, 'y': (y+.5)*TILE} for i,(x,y) in enumerate(builds)]))
    layers.append(layer('objects', 'objectgroup', objects=[{'id': 100+i, 'name': 'tree' if (y*3+x)%4 in (0,2) else 'rock', 'point': True, 'x': (x+.5)*TILE, 'y': (y+.5)*TILE, 'properties': [prop('occupied', '0,0;1,0' if slug == 'forest' and (x,y) == (6,2) else '0,0')] + ([prop('clearable', True, 'bool'), prop('hp', 60, 'int'), prop('reward', 25, 'int'), prop('buildCells', '1,0' if (x,y) == (6,2) else '0,0')] if slug == 'forest' and (x,y) in [(2,0),(6,2),(8,2)] else [])} for i,(x,y) in enumerate(obstacles)]))
    layers.append(layer('collision', 'objectgroup', objects=[{'id': 200+i, 'name': 'obstacle', 'x': x*TILE, 'y': y*TILE, 'width': TILE, 'height': TILE} for i,(x,y) in enumerate(obstacles)] + ([{'id': 250, 'name':'obstacle', 'x':7*TILE, 'y':2*TILE, 'width':TILE, 'height':TILE}] if slug == 'forest' else [])))
    layers.append(layer('path', 'objectgroup', objects=[{'id': 300, 'name': 'route', 'x': (route[0][0]+.5)*TILE, 'y': (route[0][1]+.5)*TILE, 'polyline': [{'x': (x-route[0][0])*TILE, 'y': (y-route[0][1])*TILE} for x,y in route]}]))
    layers.append(layer('landmarks', 'objectgroup', objects=[{'id': 301+i, 'name': name, 'point': True, 'x': (x+.5)*TILE, 'y': (y+.5)*TILE} for i, (name, (x,y)) in enumerate((('entrance',route[0]),('home',route[-1])))]))
    data = {'compressionlevel':-1,'height':H,'width':W,'tileheight':TILE,'tilewidth':TILE,'orientation':'orthogonal','renderorder':'right-down','type':'map','version':'1.10','tiledversion':'1.10.2','infinite':False,'nextlayerid':len(layers)+1,'nextobjectid':303,'properties':[prop('title', title),prop('waves',waves,'int'),prop('theme',slug)],'layers':layers,'tilesets':[{'firstgid':1,'name':slug,'tilewidth':60,'tileheight':60,'tilecount':16,'columns':16,'image':f'../assets/{slug}-tiled.png','imagewidth':960,'imageheight':60}]}
    (ROOT / 'maps' / f'{slug}.json').write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')
