"""Composite the specialist tower frames over the original stone foundation."""
from math import hypot
from pathlib import Path

from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parents[1] / "assets"
BASE = Image.open(ASSETS / "animation/cannon-tower-east-1.png").convert("RGBA")
INK = "#382c22"
DIRECTIONS = {"east": (1, 0.13), "west": (-1, 0.13), "north": (0.22, -0.72), "south": (-0.22, 0.72)}


def frame(tower, direction, phase):
    image = Image.new("RGBA", BASE.size)
    image.paste(BASE.crop((0, 84, 192, 192)), (0, 84))
    draw = ImageDraw.Draw(image)

    def shape(points, fill, edge=INK):
        draw.polygon(points, fill=fill)
        if edge:
            draw.line([*points, points[0]], fill=edge, width=3, joint="curve")

    def line(points, fill, width):
        draw.line(points, fill=fill, width=width, joint="curve")

    def oval(box, fill, edge=INK):
        draw.ellipse(box, fill=fill, outline=edge, width=3)

    shape([(48, 86), (61, 70), (96, 59), (137, 70), (147, 88), (119, 105), (75, 104)], "#b7a17a")
    shape([(48, 86), (75, 95), (119, 96), (147, 88), (141, 99), (119, 111), (75, 110), (52, 97)], "#867052")
    line([(53, 84), (78, 92), (117, 93), (139, 85)], "#e6cda1", 3)
    for x, y in [(63, 88), (88, 97), (117, 94), (132, 86)]:
        line([(x, y), (x-3, y+8)], "#665740", 2)

    dx, dy = DIRECTIONS[direction]
    magnitude = hypot(dx, dy)
    side_x, side_y = -dy / magnitude, dx / magnitude * .68

    def project(points):
        return [(round(97 + u * dx + v * side_x), round(69 + u * dy + v * side_y)) for u, v in points]

    if tower == "ballista":
        oval((68, 57, 126, 84), "#64462b")
        oval((75, 51, 118, 76), "#ab7943")
        slide = (0, -8, -4, 1)[phase]
        shape(project([(-30+slide, -8), (41+slide, -7), (46+slide, 1), (39+slide, 9), (-30+slide, 9)]), "#a96b34")
        line(project([(-24+slide, -4), (40+slide, -4)]), "#e8bd7d", 4)
        bow = [(3, -44), (18, -34), (31+slide, 0), (18, 34), (3, 44)]
        line(project(bow), INK, 12)
        line(project(bow), "#b8894c", 8)
        line(project(bow), "#eac488", 3)
        line(project([(3, -43), ((-26, 20, -6, -20)[phase], 0), (3, 43)]), "#eee0ac", 3)
        if phase != 2:
            tip = 60 if phase == 1 else 44
            line(project([(-14, 0), (tip, 0)]), "#40392d", 5)
            line(project([(19, 0), (tip, 0)]), "#fff1b2", 2)
            shape(project([(tip+7, 0), (tip, -5), (tip-5, 0), (tip, 5)]), "#eee8c9")
    else:
        oval((61, 50, 132, 90), "#703b27")
        oval((63, 32, 130, 75), "#9b5636")
        oval((64, 29, 130, 57), "#cd814c")
        oval((75, 34, 119, 52), "#623120")
        oval((82, 36, 112, 47), ("#b46437", "#ffa75c", "#fff29b", "#e68749")[phase], None)
        line([(65, 57), (78, 65), (117, 64), (128, 56)], "#e5a673", 4)
        for x in (73, 89, 105, 121):
            oval((x-2, 59, x+3, 65), "#f2c27a", None)
        slide = (0, -3, 3, 1)[phase]
        shape(project([(-4, -12), (39+slide, -10), (46+slide, -13), (53+slide, -10),
                       (53+slide, 10), (46+slide, 13), (39+slide, 10), (-4, 12)]), "#753e2c")
        line(project([(0, -6), (46+slide, -7)]), "#e59a69", 4)
        line(project([(46+slide, -10), (46+slide, 10)]), "#e9b06d", 5)
        if phase:
            shape(project([(50, -5), (59, -12), (60, -5), (69+phase*3, 0),
                           (60, 5), (58, 11), (50, 5)]), "#ffa553", None)
            shape(project([(52, -3), (66+phase*2, 0), (52, 4)]), "#fff2ae", None)
    return image


if __name__ == "__main__":
    for tower in ("ballista", "flame"):
        for direction in DIRECTIONS:
            for phase in range(4):
                image = frame(tower, direction, phase)
                image.save(ASSETS / f"animation/{tower}-tower-{direction}-{phase+1}.png", optimize=True)
                if direction == "east" and phase == 0:
                    image.crop(image.getbbox()).save(ASSETS / f"{tower}-tower.png", optimize=True)
