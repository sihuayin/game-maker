"""Produce review-only frames from generated siege-warlord images; do not install into game assets."""
from pathlib import Path
import numpy as np
from PIL import Image
root = Path(__file__).resolve().parents[1]
out = root / 'evidence/siege-warlord-preview'
out.mkdir(parents=True, exist_ok=True)
inputs = {
    'idle': root / 'art/generated/kingdom-siege-concept-v3/pack/v1/authoring/generated/siege-warlord-concept.png',
    'walk': root / 'art/generated/kingdom-siege-walk-candidate-v1/pack/v1/authoring/generated/siege-warlord-walk.walk.png',
    **{action: root / f'art/generated/kingdom-siege-actions-candidate-v1/pack/v1/authoring/generated/siege-warlord-{action}.{action}.png' for action in ('attack', 'hit', 'death')},
}
for action, source in inputs.items():
    image = Image.open(source).convert('RGBA')
    if action != 'idle' and (image.width % 2 or image.height % 2):
        raise ValueError(f'{source}: sprite sheet cannot be divided evenly')
    count = 1 if action == 'idle' else 4
    frames = []
    for i in range(count):
        frame = image if count == 1 else image.crop(((i % 2) * image.width // 2, (i // 2) * image.height // 2, (i % 2 + 1) * image.width // 2, (i // 2 + 1) * image.height // 2))
        a = np.asarray(frame).copy()
        r, g, b = (a[:, :, j].astype(int) for j in range(3))
        a[(r > 165) & (b > 140) & (g < 110) & (r-g > 85) & (b-g > 75), 3] = 0
        frame = Image.fromarray(a).resize((256, 256), Image.Resampling.LANCZOS)
        frame.save(out / f'{action}-{i + 1}.png', optimize=True)
        # Neutral review background makes cutout artefacts visible.
        backdrop = Image.new('RGBA', frame.size, '#44583b')
        backdrop.alpha_composite(frame)
        frames.append(backdrop.convert('RGB'))
    if count > 1:
        frames[0].save(out / f'{action}.gif', save_all=True, append_images=frames[1:], duration=250, loop=0)
print(f'Preview frames written to {out}')
