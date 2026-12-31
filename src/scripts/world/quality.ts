// Keeps the town smooth on slower machines: when frames come too slowly for a while, it gives
// up a little sharpness. It never goes below one dot a pixel or drops the shadows, and only
// ever steps down, so it never flickers. `near`: how close ground studs have the finest circle.
export const LEVELS = [
  { ratio: 2, shadows: 3072, near: 60 },
  { ratio: 1.5, shadows: 3072, near: 40 },
  { ratio: 1, shadows: 2048, near: 30 },
];
const SLOW = 1 / 30; // seconds a frame
const WINDOW = 3; // seconds judged at a time

export function governor() {
  let level = 0;
  let time = -2; // the first moments, while things load, don't count
  let frames = 0;
  /** Takes the seconds since the last frame; answers with a new level when it steps down. */
  return (dt: number) => {
    if (dt > 0.5) return null; // the tab was away
    time += dt;
    if (time < 0) return null;
    frames++;
    if (time < WINDOW) return null;
    const slow = time / frames > SLOW;
    time = frames = 0;
    return slow && level < LEVELS.length - 1 ? ++level : null;
  };
}
