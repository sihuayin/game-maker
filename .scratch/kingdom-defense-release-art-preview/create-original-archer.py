"""Generate a disposable, code-drawn replacement exploration; no image inputs."""
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parent / 'original-archer'
out.mkdir(exist_ok=True)
for direction in ('east', 'west', 'north', 'south'):
    for frame in range(1, 5):
        im = Image.new('RGBA', (192, 192))
        d = ImageDraw.Draw(im)
        ink, stone, light, roof, wood = '#302b31', '#707b78', '#b5bbb0', '#526e68', '#815c3b'
        d.ellipse((24, 155, 168, 182), fill='#41443c', outline=ink, width=4)
        d.polygon([(50,155),(53,78),(139,78),(142,155),(124,166),(67,166)], fill=stone, outline=ink, width=5)
        d.polygon([(53,78),(96,63),(139,78),(127,92),(64,92)], fill=light, outline=ink, width=4)
        for y in (106, 130, 151):
            d.line((53,y,140,y), fill='#4a5552', width=3)
        for x,y in ((78,93),(113,93),(64,116),(99,116),(128,116),(78,140),(113,140)):
            d.line((x,y,x,y+13),fill='#4a5552',width=2)
        d.rectangle((81,119,111,162), fill='#312f31', outline=ink, width=4)
        d.arc((82,109,110,136),180,360,fill=light,width=4)
        d.polygon([(40,80),(96,35),(152,80),(143,88),(96,52),(49,88)],fill=roof,outline=ink,width=5)
        d.line((48,79,96,43,145,79),fill='#a8bdab',width=3)
        d.line((96,35,96,20),fill=ink,width=4)
        d.polygon([(98,20),(118,25),(99,32)],fill='#cfb86d',outline=ink)
        facing={'east':(1,0),'west':(-1,0),'north':(0,-1),'south':(0,1)}[direction]
        dx,dy=facing; shift=(0,3,6,2)[frame-1]
        d.ellipse((83+dx*3,65+dy*3,109+dx*3,88+dy*3),fill=wood,outline=ink,width=3)
        d.line((96+dx*8,76+dy*8,96+dx*(25+shift),76+dy*(20+shift)),fill='#e1c17c',width=4)
        im.save(out / f'archer-tower-{direction}-{frame}.png')
print('16 code-drawn candidate frames created')
