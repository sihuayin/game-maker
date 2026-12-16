"""Isolated compositing study; not production art."""
from pathlib import Path
from PIL import Image, ImageDraw
root = Path(__file__).resolve().parent
out = root / 'archer-person-composite-study'
out.mkdir(exist_ok=True)
base = Image.open(root / 'archer-east-stable/archer-tower-east-1.png').convert('RGBA')
# The old generated archer protrudes above the parapet. Mask only this area;
# the new figure is deliberately placed in front of the existing battlement.
base.paste((0, 0, 0, 0), (0, 0, 192, 31))
rows = []
for direction in ('south', 'north'):
    path = root / f'output/kingdom-independent-archer-person-{direction}/pack/v1/authoring/generated/archer-person-{direction}.attack.png'
    sheet = Image.open(path).convert('RGBA')
    assert sheet.size == (1254, 1254)
    frames = []
    for i in range(4):
        tile = sheet.crop(((i % 2)*627, (i // 2)*627, (i % 2+1)*627, (i // 2+1)*627))
        pixels = tile.load()
        for y in range(627):
            for x in range(627):
                r,g,b,a = pixels[x,y]
                # Magenta backdrop, with a narrow feather for edge pixels.
                strength = max(0, min(255, int((min(r,b)-g-70)*3)))
                pixels[x,y] = (r,g,b,255-strength)
        bbox = tile.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox()
        assert bbox
        # Fixed scale and anchor preserve relative position changes between frames.
        tile = tile.crop((100, 90, 520, 550)).resize((42,46), Image.Resampling.LANCZOS)
        frame = base.copy()
        frame.alpha_composite(tile, (75, 3))
        frame.save(out / f'archer-{direction}-{i+1}.png')
        frames.append(frame)
    frames[0].save(out / f'archer-{direction}.gif', save_all=True, append_images=frames[1:], duration=180, loop=0, disposal=2)
    rows.append(frames)
canvas = Image.new('RGB', (192*4, 192*2+48), '#292d32')
draw = ImageDraw.Draw(canvas)
for row, frames in enumerate(rows):
    draw.text((4, row*216+2), ('SOUTH' if row == 0 else 'NORTH'), fill='white')
    for i, frame in enumerate(frames):
        canvas.paste(frame, (i*192, row*216+24), frame)
canvas.save(out / 'comparison.png')
print('saved', out)
