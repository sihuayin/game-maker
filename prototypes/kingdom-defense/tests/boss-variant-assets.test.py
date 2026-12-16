"""Verify candidate boss frame completeness, transparency and ground anchoring."""
from pathlib import Path
from PIL import Image, ImageChops

assets = Path(__file__).resolve().parents[1] / 'assets'
frames = ['idle'] + [f'{action}-{index}' for action in ('walk', 'attack', 'hit', 'death') for index in range(1, 5)]
for frame in frames:
    original = Image.open(assets / 'animation' / f'brute-{frame}.png').convert('RGBA')
    original_alpha = original.getchannel('A')
    original_bounds = original_alpha.getbbox()
    assert original.size == (192, 192) and original_bounds, f'原始动作帧无效: {frame}'
    variants = []
    for role in ('siegevisual', 'royalvisual'):
        file = assets / 'animation' / f'{role}-{frame}.png'
        with Image.open(file) as image:
            assert image.mode == 'RGBA' and image.size == original.size, f'帧格式错误: {file}'
            candidate = image.copy()
        alpha = candidate.getchannel('A')
        assert alpha.getbbox() and alpha.getbbox()[3] == original_bounds[3], f'脚底边界偏移: {file}'
        assert ImageChops.subtract(original_alpha, alpha).getbbox() is None, f'候选帧丢失原有轮廓: {file}'
        variants.append(candidate)
    assert ImageChops.difference(variants[0].convert('RGB'), variants[1].convert('RGB')).getbbox(), f'首领候选帧相同: {frame}'
for role in ('siegevisual', 'royalvisual'):
    with Image.open(assets / f'portrait-{role}.png') as image:
        assert image.mode == 'RGBA' and image.size == (72, 64) and image.getchannel('A').getbbox(), f'敌情头像无效: {role}'
for role in ('goblin', 'brute', 'siegevisual', 'royalvisual'):
    with Image.open(assets / 'animation' / f'{role}-attack-4.png') as image:
        assert image.getchannel('A').crop((0, 0, 28, 192)).getbbox() is None, f'攻击末帧残留相邻动作碎片: {role}'
print('34 张首领候选帧及两张敌情头像通过尺寸、透明度与脚底检查')
