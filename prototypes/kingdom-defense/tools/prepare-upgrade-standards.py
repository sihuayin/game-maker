"""Draw the four bronze-framed standards attached to upgraded buildings."""

from pathlib import Path

from PIL import Image, ImageDraw


ASSETS = Path(__file__).resolve().parents[1] / 'assets'
ATLAS = Image.new('RGBA', (256, 64))
PALETTES = (
    ('#823c31', '#be6852'),  # Archer
    ('#77513b', '#aa7650'),  # Cannon
    ('#286578', '#53a4ae'),  # Mage
    ('#42578c', '#647fb6'),  # Barracks
)

for index, (cloth, light) in enumerate(PALETTES):
    flag = Image.new('RGBA', (64, 64))
    draw = ImageDraw.Draw(flag)
    draw.rounded_rectangle((8, 4, 15, 59), radius=3, fill='#996840', outline='#35271e', width=2)
    draw.ellipse((7, 2, 16, 11), fill='#e4ac5d', outline='#35271e', width=2)
    draw.ellipse((4, 55, 19, 63), fill='#594736', outline='#35271e', width=2)
    draw.polygon([(12, 12), (59, 12), (54, 28), (59, 43), (36, 39), (14, 47)], fill=cloth, outline='#35271e', width=3)
    draw.polygon([(17, 15), (55, 15), (52, 21), (33, 20), (17, 24)], fill=light)
    draw.line([(16, 15), (54, 15), (50, 28), (54, 39), (36, 35), (17, 42), (16, 15)], fill='#e0ae68', width=2)
    gold, ink = '#ffdb89', '#463324'
    if index == 0:
        draw.polygon([(24, 31), (35, 20), (35, 26), (45, 26), (45, 33), (35, 33), (35, 39)], fill=gold, outline=ink, width=2)
    elif index == 1:
        draw.ellipse((26, 20, 45, 37), fill=gold, outline=ink, width=2)
        draw.ellipse((31, 23, 36, 28), fill='#fff1bd')
    elif index == 2:
        draw.polygon([(35, 18), (45, 27), (35, 38), (26, 27)], fill=gold, outline=ink, width=2)
        draw.line([(35, 21), (35, 34)], fill='#fff1bd', width=2)
    else:
        draw.polygon([(26, 20), (45, 20), (44, 31), (35, 39), (27, 31)], fill=gold, outline=ink, width=2)
        draw.line([(35, 24), (35, 34)], fill='#fff1bd', width=2)
    ATLAS.alpha_composite(flag, (64 * index, 0))

ATLAS.save(ASSETS / 'upgrade-standards.png', optimize=True)
