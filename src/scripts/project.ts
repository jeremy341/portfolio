// The project page: the list of sections marks the one on screen, and a click on it glides there
// and folds the list away again. Without this file it is plain anchor links.
import { motionAllowed } from "./motion";

const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-spy]")];
const blocks = links.map((link) => document.getElementById(link.dataset.spy!)!);
let current = blocks[0].id;
let locked = false; // a click on the outline owns the marker until the scroll it started ends
let lockTimer = 0;

function mark(id: string) {
  current = id;
  for (const link of links) {
    if (link.dataset.spy === id) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}

function unlock() {
  clearTimeout(lockTimer);
  locked = false;
  update();
}

// The current section is the last one whose top has passed a line a third of the way down.
let frame = 0;
function update() {
  frame = 0;
  if (locked) return;
  const line = innerHeight * 0.33;
  const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  let here = blocks[0].id;
  for (const block of blocks) if (block.getBoundingClientRect().top <= line) here = block.id;
  const id = atBottom ? blocks[blocks.length - 1].id : here;
  if (id !== current) mark(id);
}
addEventListener(
  "scroll",
  () => {
    if (!frame) frame = requestAnimationFrame(update);
  },
  { passive: true },
);
mark(current);
update();

const outline = document.querySelector<HTMLDetailsElement>("details.outline");
addEventListener("click", (event) => {
  if (outline && !outline.contains(event.target as Node)) outline.open = false;
});
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && outline) outline.open = false;
});

for (const link of links) {
  link.addEventListener("click", (event) => {
    const target = document.getElementById(link.dataset.spy!);
    if (!target) return;
    event.preventDefault();
    if (outline) outline.open = false;
    target.scrollIntoView({ behavior: motionAllowed() ? "smooth" : "auto", block: "start" });
    history.replaceState(null, "", `#${target.id}`);
    locked = true;
    mark(target.id);
    clearTimeout(lockTimer);
    lockTimer = window.setTimeout(unlock, motionAllowed() ? 1000 : 50);
    if ("onscrollend" in window) addEventListener("scrollend", unlock, { once: true });
  });
}
