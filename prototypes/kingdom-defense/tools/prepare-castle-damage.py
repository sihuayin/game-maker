"""Extract four aligned castle health states and three shared impact frames."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
import numpy as np

root = Path(__file__).resolve().parents[1]
source = root / 'art/generated/kingdom-castle-damage-v2/pack/v1/authoring/generated/castle-damage.damage.png'
sheet = Image.open(source).convert('RGB')
frames = []
for row in range(2):
    for column in range(2):
        box = (round(column*sheet.width/2), round(row*sheet.height/2), round((column+1)*sheet.width/2), round((row+1)*sheet.height/2))
        rgb = np.asarray(sheet.crop(box)).astype(float).copy()
        distance = np.max(np.abs(rgb-[255,0,255]),axis=2)
        alpha = np.clip((distance-45)/85,0,1)
        edge = (alpha>0)&(alpha<1)
        rgb[edge] = np.clip((rgb[edge]-(1-alpha[edge,None])*[255,0,255])/alpha[edge,None],0,255)
        frames.append(Image.fromarray(np.dstack((rgb,alpha*255)).astype('uint8'),'RGBA'))
boxes = [frame.getchannel('A').getbbox() for frame in frames]
if any(box is None for box in boxes):
    raise ValueError('城堡损坏图存在空白格')
common = (min(box[0] for box in boxes), min(box[1] for box in boxes), max(box[2] for box in boxes), max(box[3] for box in boxes))


def emphasize_light_damage(base):
    cutout = Image.new('L', base.size, 255)
    ImageDraw.Draw(cutout).polygon([(0, 77), (66, 77), (66, 96), (58, 104), (64, 113), (40, 123), (0, 123)], fill=0)
    base.putalpha(ImageChops.multiply(base.getchannel('A'), cutout))
    marks = Image.new('RGBA', base.size)
    draw = ImageDraw.Draw(marks)
    crack = [(103, 146), (116, 169), (108, 184), (125, 207), (117, 225), (134, 247)]
    draw.line([(x + 4, y + 2) for x, y in crack], fill=(192, 152, 110, 190), width=12, joint='curve')
    draw.line(crack, fill=(48, 36, 28, 242), width=9, joint='curve')
    draw.line([(108, 184), (95, 191), (91, 209)], fill=(51, 39, 29, 218), width=6, joint='curve')
    draw.line([(125, 207), (138, 210), (144, 223)], fill=(51, 39, 29, 218), width=5, joint='curve')
    draw.polygon([(82, 109), (104, 93), (121, 93), (132, 101), (124, 113), (101, 123)], fill=(55, 43, 31, 178))
    draw.polygon([(99, 106), (110, 101), (120, 106), (114, 112), (102, 114)], fill=(140, 112, 81, 210))
    draw.line([(30, 124), (42, 123), (63, 115)], fill=(65, 49, 36, 220), width=5)
    marks.putalpha(ImageChops.multiply(marks.getchannel('A'), base.getchannel('A')))
    return Image.alpha_composite(base, marks)


def paint_impact(size, index):
    particles = Image.new('RGBA', size)
    draw = ImageDraw.Draw(particles)
    # In the displayed 88×98 castle this is the west edge of the contact circle.
    x, y = round(size[0] * (44 - 12) / 88), round(size[1] * (98 - 28) / 98)
    if index == 1:
        draw.polygon([(x-34, y-5), (x-15, y-17), (x+16, y-15), (x+37, y), (x+11, y+15), (x-17, y+13)],
                     fill=(235, 132, 61, 91))
        draw.polygon([(x, y-28), (x+6, y-7), (x+24, y), (x+6, y+6), (x, y+22),
                      (x-6, y+6), (x-24, y), (x-6, y-7)], fill=(255, 218, 127, 240))
        draw.polygon([(x, y-15), (x+3, y-4), (x+12, y), (x, y+7), (x-11, y)], fill=(255, 247, 199, 255))
    else:
        spread = 23 if index == 2 else 31
        opacity = 225 if index == 2 else 123
        draw.polygon([(x-spread-9, y-10), (x-spread+2, y-19), (x-spread+9, y-12), (x-spread+5, y-1)],
                     fill=(242, 193, 119, opacity))
        draw.polygon([(x+spread-8, y-17), (x+spread+3, y-23), (x+spread+11, y-15), (x+spread+1, y-8)],
                     fill=(255, 223, 150, opacity))
        draw.polygon([(x-10, y+17), (x+2, y+11), (x+13, y+20), (x+4, y+27)], fill=(220, 169, 106, opacity))
    return particles


size = (384, 356)
# Paint on the original grid, then keep the runtime files at phone display density.
runtime_size = (288, 267)
for stage, frame in enumerate(frames):
    base = frame.crop(common).resize(size, Image.Resampling.LANCZOS)
    if stage == 1:
        base = emphasize_light_damage(base)
    base.resize(runtime_size, Image.Resampling.LANCZOS).save(root / f'assets/castle-damage-{stage}.png', optimize=True)
for index in range(1, 4):
    impact = paint_impact(size, index).resize(runtime_size, Image.Resampling.LANCZOS)
    impact.save(root / f'assets/animation/castle-impact-{index}.png', optimize=True)
print('四个城堡损坏状态及三张共享受击帧')
