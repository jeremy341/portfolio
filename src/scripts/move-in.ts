// The second step of the figure editor: introduce yourself and send the figure to the guest book.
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
  const sheet = editor.querySelector<HTMLElement>("[data-movein]");
  if (!sheet) return;
  const parts = editor.querySelector<HTMLElement>(".ed-right:not(.ed-sign)")!;
  const form = sheet.querySelector("form")!;
  const said = sheet.querySelector<HTMLElement>("[data-movein-said]")!;
  const remove = sheet.querySelector<HTMLButtonElement>("[data-movein-remove]")!;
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

  // The form takes the parts list's place, so the figure stays in view while it is filled in.
  const open = (on: boolean) => {
    said.textContent = "";
    remove.hidden = !mine().length;
    sheet.hidden = !on;
    parts.hidden = on;
    if (on) form.querySelector<HTMLInputElement>("[name=name]")!.focus();
  };
  editor.querySelector("[data-movein-open]")!.addEventListener("click", () => open(true));
  sheet.querySelector("[data-movein-close]")!.addEventListener("click", () => open(false));
  // Choosing a part again goes back to the parts.
  editor.querySelectorAll("[data-slot]").forEach((button) => button.addEventListener("click", () => open(false)));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const typed = new FormData(form);
    send.disabled = true;
    say("sending");
    try {
      const response = await post("/visitors", { name: typed.get("name"), age: typed.get("age"), pronouns: typed.get("pronouns"), knows: typed.get("knows"), phrase: typed.get("phrase"), link: typed.get("link"), website: typed.get("website"), token: browserToken(), look: look() });
      if (response.status === 201) {
        const moved = await response.json();
        localStorage.setItem(KEY, JSON.stringify([moved]));
        form.reset();
        remove.hidden = false;
        say("sent");
        if (moved.number) said.textContent += ` (#${moved.number})`;
      } else {
        const { problem } = response.status === 429 ? { problem: "busy" } : await response.json();
        say(problem === "busy" || problem === "link" || problem === "web" ? problem : "invalid");
      }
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
