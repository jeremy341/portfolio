"""Paint the alternate home's original terrain on a native 320 x 60 pixel grid."""
import struct
import zlib
from pathlib import Path

W, H = 320, 60
ROOT = Path(__file__).resolve().parents[1] / "public" / "jerrys-world"
DAY = ("b3dcb0","8ac98f","345b33","62bd4e","a6e677","317f3b","78492d","925931","ac6f3e","dfa166","fbe77e","fff0bb")
NIGHT = ("2e514e","3a6554","122c31","497e50","89ae69","2f5d46","302936","493744","5a454e","967066","ebca75","e2d8ae")
LEFT = [(0,48),(8,43),(15,38),(22,33),(27,27),(33,22),(39,18),(48,17),(55,18),(61,23),(67,30),(74,36),(81,42),(91,47),(101,53)]
RIGHT = [(188,53),(200,49),(210,44),(218,39),(225,35),(233,30),(241,26),(254,25),(264,27),(272,32),(282,37),(295,44),(306,48),(320,48)]
GROUND = [(0,49),(22,47),(61,45),(81,48),(101,51),(135,52),(170,52),(198,49),(221,48),(247,44),(272,43),(294,46),(310,49),(320,49)]

def paint(palette, name):
    buf = bytearray(W*H*4)
    ink = [bytes.fromhex(c) + b"\xff" for c in palette]
    def r(x,y,w,h,c):
        start, end = max(0,x), min(W,x+w)
        if end <= start:
            return
        for yy in range(max(0,y), min(H,y+h)):
            at = (yy*W+start)*4
            buf[at:at+(end-start)*4] = ink[c]*(end-start)

    for contour in (LEFT, RIGHT):
        for (x,y),(n,_) in zip(contour,contour[1:]):
            r(x,y,n-x,H-y,0)
            r(x,y+7,n-x,H-y,1)

    for x,y in [(19,42),(31,34),(42,28),(48,31),(54,36),(63,42),(226,44),(244,34),(256,38),(265,41),(276,46)]:
        r(x,y,2,5,0); r(x+2,y+2,1,2,0)

    for (x,y),(n,_) in zip(GROUND,GROUND[1:]):
        r(x,y,n-x,H-y,6)
        r(x,y,n-x,1,2); r(x,y+1,n-x,1,4); r(x,y+2,n-x,3,3); r(x,y+5,n-x,1,5)
        for xx in range((x+7)//8*8,n-3,8):
            r(xx,y+7,3,2,7); r(xx+1,y+10,3,2,8)
        for xx in range((x+5)//11*11,n-2,11):
            r(xx,y+3,2,2,5)

    for x,y in [(13,48),(62,45),(96,48),(123,51),(187,51),(237,47),(291,43),(312,49)]:
        r(x+2,y-4,1,4,2); r(x,y-3,1,3,2); r(x+5,y-3,1,3,2)
        r(x+1,y-2,4,2,3); r(x+2,y-3,1,1,4)
    for x,y in [(47,44),(113,50),(203,48),(266,43),(275,42)]:
        r(x,y-3,1,3,5); r(x-1,y-4,3,2,11); r(x,y-5,1,3,10)

    # Tiny computer workbench: every highlight, leg and screen pixel is placed by hand.
    r(246,39,18,2,2); r(247,38,16,1,9); r(248,41,2,3,2); r(260,41,2,3,2)
    r(248,33,5,5,2); r(247,30,9,6,2); r(248,31,7,4,11); r(249,32,5,2,5)
    r(250,32,2,1,4); r(251,36,6,1,9); r(257,35,5,3,2); r(258,36,3,1,3); r(260,36,1,1,4)

    def chunk(tag,data):
        return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data))
    rows = b"".join(b"\0"+buf[y*W*4:(y+1)*W*4] for y in range(H))
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR",struct.pack(">IIBBBBB",W,H,8,6,0,0,0)) + chunk(b"IDAT",zlib.compress(rows,9)) + chunk(b"IEND",b"")
    (ROOT / ("terrain-" + name + ".png")).write_bytes(png)

if __name__ == "__main__":
    paint(DAY,"day")
    paint(NIGHT,"night")
