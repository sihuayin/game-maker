"""Make the royal commander's final attack pose an angled recovery."""
from PIL import Image, ImageDraw

def recovery_pivot(original):
    original=original.convert('RGBA')
    if original.size!=(192,192):
        raise ValueError('royal recovery input must be 192x192')
    mask=Image.new('L',original.size)
    ImageDraw.Draw(mask).polygon([(119,29),(151,29),(151,96),(131,101),(130,171),(119,171),(120,117),(119,97),(114,83),(114,54),(119,49)],fill=255)
    weapon=Image.new('RGBA',original.size);weapon.paste(original,(0,0),mask)
    body=original.copy();body.paste((0,0,0,0),(0,0,192,192),mask)
    body.alpha_composite(weapon.rotate(-15,Image.Resampling.BICUBIC,center=(126,109)))
    # Keep the lower handle behind the existing leg and cape silhouette.
    protected=Image.new('L',original.size)
    protected.paste(original.getchannel('A').crop((0,120,115,192)),(0,120))
    body.paste(original,(0,0),protected)
    hand=Image.new('L',original.size)
    ImageDraw.Draw(hand).polygon([(119,101),(130,101),(132,106),(132,115),(127,118),(120,116)],fill=255)
    body.paste(original,(0,0),hand)
    return body
