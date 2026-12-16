"""Generate candidate boss color variants from existing aligned brute frames."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

out = Path(__file__).resolve().parents[1] / 'assets' / 'animation'
frames = ['idle'] + [f'{action}-{i}' for action in ('walk', 'attack', 'hit', 'death') for i in range(1, 5)]
for role, tint, outline in [('siegevisual', (222, 120, 58), (233, 153, 76)), ('royalvisual', (150, 103, 204), (193, 157, 224))]:
    for frame in frames:
        src = Image.open(out / f'brute-{frame}.png').convert('RGBA')
        color = Image.new('RGB', src.size, tint)
        rgb = Image.blend(src.convert('RGB'), color, .23)
        alpha = src.getchannel('A')
        rgb.putalpha(alpha)
        # Add a narrow colored rim underneath the original pose; do not extend
        # below its lowest opaque pixel so the existing ground anchor stays put.
        expanded = alpha.filter(ImageFilter.MaxFilter(5))
        rim_alpha = ImageChops.subtract(expanded, alpha)
        bottom = alpha.getbbox()[3]
        if bottom < src.height:
            ImageDraw.Draw(rim_alpha).rectangle((0, bottom, src.width, src.height), fill=0)
        rim = Image.new('RGBA', src.size, (*outline, 0))
        rim.putalpha(rim_alpha.point(lambda a: round(a * .8)))
        Image.alpha_composite(rim, rgb).save(out / f'{role}-{frame}.png', optimize=True)
    portrait = Image.open(out.parent / 'portrait-brute.png').convert('RGBA')
    tinted = Image.blend(portrait.convert('RGB'), Image.new('RGB', portrait.size, tint), .23)
    tinted.putalpha(portrait.getchannel('A'))
    tinted.save(out.parent / f'portrait-{role}.png', optimize=True)
