// How far you have read, in Jerry's World: Yoshi's egg rolls along the ground towards the flag, and on a
// project page the coin of every chapter you have reached lights up in the level bar.
const root = document.documentElement;
const hud = document.querySelector<HTMLElement>("[data-level-hud]");
const coins = [...(hud?.querySelectorAll<HTMLAnchorElement>(".hud-coin") ?? [])].map((coin) => ({ coin, chapter: document.getElementById(coin.hash.slice(1)) }));
const contents = document.querySelector<HTMLDetailsElement>(".side-project-contents");

// Beside the text there is room for the open list; anywhere else it stays folded until asked for.
const wide = matchMedia("(min-width: 1800px)");
const unfold = () => { if (contents) contents.open = wide.matches; };
unfold();
wide.addEventListener("change", unfold);

let frame = 0;
function update() {
  frame = 0;
  const room = root.scrollHeight - innerHeight;
  const read = room > 0 ? Math.min(1, Math.max(0, scrollY / room)) : 0;
  root.style.setProperty("--read", read.toFixed(4));
  const line = innerHeight * 0.4;
  let here: HTMLAnchorElement | undefined;
  for (const { coin, chapter } of coins) {
    const got = read > 0.995 || (!!chapter && chapter.getBoundingClientRect().top <= line);
    coin.toggleAttribute("data-got", got);
    if (got) here = coin;
  }
  for (const { coin } of coins) coin === here ? coin.setAttribute("aria-current", "true") : coin.removeAttribute("aria-current");
  hud?.toggleAttribute("data-clear", read > 0.995);
}
const ask = () => { if (!frame) frame = requestAnimationFrame(update); };
addEventListener("scroll", ask, { passive: true });
addEventListener("resize", ask);
update();
