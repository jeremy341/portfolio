// "Move into town" in the figure editor: sends the figure and a note to the guest book.
import type { Look } from "../lib/figure-look";

const KEY = "brick-town";
const TOKEN = "brick-token";

/** A random name for this browser, so sending again replaces its figure instead of adding one. */
function browserToken() {
  let token = localStorage.getItem(TOKEN);
  if (!token) localStorage.setItem(TOKEN, (token = crypto.randomUUID()));
  return token;
}

export function moveIn(api: string, editor: HTMLElement, look: () => Look) {
  const dialog = editor.querySelector<HTMLDialogElement>("[data-movein]");
  if (!dialog) return;
  const form = dialog.querySelector("form")!;
  const said = dialog.querySelector<HTMLElement>("[data-movein-said]")!;
  const remove = dialog.querySelector<HTMLButtonElement>("[data-movein-remove]")!;
  const send = form.querySelector<HTMLButtonElement>("[type=submit]")!;
  const mine = (): { id: string; key: string }[] => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? "[]");
    } catch {
      return [];
    }
  };
  const post = (path: string, value: unknown) =>
    fetch(api + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(value) });
  const say = (key: string) => (said.textContent = said.dataset[key] ?? "");

  editor.querySelector("[data-movein-open]")!.addEventListener("click", () => {
    said.textContent = "";
    remove.hidden = !mine().length;
    dialog.showModal();
  });
  dialog.querySelector("[data-movein-close]")!.addEventListener("click", () => dialog.close());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const typed = new FormData(form);
    send.disabled = true;
    say("sending");
    try {
      const response = await post("/visitors", { name: typed.get("name"), note: typed.get("note"), website: typed.get("website"), token: browserToken(), look: look() });
      if (response.status === 201) {
        localStorage.setItem(KEY, JSON.stringify([await response.json()]));
        form.reset();
        remove.hidden = false;
        say("sent");
      } else say(response.status === 429 ? "busy" : (await response.json()).problem === "link" ? "link" : "invalid");
    } catch {
      say("offline");
    }
    send.disabled = false;
  });
  remove.addEventListener("click", async () => {
    try {
      // Every figure this browser has sent; ones already removed by the owner answer 404.
      for (const { id, key } of mine()) await post(`/visitors/${id}/remove`, { key });
      localStorage.removeItem(KEY);
      remove.hidden = true;
      say("removed");
    } catch {
      say("offline");
    }
  });
}
