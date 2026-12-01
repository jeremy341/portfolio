"""Build the alternate portfolio's text face from the 88x31/banner pixel grid.
Requires fontTools. The committed TTF makes Python unnecessary for the site build.
"""
import ast
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = Path(__file__).resolve().parents[1]
def patterns(path, name):
    tree = ast.parse((ROOT / path).read_text(encoding="utf-8"))
    return next(ast.literal_eval(n.value) for n in tree.body
                if isinstance(n, ast.Assign)
                and any(isinstance(t, ast.Name) and t.id == name for t in n.targets))

UPPER = {
    "A": ".###. #...# #...# ##### #...# #...# #...#",
    "B": "####. #...# #...# ####. #...# #...# ####.",
    "C": ".#### #.... #.... #.... #.... #.... .####",
    "D": "####. #...# #...# #...# #...# #...# ####.",
    "E": "##### #.... #.... ####. #.... #.... #####",
    "F": "##### #.... #.... ####. #.... #.... #....",
    "G": ".#### #.... #.... #.### #...# #...# .###.",
    "H": "#...# #...# #...# ##### #...# #...# #...#",
    "I": "### .#. .#. .#. .#. .#. ###",
    "J": "..### ...#. ...#. ...#. ...#. #..#. .##..",
    "K": "#...# #..#. #.#.. ##... #.#.. #..#. #...#",
    "L": "#.... #.... #.... #.... #.... #.... #####",
    "M": "#...# ##.## #.#.# #...# #...# #...# #...#",
    "N": "#...# ##..# #.#.# #..## #...# #...# #...#",
    "O": ".###. #...# #...# #...# #...# #...# .###.",
    "P": "####. #...# #...# ####. #.... #.... #....",
    "Q": ".###. #...# #...# #...# #.#.# #..#. .##.#",
    "R": "####. #...# #...# ####. #.#.. #..#. #...#",
    "S": ".#### #.... #.... .###. ....# ....# ####.",
    "T": "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..",
    "U": "#...# #...# #...# #...# #...# #...# .###.",
    "V": "#...# #...# #...# #...# #...# .#.#. ..#..",
    "W": "#...# #...# #...# #.#.# #.#.# ##.## #...#",
    "X": "#...# #...# .#.#. ..#.. .#.#. #...# #...#",
    "Y": "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..",
    "Z": "##### ....# ...#. ..#.. .#... #.... #####",
}
DIGITS = {
    "0": ".###. ##.## ##.## ##.## ##.## ##.## .###.",
    "1": ".## ##. .#. .#. .#. .#. ###",
    "2": ".###. ##.## ...## ..##. .##.. ##... #####",
    "3": "####. ...## ...## .###. ...## ...## ####.",
    "4": "##.## ##.## ##.## ##### ...## ...## ...##",
    "5": "##### ##... ##... ####. ...## ...## ####.",
    "6": ".#### ##... ##... ####. ##.## ##.## .###.",
    "7": "##### ...## ...## ..##. .##.. .##.. .##..",
    "8": ".###. ##.## ##.## .###. ##.## ##.## .###.",
    "9": ".###. ##.## ##.## .#### ...## ...## ####.",
}
LOWER = {
    "j": "..# ... ..# ..# ..# ..# ..# #.# .#.",
    "q": ".... .... .### #..# #..# #..# .### ...# ...#",
    "v": ".... .... #..# #..# #..# .##. .##. .... ....",
    "x": ".... .... #..# .##. .##. .##. #..# .... ....",
    "z": ".... .... #### ...# ..#. .#.. #### .... ....",
    "ß": ".##. #..# #.## #... #.## #..# #.## .... ....",
}
SYMBOLS = {
    "'": "## ## .#",
    '"': "#.# #.#",
    "!": "## ## ## ## ## .. ##",
    "?": ".###. #...# ....# ...#. ..#.. ..... ..#..",
    "-": "..... ..... ..... ..... #####",
    "/": "....# ....# ...#. ..#.. .#... #.... #....",
    "(": "..# .#. #.. #.. #.. .#. ..#",
    ")": "#.. .#. ..# ..# ..# .#. #..",
    "&": ".##.. #..#. #.#.. .#... #.#.# #..#. .##.#",
    "+": "..... ..... ..#.. ..#.. ##### ..#.. ..#..",
    "–": "...... ...... ...... ...... ######",
    "—": "........ ........ ........ ........ ########",
    "→": "....... ....#.. .....#. ####### .....#. ....#..",
    "←": "....... ..#.... .#..... ####### .#..... ..#....",
    "↓": "...#... ...#... ...#... #..#..# .#.#.#. ..###.. ...#...",
    "↗": "....### .....## ....#.# ...#... ..#.... .#.....",
}
bitmap = {c: p.split() for c, p in {**UPPER, **DIGITS, **LOWER, **SYMBOLS}.items()}
for c, p in patterns("button/banner/pixel.py", "BODY").items():
    bitmap[c] = ["", ""] + p.split()
