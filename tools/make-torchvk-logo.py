"""Draw the TorchVK logo: a pixel torch on a dark tile, on a 32 x 32 grid.

The flame is four layers (red, orange, yellow, pale core), the torch a grey cup and handle.
Everything is drawn from scratch. Run it from the repository root:

    python tools/make-torchvk-logo.py
"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "public" / "jerrys-world" / "logos" / "torchvk.svg"

COLORS = {
    "R": "#e8402a", "O": "#f58a2a", "Y": "#ffd23f", "W": "#fff4b8",
    "L": "#c9ced6", "G": "#8a8f98", "g": "#5b6068",
}
grid = {}

def put(x, y, c):
    grid[(x, y)] = c

# The flame: the red outline of each row, then three layers inside it.
outer = {
    5: (16, 16), 6: (15, 16), 7: (15, 17), 8: (14, 17), 9: (14, 18), 10: (13, 18),
    11: (12, 19), 12: (11, 20), 13: (11, 20), 14: (11, 20), 15: (12, 20), 16: (12, 19), 17: (13, 18), 18: (14, 17),
}
layers = [("R", 0, 5, 18), ("O", 1, 8, 17), ("Y", 2, 10, 16), ("W", 3, 12, 15)]  # colour, inset, first row, last row
for color, inset, first, last in layers:
    for y in range(first, last + 1):
        x0, x1 = outer[y]
        for x in range(x0 + inset, x1 - inset + 1):
            put(x, y, color)

# Sparks that have left the flame.
for x, y in ((21, 7), (10, 9), (19, 4), (22, 11), (12, 5)):
    put(x, y, "R")

# The torch: a cup with a lit rim, a handle with a light and a dark side, and a small foot.
for x in range(11, 21): put(x, 19, "L" if 12 <= x <= 19 else "G")
for x in range(12, 20): put(x, 20, "G")
for x in range(13, 19): put(x, 21, "g")
for x in range(14, 18): put(x, 22, "g")
for y in range(23, 28):
    put(14, y, "L"); put(15, y, "G"); put(16, y, "G"); put(17, y, "g")
for x in range(12, 20): put(x, 28, "G" if x < 17 else "g")
for x in range(12, 20): put(x, 29, "g")

# One <rect> per horizontal run of one colour keeps the file small.
rects = []
for y in range(32):
    x = 0
    while x < 32:
        c = grid.get((x, y))
        if c is None:
            x += 1
            continue
        start = x
        while x < 32 and grid.get((x, y)) == c:
            x += 1
        rects.append(f'<rect x="{start}" y="{y}" width="{x - start}" height="1" fill="{COLORS[c]}"/>')

svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="TorchVK" shape-rendering="crispEdges">\n'
    '  <rect width="32" height="32" rx="8" fill="#0b0b0c"/>\n  ' + "\n  ".join(rects) + "\n</svg>\n"
)
OUT.write_text(svg, encoding="utf-8")
print(OUT.relative_to(OUT.parents[3]), len(svg), "bytes")
