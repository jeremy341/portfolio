"""Draw the Less Serious home scene: ground, pipe, hills, bushes, clouds and blocks.

Every sprite here is drawn from scratch on its own native pixel grid, using the colour roles
of an NES-era platformer (black outline, one light, one base, one shade). Nothing is traced or
ripped from a game. Run it from the repository root:

    python tools/make-less-serious-scene.py
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "public" / "jerrys-world"
SCENE = ROOT / "scene"
SCENE.mkdir(parents=True, exist_ok=True)
(ROOT / "levels").mkdir(parents=True, exist_ok=True)

K = (0, 0, 0, 255)                # outline
CLEAR = (0, 0, 0, 0)
BRICK, BRICK_LIGHT, BRICK_SHADE = (156, 74, 0, 255), (255, 206, 197, 255), (108, 50, 0, 255)
GREEN, GREEN_LIGHT, GREEN_DARK = (16, 148, 0, 255), (140, 214, 0, 255), (0, 88, 0, 255)
HILL, HILL_LIGHT = (1, 168, 2, 255), (140, 214, 0, 255)
WHITE, CLOUD_SHADE, CLOUD_EDGE = (255, 255, 255, 255), (188, 216, 252, 255), (60, 120, 232, 255)
GOLD, GOLD_LIGHT, GOLD_SHADE, GLYPH = (248, 184, 0, 255), (252, 224, 168, 255), (172, 124, 0, 255), (108, 44, 0, 255)


def canvas(w, h, fill=CLEAR):
    return Image.new("RGBA", (w, h), fill)


def rect(im, x, y, w, h, c):
    for yy in range(max(0, y), min(im.height, y + h)):
        for xx in range(max(0, x), min(im.width, x + w)):
            im.putpixel((xx, yy), c)


def save(im, path):
    im.save(path, optimize=True)
    print(path.relative_to(ROOT.parent.parent), im.size)


# --- ground: a 16 x 16 tile of two staggered brick courses, black mortar, light top-left edges.
def ground():
    def brick(target, x1, x2, y1, y2):
        rect(target, x1, y1, x2 - x1 + 1, y2 - y1 + 1, BRICK)
        rect(target, x1, y1, x2 - x1 + 1, 1, BRICK_LIGHT)         # lit top edge
        rect(target, x1, y1, 1, y2 - y1 + 1, BRICK_LIGHT)         # lit left edge
        rect(target, x2, y1 + 1, 1, y2 - y1, BRICK_SHADE)         # shaded right edge
        rect(target, x1 + 1, y2, x2 - x1, 1, BRICK_SHADE)         # shaded bottom edge
        target.putpixel((x2, y1), BRICK)                           # round the top-right corner
        target.putpixel((x1, y2), BRICK)                           # and the bottom-left one

    im = canvas(16, 16, K)
    brick(im, 0, 6, 0, 6)       # upper course: two bricks, black mortar between and below
    brick(im, 8, 14, 0, 6)
    # Lower course, shifted half a brick. Its second brick crosses the tile edge, so it is drawn
    # on a wider strip and folded back, which keeps the repeat free of a seam.
    strip = canvas(24, 8, K)
    brick(strip, 4, 10, 0, 6)
    brick(strip, 12, 18, 0, 6)
    im.paste(strip.crop((0, 0, 16, 8)), (0, 8))
    im.paste(strip.crop((16, 0, 19, 8)), (0, 8))
    return im


# --- pipe: 32 x 32, a wide lip over a narrower body, light left band, dithered dark right band.
def pipe():
    im = canvas(32, 32)
    def shade(x0, y0, x1, y1):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if x <= x0 + 6:
                    c = GREEN_LIGHT
                elif x >= x1 - 5:
                    c = GREEN_DARK if (x + y) % 2 == 0 else GREEN
                else:
                    c = GREEN
                im.putpixel((x, y), c)
    rect(im, 0, 0, 32, 14, K)
    shade(1, 1, 30, 12)
    rect(im, 2, 14, 28, 18, K)
    shade(3, 14, 28, 31)
    rect(im, 1, 13, 30, 1, K)
    return im


def blob(circles, w, h, fill, light, shade, edge):
    """A union of circles, outlined one pixel outside, lit on top, shaded along the bottom."""
    mask = [[any((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r * r for cx, cy, r in circles) for x in range(w)] for y in range(h)]
    im = canvas(w + 2, h + 2)
    inside = lambda x, y: 0 <= x < w and 0 <= y < h and mask[y][x]
    for y in range(-1, h + 1):
        for x in range(-1, w + 1):
            if inside(x, y):
                top = not inside(x, y - 1)
                bottom_edge = not inside(x, y + 1)
                low = y >= h - 4 or bottom_edge
                c = light if (top or (y < 3 and not inside(x - 1, y))) else (shade if low else fill)
                im.putpixel((x + 1, y + 1), c)
            elif any(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                im.putpixel((x + 1, y + 1), edge)
    return im


def cloud(bumps, base=3, w=None):
    """A flat-bottomed cloud. `base` rows make the thick bottom, and each (centre, radius) bump is a
    half circle that stands on it, so the top scallops cleanly. Light blue shades the last two rows."""
    span_left = min(cx - r for cx, r in bumps)
    span_right = max(cx + r for cx, r in bumps)
    width = (w or (span_right - span_left + 1))
    shift = -span_left
    heights = [base] * width
    for cx, r in bumps:
        for x in range(cx - r, cx + r + 1):
            rise = int(round((r * r - (x - cx) ** 2) ** 0.5))
            heights[x + shift] = max(heights[x + shift], base + rise)
    top = max(heights)
    im = canvas(width + 2, top + 2)
    for x in range(width):
        for row in range(heights[x]):                       # row 0 is the bottom
            y = top + 1 - row
            low = row < 2
            im.putpixel((x + 1, y), CLOUD_SHADE if low else WHITE)
    # round the two bottom corners by one pixel
    for x in (0, width - 1):
        im.putpixel((x + 1, top + 1), CLEAR)
    # outline: every transparent pixel that touches the body, sides included
    body = lambda x, y: 0 <= x < im.width and 0 <= y < im.height and im.getpixel((x, y))[3] != 0
    out = [(x, y) for y in range(im.height) for x in range(im.width) if not body(x, y)
           and any(body(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for p in out:
        im.putpixel(p, CLOUD_EDGE)
    return im


def bush(w, h, bumps):
    return blob(bumps, w, h, HILL, HILL_LIGHT, GREEN, K)


# --- hills: a dome with a black outline, a light left slope, dithered dark right slope, two eyes.
def hill(w, h):
    im = canvas(w + 2, h + 2)
    half = lambda y: int(round((w / 2) * (1 - ((h - 1 - y) / h) ** 2.1) ** 0.5))
    cx = (w + 2) / 2
    for y in range(h):
        hw = half(y)
        left, right = int(cx - hw), int(cx + hw)
        for x in range(left, right):
            im.putpixel((x, y + 1), HILL)
    # shading: a lit band down the left slope, dithered shade down the right slope
    for y in range(1, h + 1):
        xs = [x for x in range(w + 2) if im.getpixel((x, y)) == HILL]
        if not xs:
            continue
        for x in xs[:max(2, len(xs) // 6)]:
            im.putpixel((x, y), HILL_LIGHT)
        for x in xs[-max(3, len(xs) // 5):]:
            if (x + y) % 2 == 0:
                im.putpixel((x, y), GREEN)
    # outline
    outline = []
    for y in range(h + 2):
        for x in range(w + 2):
            if im.getpixel((x, y))[3] == 0:
                near = [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
                if any(0 <= a < w + 2 and 0 <= b < h + 2 and im.getpixel((a, b))[3] for a, b in near):
                    outline.append((x, y))
    for p in outline:
        im.putpixel(p, K)
    # two eyes
    ex, ey = int(cx), int(h * 0.42)
    for dx in (-5, 3):
        rect(im, ex + dx, ey, 2, 6, K)
    return im


# --- blocks: one question block and one brick block, 16 x 16.
def question_block():
    im = canvas(16, 16, K)
    rect(im, 1, 1, 14, 14, GOLD)
    rect(im, 1, 1, 14, 1, GOLD_LIGHT); rect(im, 1, 1, 1, 14, GOLD_LIGHT)
    rect(im, 14, 2, 1, 13, GOLD_SHADE); rect(im, 2, 14, 13, 1, GOLD_SHADE)
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        im.putpixel((x, y), GLYPH)
    glyph = ["..XXX..", ".X...X.", ".....X.", "....X..", "...X...", ".......", "...X..."]
    for gy, row in enumerate(glyph):
        for gx, ch in enumerate(row):
            if ch == "X":
                im.putpixel((4 + gx, 4 + gy), GLYPH)
    for p in ((0, 0), (15, 0), (0, 15), (15, 15)):
        im.putpixel(p, CLEAR)
    return im


def brick_block():
    im = canvas(16, 16, K)
    for top, bottom, cuts in ((1, 7, (8,)), (9, 14, (4, 12))):
        edges = [0] + list(cuts) + [16]
        for a, b in zip(edges, edges[1:]):
            x1, x2 = a + 1, b - 1
            rect(im, x1, top, x2 - x1 + 1, bottom - top + 1, BRICK)
            rect(im, x1, top, x2 - x1 + 1, 1, BRICK_LIGHT)
            rect(im, x2, top + 1, 1, bottom - top, BRICK_SHADE)
    return im


def coin():
    """A spinning coin: four frames of 10 x 16 side by side (face, turning, edge-on, turning back)."""
    face = [
        "...KKKK...", "..KLLGGK..", ".KLLGGGGK.", ".KLGGGGGK.",
        "KLLGGSSGGK", "KLGGGSSGGK", "KLGGGSSGGK", "KLGGGSSGGK",
        "KLGGGSSGGK", "KLGGGSSGGK", "KLGGGSSGGK", "KGGGGSSGGK",
        ".KGGGGGGSK", ".KGGGGGSSK", "..KGGSSSK.", "...KKKK...",
    ]
    turning = [
        "...KKKK...", "..KLGGGK..", "..KLGGGK..", "..KLGGGK..",
        "..KLGSGK..", "..KLGSGK..", "..KLGSGK..", "..KLGSGK..",
        "..KLGSGK..", "..KLGSGK..", "..KLGSGK..", "..KGGSGK..",
        "..KGGGSK..", "..KGGGSK..", "..KGGSSK..", "...KKKK...",
    ]
    edge = ["....KK...."] + ["...KGSK..."] * 14 + ["....KK...."]
    colors = {"K": K, "L": GOLD_LIGHT, "G": GOLD, "S": GOLD_SHADE}
    frames = [face, turning, edge, [row[::-1] for row in turning]]
    im = canvas(10 * len(frames), 16)
    for i, rows in enumerate(frames):
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in colors:
                    im.putpixel((i * 10 + x, y), colors[ch])
    return im


# --- the menu cursor: a white arrow with a black outline, 6 x 9 native pixels.
def cursor():
    rows = ["K.....", "KK....", "KWK...", "KWWK..", "KWWWK.", "KWWK..", "KWK...", "KK....", "K....."]
    im = canvas(6, 9)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ".":
                im.putpixel((x, y), K if ch == "K" else WHITE)
    return im


# --- Yoshi's blink: an eyelid comes down over the eyes while the head stays where it is.
# The sheet is four frames side by side: open, lid a little down, lid more than half, shut. Only
# the white of the eyes changes; the outline of the two eye bumps is never touched. The lid is a
# slightly darker green than the head, so it reads as skin over the eye and not as more head, and
# the shut eyes are a short dark line low in the eye, well away from the head's own top outline.
def yoshi_sheet():
    src = Image.open(ROOT / "yoshi.png").convert("RGBA")
    w, h = src.size
    LID = (74, 178, 48, 255)     # the lid: head green, one step darker
    LINE = (14, 43, 18, 255)     # the shut eye, the same dark green as the outline
    EYE_X = range(17, 34)        # the two eyes, left and right
    FIRST, LAST, LINE_ROW = 1, 13, 11   # rows the white of the eye covers, and the row of the shut line
    EYE_WHITE = ((255, 255, 255), (16, 19, 26))   # the white and the pupil

    def white(x, y):
        pixel = src.getpixel((x, y))
        return pixel[3] >= 128 and pixel[:3] in EYE_WHITE

    sheet = canvas(w * 4, h)
    for frame, covered in enumerate((0, 3, 7, 13)):
        im = src.copy()
        for x in EYE_X:
            for y in range(FIRST, LAST + 1):
                if y <= covered and white(x, y):
                    im.putpixel((x, y), LID)
        if frame == 3:
            # a short line in each eye, one pixel in from the edges of its white
            run = [x for x in EYE_X if white(x, LINE_ROW)]
            groups, current = [], []
            for x in run:
                if current and x != current[-1] + 1:
                    groups.append(current)
                    current = []
                current.append(x)
            if current:
                groups.append(current)
            for group in groups:
                for x in group[1:-1]:
                    im.putpixel((x, LINE_ROW), LINE)
        sheet.paste(im, (frame * w, 0))
    return sheet

if __name__ == "__main__":
    save(ground(), ROOT / "levels" / "ground.png")
    save(pipe(), SCENE / "pipe.png")
    save(hill(80, 34), SCENE / "hill-big.png")
    save(hill(48, 20), SCENE / "hill-small.png")
    save(cloud([(5, 5), (17, 7), (29, 5)], base=4), SCENE / "cloud-big.png")
    save(cloud([(4, 4), (12, 5)], base=3), SCENE / "cloud-small.png")
    save(cloud([(3, 3), (9, 3)], base=2), SCENE / "cloud-tiny.png")
    save(cloud([(4, 4), (13, 5), (23, 6), (33, 4)], base=3), SCENE / "cloud-wide.png")
    save(cloud([(6, 6), (20, 9), (34, 7), (45, 4)], base=5), SCENE / "cloud-huge.png")
    full = pipe()
    save(full.crop((0, 0, 32, 14)), SCENE / "pipe-lip.png")      # the wide top, 14 rows
    save(full.crop((0, 14, 32, 16)), SCENE / "pipe-shaft.png")   # two body rows that repeat down any height
    save(bush(48, 16, [(9, 10, 6), (18, 7, 8), (30, 7, 8), (39, 10, 6), (24, 10, 6)]), SCENE / "bush-big.png")
    save(bush(32, 14, [(8, 9, 5), (16, 6, 6), (24, 9, 5), (16, 9, 5)]), SCENE / "bush-small.png")
    save(question_block(), SCENE / "block-question.png")
    save(brick_block(), SCENE / "block-brick.png")
    save(coin(), SCENE / "coin.png")
    save(cursor(), SCENE / "cursor.png")
    save(yoshi_sheet(), ROOT / "yoshi-sheet.png")
