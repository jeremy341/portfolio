// The homepage bricks can be picked up, snapped to the baseplate and stacked. A click without
// moving still follows the link. Lifting a brick takes whatever is stacked on it along.
type Brick = { el: HTMLElement; x: number; y: number; level: number };

const pile = document.querySelector<HTMLElement>("[data-pile]");

if (pile) {
  const bricks: Brick[] = [...pile.querySelectorAll<HTMLElement>(".piece")].map((el) => ({ el, x: 0, y: 0, level: 0 }));
  const soundButton = document.querySelector<HTMLButtonElement>("[data-sound]");
  let sound = true;
  try {
    sound = localStorage.getItem("brick-sound") !== "off";
  } catch {}
  soundButton?.setAttribute("aria-pressed", String(sound));

  // A plastic clack, made on the spot: a short burst of noise and a quick high knock.
  let audio: AudioContext | undefined;
  let noise: AudioBuffer | undefined;
  const clack = (pitch: number, loud: number, delay = 0) => {
    if (!sound) return;
    audio ??= new AudioContext();
    void audio.resume();
    if (!noise) {
      noise = audio.createBuffer(1, audio.sampleRate / 20, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.004));
    }
    const at = audio.currentTime + delay;
    const hiss = audio.createBufferSource();
    hiss.buffer = noise;
    const band = audio.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = pitch * 2.6;
    band.Q.value = 1.6;
    const gain = audio.createGain();
    gain.gain.value = loud;
    hiss.connect(band).connect(gain).connect(audio.destination);
    hiss.start(at);
    const knock = audio.createOscillator();
    knock.type = "triangle";
    knock.frequency.setValueAtTime(pitch, at);
    knock.frequency.exponentialRampToValueAtTime(pitch * 0.6, at + 0.05);
    const fade = audio.createGain();
    fade.gain.setValueAtTime(loud * 0.5, at);
    fade.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
    knock.connect(fade).connect(audio.destination);
    knock.start(at);
    knock.stop(at + 0.07);
  };

  // The brick itself on the page, without the label under a build.
  const box = (brick: Brick) => (brick.el.querySelector("img") ?? brick.el).getBoundingClientRect();
  const overlap = (a: Brick, b: Brick) => {
    const [p, q] = [box(a), box(b)];
    const slack = p.width && q.width ? 12 : 0;
    return Math.min(p.right, q.right) - Math.max(p.left, q.left) > slack
      && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > slack;
  };
  const draw = (brick: Brick) => {
    brick.el.style.translate = `${brick.x}px ${brick.y - brick.level * 6}px`;
    brick.el.style.zIndex = String(brick.level + 1);
    brick.el.style.setProperty("--level", String(brick.level));
  };

  let stack: Brick[] = [];
  let from: { x: number; y: number; at: { x: number; y: number }[] } | undefined;
  let moved = false;

  for (const brick of bricks) {
    brick.el.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      // No text selection or image drag, which would take the pointer away mid-move.
      event.preventDefault();
      // Everything resting on this brick, and on those, comes along.
      stack = [brick];
      for (const other of [...bricks].sort((a, b) => a.level - b.level)) {
        if (stack.some((under) => other.level > under.level && overlap(other, under))) stack.push(other);
      }
      from = { x: event.clientX, y: event.clientY, at: stack.map(({ x, y }) => ({ x, y })) };
      moved = false;
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", drop);
      window.addEventListener("pointercancel", drop);
    });
    const move = (event: PointerEvent) => {
      if (!from || stack[0] !== brick) return;
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      if (!moved) {
        if (Math.hypot(dx, dy) < 6) return;
        moved = true;
        stack.forEach(({ el }, i) => {
          el.classList.add("held");
          el.style.zIndex = String(50 + i);
        });
        clack(520, 0.25);
      }
      stack.forEach((item, i) => {
        item.x = from!.at[i].x + dx;
        item.y = from!.at[i].y + dy;
        item.el.style.translate = `${item.x}px ${item.y - item.level * 6 - 10}px`;
      });
    };
    const drop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
      if (!from || stack[0] !== brick) return;
      from = undefined;
      if (!moved) return;
      // Snap the lifted brick to the studs, keep it on screen, and carry the rest by the same amount.
      const stud = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--stud"));
      const home = pile.getBoundingClientRect();
      const left = home.left + window.scrollX + brick.el.offsetLeft;
      const top = home.top + window.scrollY + brick.el.offsetTop;
      const snap = (value: number, origin: number, max: number) =>
        Math.round(Math.min(Math.max(origin + value, 0), max) / stud) * stud - origin;
      const sx = snap(brick.x, left, document.documentElement.clientWidth - brick.el.offsetWidth) - brick.x;
      const sy = snap(brick.y, top, home.bottom + window.scrollY - brick.el.offsetHeight) - brick.y;
      const rest = bricks.filter((other) => !stack.includes(other));
      const base = brick.level;
      for (const item of stack) {
        item.el.classList.remove("held");
        item.x += sx;
        item.y += sy;
        draw(item);
      }
      const under = rest.filter((other) => stack.some((item) => overlap(item, other)));
      const level = under.length ? Math.max(...under.map((other) => other.level)) + 1 : 0;
      for (const item of stack) {
        item.level += level - base;
        draw(item);
      }
      clack(level ? 820 : 640, 0.6);
      if (level) clack(980, 0.35, 0.045);
    };
    brick.el.addEventListener("click", (event) => {
      if (moved) event.preventDefault();
      moved = false;
    });
  }

  // Loose bricks carry their size and colour in the style attribute, so put that part back.
  const styles = bricks.map(({ el }) => el.getAttribute("style"));
  const tidy = () => bricks.forEach((brick, i) => {
    Object.assign(brick, { x: 0, y: 0, level: 0 });
    brick.el.setAttribute("style", styles[i] ?? "");
  });
  document.querySelector("[data-tidy]")?.addEventListener("click", () => {
    tidy();
    clack(640, 0.5);
    clack(820, 0.4, 0.07);
  });
  let width = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    tidy();
  });
  soundButton?.addEventListener("click", () => {
    sound = !sound;
    soundButton.setAttribute("aria-pressed", String(sound));
    try {
      localStorage.setItem("brick-sound", sound ? "on" : "off");
    } catch {}
    clack(640, 0.5);
  });
}
