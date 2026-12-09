"""Extract generated 2x2 combat sheets, retaining each sheet's frame canvas."""
from pathlib import Path
from PIL import Image
import numpy as np

root = Path(__file__).resolve().parents[1]
generated = root / 'art/generated'
out = root / 'assets/animation'
out.mkdir(parents=True, exist_ok=True)

for character in ('soldier', 'goblin', 'raider', 'brute'):
    actions = ('walk', 'attack', 'hit', 'death') if character == 'soldier' else ('attack', 'hit', 'death')
    for action in actions:
        name = f'{character}-{action}'
        filename = f'{name}.{action}.png'
        sources = [generated / 'kingdom-combat-motion/pack/v1/authoring/generated' / filename,
                   generated / 'kingdom-combat-motion-remaining/pack/v1/authoring/generated' / filename]
        sources.extend(sorted(generated.glob(f'kingdom-combat-motion*/failed-*/authoring/generated/{filename}'), reverse=True))
        path = next((candidate for candidate in sources if candidate.exists()), None)
        if path is None:
            raise FileNotFoundError(f'{name}: no generated sheet')
        image = Image.open(path).convert('RGB')
        w, h = image.size
        if w % 2 or h % 2:
            raise ValueError(f'{path}: sheet must have even dimensions')
        for index in range(4):
            x, y = index % 2 * (w // 2), index // 2 * (h // 2)
            # These two attack sheets place the third pose's weapon just across
            # the center line. Preserve its tip without pulling in the next pose.
            padding = w // 20 if name in ('goblin-attack', 'brute-attack') else 0
            extra = padding if index == 2 else 0
            crop = image.crop((x, y, x + w // 2 + extra, y + h // 2))
            if padding:
                canvas = Image.new('RGB', (w // 2 + 2 * padding, h // 2 + 2 * padding), (255, 0, 255))
                canvas.paste(crop, (padding, padding))
                crop = canvas
            rgb = np.asarray(crop).astype(float).copy()
            distance = np.max(np.abs(rgb - [255, 0, 255]), axis=2)
            alpha = np.clip((distance - 45) / 85, 0, 1)
            edge = (alpha > 0) & (alpha < 1)
            rgb[edge] = np.clip((rgb[edge] - (1-alpha[edge, None]) * [255, 0, 255]) / alpha[edge, None], 0, 255)
            frame = Image.fromarray(np.dstack((rgb, alpha*255)).astype('uint8'), 'RGBA').resize((192, 192), Image.Resampling.LANCZOS)
            if name in ('brute-attack', 'goblin-attack') and index == 3:
                # A weapon fragment from the adjacent pose crosses into this
                # cell; the actual fourth pose starts farther to the right.
                pixels = np.array(frame)
                pixels[:, :31, 3] = 0
                frame = Image.fromarray(pixels, 'RGBA')
            if not frame.getchannel('A').getbbox():
                raise ValueError(f'{name} frame {index+1} empty')
            frame.save(out / f'{name}-{index+1}.png')
        print(f'{name}: 4 frames')
