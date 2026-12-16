"""Prepare the highland backdrop, retouched unit poses, and frame-based hits."""

from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter


ASSETS = Path(__file__).resolve().parents[1] / 'assets'
RANDOM = Random(1075)
RESAMPLE = Image.Resampling.LANCZOS


def make_backdrop():
    left, top = -100, -165
    size = (1200, 840)
    ground = Image.new('RGBA', size)
    draw = ImageDraw.Draw(ground)

    def polygon(points, color):
        draw.polygon([(x-left, y-top) for x, y in points], fill=color)

    glow = Image.new('L', size)
    ImageDraw.Draw(glow).ellipse((230-left, 90-top, 620-left, 390-top), fill=68)
    light = Image.new('RGBA', size, '#b5ad5d')
    light.putalpha(glow.filter(ImageFilter.GaussianBlur(54)))
    ground.alpha_composite(light)
    shelves = [
        [(-55, 0), (24, 7), (97, -2), (151, 4), (209, 26), (251, 36), (284, 26), (323, 0), (381, -12), (443, 2), (487, -10), (548, -26), (625, -34), (708, -31)],
        [(488, 63), (523, 78), (560, 81), (600, 106), (636, 99), (678, 106), (731, 91), (784, 74), (847, 66), (922, 50), (983, 39), (1062, 20)],
        [(73, 195), (117, 184), (152, 191), (185, 204), (211, 230), (205, 247), (168, 240), (139, 234), (95, 231), (57, 216)],
        [(-55, 520), (37, 500), (99, 517), (155, 530), (219, 518), (290, 489), (342, 472), (388, 482), (436, 500), (482, 514), (537, 534)],
        [(598, 531), (650, 515), (692, 486), (748, 461), (800, 472), (842, 453), (899, 435), (938, 444), (1002, 417), (1062, 430)]
    ]
    faces = [('#56634d','#414d42','#64705a'),('#68705b','#4e574b','#748068'),('#606b55','#424f44','#76816a')]
    for n, rim in enumerate(shelves):
        direction = -1 if n>=3 else 1
        depth = 24 if n==2 else 34
        floor = [(x+4, y+direction*(depth+RANDOM.randint(-6,6))) for x,y in rim]
        plateau = [(x+6, y-direction*RANDOM.randint(23,49)) for x,y in reversed(rim)]
        polygon(rim+plateau, (66,82,57,223))
        polygon(floor+[(x+4,y+direction*15) for x,y in reversed(floor)],(47,58,42,112))
        polygon(rim+floor[::-1], '#394238')
        for i in range(len(rim)-1):
            a,b,c,d=rim[i],rim[i+1],floor[i+1],floor[i]
            theme=faces[(i+n)%len(faces)]
            xa,ya=a
            xb,yb=b
            inner=(round((xa+xb)*.5),round((ya+yb)*.5+direction*depth*.53))
            polygon([a,b,inner,d],theme[0])
            polygon([b,c,d,inner],theme[1])
            draw.line([(xa-left,ya-top),(xb-left,yb-top)], fill=theme[2],width=4)
            for fraction in (.31,.64):
                x=round(xa+(xb-xa)*fraction); y=round(ya+(yb-ya)*fraction)
                length=RANDOM.randint(9,22)
                draw.line([(x-left,y-top+direction*6),(x-left-2,y-top+direction*length)],fill='#444e45',width=2)
                draw.line([(x-left+4,y-top+direction*(length-2)),(x-left+12,y-top+direction*(length+2))],fill='#6b7764',width=2)

    # Carry the surrounding grass texture up onto the benches. Add a lower
    # contrast version to the exposed stone to break up broad, flat faces.
    rgba=np.array(ground)
    rgb=rgba[:,:,:3]
    tile=Image.open(ASSETS/'ground-highlands.png').convert('L')
    texture=np.tile(np.array(tile).astype(float),(4,5))[:size[1],:size[0]]
    plateau=(rgb==[66,82,57]).all(axis=2)&(rgba[:,:,3]==223)
    face=rgba[:,:,3]==255
    for mask,contrast in ((plateau,.47),(face,.19)):
        delta=((texture[mask]-118)*contrast).reshape(-1,1)
        rgb[mask]=(rgb[mask]+delta).clip(0,255).astype('uint8')
    ground=Image.fromarray(rgba)

    # Reuse the forest and stone art for the ledges' silhouettes and contact shadows.
    tree=Image.open(ASSETS/'tree.png').convert('RGBA')
    rock=Image.open(ASSETS/'rock-cluster.png').convert('RGBA')
    tree=ImageEnhance.Color(tree).enhance(.68)
    tree=ImageEnhance.Brightness(tree).enhance(.66)
    for group,direction in [(shelves[0],-1),(shelves[1],-1),(shelves[2],-1),(shelves[3],1),(shelves[4],1)]:
        for i,(x,y) in enumerate(group):
            if i%3==2:
                continue
            w=RANDOM.randint(32,55)
            height=round(w*1.08)
            ground.alpha_composite(tree.resize((w,height),RESAMPLE),(x-left-w//2,y-top+direction*18-height))
            if i%2==0:
                w=RANDOM.randint(17,29)
                ground.alpha_composite(rock.resize((w,round(w*.67)),RESAMPLE),(x-left+8,y-top-direction*4))
    ground.save(ASSETS/'highland-pass.png',optimize=True)


def make_unit_atlas():
    tile=128
    atlas=Image.new('RGBA',(tile*8,tile*7))
    poses=['idle']+[f'{action}-{frame}' for action in ('walk','attack','hit','death') for frame in range(1,5)]
    for unit,role in enumerate(('soldier','raider','brute')):
        for pose,name in enumerate(poses):
            source=Image.open(ASSETS/'animation'/f'{role}-{name}.png').convert('RGBA')
            rgba=np.array(source).astype(float)
            rgb=rgba[:,:,:3]
            r,g,b=np.moveaxis(rgb.copy(),-1,0)
            peak=rgb.max(axis=2)
            neutral=(peak-rgb.min(axis=2)<35)&(peak>58)
            if role=='soldier':
                blue=(b-r>5)&(g-r>5)
                rgb[blue]=rgb[blue]*[.65,1.14,1.22]+[1,5,19]
                rgb[neutral]=rgb[neutral]*[.94,1.06,1.14]+[1,4,9]
            elif role=='raider':
                steel=neutral&(peak>103)
                rgb[steel]=rgb[steel]*[1.13,1.13,1.18]+[7,10,13]
                leather=(r-g>17)&(g-b>7)&(r>62)
                rgb[leather]=rgb[leather]*[1.08,.91,.86]+[9,0,0]
            else:
                rgb[neutral]=rgb[neutral]*[.97,1.01,1.16]+[1,4,12]
            rgba[rgba[:,:,3]==0,:3]=0
            index=unit*len(poses)+pose
            recolored=Image.fromarray(rgba.clip(0,255).astype('uint8')).resize((tile,tile),RESAMPLE)
            atlas.alpha_composite(recolored,(index%8*tile,index//8*tile))
    atlas.save(ASSETS/'highland-unit-poses.png',optimize=True)


def make_hit_atlas():
    tile=96
    atlas=Image.new('RGBA',(tile*4,tile*2))
    for frame in range(4):
        flash=Image.new('RGBA',(tile,tile))
        d=ImageDraw.Draw(flash)
        if frame<2:
            rays=[(48,16),(52,43),(68,29),(61,49),(88,55),(63,62),(69,78),(50,70),(36,82),(36,66),(12,68),(29,55),(23,39),(41,47)]
            if frame==1:
                rays=[(round(48+(x-48)*.72),round(59+(y-59)*.72)) for x,y in rays]
            d.polygon(rays,fill='#f69344',outline='#75402b',width=3)
            d.polygon([(48,37),(53,51),(65,56),(56,62),(58,72),(47,68),(38,72),(39,61),(29,56),(42,52)],fill='#ffe29a')
            d.ellipse((42,52,54,64),fill='#fff8d3')
        for i,(x,y) in enumerate([(20,58),(34,38),(72,46),(66,66),(39,75),(56,39)]):
            x=round(48+(x-48)*(.85+frame*.29))
            y=round(59+(y-59)*(.86+frame*.16))
            r=4 if (i+frame)%3 else 6
            alpha=(240,230,192,94)[frame]
            d.polygon([(x-r,y),(x+1,y-r),(x+r,y-1),(x+r-2,y+r)],fill=(158,107,66,alpha),outline=(75,57,43,alpha),width=2)
            d.line((x-r+1,y,x+1,y-r+1),fill=(245,200,120,alpha),width=2)
        atlas.alpha_composite(flash,(tile*frame,0))

        frost=Image.new('RGBA',(tile,tile))
        d=ImageDraw.Draw(frost)
        for dx,dy in [(-32,-5),(-22,-12),(-18,9),(8,14),(15,-11),(29,-1)]:
            scale=.64+frame*.14
            x,y=round(48+dx*scale),round(56+dy*scale)
            alpha=(210,248,195,94)[frame]
            d.polygon([(x-6,y+5),(x-2,y-9),(x+2,y-16+frame),(x+7,y-3),(x+5,y+4)],fill=(72,170,184,alpha),outline=(34,80,93,alpha),width=2)
            d.line((x-3,y+2,x+2,y-10),fill=(208,249,244,alpha),width=2)
        atlas.alpha_composite(frost,(tile*frame,tile))
    atlas.save(ASSETS/'highland-hit-poses.png',optimize=True)


def make_upgrade_parts():
    atlas=Image.new('RGBA',(256,64))
    for part in range(4):
        patch=Image.new('RGBA',(64,64))
        d=ImageDraw.Draw(patch)
        if part==0:
            d.polygon([(5,57),(16,11),(24,6),(30,14),(22,56)],fill='#a87543',outline='#382c25',width=3)
            d.polygon([(43,8),(51,12),(61,54),(48,59),(37,18)],fill='#805634',outline='#382c25',width=3)
            d.polygon([(9,44),(54,36),(58,44),(12,53)],fill='#bd8450',outline='#432e26',width=3)
            d.line([(15,45),(51,38)],fill='#e5b475',width=2)
            d.ellipse((19,42,25,48),fill='#fbdc88',outline='#59402f')
            d.ellipse((46,38,52,44),fill='#fbdc88',outline='#59402f')
        elif part==1:
            d.polygon([(5,29),(18,13),(28,22),(31,45),(22,59),(11,54)],fill='#967358',outline='#3c302b',width=3)
            d.polygon([(37,23),(48,12),(59,24),(59,54),(47,59),(34,48)],fill='#a48666',outline='#3c302b',width=3)
            d.line([(11,31),(18,19),(25,25)],fill='#d3ad77',width=3)
            d.line([(40,27),(48,19),(54,27)],fill='#e2b882',width=3)
            for x in (15,46):
                d.ellipse((x,28,x+7,35),fill='#ffd585',outline='#69503b')
        elif part==2:
            for x,y in [(20,45),(45,51)]:
                d.polygon([(x-10,y),(x-9,y-20),(x+1,y-31),(x+9,y-17),(x+7,y+5)],fill='#318ea4',outline='#213d48',width=3)
                d.polygon([(x-5,y-19),(x+1,y-27),(x+3,y-7),(x-4,y-4)],fill='#8bdbe0')
                d.line([(x-5,y-18),(x-8,y-5)],fill='#bbf2e7',width=2)
        else:
            d.polygon([(12,15),(32,6),(51,15),(48,40),(33,58),(16,42)],fill='#c39a5d',outline='#433128',width=4)
            d.polygon([(17,18),(32,12),(47,18),(44,38),(33,51),(21,39)],fill='#4979a3',outline='#71583f',width=2)
            d.line([(33,17),(33,44)],fill='#bae4f2',width=4)
            d.line([(24,27),(41,27)],fill='#a4d3e7',width=3)
        atlas.alpha_composite(patch,(part*64,0))
    atlas.save(ASSETS/'highland-upgrade-parts.png',optimize=True)


make_backdrop()
make_unit_atlas()
make_hit_atlas()
make_upgrade_parts()
