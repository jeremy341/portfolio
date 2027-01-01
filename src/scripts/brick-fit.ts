import { onLayoutChange } from "./layout-watch";

// Makes every button the front view of a real brick, a whole number of its own studs long. Its
// ends also stand on whole studs of the 24px baseplate behind it, less a 2px seam at either end
// (site.css), so it is as long as whichever of the two needs more room. The town and the figure
// editor aren't laid on that plate: there a button is just its studs long.
const BRICKS =
  ".brand, .site-nav > a, .back-link, .chips .chip, .linkbar a, .buttons a, .town-tag button, .world-bar button, .brick-actions button, .ed-bar > button, .ed-more > button, .ed-movein, .ed-sign [type='submit']";

function fit(element: HTMLElement) {
  element.style.width = "";
  delete element.dataset.studs;
  const { offsetWidth: width, offsetHeight: height } = element;
  if (!height) return;
  const town = element.closest(".hero.is-world, .editor");
  // In LEGO units a brick is 24 tall and a stud's place 20 wide. The header's bricks keep the
  // larger studs they were drawn with; the rest are a size smaller.
  const pitch = town ? (height * 20) / 24 : element.matches(".brand") ? 48 : element.matches(".site-nav > a") ? 37.5 : 100 / 3;
  // A list item or wrapper only as wide as its button has no say: the room is what holds that.
  let holder = element.parentElement!;
  while (holder !== document.body && holder.clientWidth && holder.clientWidth - width < 8) holder = holder.parentElement!; // 8: its 2px margins
  const room = holder.clientWidth || Infinity;
  let studs = Math.max(1, Math.ceil(width / pitch - 0.05));
  let long = studs * pitch;
  if (!town) long = Math.max(Math.ceil((width + 4) / 24 - 0.05), Math.round(long / 24)) * 24;
  if (long > room + 1) {
    long = town ? Math.floor(room / pitch) * pitch : Math.floor(room / 24) * 24;
    studs = Math.max(1, Math.min(studs, Math.floor(long / pitch)));
  }
  if (!town) long -= 4;
  element.style.width = `${long}px`;
  element.style.setProperty("--pitch", `${long / studs}px`);
  element.style.setProperty("--stud", `${pitch / 5}px`);
  element.dataset.studs = String(studs);
}

export function brickFit() {
  let waiting = 0;
  const all = () => {
    cancelAnimationFrame(waiting);
    waiting = requestAnimationFrame(() => document.querySelectorAll<HTMLElement>(BRICKS).forEach(fit));
  };
  all();
  void document.fonts.ready.then(all);
  addEventListener("resize", all);
  // Menus, panels and the town's buttons appear later, and some labels change.
  onLayoutChange(all);
}
