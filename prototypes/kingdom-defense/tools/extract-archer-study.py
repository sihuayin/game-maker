#!/usr/bin/env python3
"""Extract a new scratch-only archer candidate from saved generated images.

This is a new documented transform, not proof of the unrecorded original
processing or of rights to use the generated inputs. Output must not exist.
"""
import argparse
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parents[3]
DEFAULT_SOURCE=ROOT/'.scratch/kingdom-defense-original-art-generation'

def remove_magenta(image):
    image=image.convert('RGBA')
    w,h=image.size; data=bytearray(image.tobytes())
    # This removes even enclosed key-colored holes. It can also remove real
    # magenta foreground art, so outputs require a visual review.
    for pos in range(w*h):
        off=pos*4;r,g,b=data[off],data[off+1],data[off+2]
        if r>110 and b>110 and min(r,b)>1.35*g+30:data[off+3]=0
    return Image.frombytes('RGBA',(w,h),bytes(data))

def union_bbox(images):
    boxes=[im.getchannel('A').getbbox() for im in images]
    if any(b is None for b in boxes):raise ValueError('empty keyed frame')
    return (min(b[0] for b in boxes),min(b[1] for b in boxes),max(b[2] for b in boxes),max(b[3] for b in boxes))

def normalize(images):
    bbox=union_bbox(images);bw,bh=bbox[2]-bbox[0],bbox[3]-bbox[1]
    scale=min(160/bw,176/bh);width=max(1,round(bw*scale));height=max(1,round(bh*scale))
    result=[]
    for im in images:
        sprite=im.crop(bbox).resize((width,height),Image.Resampling.LANCZOS)
        frame=Image.new('RGBA',(192,192));frame.alpha_composite(sprite,((192-width)//2,184-height));result.append(frame)
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-root',type=Path,default=DEFAULT_SOURCE)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    if args.output.exists():parser.error('output already exists; choose a new directory')
    source=args.source_root
    static=source/'output/kingdom-original-archer-exploration/pack/v1/authoring/generated/original-archer-study.png'
    east=source/'output/kingdom-original-archer-east-study/pack/v1/authoring/generated/original-archer-east.attack.png'
    with Image.open(static) as im:
        static_image=remove_magenta(im)
    with Image.open(east) as im:
        if im.width%2 or im.height%2:raise ValueError('east image cannot be split into four equal cells')
        w,h=im.width//2,im.height//2
        east_images=[remove_magenta(im.crop(((i%2)*w,(i//2)*h,(i%2+1)*w,(i//2+1)*h))) for i in range(4)]
    args.output.mkdir(parents=True,exist_ok=False)
    normalize([static_image])[0].save(args.output/'archer-static-new.png')
    for i,im in enumerate(normalize(east_images),1):im.save(args.output/f'archer-east-{i}.png')
    print(f'已提取 5 张新候选：{args.output}；并非历史加工记录或发行授权。')

if __name__=='__main__':main()
