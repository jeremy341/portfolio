// The builds and letters on the homepage, one character per stud: K black, D dark grey, G grey,
// W white, R red, B blue, Y yellow, N green, C light blue, O gold, M brown, . empty. "top" is a second
// layer of plates. tools/brick-art.mjs draws the fallback pictures from the same list.
export type Grid = string[];

export const builds: Record<string, { base: Grid; top: Grid }> = {
  // A laptop with code on it.
  work: {
    base: [".KKKKKKKKKKKKKK.", ".KKKKKKKKKKKKKK.", ".KKKKKKKKKKKKKK.", ".KKKKKKKKKKKKKK.", ".KKKKKKKKKKKKKK.", ".KKKKKKKKKKKKKK.", ".KKKKKKKKKKKKKK.", ".KKKKKKKKKKKKKK.", "GGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGG"],
    top: ["................", "...NNNN.CC......", ".....YYYYYY.....", ".....CCC.RR.....", "...NNNNNN.......", ".....YY.CCCC....", "...RR...........", "................", "..DD.DD.DD.DD...", "................", "..DDDDDDDDDD.DD.", "................"],
  },
  // A notebook and a pencil.
  blog: {
    base: ["YYYYYYYYYY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YYYYYYYYYY..."],
    top: [".............", "..KKKKKK...R.", "..........RR.", "..GGGGG..YY..", "........YY...", "..GGGG.YY....", "......YY.....", "..GG.OO......", "....KO.......", "..GGGGG......", ".............", "............."],
  },
  // A portrait: short hair, glasses, black hoodie.
  about: {
    base: Array(12).fill("CCCCCCCCCCCC"),
    top: ["...KKKKKK...", "..KKKKKKKK..", "..KMMMMMMK..", "..MMMMMMMM..", "..KKKMMKKK..", "..KWKKKKWK..", "..MMMMMMMM..", "...MMKKMM...", "....MMMM....", "..KKKMMKKK..", ".KKKKKKKKKK.", "KKKKKKKKKKKK"],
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
