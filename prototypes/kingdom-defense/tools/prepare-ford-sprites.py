"""Draw a bridge sprite and seven aligned poses for the ford signal."""
from math import cos, radians, sin
from pathlib import Path

from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parents[1] / "assets"
SCALE = 3
INK = "#372d24"
GOLD = "#f2cd79"


def canvas(width, height):
    frame = Image.new("RGBA", (width * SCALE, height * SCALE))
    draw = ImageDraw.Draw(frame)

    def shape(points, fill, edge=INK):
        vertices = [(round(x * SCALE), round(y * SCALE)) for x, y in points]
        draw.polygon(vertices, fill=fill)
        if edge:
            draw.line([*vertices, vertices[0]], fill=edge, width=2 * SCALE, joint="curve")

    def line(points, fill, width=1):
        draw.line([(round(x * SCALE), round(y * SCALE)) for x, y in points],
                  fill=fill, width=width * SCALE, joint="curve")

    def ellipse(box, fill):
        draw.ellipse(tuple(round(v * SCALE) for v in box), fill=fill)

    return frame, shape, line, ellipse


def gate_frame(angle):
    frame, shape, line, ellipse = canvas(112, 116)
    ellipse((14, 97, 101, 114), "#21291cb0")
    shape([(16, 99), (26, 85), (83, 85), (94, 99), (84, 109), (25, 109)], "#777257")
    shape([(16, 99), (28, 103), (84, 103), (94, 99), (83, 109), (25, 109)], "#514f40")
    shape([(28, 94), (32, 56), (43, 51), (52, 58), (48, 94), (39, 99)], "#869281")
    shape([(61, 94), (65, 55), (79, 53), (86, 60), (83, 95), (72, 99)], "#87907b")
    line([(31, 75), (43, 77), (50, 73)], "#545e52", 2)
    line([(65, 79), (74, 81), (84, 76)], "#545e52", 2)
    line([(33, 60), (40, 56), (46, 60)], "#c0bd93", 2)
    line([(68, 60), (75, 57), (81, 62)], "#c0bd93", 2)
    shape([(48, 96), (48, 43), (64, 43), (64, 96), (57, 100)], "#9b6238")
    line([(53, 48), (53, 92)], "#c39050", 2)
    shape([(48, 87), (64, 87), (64, 94), (48, 94)], "#bc9762")
    shape([(43, 53), (47, 40), (64, 37), (71, 48), (65, 61), (48, 63)], "#936745")

    turn = radians(angle)
    def rotate(points):
        return [(56 + x * cos(turn) - y * sin(turn), 47 + x * sin(turn) + y * cos(turn)) for x, y in points]

    shade, highlight = ("#317e8f", "#a4dce1") if angle < 0 else ("#a96333", "#ffc784")
    shape(rotate([(-38, -9), (12, -9), (12, -21), (44, 0), (12, 21), (12, 9), (-38, 9)]), shade)
    line(rotate([(-34, -6), (16, -6), (16, -14), (36, 0)]), highlight, 2)
    ellipse((49, 40, 63, 54), INK)
    ellipse((51, 42, 61, 52), "#bf8c44")
    ellipse((53, 43, 58, 48), GOLD)
    line([(23, 102), (30, 100), (34, 101)], "#9b9c57", 2)
    return frame


def bridge():
    width, height = 136, 82
    frame, shape, line, ellipse = canvas(width, height)
    ellipse((1, 19, 135, 81), "#23372683")
    shape([(7, 16), (127, 13), (133, 68), (125, 76), (9, 74), (3, 67)], "#63452b")
    shape([(6, 14), (126, 12), (132, 65), (123, 70), (7, 69), (3, 61)], "#ba8547")
    for i in range(12):
        x = 8 + i * 10
        top = 15 + (i % 3 == 1)
        bottom = 67 - (i % 3 == 2)
        color = ("#c99451", "#b88144", "#d09b56", "#c28a47")[i % 4]
        shape([(x, top), (x+9, top-1), (x+10, bottom), (x+1, bottom+1)], color, None)
        line([(x+9, top), (x+10, bottom)], "#865e37")
        line([(x+2, 23+i%3*8), (x+3, 40+i%3*8)], "#e5b672")
    for y in (13, 68):
        line([(8, y+1), (64, y-2), (126, y)], INK, 6)
        line([(8, y), (64, y-3), (126, y-1)], "#9f7545", 3)
        for x in (9, 48, 87, 125):
            shape([(x-4, y-4), (x, y-7), (x+5, y-4), (x+5, y+5), (x-4, y+6)], "#aa7944")
            line([(x-3, y-4), (x, y-6), (x+3, y-4)], "#e3b977", 2)
    return frame.resize((width, height), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    angles = [-35, -26, -17, 0, 17, 26, 35]
    atlas = Image.new("RGBA", (112 * len(angles), 116))
    for index, angle in enumerate(angles):
        atlas.paste(gate_frame(angle).resize((112, 116), Image.Resampling.LANCZOS), (112 * index, 0))
    atlas.save(ASSETS / "ford-signal.png", optimize=True)
    bridge().save(ASSETS / "ford-bridge.png", optimize=True)
