// The title screen of the Less Serious edition behaves like an old console menu:
//  - the arrow keys move a blinking cursor (it wraps), the pointer moves it too,
//  - Enter opens the chosen item after a short flash, and a click does the same,
//  - the question blocks can be hit once each (Yoshi himself just stands there).
// Everything stays an ordinary link or button, so it works without this file.
import { cue } from "./pixel-sound";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = () => matchMedia("(pointer: coarse)").matches;

const menu = document.querySelector<HTMLElement>(".cartridge-menu");
const links = Array.from(menu?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
let selected = 0;
let confirming = false;
let bypass = false;

function select(index: number, focus = false) {
  if (!links.length) return;
  selected = ((index % links.length) + links.length) % links.length;
  links.forEach((link, i) => link.toggleAttribute("data-selected", i === selected));
  if (focus) links[selected].focus({ preventScroll: true });
}

/** Flashes the chosen item, then lets the click through to the normal link handling. */
function open(link: HTMLAnchorElement, flash: boolean) {
  if (confirming) return;
  if (!flash || reduced()) {
    bypass = true;
    link.click();
    bypass = false;
    return;
  }
  confirming = true;
  link.setAttribute("data-confirm", "");
  cue("confirm");
  window.setTimeout(() => {
    bypass = true;
    link.click();
    bypass = false;
    // Coming back with the browser's Back button should show a normal menu again.
    window.setTimeout(() => { link.removeAttribute("data-confirm"); confirming = false; }, 400);
  }, 380);
}

if (menu && links.length) {
  select(0);
  links.forEach((link, i) => {
    link.addEventListener("pointerenter", (event) => { if (event.pointerType !== "touch") select(i); });
    link.addEventListener("focus", () => select(i));
  });
  // A click or Enter on a link opens it with the flash; the programmatic click then passes through.
  menu.addEventListener("click", (event) => {
    if (bypass || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link || !menu.contains(link)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    open(link, !coarse());
  }, true);
  window.addEventListener("pageshow", () => {
    confirming = false;
    links.forEach((link) => link.removeAttribute("data-confirm"));
  });
}

document.addEventListener("keydown", (event) => {
  if (!links.length || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target as HTMLElement;
  if (target.closest("input, textarea, select, dialog, [contenteditable], summary")) return;
  const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
  if (step) {
    event.preventDefault();
    event.stopPropagation();
    select(selected + step, true);
    return;
  }
  // Enter on the page itself, or on a block that is already empty, opens what the cursor points at; on a link it is
  // the link's own click.
  if (event.key === "Enter" && !target.closest("a, button:not([data-used])")) {
    event.preventDefault();
    event.stopPropagation();
    open(links[selected], true);
  }
}, true);

// The question blocks work as they do in the game: a hit bumps the block, a coin jumps out, a chirp plays, and the block is
// empty for good (until the page is loaded again).
for (const block of document.querySelectorAll<HTMLButtonElement>("[data-block]")) {
  block.addEventListener("click", () => {
    if (block.hasAttribute("data-used")) return;
    block.setAttribute("data-used", "");
    block.setAttribute("aria-disabled", "true");
    block.setAttribute("aria-label", document.documentElement.lang === "de" ? "Leerer Block" : "Empty block");
    cue("bump");
    window.setTimeout(() => cue("coin"), 90);
    if (reduced()) return;
    block.setAttribute("data-hit", "");
    const coin = document.createElement("span");
    coin.className = "coin-pop";
    coin.setAttribute("aria-hidden", "true");
    block.append(coin);
    window.setTimeout(() => coin.remove(), 600);
    window.setTimeout(() => block.removeAttribute("data-hit"), 220);
  });
}
