// A brick clicks when you press something: one for a button, two for going to another page.
import { clack, soundSwitch } from "./brick-sound";

document.querySelectorAll<HTMLButtonElement>("[data-sound]").forEach(soundSwitch);

// The town and the figure creator make their own noises.
const QUIET = "[data-world-ui], [data-brick-creator], [data-brick-spots], [data-sound], [data-brick-mine], [data-brick-random]";
function press(target: EventTarget | null) {
  const pressed = (target as Element | null)?.closest?.("a[href], button, summary");
  if (!pressed || pressed.closest(QUIET)) return;
  if (pressed.matches("a")) {
    clack(420, 0.35);
    clack(620, 0.3, 0.07);
  } else clack(560, 0.35);
}
// Played on the way down, so it is heard before the next page takes over. A finger only counts
// once it lifts, or scrolling would click too.
addEventListener("pointerdown", (event) => event.pointerType === "mouse" && event.button === 0 && press(event.target));
addEventListener("pointerup", (event) => event.pointerType !== "mouse" && press(event.target));
addEventListener("click", (event) => event.detail === 0 && press(event.target)); // the keyboard