bitmap.update({c: p.split() for c, p in patterns("button/banner/pixel.py", "FULL").items()})
bitmap["’"] = bitmap["'"]
bitmap["‘"] = bitmap["'"]
bitmap["“"] = bitmap['"']
bitmap["”"] = bitmap['"']
for accent, original in zip("ÄÖÜäöüÉé", "AOUaouEe"):
    w = max(map(len, bitmap[original]))
    mark = ".#.#." if w >= 5 else "#..#"
    if accent in "Éé":
        mark = "..#." if w >= 4 else "..#"
    bitmap[accent] = [mark, ""] + bitmap[original]
for c in " \u00a0":
    bitmap[c] = []

CELL = 128
def make_glyph(rows, accented=False):
    pen = TTGlyphPen(None)
    width = max(map(len, rows), default=0)
    start = 8 if accented else 6
    for r, line in enumerate(rows):
        x = 0
        while x < len(line):
            if line[x] != "#":
                x += 1
                continue
            end = x + 1
            while end < len(line) and line[end] == "#":
                end += 1
            a, b, y = (x + 0.5) * CELL, (end + 0.5) * CELL, (start - r) * CELL
            pen.moveTo((int(a), y))
            pen.lineTo((int(a), y + CELL))
            pen.lineTo((int(b), y + CELL))
            pen.lineTo((int(b), y))
            pen.closePath()
            x = end
    return pen.glyph(), ((width + 1) * CELL if width else 3 * CELL, CELL // 2 if width else 0)

glyphs, metrics, cmap = {}, {}, {}
glyphs[".notdef"], metrics[".notdef"] = make_glyph([])
for c, rows in bitmap.items():
    name = f"uni{ord(c):04X}"
    glyphs[name], metrics[name] = make_glyph(rows, accented=c in "ÄÖÜäöüÉé")
    cmap[ord(c)] = name
fb = FontBuilder(1024, isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=1152, descent=-256)
fb.setupNameTable({"familyName": "Less Serious Pixel", "styleName": "Regular",
                   "fullName": "Less Serious Pixel", "psName": "LessSeriousPixel",
                   "uniqueFontIdentifier": "LessSeriousPixel 1.1"})
fb.setupOS2(sTypoAscender=1152, sTypoDescender=-256, sTypoLineGap=0,
            usWinAscent=1152, usWinDescent=256, sxHeight=640, sCapHeight=896)
fb.setupPost()
fb.save(ROOT / "public/jerrys-world/less-serious-pixel.ttf")

# Heavier capitals for the display face: a two-pixel stem and a compact seven-row grid.
# Keep the regular face for longer headings, where the denser shapes are harder to read.
DISPLAY = {
    "A": ".####. ##..## ##..## ###### ##..## ##..## ##..##",
    "D": "#####. ##..## ##..## ##..## ##..## ##..## #####.",
    "E": "###### ##.... ##.... #####. ##.... ##.... ######",
    "J": "..#### ...##. ...##. ...##. ...##. ##.##. .###..",
    "K": "##..## ##.##. ####.. ###... ####.. ##.##. ##..##",
    "M": "##...## ###.### ####### ##.#.## ##...## ##...## ##...##",
    "O": ".####. ##..## ##..## ##..## ##..## ##..## .####.",
    "R": "#####. ##..## ##..## #####. ##.#.. ##.##. ##..##",
    "Y": "##..## ##..## .####. ..##.. ..##.. ..##.. ..##..",
}
for c, rows in DISPLAY.items():
    glyphs[cmap[ord(c)]], metrics[cmap[ord(c)]] = make_glyph(rows.split())
    glyphs[cmap[ord(c.lower())]], metrics[cmap[ord(c.lower())]] = make_glyph(rows.split())
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupNameTable({"familyName": "Less Serious Display", "styleName": "Regular",
                   "fullName": "Less Serious Display", "psName": "LessSeriousDisplay",
                   "uniqueFontIdentifier": "LessSeriousDisplay 1.0"})
fb.save(ROOT / "public/jerrys-world/less-serious-display.ttf")
