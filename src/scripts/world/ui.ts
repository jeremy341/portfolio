// What both town scenes share around the canvas: the classes that make the page full screen,
// and the card that shows which section a building is.
export function open(hero: HTMLElement) {
  const ui = hero.querySelector<HTMLElement>("[data-world-ui]")!;
  const cards = [...ui.querySelectorAll<HTMLElement>("[data-card]")];
  ui.hidden = false;
  hero.classList.add("is-3d", "is-world");
  document.documentElement.classList.add("has-ground", "ground-only");
  return {
    ui,
    title: (id: string) => cards.find((card) => card.dataset.card === id)?.dataset.name ?? id,
    show(id: string | undefined) {
      for (const card of cards) card.hidden = card.dataset.card !== id;
    },
    link: (id: string) => cards.find((card) => card.dataset.card === id)?.querySelector<HTMLElement>("a, [data-open-hall]"),
  };
}
