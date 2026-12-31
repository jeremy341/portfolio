// Keeps the town smooth on slower machines: when frames come too slowly for a while, it gives
// up sharpness first and shadows last. It only ever steps down, so it never flickers.
// `studs`: how near the camera the ground's studs are real ones rather than painted.
export const LEVELS = [
  { ratio: 1.5, shadows: 2048, studs: 100 },
  { ratio: 1, shadows: 1024, studs: 70 },
  { ratio: 0.75, shadows: 0, studs: 40 },
];
const SLOW = 1 / 40; // seconds a frame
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
