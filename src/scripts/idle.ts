// A 3D view nobody is touching needn't redraw at full speed.
export function idle(rate = 20) {
  let touched = performance.now();
  let drawn = 0;
  for (const type of ["pointerdown", "pointermove", "wheel", "keydown", "click", "input"])
    addEventListener(type, () => (touched = performance.now()), { capture: true, passive: true });
  /** Whether to leave this frame out: at most 60 a second in use, `rate` after a few still seconds. */
  return (time: number) => {
    if (time - drawn < 1000 / (time - touched > 2500 ? rate : 66)) return true;
    drawn = time;
    return false;
  };
}
