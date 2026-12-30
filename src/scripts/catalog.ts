// The part catalogue in the creator: every head, printed torso and hat, to search or browse.
// Its pictures are drawn ahead of time by tools/part-catalog.mjs; nothing loads until it is opened.
export type Category = "hair" | "face" | "top";

interface Index {
  perSheet: number;
  columns: number;
  parts: Record<Category, [string, string][]>;
}

const TILE = 72;
const PAGE = 48;
/** Words that narrow a long list down with one tap. */
const QUICK: Record<Category, string[]> = {
  hair: ["Hair", "Hat", "Helmet", "Cap", "Hood", "Ponytail"],
  face: ["Smile", "Glasses", "Beard", "Moustache", "Freckles", "Angry"],
  top: ["Jacket", "Hoodie", "Shirt", "Suit", "Armour", "Police"],
};

export function catalog(root: HTMLElement, wear: (typed: string) => void, worn: (category: Category) => string) {
  const input = root.querySelector<HTMLInputElement>("input")!;
  const browser = root.querySelector<HTMLElement>("[data-catalog]")!;
  const quick = root.querySelector<HTMLElement>("[data-quick]")!;
  const grid = root.querySelector<HTMLElement>("[data-grid]")!;
  const more = root.querySelector<HTMLButtonElement>("[data-more]")!;
  const count = root.querySelector<HTMLElement>("[data-count]")!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>("[data-tab]")];
  let index: Promise<Index> | undefined;
  let category: Category = "hair";
  let shown = PAGE;

  const mark = () => grid.querySelectorAll<HTMLButtonElement>("[data-part]").forEach((tile) =>
    tile.setAttribute("aria-pressed", String(tile.dataset.part === worn(category))));

  async function list() {
    const data = await (index ??= fetch("/lego/catalog/index.json").then((r) => r.json() as Promise<Index>));
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = data.parts[category]
      .map(([number, name], at) => ({ number, name, at }))
      .filter(({ number, name }) => words.every((word) => `${number} ${name}`.toLowerCase().includes(word)));
    grid.replaceChildren(...found.slice(0, shown).map(({ number, name, at }) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "tile";
      tile.title = `${name} (${number})`;
      tile.setAttribute("aria-label", tile.title);
      tile.dataset.part = number;
      const place = at % data.perSheet;
      tile.style.backgroundImage = `url(/lego/catalog/${category}-${Math.floor(at / data.perSheet)}.webp)`;
      tile.style.backgroundSize = `${data.columns * TILE}px auto`;
      tile.style.backgroundPosition = `${-(place % data.columns) * TILE}px ${-Math.floor(place / data.columns) * TILE}px`;
      return tile;
    }));
    count.textContent = `${found.length}`;
    more.hidden = found.length <= shown;
    mark();
  }

  function open(next: Category) {
    if (next !== category) (shown = PAGE), (input.value = ""), (grid.scrollTop = 0);
    category = next;
    browser.hidden = false;
    tabs.forEach((tab) => tab.setAttribute("aria-pressed", String(tab.dataset.tab === category)));
    quick.replaceChildren(...QUICK[category].map((word) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.textContent = word;
      chip.setAttribute("aria-pressed", String(input.value.toLowerCase() === word.toLowerCase()));
      chip.addEventListener("click", () => {
        input.value = input.value.toLowerCase() === word.toLowerCase() ? "" : word;
        shown = PAGE;
        open(category);
      });
      return chip;
    }));
    void list().catch(() => (count.textContent = "0"));
  }

  input.addEventListener("focus", () => browser.hidden && open(category));
  input.addEventListener("input", () => {
    shown = PAGE;
    open(category);
  });
  // Enter wears a typed part number or element code; words only filter.
  root.addEventListener("submit", (event) => {
    event.preventDefault();
    if (/^\s*[0-9]{3,7}[a-z0-9]*\s*$/i.test(input.value)) wear(input.value);
  });
  tabs.forEach((tab) => tab.addEventListener("click", () => open(tab.dataset.tab as Category)));
  more.addEventListener("click", () => {
    shown += PAGE;
    void list();
  });
  grid.addEventListener("click", (event) => {
    const tile = (event.target as Element).closest<HTMLButtonElement>("[data-part]");
    if (tile) wear(tile.dataset.part!);
  });
  return { open, mark, close: () => (browser.hidden = true) };
}
