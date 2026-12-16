"""Draw an isolated, supersampled replacement exploration without image inputs."""
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parent / 'original-archer-v24'
out.mkdir(exist_ok=False)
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
        # Enlarged silhouette, bold limb contrast and a readable, pose-specific bow.
        # All geometry and colors are drawn in this script; no bitmap inputs.
        poly([(71,71),(76,45),(83,38),(108,38),(116,46),(121,71),(97,82)], '#526f3d', width=3)
        ellipse((82,17,111,46), '#e3bd89', width=3)
        poly([(80,28),(82,17),(96,11),(111,18),(113,28)], '#344a2e', width=3)
        line([(82,27),(111,27)], '#a8b77b', 2)
        if direction == 'north':
            poly([(83,26),(109,26),(106,42),(86,42)], '#435d32', width=2)
        elif direction == 'south':
            line([(89,34),(91,34)], '#332a23', 3);line([(101,34),(103,34)], '#332a23', 3)
        else:
            eye = 105 if direction == 'east' else 88
            ellipse((eye,31,eye+3,34), '#332a23', outline=None)
        dx, dy = {'east': (1,0), 'west': (-1,0), 'north': (0,-1), 'south': (0,1)}[direction]
        # Frame 2 is displayed on firing; frame 3 is recoil; frame 4 resets.
        pull = (17, 0, 8, 14)[frame-1]
        if dx:
            hand=(97+dx*32,54); rear=(97-dx*pull,54)
            line([(90,50),rear], '#253723', 9);line([(90,50),rear], '#e5bd87', 5)
            line([(104,50),hand], '#253723', 9);line([(104,50),hand], '#e5bd87', 5)
            line([(hand[0],37),(hand[0]+dx*7,54),(hand[0],71)], '#442b1e', 4)
            line([(hand[0],37),rear,(hand[0],71)], '#fff0c7', 2)
        else:
            bow_y=58+dy*14;rear=(97,58-dy*pull)
            line([(85,51),rear], '#253723', 9);line([(85,51),rear], '#e5bd87', 5)
            line([(109,51),(114,bow_y)], '#253723', 9);line([(109,51),(114,bow_y)], '#e5bd87', 5)
            line([(74,bow_y),(97,bow_y+dy*7),(120,bow_y)], '#442b1e', 4)
            line([(74,bow_y),rear,(120,bow_y)], '#fff0c7', 2)
        # Short-lived release silhouette around bow; only firing frame, no
        # input images. Keep it within the sprite bounds and away from the base.
        if frame == 2:
            if dx:
                bx=97+dx*32
                line([(bx+dx*5,43),(bx+dx*13,40)], '#f5df96', 4)
                line([(bx+dx*5,65),(bx+dx*13,68)], '#f5df96', 4)
            else:
                by=58+dy*14
                line([(72,by+dy*4),(66,by+dy*11)], '#f5df96', 4)
                line([(122,by+dy*4),(128,by+dy*11)], '#f5df96', 4)
        poly([(112,111),(129,107),(129,133),(112,138)], '#396a79')
        line([(120,114),(120,131)], '#dfc580', 2)
        image = image.resize((192,192), Image.Resampling.LANCZOS)
        # Production uses ground pixel 174 for south and 179 otherwise.
        # Shift the south frame by five pixels so its base stays on the pad.
        if direction == 'south':
            if image.getchannel('A').crop((0,0,192,5)).getbbox():
                raise ValueError('south image would clip at top')
            shifted = Image.new('RGBA',(192,192))
            shifted.alpha_composite(image,(0,-5))
            image = shifted
        image.save(out / f'archer-tower-{direction}-{frame}.png')
print('16 input-free v24 exploration frames created')
