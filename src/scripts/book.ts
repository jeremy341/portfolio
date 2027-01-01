// The owner's side of the guest book: the list of who sent a figure, each drawn as it will walk the
// town, and saving a figure that was changed in the editor. The token is kept for this tab only.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { studded } from "./bricks";
import { fetchFor } from "./codes";
import { FEET, loadShapes, makeFigure } from "./figure";
import type { Look } from "../lib/figure-look";

interface Entry {
  id: string;
  number: number;
  name: string;
  age?: number;
  pronouns?: string;
  knows?: string;
  phrase?: string;
  link?: string;
  look: Look;
  approved: boolean;
  at: string;
}
type Words = Record<"name" | "age" | "pronouns" | "knows" | "phrase" | "link", string>;

const KEY = "guestbook-token";
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const said = $("[data-said]");
let token = sessionStorage.getItem(KEY) ?? "";

/** Asks the guest book something as its owner. */
async function ask(path: string, method = "GET", sent?: unknown) {
  const response = await fetch(`/admin/${path}`, { method, headers: { authorization: `Bearer ${token}` }, body: sent ? JSON.stringify(sent) : undefined });
  if (response.status === 401) {
    sessionStorage.removeItem(KEY);
    token = "";
    throw new Error("token");
  }
  if (response.status === 429) throw new Error("locked");
  return response;
}
const list = async () => (await (await ask("list")).json()) as Entry[];
const words = ({ name, age, pronouns = "", knows = "", phrase = "", link = "" }: Entry): Words => ({ name, age: String(age ?? ""), pronouns, knows, phrase, link });
const problems: Record<string, string> = { web: "The link has to be a plain https:// address.", invalid: "Give them a name." };

// --- /figure/ --------------------------------------------------------------
/** The editor has already loaded the figure from the address; this saves what it ends up as. */
async function figureView(editor: HTMLElement) {
  const id = new URLSearchParams(location.search).get("id");
  const back = () => location.assign("/admin/");
  $("[data-back]").onclick = back;
  if (!id || !token) return back();
  let changed: Look | null = null;
  editor.addEventListener("look", (event) => (changed = (event as CustomEvent<Look>).detail));
  try {
    const entry = (await list()).find((v) => v.id === id);
    if (!entry) return void (said.textContent = "That entry is gone.");
    $("[data-who]").textContent = `${entry.name}'s figure`;
    const save = $<HTMLButtonElement>("[data-save]");
    save.disabled = false;
    save.onclick = async () => {
      try {
        // Read again, so words changed elsewhere meanwhile aren't put back.
        const now = (await list()).find((v) => v.id === id);
        const response = now && (await ask(`${id}/edit`, "POST", { ...words(now), look: changed ?? now.look }));
        if (!response?.ok) return void (said.textContent = "That didn't save. The entry may be gone.");
        back();
      } catch {
        said.textContent = "That didn't save. Is the server up?";
      }
    };
  } catch (error) {
    if ((error as Error).message === "token") return back();
    said.textContent = "Couldn't reach the guest book.";
  }
}

// --- /admin/ ---------------------------------------------------------------
/** Draws figures to pictures, one shared canvas for all of them. */
async function studio() {
  const shapes = await loadShapes(true);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(256, 320, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8578, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(5, 10, 7);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 8, bottom: -4 });
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 256 / 320, 0.1, 100);
  const ground = (FEET * 1) / 24;
  camera.position.set(1.9, ground + 1.1, 9.4);
  camera.lookAt(0, ground - 0.8, 0);

  return async (look: Look) => {
    const figure = makeFigure(shapes, await fetchFor(shapes, look));
    const green = figure.plastic("#4b9f4a");
    const plate = figure.group(scene);
    plate.rotation.x = Math.PI;
    plate.scale.setScalar(1 / 24);
    figure.mesh(plate, new THREE.BoxGeometry(80, 8, 60), green).position.y = 4;
    const stud = new THREE.CylinderGeometry(6, 6, 4, 24).rotateX(Math.PI);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) figure.mesh(plate, stud, studded(green)).position.set(-30 + i * 20, -2, -20 + j * 20);
    figure.root.rotation.x = Math.PI;
    figure.root.scale.setScalar(1 / 24);
    figure.root.position.y = ground;
    scene.add(figure.root);
    renderer.render(scene, camera);
    const picture = renderer.domElement.toDataURL();
    for (const group of [figure.root, plate]) {
      scene.remove(group);
      group.traverse((node) => {
        // a studded material is a list of two
        for (const material of [(node as THREE.Mesh).material ?? []].flat() as THREE.MeshPhysicalMaterial[]) {
          material.map?.dispose();
          material.dispose();
        }
      });
    }
    return picture;
  };
}

