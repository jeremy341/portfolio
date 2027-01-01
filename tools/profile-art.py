"""Files away the pieces drawn by tools/profile-art.mjs in the profile repository: the parts
scripts/live.py builds the big picture from, and the row of links under it."""
import json
import shutil
import sys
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

grid = json.loads((pieces / "grid.json").read_text())
grid["at"] = {}
for path in sorted(pieces.glob("*.png")):
    image = Image.open(path).convert("RGBA")
    if path.stem in ("board", "board-top", "header"):
        image.save(store / path.name, optimize=True)
    elif path.stem.startswith(("b-", "shadow-")):
        box = image.getchannel("A").getbbox()
        image.crop(box).save(store / path.name, optimize=True)
        grid["at"][path.stem] = box[:2]
    elif path.stem.startswith("cloud-"):
        cut(image).save(store / path.name, optimize=True)
(store / "grid.json").write_text(json.dumps(grid, indent=1))

# me, cut to what is ever drawn on
spins = [Image.open(path).convert("RGBA") for path in sorted(pieces.glob("spin-*.png"))]
boxes = [frame.getchannel("A").getbbox() for frame in spins]
box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
spins = [frame.crop(box) for frame in spins]
spins[0].save(store / "figure.webp", save_all=True, append_images=spins[1:], duration=100, loop=0, quality=90, method=5)

# The links: a strip of the same sky cut into one picture each, so that each can be clicked.
SKY, INK = "#bfe3f5", "#1b2a34"
LINKS = [("portfolio", "portfolio"), ("loadout", "LOADOUT"), ("poorup", "Poorup"), ("mira", "MIRA"),
         ("hackclub", "Hack Club"), ("workshops", "Workshops")]
# all the same width, or their heights would differ by a pixel when the page is scaled
SLICE, HEIGHT = 266, 310
WIDTH = SLICE * len(LINKS)
strip = Image.new("RGBA", (WIDTH, HEIGHT), SKY)
cloud = cut(Image.open(pieces / "cloud-2.png").convert("RGBA"))
cloud = cloud.resize((230, round(cloud.height * 230 / cloud.width)), Image.LANCZOS)
label = ImageFont.truetype(str(store / "figtree.ttf"), 36)
label.set_variation_by_axes([700])
edges = [i * SLICE for i in range(len(LINKS) + 1)]
for (key, name), left, right in zip(LINKS, edges, edges[1:]):
    middle = (left + right) // 2
    # every other one a little higher, as things that float would be
    lift = 14 if edges.index(left) % 2 else 0
    strip.alpha_composite(cloud, (middle - cloud.width // 2, 142 - lift))
    brick = cut(Image.open(pieces / f"link-{key}.png").convert("RGBA"))
    strip.alpha_composite(brick, (middle - brick.width // 2, 192 - brick.height - lift))
    ImageDraw.Draw(strip).text((middle, 278), name, font=label, fill=INK, anchor="ms")
corners = Image.new("L", (WIDTH, HEIGHT))
ImageDraw.Draw(corners).rounded_rectangle([0, -40, WIDTH - 1, HEIGHT - 1], radius=28, fill=255)
strip.putalpha(corners)
for (key, _), left, right in zip(LINKS, edges, edges[1:]):
    strip.crop((left, 0, right, HEIGHT)).save(assets / f"link-{key}.png", optimize=True)
print(f"Filed the pieces under {store} and {len(LINKS)} links")
