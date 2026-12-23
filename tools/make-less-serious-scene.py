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

CLEAR = (0, 0, 0, 0)


def hexed(code):
    return tuple(int(code[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


# The whole world is painted with these 32 colours (docs/less-serious-visual-system.md). Outlines
# are the darkest colour of their own material, never black, and the light comes from the top left.
PALETTE = {
    "ink": "14182e", "bark": "4a2412", "moss": "0e2b12",
    "paper": "fff9e9", "slate": "728191", "mist": "bac4cf",
    "sky": "5d93fd", "sky2": "9cc4ff", "sky3": "d6ecff",
    "green1": "1c5c3a", "green2": "2f8f2a", "green3": "5ccb3c", "green4": "b4ec5e",
    "earth1": "8a450c", "earth2": "b8672a", "earth3": "e0a05a", "earth4": "ffe0af",
    "gold": "f0b020", "gold2": "fff06a",
    "red1": "6a1a2c", "red2": "b62c38", "red3": "f2483b",
    "orange": "e8821e", "haze": "7fc4b4",
    "night1": "232a55", "night2": "3a4a8a", "night3": "6a7cc0",
    "nightgreen1": "1f4048", "nightgreen2": "2f6a55", "nightgreen3": "5f9a6a",
    "nightearth1": "5a3a4e", "nightearth2": "8a5a58",
}
C = {name: hexed(code) for name, code in PALETTE.items()}
BRICK, BRICK_LIGHT, BRICK_SHADE = C["earth2"], C["earth3"], C["earth1"]
GREEN, GREEN_LIGHT, GREEN_DARK = C["green2"], C["green3"], C["green1"]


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

    im = canvas(16, 16, C["bark"])
    brick(im, 0, 6, 0, 6)       # upper course: two bricks, black mortar between and below
    brick(im, 8, 14, 0, 6)
    # Lower course, shifted half a brick. Its second brick crosses the tile edge, so it is drawn
    # on a wider strip and folded back, which keeps the repeat free of a seam.
    strip = canvas(24, 8, C["bark"])
    brick(strip, 4, 10, 0, 6)
    brick(strip, 12, 18, 0, 6)
    im.paste(strip.crop((0, 0, 16, 8)), (0, 8))
    im.paste(strip.crop((16, 0, 19, 8)), (0, 8))
    return im


# --- the grassy ground: four tiles across, a row of turf over a row of earth.
def turf():
    im = canvas(64, 32, C["earth2"])
    drip = [5, 6, 7, 7, 6, 5, 4, 5, 6, 8, 8, 7, 5, 4, 4, 5]        # how far the grass hangs down
    for x in range(64):
        d = drip[(x + (x // 16) * 5) % 16]
        rect(im, x, 0, 1, 1, C["green4"])
        rect(im, x, 1, 1, d - 2, C["green3"])
        rect(im, x, d - 1, 1, 2, C["green2"])
        rect(im, x, d + 1, 1, 1, C["earth1"])                       # the shadow the turf throws
    for x in (3, 13, 22, 36, 45, 57):                               # blades catching the light
        rect(im, x, 1, 1, 2, C["green4"])
    # pebbles and packed clods, lit from the top left; the pattern never lines up with a tile edge
    for x, y, w, h in ((6, 13, 5, 3), (24, 16, 7, 4), (43, 12, 4, 3), (54, 19, 6, 4), (12, 24, 7, 4), (34, 25, 5, 3), (2, 29, 4, 2), (48, 28, 5, 3)):
        rect(im, x, y, w, h, C["earth1"])
        rect(im, x, y, w - 1, h - 1, C["earth3"])
        rect(im, x + 1, y + 1, w - 2, h - 2, C["earth2"])
    for x, y in ((18, 12), (31, 21), (40, 19), (60, 13), (21, 29), (8, 20), (51, 24), (28, 11)):
        im.putpixel((x, y), C["earth1"])
    return im


# --- pipe: 32 x 32, a wide lip over a narrower body, in four flat bands from light to dark.
def pipe():
    im = canvas(32, 32)
    def shade(x0, y0, x1, y1):
        rect(im, x0, y0, x1 - x0 + 1, y1 - y0 + 1, GREEN)
        rect(im, x0, y0, 6, y1 - y0 + 1, GREEN_LIGHT)
        rect(im, x0 + 2, y0, 2, y1 - y0 + 1, C["green4"])
        rect(im, x1 - 5, y0, 6, y1 - y0 + 1, GREEN_DARK)
    rect(im, 0, 0, 32, 14, C["moss"])
    shade(1, 1, 30, 12)
    rect(im, 2, 14, 28, 18, C["moss"])
    shade(3, 14, 28, 31)
    rect(im, 3, 14, 26, 2, GREEN_DARK)                               # the lip's shadow
    rect(im, 1, 13, 30, 1, C["moss"])
    return im


def heights(bumps, w):
    """The skyline of overlapping round bumps: (centre, half width, height) each."""
    out = [0] * w
    for cx, half, h in bumps:
        for x in range(max(0, cx - half), min(w, cx + half + 1)):
            out[x] = max(out[x], round(h * (1 - ((x - cx) / half) ** 2) ** 0.5))
    return out


# --- clouds: flat below, round above, no outline: a pale edge on top fades them into the sky.
def cloud(w, h, bumps):
    im = canvas(w, h)
    top = heights(bumps, w)
    for x in range(w):
        for row in range(top[x]):
            y = h - 1 - row
            c = C["sky2"] if row < 1 else C["sky3"] if row < max(2, h // 5) else C["paper"]
            im.putpixel((x, y), c)
        # a soft fold under each bump, on the side away from the light
        if 3 < x < w - 1 and top[x] and top[x - 1] > top[x] + 0 and top[x] > h // 3:
            im.putpixel((x, h - top[x]), C["sky3"])
    im.putpixel((0, h - 1), CLEAR); im.putpixel((w - 1, h - 1), CLEAR)
    return im


# --- hills and bushes: a silhouette in dark green, a lit rim on the left, flat shade on the right.
def mound(w, h, bumps, tufts):
    im = canvas(w, h)
    top = heights(bumps, w)
    peak = max(range(w), key=lambda x: top[x])
    for x in range(w):
        for row in range(top[x]):
            y = h - 1 - row
            depth = top[x] - row                                    # 1 at the surface
            edge = depth == 1 or x in (0, w - 1) or row >= top[x - 1] or row >= top[min(w - 1, x + 1)]
            # the shade starts further right near the foot, so its edge follows the round of the hill
            lit = x < peak + (top[peak] - row) * w / (6 * top[peak]) + w * 0.03
            if edge: c = C["green1"]
            elif depth <= 3 and lit: c = C["green4"]
            elif depth <= 6 and lit: c = C["green3"]
            else: c = C["green3"] if lit else C["green2"]
            im.putpixel((x, y), c)
    for x, y in tufts:                                               # small tufts of grass, three strokes
        if im.getpixel((x, y))[3]:
            for dx, dy in ((0, 0), (1, 1), (2, 0), (3, 1), (4, 0)):
                im.putpixel((x + dx, y + dy), C["green1"])
    return im


# --- background strips, far to near. Each repeats without a seam, because every bump wraps round.
def wrap(bumps, w):
    return [(cx + shift, half, h) for cx, half, h in bumps for shift in (-w, 0, w)]


def range_far():
    """Pale mountains in the haze, 640 x 72."""
    w, h = 640, 72
    im = canvas(w, h)
    peaks = [(40, 90, 44), (118, 70, 60), (196, 84, 38), (290, 96, 54), (372, 60, 40), (452, 88, 66), (540, 74, 42), (604, 66, 52)]
    for x in range(w):
        best = 0
        for cx, half, ph in peaks:
            for s in (-w, 0, w):
                d = abs(x - cx - s)
                if d < half:
                    # straight slopes in steps of two, so the ridge reads as drawn and not as a curve
                    best = max(best, round(ph * (1 - d / half)) // 2 * 2)
        left = 0
        for cx, half, ph in peaks:
            for s in (-w, 0, w):
                d = x - cx - s
                if -half < d <= 0 and round(ph * (1 + d / half)) // 2 * 2 == best:
                    left = 1
        for row in range(best):
            y = h - 1 - row
            im.putpixel((x, y), C["sky3"] if left and best - row <= 4 else C["sky2"])
    return im


def range_mid():
    """Rounded, wooded hills in the haze colour, 576 x 56."""
    w, h = 576, 56
    im = canvas(w, h)
    big = heights(wrap([(30, 62, 26), (112, 74, 38), (214, 66, 24), (300, 80, 44), (410, 70, 30), (498, 78, 40)], w), w)
    for x in range(w):
        crown = [2, 3, 4, 4, 3, 2, 0, 1][x % 8]                      # tree tops along the ridge
        t = max(8, big[x]) + crown
        for row in range(t):
            y = h - 1 - row
            im.putpixel((x, y), C["sky2"] if t - row == 1 else C["haze"])
    return im


def range_near():
    """A low hedge right behind the ground, 512 x 24."""
    w, h = 512, 24
    im = canvas(w, h)
    bumps, x, n = [], 0, 0
    sizes = [(15, 11), (11, 15), (13, 9), (17, 17), (10, 12), (14, 8)]
    while x < w:
        half, bh = sizes[n % 6]
        bumps.append((x + half, half, bh)); x += half + 5; n += 1
    top = heights(wrap(bumps, w), w)
    for x in range(w):
        t = max(5, top[x])
        for row in range(t):
            d = t - row
            im.putpixel((x, h - 1 - row), C["green3"] if d <= 2 else C["green2"] if d <= 6 else C["green1"])
    return im


# --- the name sign: 104 x 52, three planks on two ropes, painted letters cut from the old title.
def name_sign():
    w, h = 104, 52
    im = canvas(w, h)
    rect(im, 1, 1, w - 3, h - 3, C["bark"])
    for i, (y, ph) in enumerate(((2, 15), (18, 15), (34, 14))):
        rect(im, 2, y, w - 5, ph, C["earth1"])
        rect(im, 2, y, w - 5, 1, C["earth3"])
        rect(im, 2, y + ph - 1, w - 5, 1, C["bark"])
        for gx, gw, gy in ((6 + i * 9, 14, 5), (40 + i * 13, 20, 9), (72 - i * 7, 16, 4)):
            rect(im, gx, y + gy, gw, 1, C["bark"])                   # wood grain
    for x in (4, w - 8):
        for y in (4, h - 9):
            rect(im, x, y, 3, 3, C["bark"]); im.putpixel((x, y), C["earth4"]); im.putpixel((x + 1, y), C["earth3"]); im.putpixel((x, y + 1), C["earth3"])
    rect(im, w - 2, 3, 2, h - 3, C["bark"]); rect(im, 3, h - 2, w - 3, 2, C["bark"])   # hard shadow
    letters = Image.open(ROOT / "cartridge-jerry.png").convert("RGBA")
    ox, oy = 12, 6
    solid = lambda x, y: 0 <= x < letters.width and 0 <= y < letters.height and letters.getpixel((x, y))[3] > 0
    for y in range(letters.height + 2):
        for x in range(letters.width + 2):
            if solid(x - 2, y - 2) or solid(x - 1, y - 1):
                im.putpixel((ox + x, oy + y), C["bark"])
    for y in range(letters.height):
        for x in range(letters.width):
            if solid(x, y):
                c = C["paper"] if not solid(x - 1, y) or not solid(x, y - 1) else C["earth4"] if y < 28 else C["earth3"]
                im.putpixel((ox + x, oy + y), c)
    return im


# --- blocks: one question block and one brick block, 16 x 16.
def question_block():
    im = canvas(16, 16, C["bark"])
    GOLD, GOLD_LIGHT, GOLD_SHADE, GLYPH = C["gold"], C["gold2"], C["orange"], C["earth1"]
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
    im = canvas(16, 16, C["bark"])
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
    colors = {"K": C["earth1"], "L": C["gold2"], "G": C["gold"], "S": C["orange"]}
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
                im.putpixel((x, y), C["ink"] if ch == "K" else C["paper"])
    return im


# --- older drawings, moved onto the palette: every pixel takes its nearest colour.
def repaint(im):
    im = im.convert("RGBA")
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, alpha = im.getpixel((x, y))
            if alpha < 128:
                im.putpixel((x, y), CLEAR)
            else:
                im.putpixel((x, y), min(C.values(), key=lambda c: 2 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 3 * (c[2] - b) ** 2))
    return im


# --- Yoshi's blink: an eyelid comes down over the eyes while the head stays where it is.
# The sheet is four frames side by side: open, lid a little down, lid more than half, shut. Only
# the white of the eyes changes; the outline of the two eye bumps is never touched. The lid is a
# slightly darker green than the head, so it reads as skin over the eye and not as more head, and
# the shut eyes are a short dark line low in the eye, well away from the head's own top outline.
def yoshi_sheet():
    src = repaint(Image.open(ROOT / "yoshi.png").convert("RGBA"))
    w, h = src.size
    LID = C["green2"]            # the lid: head green, one step darker
    LINE = C["moss"]              # the shut eye, the same dark green as the outline
    EYE_X = range(17, 34)        # the two eyes, left and right
    FIRST, LAST, LINE_ROW = 1, 13, 11   # rows the white of the eye covers, and the row of the shut line
    EYE_WHITE = (C["paper"][:3], C["ink"][:3])   # the white and the pupil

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
    save(turf(), SCENE / "turf.png")
    save(name_sign(), SCENE / "name-sign.png")
    save(range_far(), SCENE / "range-far.png")
    save(range_mid(), SCENE / "range-mid.png")
    save(range_near(), SCENE / "range-near.png")
    save(pipe(), SCENE / "pipe.png")
    save(mound(96, 40, [(46, 46, 39), (76, 20, 18), (14, 14, 12)], [(30, 18), (52, 26), (66, 20), (20, 32), (44, 13)]), SCENE / "hill-big.png")
    save(mound(56, 24, [(26, 26, 23), (46, 10, 9)], [(18, 12), (32, 16)]), SCENE / "hill-small.png")
    save(cloud(40, 14, [(9, 9, 8), (20, 10, 13), (31, 9, 7)]), SCENE / "cloud-big.png")
    save(cloud(24, 10, [(7, 7, 6), (15, 8, 9)]), SCENE / "cloud-small.png")
    save(cloud(16, 7, [(5, 5, 4), (10, 5, 6)]), SCENE / "cloud-tiny.png")
    save(cloud(48, 13, [(8, 8, 6), (20, 10, 12), (32, 9, 9), (41, 7, 5)]), SCENE / "cloud-wide.png")
    save(cloud(64, 20, [(12, 12, 9), (27, 13, 19), (43, 13, 14), (54, 10, 8)]), SCENE / "cloud-huge.png")
    full = pipe()
    save(full.crop((0, 0, 32, 14)), SCENE / "pipe-lip.png")      # the wide top, 14 rows
    save(full.crop((0, 14, 32, 16)), SCENE / "pipe-shaft.png")   # two body rows that repeat down any height
    save(mound(50, 18, [(10, 10, 10), (24, 13, 17), (40, 9, 11)], []), SCENE / "bush-big.png")
    save(mound(34, 14, [(9, 9, 9), (21, 12, 13)], []), SCENE / "bush-small.png")
    save(question_block(), SCENE / "block-question.png")
    save(brick_block(), SCENE / "block-brick.png")
    save(coin(), SCENE / "coin.png")
    save(cursor(), SCENE / "cursor.png")
    save(yoshi_sheet(), ROOT / "yoshi-sheet.png")
    for name in ("apple.png", "egg.png", "heart-red.png", "sparkle-3.png", "star.png", "levels/select-en.png", "levels/select-de.png",
                 "game/block-used.png", "game/egg.png", "game/flag.png", "game/shell.png", "game/turtle.png", "game/walker.png",
                 *(f"levels/{slug}.png" for slug in ("abivault", "fluidicstudio", "mira", "mobilenet-on-fpga", "poorup", "torchvk"))):
        save(repaint(Image.open(ROOT / name)), ROOT / name)