/** An element. Everything visitors typed goes in as text, never as HTML. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string | false | undefined | null)[]): HTMLElementTagNameMap[K] {
  const made = Object.assign(document.createElement(tag), props);
  made.append(...children.filter((child): child is Node | string => Boolean(child)));
  return made;
}

function listView() {
  const sign = $("[data-sign]"), book = $("[data-list]"), people = $("[data-people]"), out = $("[data-out]");
  const search = $<HTMLInputElement>("[data-search]"), signSaid = $("[data-sign-said]");
  let entries: Entry[] = [];
  let tab: "waiting" | "town" = location.hash === "#town" ? "town" : "waiting";
  let editing: { id: string; draft: Words } | null = null;

  let camera: ReturnType<typeof studio> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const pictures = new Map<string, Promise<string>>();
  /** A figure's picture, drawn once for each look. */
  function picture(look: Look) {
    const key = JSON.stringify(look);
    let drawn = pictures.get(key);
    if (!drawn) {
      camera ??= studio();
      drawn = queue.then(async () => (await camera!)(look));
      queue = drawn.catch(() => {});
      pictures.set(key, drawn);
    }
    return drawn;
  }

  function signOut(why = "") {
    sessionStorage.removeItem(KEY);
    token = "";
    entries = [];
    editing = null;
    people.replaceChildren();
    book.hidden = out.hidden = true;
    sign.hidden = false;
    signSaid.textContent = why;
  }

  /** Runs something that talks to the server, and says so if it didn't work. */
  async function tried(work: () => Promise<void>) {
    said.textContent = signSaid.textContent = "";
    try {
      await work();
    } catch (error) {
      if ((error as Error).message === "token") return signOut("Wrong token.");
      if ((error as Error).message === "locked") return signOut("Too many wrong tries. Wait 15 minutes.");
      (book.hidden ? signSaid : said).textContent = "That didn't work. Is the server up?";
      if (book.hidden) sign.hidden = false;
    }
  }

  async function load() {
    entries = await list();
    sessionStorage.setItem(KEY, token);
    sign.hidden = true;
    book.hidden = out.hidden = false;
    render();
  }

  const act = (entry: Entry, what: string) => tried(async () => {
    const response = await ask(`${entry.id}/${what}`, "POST");
    await load();
    if (!response.ok) said.textContent = "That entry is gone already.";
  });

  const button = (textContent: string, className: string, onclick: () => void) => el("button", { type: "button", className, textContent, onclick });

  /** A button that asks for a second press before it does anything. */
  function twice(label: string, again: string, then: () => void) {
    let armed = 0;
    const made = button(label, "red", () => {
      if (armed) return (clearTimeout(armed), then());
      made.textContent = again;
      armed = window.setTimeout(() => ((armed = 0), (made.textContent = label)), 4000);
    });
    return made;
  }

  function stand(entry: Entry) {
    const image = el("img", { alt: `${entry.name}'s figure`, width: 128, height: 160 });
    picture(entry.look).then((url) => (image.src = url), (error) => (console.error(error), (image.alt = "Their figure couldn't be drawn.")));
    return el("div", { className: "stand" }, image);
  }

  function card(entry: Entry) {
    const when = new Date(entry.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return el("article", { className: "tile person" },
      stand(entry),
      el("div", {},
        el("h2", {}, el("small", { textContent: `#${entry.number}` }), entry.name),
        el("p", { className: "meta", textContent: [entry.age && `Age ${entry.age}`, entry.pronouns, `sent ${when}`].filter(Boolean).join(" · ") }),
        entry.knows && el("p", { className: "meta", textContent: `Knows you as: ${entry.knows}` }),
        entry.phrase && el("blockquote", { textContent: entry.phrase }),
        // the whole address is the link's text, so it can be read before it is opened
        entry.link && el("a", { href: entry.link, textContent: entry.link, target: "_blank", rel: "noopener noreferrer" }),
      ),
      el("div", { className: "brick-actions" },
        !entry.approved && button("Approve", "green", () => act(entry, "approve")),
        button("Edit figure", "blue", () => location.assign(`/figure/?id=${encodeURIComponent(entry.id)}#me=${btoa(JSON.stringify(entry.look))}`)),
        button("Edit words", "yellow", () => {
          editing = { id: entry.id, draft: words(entry) };
          said.textContent = "";
          render();
        }),
        entry.approved && button("Hide from town", "grey", () => act(entry, "hide")),
        twice("Delete", "Really delete?", () => act(entry, "remove")),
      ),
    );
  }

  function wordsForm(entry: Entry) {
    const draft = editing!.draft;
    const field = (label: string, control: HTMLInputElement | HTMLTextAreaElement, key: keyof Words, wide = false) => {
      control.value = draft[key];
      control.oninput = () => (draft[key] = control.value);
      return el("label", { className: wide ? "wide" : "" }, label, control);
    };
    const input = (props: Partial<HTMLInputElement>) => el("input", { autocomplete: "off", ...props });
    const form = el("form", { className: "fields" },
      field("Name", input({ required: true, maxLength: 20 }), "name"),
      field("Age", input({ type: "number", min: "5", max: "120" }), "age"),
      field("Pronouns", input({ maxLength: 20 }), "pronouns"),
      field("Knows you as", input({ maxLength: 40 }), "knows"),
      field("Quote", el("textarea", { maxLength: 140, rows: 2 }), "phrase", true),
      field("Link", input({ type: "url", maxLength: 120, placeholder: "https://…" }), "link", true),
      el("div", { className: "brick-actions" },
        el("button", { className: "blue", textContent: "Save" }),
        button("Cancel", "grey", () => ((editing = null), (said.textContent = ""), render())),
      ),
    );
    form.onsubmit = (event) => {
      event.preventDefault();
      void tried(async () => {
        const response = await ask(`${entry.id}/edit`, "POST", { ...draft, look: entry.look });
        if (!response.ok) {
          const { problem } = (await response.json()) as { problem: string };
          said.textContent = problems[problem] ?? "That entry is gone already.";
          return;
        }
        editing = null;
        await load();
      });
    };
    return el("article", { className: "tile person" }, stand(entry), form);
  }

  function render() {
    const groups = { waiting: entries.filter((v) => !v.approved), town: entries.filter((v) => v.approved) };
    for (const [name, label] of [["waiting", "Waiting"], ["town", "In town"]] as const) {
      const pick = $(`[data-tab="${name}"]`);
      pick.textContent = `${label} ${groups[name].length}`;
      pick.setAttribute("aria-pressed", String(tab === name));
    }
    const wanted = search.value.trim().toLowerCase();
    const shown = groups[tab].filter((v) => v.id === editing?.id || v.name.toLowerCase().includes(wanted)).sort((a, b) => a.number - b.number);
    people.replaceChildren(...shown.map((v) => (v.id === editing?.id ? wordsForm(v) : card(v))));
    if (!shown.length) people.append(el("p", { className: "tile empty", textContent: wanted ? "No one by that name." : tab === "waiting" ? "Nobody is waiting." : "Nobody lives here yet." }));
  }

  sign.querySelector("form")!.onsubmit = (event) => {
    event.preventDefault();
    const input = (event.target as HTMLFormElement).elements.namedItem("token") as HTMLInputElement;
    token = input.value.trim();
    input.value = "";
    void tried(load);
  };
  for (const pick of document.querySelectorAll<HTMLElement>("[data-tab]"))
    pick.onclick = () => {
      tab = pick.dataset.tab as typeof tab;
      history.replaceState(null, "", tab === "town" ? "#town" : "#");
      editing = null;
      render();
    };
  search.oninput = render;
  out.onclick = () => signOut();
  if (token) void tried(load);
  else sign.hidden = false;
}

const editor = document.querySelector<HTMLElement>("[data-editor]");
if (editor) void figureView(editor);
else listView();
