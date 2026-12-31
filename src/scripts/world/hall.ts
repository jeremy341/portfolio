// The showcase in the visitors' house: everyone who has moved in, by number, with a picture of
// their figure and a search. Choosing one opens their profile with the figure in 3D.
import * as THREE from "three";
import { FEET, makeFigure } from "../figure";
import type { Look } from "../../lib/figure-look";
import type { Profile } from "./profile";

export type Resident = Profile & { look: Look };
export interface HallWords {
  title: string;
  search: string;
  close: string;
  none: string;
  neighbour: string;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, textContent = "", className = "") =>
  Object.assign(document.createElement(tag), { textContent, className });

/** Whether someone is found by what was typed: part of their name, or their number. */
export function matches(who: { name: string; number?: number }, typed: string) {
  const wanted = typed.trim().toLowerCase();
  if (!wanted) return true;
  const number = /^#?(\d+)$/.exec(wanted)?.[1];
  return number ? who.number === Number(number) : who.name.toLowerCase().includes(wanted);
}

/** Draws figures one after another into pictures, on one drawing context. */
function camera3d() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(300, 360);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#7b8794", 2.2));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(28, 300 / 360, 0.1, 200);
  return {
    picture(shapes: Record<string, THREE.BufferGeometry>, look: Look) {
      const figure = makeFigure(shapes, look).root;
      figure.rotation.x = Math.PI;
      figure.scale.setScalar(1 / 20);
      figure.position.y = FEET / 20;
      const turned = new THREE.Group();
      turned.add(figure);
      turned.rotation.y = -0.35;
      scene.add(turned);
      const tall = new THREE.Box3().setFromObject(turned).max.y;
      const far = (tall * 0.62) / Math.tan(THREE.MathUtils.degToRad(14));
      camera.position.set(0, tall * 0.5 + far * 0.2, far);
      camera.lookAt(0, tall * 0.48, 0);
      renderer.render(scene, camera);
      scene.remove(turned);
      return renderer.domElement.toDataURL();
    },
    done() {
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function hallSheet(after: HTMLElement, words: HallWords, town: {
  residents: () => Promise<Resident[]>;
  shapes: (look: Look) => Promise<Record<string, THREE.BufferGeometry>>;
  show: (who: Resident) => void;
}) {
  const sheet = make("dialog", "", "town-hall");
  const head = make("header");
  const search = Object.assign(make("input"), { type: "search", placeholder: words.search, ariaLabel: words.search });
  const close = Object.assign(make("button", "×", "close"), { type: "button", ariaLabel: words.close });
  const list = make("ul");
  const none = Object.assign(make("p", words.none, "none"), { hidden: true });
  head.append(make("h2", words.title), search, close);
  sheet.append(head, list, none);
  after.after(sheet);
  close.addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (event) => event.target === sheet && sheet.close());

  let cards: { item: HTMLLIElement; who: Resident }[] = [];
  const pictures = new Map<string, string>(); // one per look, kept for the next visit
  const filter = () => {
    for (const { item, who } of cards) item.hidden = !matches(who, search.value);
    none.hidden = cards.some(({ item }) => !item.hidden);
  };
  search.addEventListener("input", filter);

  return async () => {
    if (sheet.open) return;
    if (document.pointerLockElement) document.exitPointerLock();
    sheet.showModal();
    search.value = "";
    const people = await town.residents();
    cards = people.map((who) => {
      const item = make("li");
      const button = Object.assign(make("button"), { type: "button" });
      const image = Object.assign(make("img"), { alt: "" });
      button.append(make("span", who.number ? `#${who.number}` : words.neighbour, "number"), image, make("strong", who.name));
      button.addEventListener("click", () => town.show(who));
      item.append(button);
      return { item, who };
    });
    list.replaceChildren(...cards.map((card) => card.item));
    filter();
    let studio: ReturnType<typeof camera3d> | null = null;
    for (const { item, who } of cards) {
      const image = item.querySelector("img")!;
      const key = JSON.stringify(who.look);
      let picture = pictures.get(key);
      if (!picture) {
        try {
          const shapes = await town.shapes(who.look);
          if (!sheet.open) break;
          picture = (studio ??= camera3d()).picture(shapes, who.look);
          pictures.set(key, picture);
        } catch {
          continue; // parts that can't be fetched leave the name on its own
        }
        await new Promise(requestAnimationFrame);
      }
      image.src = picture;
    }
    studio?.done();
  };
}
