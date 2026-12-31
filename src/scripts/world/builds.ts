// What the brick pile can be built into. Every model uses the same eight bricks, four 2 x 4 and
// four 2 x 2, so smashing one and building the next is something real bricks could do.
// Each brick is [x, level, z, width, depth] in studs from the pile's corner. No 3D code here.
export type Piece = [number, number, number, number, number];

export const MODELS: Record<"tower" | "stairs" | "gate", Piece[]> = {
  tower: [
    [0, 0, 0, 2, 4], [2, 0, 0, 2, 4], [0, 1, 0, 4, 2], [0, 1, 2, 4, 2],
    [0, 2, 1, 2, 2], [2, 2, 1, 2, 2], [1, 3, 0, 2, 2], [1, 3, 2, 2, 2],
  ],
  stairs: [
    [0, 0, 0, 2, 4], [2, 0, 0, 2, 4], [4, 0, 0, 2, 4], [6, 0, 0, 2, 4],
    [4, 1, 0, 2, 2], [4, 1, 2, 2, 2], [6, 1, 0, 2, 2], [6, 2, 0, 2, 2],
  ],
  gate: [
    [1, 2, 0, 4, 2], [0, 3, 0, 4, 2], [4, 3, 0, 4, 2], [2, 4, 0, 4, 2],
    [0, 0, 0, 2, 2], [4, 0, 0, 2, 2], [0, 1, 0, 2, 2], [4, 1, 0, 2, 2],
  ],
};
/** The ground the models take up. */
export const PLOT = { w: 8, d: 4 };
