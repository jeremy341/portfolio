// Full-size figures in a brick box over the page, to zoom into and drag around. Without this file the
// figure links still open the raw image in a new tab, so nothing depends on it being here.
import { langOf, ui } from "../lib/i18n";

const t = ui[langOf(document.documentElement.lang)];
const links = document.querySelectorAll<HTMLAnchorElement>("[data-figure]");

const STEP = 1.5; // one press of a button or key
const TAP = 2.5; // one click or tap on the fitted picture

const dialog = document.createElement("dialog");
if (links.length > 0 && typeof dialog.showModal === "function") {
  dialog.className = "figure-lightbox";
  dialog.setAttribute("aria-label", t.figureViewer);
  dialog.setAttribute("data-lenis-prevent", "");

  const button = (className: string, text: string, label: string, press: () => void) => {
    const element = document.createElement("button");
    element.type = "button";
    element.className = className;
    element.textContent = text;
    element.setAttribute("aria-label", label);
    element.addEventListener("click", press);
    return element;
  };
  const close = button("lb-close", "×", t.figureClose, () => dialog.close());
  close.autofocus = true;
  const closer = button("lb-zoom lb-out", "−", t.figureZoomOutButton, () => zoomTo(scale / STEP));
  const nearer = button("lb-zoom lb-in", "+", t.figureZoomButton, () => zoomTo(scale * STEP));

  const image = document.createElement("img");
  image.className = "lb-img";
  image.draggable = false;
  const stage = document.createElement("div");
  stage.className = "lb-stage";
  stage.append(image);

  const caption = document.createElement("p");
  caption.id = "figure-lightbox-caption";
  caption.className = "lb-caption";
  const captionText = document.createElement("span");
  const hint = document.createElement("span");
  hint.className = "lb-zoom-hint";
  caption.append(captionText, hint);

  const buttons = document.createElement("div");
  buttons.className = "lb-buttons";
  buttons.append(closer, nearer, close);
  const foot = document.createElement("div");
  foot.className = "lb-foot";
  foot.append(caption, buttons);

  dialog.append(stage, foot);
  document.body.append(dialog);

  // How large the picture is drawn, as a multiple of its fitted size, and how far its middle has
  // been moved from the middle of the stage.
  let scale = 1;
  let x = 0;
  let y = 0;

  // Twice the picture's own pixels, and never less than four times the fitted size.
  const most = () => Math.max(4, (2 * image.naturalWidth) / (image.offsetWidth || 1));
  const within = (value: number, size: number, room: number) => {
    const reach = Math.max(0, (size * scale - room) / 2);
    return Math.min(reach, Math.max(-reach, value));
  };

  function draw() {
    dialog.classList.toggle("is-zoomed", scale > 1); // first: on a tall screen the box grows with it
    dialog.style.setProperty("--scale", String(scale));
    x = within(x, image.offsetWidth, stage.clientWidth);
    y = within(y, image.offsetHeight, stage.clientHeight);
    image.style.transform = scale === 1 ? "" : `translate(${x}px, ${y}px) scale(${scale})`;
    hint.textContent = scale > 1 ? t.figureFit : t.figureZoom;
    closer.disabled = scale === 1;
    nearer.disabled = scale > 1 && scale >= most();
  }

  /** Zooms so that what is under (atX, atY), counted from the stage's middle, stays there. */
  function zoomTo(next: number, atX = 0, atY = 0) {
    next = Math.min(most(), Math.max(1, next));
    if (next < 1.01) next = 1;
    x = atX - ((atX - x) * next) / scale;
    y = atY - ((atY - y) * next) / scale;
    scale = next;
    draw();
  }

  const fromMiddle = (clientX: number, clientY: number): [number, number] => {
    const box = stage.getBoundingClientRect();
    return [clientX - box.left - box.width / 2, clientY - box.top - box.height / 2];
  };

  // A wheel, or two fingers on a trackpad (which arrive as a wheel with Ctrl held).
  dialog.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault(); // or Ctrl + wheel would zoom the whole page behind
      const amount = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      zoomTo(scale * Math.exp(-amount * (event.ctrlKey ? 0.01 : 0.0015)), ...fromMiddle(event.clientX, event.clientY));
    },
    { passive: false },
  );

  // One finger or the mouse drags, two fingers pinch, and a press that goes nowhere is a click.
  const held = new Map<number, { x: number; y: number }>();
  let start = { x: 0, y: 0 };
  let onImage = false;
  let moved = false;

  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    if (held.size === 0) {
      start = { x: event.clientX, y: event.clientY };
      onImage = event.target === image;
      moved = false;
    } else moved = true;
    held.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });

  stage.addEventListener("pointermove", (event) => {
    const was = held.get(event.pointerId);
    if (!was) return;
    const now = { x: event.clientX, y: event.clientY };
    held.set(event.pointerId, now);
    if (Math.hypot(now.x - start.x, now.y - start.y) > 6) moved = true;
    const other = [...held].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(was.x - other.x, was.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      // The two fingers' middle moves half as far as the one that moved.
      x += (now.x - was.x) / 2;
      y += (now.y - was.y) / 2;
      zoomTo(before ? (scale * after) / before : scale, ...fromMiddle((now.x + other.x) / 2, (now.y + other.y) / 2));
    } else if (scale > 1 && moved) {
      x += now.x - was.x;
      y += now.y - was.y;
      draw();
    }
  });

  stage.addEventListener("pointerup", (event) => {
    if (!held.delete(event.pointerId) || held.size > 0 || moved || !onImage) return;
    zoomTo(scale > 1 ? 1 : TAP, ...fromMiddle(event.clientX, event.clientY));
  });
  stage.addEventListener("pointercancel", (event) => held.delete(event.pointerId));

  let trigger: HTMLAnchorElement | undefined;
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    held.clear();
    trigger?.focus({ preventScroll: true });
    trigger = undefined;
  });

  // Keep page shortcuts outside the viewer while leaving Escape to the native dialog.
  dialog.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const pan = ({ ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] } as Record<string, number[]>)[event.key];
    if (event.key === "+" || event.key === "=") zoomTo(scale * STEP);
    else if (event.key === "-") zoomTo(scale / STEP);
    else if (event.key === "0") zoomTo(1);
    else if (pan && scale > 1) {
      x += pan[0];
      y += pan[1];
      draw();
    } else return;
    event.preventDefault();
  });

  addEventListener("resize", () => {
    if (dialog.open) zoomTo(scale);
  });

  // The box's own rim is the dialog too, so the backdrop is whatever lies outside the box.
  const outside = (event: MouseEvent) => {
    const box = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
  };
  let pressedBackdrop = false;
  dialog.addEventListener("pointerdown", (event) => {
    pressedBackdrop = outside(event);
  });
  dialog.addEventListener("click", (event) => {
    if (pressedBackdrop && outside(event)) dialog.close();
    pressedBackdrop = false;
  });

  for (const link of links) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const thumbnail = link.querySelector("img");
      if (!thumbnail) return;
      event.preventDefault();
      trigger = link;

      captionText.textContent = link.closest("figure")?.querySelector("figcaption")?.innerText.trim() ?? "";
      if (captionText.textContent) dialog.setAttribute("aria-describedby", caption.id);
      else dialog.removeAttribute("aria-describedby");

      // The box is the colour of the page's own brick, and the shape of the picture.
      const brick = link.closest("article")?.querySelector(".post-brick");
      for (const [name, value] of [["--brick", brick && getComputedStyle(brick).backgroundColor], ["--ink", brick && getComputedStyle(brick).color]] as const) {
        if (value) dialog.style.setProperty(name, value);
        else dialog.style.removeProperty(name);
      }
      const { naturalWidth, naturalHeight, width, height } = thumbnail;
      dialog.style.setProperty("--ratio", String(naturalWidth / naturalHeight || width / height || 1.6));

      image.alt = thumbnail.alt;
      image.src = link.href; // the picture at its own width, so there is something to zoom into
      scale = 1;
      x = y = 0;
      dialog.showModal();
      draw();
    });
  }
}
