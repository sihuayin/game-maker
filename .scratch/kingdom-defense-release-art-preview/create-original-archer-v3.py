"""Draw an isolated, supersampled replacement exploration without image inputs."""
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parent / 'original-archer-v3'
out.mkdir(exist_ok=True)
scale = 3
for direction in ('east', 'west', 'north', 'south'):
    for frame in range(1, 5):
        image = Image.new('RGBA', (192 * scale, 192 * scale))
        draw = ImageDraw.Draw(image)

        def poly(points, fill, outline='#302922', width=2):
            pts = [(round(x * scale), round(y * scale)) for x, y in points]
            draw.polygon(pts, fill=fill)
            if outline:
                draw.line(pts + [pts[0]], fill=outline, width=width * scale, joint='curve')

        def line(points, fill, width=2):
            draw.line([(round(x * scale), round(y * scale)) for x, y in points], fill=fill, width=width * scale, joint='curve')

        def ellipse(box, fill, outline='#302922', width=2):
            draw.ellipse(tuple(round(v * scale) for v in box), fill=fill, outline=outline, width=width * scale)

        ellipse((27, 152, 166, 181), '#4b4a37')
        poly([(42,157),(47,85),(93,69),(145,85),(149,157),(98,176)], '#6d6955', width=3)
        poly([(47,85),(93,69),(98,176),(42,157)], '#999582')
        poly([(98,92),(145,85),(149,157),(98,176)], '#777864')
        for y in (105, 126, 147):
            line([(45,y),(97,y+12),(147,y)], '#4c4b3d')
        for x,y in ((65,96),(80,120),(58,139),(122,99),(111,124),(135,139)):
            line([(x,y),(x,y+12)], '#555345')
        poly([(73,164),(73,140),(79,133),(87,132),(93,139),(93,171)], '#302d29')
        poly([(77,160),(77,141),(81,137),(88,139),(88,164)], '#805939', outline=None)
        poly([(36,90),(37,74),(49,69),(49,78),(61,74),(61,65),(73,61),(73,70),(86,65),(86,57),(98,54),(98,90),(89,101)], '#b2ac96', width=3)
        poly([(98,54),(110,58),(110,67),(123,71),(123,62),(135,66),(135,75),(149,80),(149,94),(98,108)], '#8d8e7b', width=3)
        poly([(40,88),(97,107),(149,94),(149,104),(98,119),(40,99)], '#514a3c')
        poly([(45,84),(95,97),(144,84),(98,69)], '#997952')
        poly([(72,76),(96,42),(120,76),(96,86)], '#587454', width=3)
        ellipse((84,36,108,61), '#d8ae79', width=3)
        poly([(82,46),(85,33),(97,28),(110,36),(109,46)], '#40523a', width=3)
        dx, dy = {'east': (1,0), 'west': (-1,0), 'north': (0,-1), 'south': (0,1)}[direction]
        pull = (0, 5, 10, 2)[frame-1]
        ox, oy = 97 + dx * 4, 64 + dy * 3
        bx, by = ox + dx * 20, oy + dy * 18
        line([(ox-dx*4,oy-dy*3),(bx,by)], '#dcc095', 3)
        if dx:
            line([(bx,by-20),(bx+dx*(6-pull/3),by),(bx,by+20)], '#513221', 4)
            line([(bx,by-20),(bx-dx*pull,by),(bx,by+20)], '#f5e0aa', 2)
            line([(ox-dx*6,oy),(bx+dx*11,by)], '#f1ce83', 3)
        else:
            line([(bx-18,by),(bx,by+dy*(5-pull/3)),(bx+18,by)], '#513221', 4)
            line([(bx-18,by),(bx,by-dy*pull),(bx+18,by)], '#f5e0aa', 2)
            line([(ox,oy-dy*6),(bx,by+dy*10)], '#f1ce83', 3)
        poly([(112,111),(129,107),(129,133),(112,138)], '#396a79')
        line([(120,114),(120,131)], '#dfc580', 2)
        image.resize((192,192), Image.Resampling.LANCZOS).save(out / f'archer-tower-{direction}-{frame}.png')
print('16 independent v3 exploration frames created')
