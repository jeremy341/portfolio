// Makes every button the front view of a real brick. In LEGO units a brick is 24 tall, a stud's
// place 20 wide, and a stud 12 wide and 4 tall; a brick is always a whole number of studs long.
// So the button's height sets the unit, and its width is rounded up to whole studs.
const BRICKS =
  ".brand, .site-nav > a, .back-link, .chips .chip, .linkbar a, .buttons a, .town-tag button, .world-bar button, .brick-actions button, .ed-bar button, .ed-movein, .ed-sign [type='submit']";

function fit(element: HTMLElement) {
  element.style.width = "";
  delete element.dataset.studs;
  // On printed pages a back link is a plain link.
  if (element.matches(".doc .back-link, .paper .back-link")) return;
  const { offsetWidth: width, offsetHeight: height } = element;
  if (!height) return;
  // The square contact bricks are the 1 x 2 x 2: twice as tall as a plain brick.
  const courses = element.matches(".hello a") ? 2 : 1;
  const pitch = ((height / courses) * 20) / 24;
  // A list item is only as wide as its button, so the room to grow is the list's.
  const holder = element.parentElement!;
  const room = (holder.tagName === "LI" ? holder.parentElement! : holder).clientWidth || Infinity;
  let studs = Math.max(1, Math.ceil(width / pitch - 0.05));
  if (studs * pitch > room + 1) studs = Math.max(1, Math.floor(room / pitch));
  element.style.width = `${studs * pitch}px`;
  element.style.setProperty("--pitch", `${pitch}px`);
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
  new MutationObserver(all).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["hidden", "open"],
  });
}
