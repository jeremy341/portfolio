"""Puts the pieces drawn by tools/figure-art.mjs together into my 88x31 button.

The file is three times that, 264x93, so my face survives; pages show it at 88x31."""
import math
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

W, H, S = 88, 31, 3
SKY, INK = (191, 227, 245, 255), (27, 42, 52, 255)


def cut(path):
    image = Image.open(path).convert("RGBA")
    return image.crop(image.getchannel("A").getbbox())


def small(image, size):
    """Down to size, with hard edges."""
    big = image.convert("RGBa")  # premultiplied, so edges don't darken
    made = big.resize(size, Image.BOX).convert("RGBA").filter(ImageFilter.UnsharpMask(0.6, 100, 0))
    made.putalpha(big.getchannel("a").resize(size, Image.BOX).point(lambda a: 255 if a > 110 else 0))
    return made


def outlined(image, size, width=2):
    made = small(image, size)
    solid = made.getchannel("A")
    out = Image.new("RGBA", size)
    out.paste(INK, mask=ImageChops.subtract(solid.filter(ImageFilter.MaxFilter(width * 2 + 1)), solid))
    out.alpha_composite(made)
    return out


def put(image, layer, x, y):
    spare = Image.new("RGBA", image.size)
    spare.paste(layer, (x, y))
    image.alpha_composite(spare)


def button(pieces, target):
    def cloud(number, width):
        made = cut(pieces / f"cloud-{number}.png")
        return small(made, (width * S, round(made.height * width * S / made.width)))

    high, low, wide, wisp = cloud(1, 20), cloud(2, 17), cloud(3, 30), cloud(2, 13)
    name = cut(pieces / "name.png")
    size = (57 * S, round(name.height * 57 * S / name.width))
    name = outlined(name, size)
    turns = sorted(pieces.glob("me-*.png"))

    frames = []
    for f, path in enumerate(turns):
        once = 2 * math.pi * f / len(turns)  # everything comes round once a loop
        drift = lambda reach, start=0.0: round(reach * S * math.sin(once + start))
        image = Image.new("RGBA", (W * S, H * S), SKY)
        put(image, low, 40 * S + drift(3), 0)
        put(image, wisp, S - drift(2, 1.5), S)
        put(image, high, -3 * S + drift(3, 3), 23 * S)
        put(image, wide, 28 * S - drift(3, 0.6), 23 * S)
        put(image, name, 2 * S, (H * S - size[1]) // 2)
        me = outlined(Image.open(path), (34 * S, 31 * S))
        bright = ImageEnhance.Contrast(ImageEnhance.Color(me.convert("RGB")).enhance(1.15)).enhance(1.12).convert("RGBA")
        bright.putalpha(me.getchannel("A"))
        put(image, bright, 55 * S, S + drift(0.6))
        put(image, wide, 58 * S, 27 * S)  # the cloud I am rising out of
        ImageDraw.Draw(image).rectangle([0, 0, W * S - 1, H * S - 1], outline=INK, width=S)
        frames.append(image.convert("RGB"))

    # one palette for the whole film, so that nothing flickers
    sheet = Image.new("RGB", (W * S, H * S * len(frames)))
    for i, frame in enumerate(frames):
        sheet.paste(frame, (0, H * S * i))
    palette = sheet.quantize(256, method=Image.MEDIANCUT, dither=Image.NONE)
    flat = [frame.quantize(palette=palette, dither=Image.NONE) for frame in frames]
    flat[0].save(target, save_all=True, append_images=flat[1:], duration=100, loop=0, optimize=True)
    print(f"Wrote {target}: {len(flat)} frames of {flat[0].size}, {Path(target).stat().st_size} bytes")


button(Path(sys.argv[1]), "public/buttons/jerry.gif")
