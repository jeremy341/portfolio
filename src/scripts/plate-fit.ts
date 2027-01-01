// Keeps the page on the baseplate: every box starts and ends between two studs, never through one.
// CSS can size the columns and gaps in whole studs, but not a box that is as tall as its words,
// so those are rounded up here and moved to the next line of the plate.
import { onLayoutChange } from "./layout-watch";

const STUD = 24;
const BOXES =
  ".page-title, .hello h2, .about-card, .hello a, .belt-88, .copy-88, .about .brick, .brick-actions button, .brick-credit, .show-row, .show-box, .show-studs, .minis-title, .mini-box, .page-lead, .back-link, .article-sheet, .post-brick, .doc, .doc .cv-actions a, .cert, .notfound, .notfound-smash";
// These are already placed by what holds them (a row centres them, or the figure's foot does), so
// nudging them down would fight it.
const HELD = ".show-box, .brick-actions button, .brick-credit";
// Bricks already have their width (brick-fit.ts), a seam short of whole studs.
const SEAMED = "[data-studs], .back-link, .doc .cv-actions a";

/** How far `value` is from the line below it, ignoring a fraction of a pixel. */
const over = (value: number, unit = STUD) => {
  const rest = ((value % unit) + unit) % unit;
  return rest < 0.5 || unit - rest < 0.5 ? 0 : rest;
};

