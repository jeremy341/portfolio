// The big set box on Work: arrows, the arrow keys and the studs underneath swap which project
// is on show. Without this file all the boxes show, one under another.
import { motionAllowed } from "./motion";

const show = document.querySelector<HTMLElement>("[data-show]")!;
const boxes = [...show.querySelectorAll<HTMLElement>("[data-show-box]")];
const studs = show.querySelector<HTMLElement>("[data-show-studs]")!;
let at = 0;

const dots = boxes.map((box, i) => {
  const dot = studs.appendChild(document.createElement("button"));
  dot.type = "button";
  dot.setAttribute("aria-label", box.dataset.name!);
  dot.addEventListener("click", () => go(i, Math.sign(i - at)));
  return dot;
});

function go(to: number, from: number) {
  at = (to + boxes.length) % boxes.length;
  boxes.forEach((box, i) => (box.hidden = i !== at));
  dots.forEach((dot, i) => dot.setAttribute("aria-current", String(i === at)));
  // The next box slides in from the side it came from and clicks into place.
  if (from && motionAllowed())
    boxes[at].animate(
      [{ opacity: 0, transform: `translateX(${from * 60}px)` }, { opacity: 1, transform: "none" }],
      { duration: 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
}

show.classList.add("is-viewer");
for (const arrow of show.querySelectorAll<HTMLButtonElement>("[data-show-step]")) {
  const step = Number(arrow.dataset.showStep);
  arrow.hidden = false;
  arrow.addEventListener("click", () => go(at + step, step));
}
document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "ArrowLeft") go(at - 1, -1);
  if (event.key === "ArrowRight") go(at + 1, 1);
});
go(0, 0);
