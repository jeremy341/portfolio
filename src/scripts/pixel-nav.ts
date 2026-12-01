// The section menus in the top bar are plain <details>. This closes an open one when you click
// elsewhere or press Escape, so a menu never stays hanging over the page.
const menus = () => [...document.querySelectorAll<HTMLDetailsElement>(".pixel-bar details[open]")];

document.addEventListener("click", (event) => {
  for (const menu of menus()) if (!menu.contains(event.target as Node)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const menu of menus()) {
    menu.open = false;
    menu.querySelector("summary")?.focus();
  }
});
