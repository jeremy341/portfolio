// The builds and letters on the homepage, one character per stud: K black, D dark grey, G grey,
// W white, R red, B blue, Y yellow, N green, C light blue, O gold, . empty. "top" is a second
// layer of plates. tools/brick-art.mjs draws the fallback pictures from the same list.
export type Grid = string[];

export const builds: Record<string, { base: Grid; top: Grid }> = {
  mira: {
    base: ["....KKKK......", "...KKKKKK.....", "KKKKKKKKKKKKKK", "KDDDKKKKKKDRRK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK"],
    top: ["..............", "..............", "..............", "....GGGGGG....", "...GBBBBBBG...", "...GBCCBBBG...", "...GBCBBBBG...", "...GBBBBBBG...", "....GGGGGG....", ".............."],
  },
  torchvk: {
    base: ["DDDDDDDDDDDDDDDD", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DDDDDDDDDDDDDDDD", "...OOOOOOO.OO..."],
    top: ["................", "..GGGG....GGGG..", ".GKKKKG..GKKKKG.", ".GKRRKG..GKRRKG.", ".GKRRKG..GKRRKG.", ".GKKKKG..GKKKKG.", "..GGGG....GGGG..", "................", "................"],
  },
  poorup: {
    base: ["RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR"],
    top: ["..........", ".WW....WW.", ".WW....WW.", "..........", "....WW....", "....WW....", "..........", ".WW....WW.", ".WW....WW.", ".........."],
  },
  fluidic: {
    base: [".....BB.....", "....BBBB....", "....BBBB....", "...BBBBBB...", "..BBBBBBBB..", ".BBBBBBBBBB.", ".BBBBBBBBBB.", ".BBBBBBBBBB.", "..BBBBBBBB..", "...BBBBBB..."],
    top: ["............", "............", ".....C......", "....C.......", "...CC.......", "..CC........", "..C.........", "..C.........", "...C........", "............"],
  },
  writing: {
    base: ["YYYYYYYYYY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YYYYYYYYYY..."],
    top: [".............", "..KKKKKK...R.", "..........RR.", "..GGGGG..YY..", "........YY...", "..GGGG.YY....", "......YY.....", "..GG.OO......", "....KO.......", "............."],
  },
};

/** Capitals for the name, five studs wide and seven deep. */
export const letters: Record<string, Grid> = {
  J: ["..###", "...#.", "...#.", "...#.", "#..#.", "#..#.", ".##.."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."]
};