export function plateFit() {
  // The town stands on its own 3D plate, and the editor has none.
  if (document.querySelector(".hero.is-world, .editor")) return;
  const main = document.querySelector<HTMLElement>("main.frame");
  const footer = document.querySelector<HTMLElement>(".site-footer");
  const header = document.querySelector<HTMLElement>(".site-header");
  if (!main || !footer || !header) return;

  const zoom = () => Number(getComputedStyle(document.documentElement).getPropertyValue("--zoom")) || 1;
  const moved = new Set<HTMLElement>();
  const size = (element: Element) => `${(element as HTMLElement).offsetWidth}x${(element as HTMLElement).offsetHeight}`;
  const sizes = new Map<Element, string>();
  // Some boxes grow after they were measured: the figure as it loads, say.
  const grown = new ResizeObserver((entries) => {
    if (entries.some(({ target }) => sizes.get(target) !== size(target))) all();
  });

  /** Both say whether they had to change anything. */
  function down(element: HTMLElement, scale: number): boolean {
    if (element.matches(HELD)) return false;
    let changed = false;
    // Twice over, as a margin can collapse into its neighbour's and move less than asked.
    for (let tries = 0; tries < 3; tries++) {
      const rest = over((element.getBoundingClientRect().top - main!.getBoundingClientRect().top) / scale);
      if (!rest) break;
      const margin = parseFloat(getComputedStyle(element).marginTop) || 0;
      element.style.marginTop = `${margin + STUD - rest}px`;
      moved.add(element);
      changed = true;
    }
    return changed;
  }

  function tall(element: HTMLElement): boolean {
    // A slideshow's boxes are centred between arrows two studs deep, so they grow two at a time.
    const unit = element.matches(".show-box") ? STUD * 2 : STUD;
    const height = element.offsetHeight;
    if (!height || element.matches(SEAMED)) return false;
    const rest = over(height, unit);
    if (!rest) return false;
    element.style.boxSizing = "border-box";
    element.style.minHeight = `${height + unit - rest}px`;
    moved.add(element);
    return true;
  }

  function fit() {
    for (const element of moved) {
      for (const property of ["margin-top", "min-height", "box-sizing", "position", "left"]) element.style.removeProperty(property);
      if (!element.matches("[data-studs]")) element.style.removeProperty("width"); // that one is brick-fit's
    }
    moved.clear();
    main!.style.removeProperty("padding-top");
    main!.style.removeProperty("align-content");
    footer!.style.removeProperty("margin-bottom");

    // A short page is centred; lay it out from the top while measuring, and centre it after.
    const centred = getComputedStyle(main!).alignContent.includes("center");
    if (centred) main!.style.alignContent = "start";

    const scale = zoom();
    // What is on an article's tiles is not laid on the plate; only the tiles are.
    const boxes = [...document.querySelectorAll<HTMLElement>(BOXES)].filter((box) => box.offsetHeight && !box.parentElement!.closest(".article-sheet, .post-brick"));

    for (const box of boxes) {
      if (box.matches("[data-studs]")) continue;
      const width = box.offsetWidth;
      const seam = box.matches(SEAMED) ? 4 : 0;
      const rest = over(width + seam);
      if (!rest) continue;
      const room = box.parentElement!.clientWidth;
      const whole = width + seam - rest;
      box.style.boxSizing = "border-box";
      box.style.width = `${whole + (whole + STUD <= room ? STUD : 0) - seam}px`;
      moved.add(box);
    }
    // Heights from the inside out, tops from the first box on, until neither changes anything: each
    // upsets the other (a column's box stretches to its neighbour's new height, say).
    for (let round = 0, changed = true; changed && round < 6; round++) {
      changed = false;
      for (let i = boxes.length - 1; i >= 0; i--) changed = tall(boxes[i]) || changed;
      for (const box of boxes) changed = down(box, scale) || changed;
    }

    // A short page sits midway between the top bar and the footer, a whole number of studs down.
    if (centred) {
      const style = getComputedStyle(main!);
      const last = [...main!.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.offsetHeight > 0 && getComputedStyle(child).position !== "absolute").pop();
      if (last) {
        const bottom = (last.getBoundingClientRect().bottom - main!.getBoundingClientRect().top) / scale;
        const free = main!.offsetHeight - bottom - parseFloat(getComputedStyle(last).marginBottom) - parseFloat(style.paddingBottom);
        main!.style.paddingTop = `${parseFloat(style.paddingTop) + Math.max(0, Math.floor(free / 2 / STUD)) * STUD}px`;
      }
    }

    // The footer is pushed to the foot of the window; lift it to the line above.
    const rest = over((footer!.getBoundingClientRect().top + scrollY) / scale);
    if (rest) footer!.style.marginBottom = `${parseFloat(getComputedStyle(footer!).marginBottom) + rest}px`;

    // Sideways last: what is centred can be half a stud out.
    const middle = document.documentElement.getBoundingClientRect().width / 2; // not the scrollbar's room
    for (const box of boxes) {
      let rest = over((box.getBoundingClientRect().left - middle) / scale);
      if (box.matches(SEAMED)) rest = over((box.getBoundingClientRect().left - middle) / scale - 2);
      if (!rest) continue;
      // Half a stud out goes left, always, so a row of bricks moves together.
      const shift = rest < STUD / 2 + 0.5 ? -rest : STUD - rest;
      if (getComputedStyle(box).position === "static") box.style.position = "relative";
      box.style.left = `${(parseFloat(box.style.left) || 0) + shift}px`;
      moved.add(box);
    }

    for (const box of boxes) {
      sizes.set(box, size(box));
      grown.observe(box);
    }
  }

  // The strip of plate under the top bar scrolls along with the page's, so no seam shows between them.
  const bar = document.querySelector<HTMLElement>(".plate-bar");
  const follow = () => bar?.style.setProperty("--scrolled", `${scrollY % (STUD * zoom())}px`);
  addEventListener("scroll", follow, { passive: true });
  follow();

  let waiting = 0;
  const all = () => {
    cancelAnimationFrame(waiting);
    waiting = requestAnimationFrame(() => {
      // Measuring takes the page apart for a moment, which can pull the scroll position along.
      const at = scrollY;
      fit();
      if (Math.abs(scrollY - at) > 0.5) scrollTo({ top: at, behavior: "instant" });
      follow();
    });
  };
  all();
  void document.fonts.ready.then(all);
  addEventListener("resize", all);
  addEventListener("load", all, true); // pictures, as they arrive
  onLayoutChange(all);
}
