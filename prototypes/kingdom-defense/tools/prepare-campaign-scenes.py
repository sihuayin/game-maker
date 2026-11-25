"""Paint the original terrain overlays for the last three campaign maps."""

from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance


ASSETS = Path(__file__).resolve().parents[1] / 'assets'
WIDTH, HEIGHT = 1200, 840
ORIGIN_X, ORIGIN_Y = -100, -165
SIZE = (WIDTH, HEIGHT)
RANDOM = Random(3420)
RESAMPLE = Image.Resampling.LANCZOS
TREES = ImageEnhance.Brightness(Image.open(ASSETS/'tree.png').convert('RGBA')).enhance(.78)
ROCKS = Image.open(ASSETS/'rock-cluster.png').convert('RGBA')


def points(coordinates):
    return [(x-ORIGIN_X,y-ORIGIN_Y) for x,y in coordinates]


def texture(image, tile_name, weight):
    pixels = np.array(image)
    tile = np.array(Image.open(ASSETS/f'ground-{tile_name}.png').convert('L'), dtype=float)
    delta = (np.tile(tile,(4,5))[:HEIGHT,:WIDTH]-125)*weight
    rgb = pixels[:,:,:3]
    mask = pixels[:,:,3]>0
    rgb[mask] = (rgb[mask]+delta[mask,None]).clip(0,255).astype('uint8')
    return Image.fromarray(pixels)


def forest(scene, groves):
    for x,y,w in groves:
        plant = TREES.resize((w,round(w*1.13)),RESAMPLE)
        scene.alpha_composite(plant,(x-ORIGIN_X-w//2,y-ORIGIN_Y-plant.height))


def stone_gate():
    scene = Image.new('RGBA',SIZE)
    paint = ImageDraw.Draw(scene)
    rocks = [
        [(47,225),(75,184),(110,167),(131,187),(140,233),(117,253),(72,262)],
        [(290,125),(328,96),(371,93),(394,126),(382,153),(314,159)],
        [(541,181),(576,148),(614,139),(629,161),(607,193),(553,203)],
        [(164,470),(180,431),(224,413),(254,443),(236,480),(210,494)],
        [(375,507),(397,470),(442,452),(477,472),(495,510),(460,535),(420,531)],
        [(684,452),(697,420),(736,411),(768,437),(790,465),(768,492),(717,495)],
        [(871,415),(900,366),(951,358),(987,389),(1018,434),(1002,479),(919,508)],
    ]
    for polygon in rocks:
        x,y=polygon[2]
        foot=(x+4,max(point[1] for point in polygon)-8)
        paint.polygon(points([(x+10,y+11) for x,y in polygon]),fill=(38,46,38,128))
        paint.polygon(points(polygon),fill='#5e6957',outline='#3e4b43',width=4)
        for i,start in enumerate(polygon):
            end=polygon[(i+1)%len(polygon)]
            paint.polygon(points([start,end,foot]),fill=('#74806a','#505e54','#6b7865','#58665a')[i%4])
        paint.line(points(polygon[:4]),fill='#98a087',width=4)
        paint.line(points([polygon[1],(x-12,y+30),(foot[0]-10,foot[1]-17)]),fill='#41534a',width=3)
    scene=texture(scene,'highlands',.26)
    forest(scene,[(78,191,61),(124,183,51),(337,109,55),(565,158,57),(598,157,55),(200,450,59),(447,485,72),(739,451,70),(923,403,72),(983,398,60)])
    for polygon in rocks:
        x,y=polygon[-1]
        scene.alpha_composite(ROCKS.resize((44,32),RESAMPLE),(x-ORIGIN_X,y-ORIGIN_Y-16))
    return scene


def twin_fords():
    scene=Image.new('RGBA',SIZE)
    paint=ImageDraw.Draw(scene)
    river=[(424,-150),(468,-2),(471,79),(493,159),(508,239),(511,303),(504,366),(486,439),(518,556),(500,692)]
    # Route centerlines are drawn later, so the two dry fords remain navigable.
    paint.line(points(river),fill='#4e6557',width=119,joint='curve')
    paint.line(points(river),fill='#a4996d',width=105,joint='curve')
    paint.line(points(river),fill='#32736f',width=91,joint='curve')
    paint.line(points([(x-8,y) for x,y in river]),fill='#3c8983',width=59,joint='curve')
    for ridge in range(-112,669,15):
        segment=next(((a,b) for a,b in zip(river,river[1:]) if a[1]<=ridge<b[1]),None)
        if segment is None:
            continue
        (x1,y1),(x2,y2)=segment
        center=round(x1+(x2-x1)*(ridge-y1)/(y2-y1))
        x=center+RANDOM.randint(-30,24)
        length=RANDOM.randint(7,35)
        paint.line(points([(x,ridge),(x+length,ridge-3)]),fill=('#75ada0','#559b92','#2f776f')[ridge%3],width=2)
    for y in (183,344):
        for x in (461,541):
            paint.ellipse((*points([(x-13,y-5)])[0],*points([(x+13,y+6)])[0]),fill='#b9ac7c')
    rows = np.arange(HEIGHT)
    opacity = np.clip(np.minimum((rows-15)/46,(HEIGHT-rows)/46),0,1)
    alpha = np.asarray(scene.getchannel('A'))*opacity[:,None]
    scene.putalpha(Image.fromarray(alpha.astype('uint8')))
    forest(scene,[(415,-78,61),(458,-66,54),(417,30,43),(543,252,43),
                  (455,482,56),(545,488,60),(501,661,58),(527,679,51)])
    return scene


def royal_keep():
    scene=Image.new('RGBA',SIZE)
    paint=ImageDraw.Draw(scene)
    # A broad, weathered estate road frames the approach to the existing castle.
    terrace=[(652,285),(734,274),(804,234),(973,230),(1052,196),(1054,371),(952,389),(865,368),(820,361),(746,361),(695,344)]
    paint.polygon(points(terrace),fill='#727566',outline='#424e45',width=5)
    for y in range(260,400,20):
        for x in range(670,1050,35):
            pixel=points([(x,y)])[0]
            if scene.getpixel(pixel)[3]==0:
                continue
            block=points([(x+4*(y%3),y),(x+21,y+6),(x+17,y+12),(x+1,y+9)])
            paint.polygon(block,fill=('#808170','#858573','#6b7569')[x%3])
    for y in (102,319):
        wall=[(850,y-5),(898,y+5),(954,y+1),(1035,y-9)]
        paint.line(points(wall),fill='#3e4b42',width=35,joint='curve')
        paint.line(points([(x,y-7) for x,y in wall]),fill='#788173',width=19,joint='curve')
        for x in range(854,1030,30):
            paint.rectangle((*points([(x,y-18)])[0],*points([(x+14,y-7)])[0]),fill='#a5a18a',outline='#585e4f',width=2)
    scene=texture(scene,'highlands',.20)
    forest(scene,[(870,86,47),(963,88,55),(1030,319,54),(926,392,58),(847,413,62)])
    return scene


for name, draw_scene in [('stone-gate',stone_gate),('twin-fords',twin_fords),('royal-keep',royal_keep)]:
    draw_scene().save(ASSETS/f'{name}.png',optimize=True)
