"""Files away the pieces drawn by tools/profile-art.mjs in the profile repository: the parts
scripts/live.py builds the picture from."""
import base64
import shutil
import sys
from io import BytesIO
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

pieces, assets = Path(sys.argv[1]), Path(sys.argv[2]) / "assets"
store = assets / "parts"
shutil.rmtree(store, ignore_errors=True)
store.mkdir(parents=True)


def cut(image):
    return image.crop(image.getchannel("A").getbbox())


# the site's own font, unpacked for Pillow
font = TTFont("node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2")
font.flavor = None
font.save(store / "figtree.ttf")

for path in [pieces / "header.png", *sorted(pieces.glob("cloud-*.png"))]:
    image = Image.open(path).convert("RGBA")
    (image if path.stem == "header" else cut(image)).save(store / path.name, optimize=True)

# me, cut to what is ever drawn on
spins = [Image.open(path).convert("RGBA") for path in sorted(pieces.glob("spin-*.png"))]
boxes = [frame.getchannel("A").getbbox() for frame in spins]
box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
spins = [frame.crop(box) for frame in spins]
spins[0].save(store / "figure.webp", save_all=True, append_images=spins[1:], duration=100, loop=0, quality=90, method=5)

# A brick on a cloud for each thing I link to, in one row under the picture, on the same sky. It is
# cut into one SVG apiece so that each can be clicked: a window on the row, with what lies beside
# the window still drawn and sky beyond that, so an edge that falls between two screen pixels has
# more of the same behind it. The widths in the profile's README have to add up to exactly 100%.
SKY, INK = "#bfe3f5", "#1b2a34"
LINKS = [("portfolio", "portfolio", 16.66), ("loadout", "LOADOUT", 16.68), ("poorup", "Poorup", 16.66),
         ("mira", "MIRA", 16.66), ("hackclub", "Hack Club", 16.68), ("workshops", "Workshops", 16.66)]
WIDTH, HEIGHT = 1600, 300
BLEED = 40  # how far the drawing goes on past each window
row = Image.new("RGB", (WIDTH, HEIGHT), SKY).convert("RGBA")
cloud = cut(Image.open(pieces / "cloud-2.png").convert("RGBA"))
cloud = cloud.resize((230, round(cloud.height * 230 / cloud.width)), Image.LANCZOS)
label = ImageFont.truetype(str(store / "figtree.ttf"), 36)
label.set_variation_by_axes([700])
for n, (key, name, _) in enumerate(LINKS):
    middle = WIDTH * (2 * n + 1) // (2 * len(LINKS))
    # every other one a little higher, as things that float would be
    lift = 14 if n % 2 else 0
    row.alpha_composite(cloud, (middle - cloud.width // 2, 142 - lift))
    brick = cut(Image.open(pieces / f"link-{key}.png").convert("RGBA"))
    row.alpha_composite(brick, (middle - brick.width // 2, 192 - brick.height - lift))
    ImageDraw.Draw(row).text((middle, 270), name, font=label, fill=INK, anchor="ms")

start = 0
for key, name, percent in LINKS:
    x, w = round(start * WIDTH / 100, 2), round(percent * WIDTH / 100, 2)
    start += percent
    left, right = max(0, int(x) - BLEED), min(WIDTH, int(x + w) + BLEED)
    packed = BytesIO()
    row.crop((left, 0, right, HEIGHT)).convert("RGB").save(packed, "PNG", optimize=True)
    data = base64.b64encode(packed.getvalue()).decode()
    (assets / f"row-{key}.svg").write_bytes((
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{HEIGHT}" viewBox="{x} 0 {w} {HEIGHT}">'
        f'<clipPath id="card"><rect y="-{BLEED}" width="{WIDTH}" height="{HEIGHT + BLEED}" rx="28"/></clipPath>'
        f'<g clip-path="url(#card)"><rect x="-{BLEED}" y="-{BLEED}" width="{WIDTH + 2 * BLEED}" height="{HEIGHT + 2 * BLEED}" fill="{SKY}"/>'
        f'<image x="{left}" width="{right - left}" height="{HEIGHT}" href="data:image/png;base64,{data}"/></g></svg>\n').encode())
print(f"Filed the pieces under {store}")
