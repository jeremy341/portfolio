// The homepage brick builds can be picked up and moved. A click without moving still follows the link.
const pile = document.querySelector<HTMLElement>("[data-pile]");

pile?.querySelectorAll<HTMLElement>(".piece").forEach((piece) => {
  let start: { x: number; y: number } | undefined;
  let offset = { x: 0, y: 0 };
  let moved = false;

  piece.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    start = { x: event.clientX - offset.x, y: event.clientY - offset.y };
    moved = false;
  });
  piece.addEventListener("pointermove", (event) => {
    if (!start) return;
    const next = { x: event.clientX - start.x, y: event.clientY - start.y };
    if (!moved && Math.hypot(next.x - offset.x, next.y - offset.y) < 6) return;
    if (!moved) piece.setPointerCapture(event.pointerId);
    moved = true;
    offset = next;
    piece.classList.add("held");
    piece.style.translate = `${offset.x}px ${offset.y}px`;
  });
  const drop = () => {
    start = undefined;
    piece.classList.remove("held");
  };
  piece.addEventListener("pointerup", drop);
  piece.addEventListener("pointercancel", drop);
  piece.addEventListener("click", (event) => {
    if (moved) event.preventDefault();
    moved = false;
  });
});
