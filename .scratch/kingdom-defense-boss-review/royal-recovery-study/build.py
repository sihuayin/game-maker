"""Compare original and reverse-windup recovery; sprite-only, not gameplay."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

root = Path(__file__).resolve().parents[3]
assets = root / 'prototypes/kingdom-defense/assets/animation'
out = Path(__file__).resolve().parent
for facing in ('right', 'left'):
    frames = []
    for source, candidate in zip([1, 2, 3, 4, 'idle'], [1, 2, 3, 2, 'idle']):
        sheet = Image.new('RGB', (512, 290), '#668059')
        draw = ImageDraw.Draw(sheet)
        for side, index, label in [(0, source, 'original'), (1, candidate, 'candidate')]:
            path = assets / (f'royalunique-attack-{index}.png' if index != 'idle' else 'royalunique-idle.png')
            sprite = Image.open(path).convert('RGBA')
            if facing == 'left': sprite = ImageOps.mirror(sprite)
            sprite = sprite.resize((192, 192), Image.Resampling.NEAREST)
            draw.line((side * 256 + 32, 226, side * 256 + 224, 226), fill='#bb6f63')
            sheet.paste(sprite, (side * 256 + 32, 50), sprite)
            draw.text((side * 256 + 10, 10), f'{label}: {index}', fill='white')
        frames.append(sheet)
    frames[0].save(out / f'compare-{facing}.gif', save_all=True, append_images=frames[1:], duration=[167]*4+[333], loop=0, disposal=2)
    for i, frame in enumerate(frames): frame.save(out / f'{facing}-{i}.png')
print('Built two sprite-only comparisons; not a game capture')
