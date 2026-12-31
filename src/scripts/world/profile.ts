// Someone's profile: their figure, large and turnable, next to what they wrote about themselves.
import * as THREE from "three";
import { FEET, makeFigure } from "../figure";
import type { Look } from "../../lib/figure-look";
import { brickMesh, H } from "./town";

export interface Profile {
  /** The order they arrived in; neighbours have none. */
  number?: number;
  name: string;
  age?: number;
  pronouns?: string;
  /** Their answer to "How do you know Jerry?" */
  knows?: string;
  phrase?: string;
  /** One https link to their portfolio or a profile. */
  link?: string;
}
export interface ProfileWords {
  close: string;
  knows: string;
  age: string;
  turn: string;
  drag: string;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, textContent = "", className = "") =>
  Object.assign(document.createElement(tag), { textContent, className });

export function profileSheet(after: HTMLElement, shapes: () => Record<string, THREE.BufferGeometry>, words: ProfileWords, scale: number) {
  const sheet = make("dialog", "", "town-profile");
  const stage = make("div", "", "stage");
  const about = make("div", "", "about");
  const close = Object.assign(make("button", "×", "close"), { type: "button", ariaLabel: words.close });
  sheet.append(stage, about, close);
  after.after(sheet);
  close.addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (event) => event.target === sheet && sheet.close());

  // Made on first use: most visits never open a profile.
  let view: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; turntable: THREE.Group } | null = null;
  let shown: THREE.Group | null = null;
  function viewer() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#ffffff", "#7b8794", 2.2));
    const sun = new THREE.DirectionalLight("#ffffff", 1.6);
    sun.position.set(4, 8, 6);
    scene.add(sun);
    const turntable = new THREE.Group();
    scene.add(turntable);
    brickMesh(turntable, 6, 6, "green").position.y = -H;
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    stage.append(renderer.domElement, make("small", words.drag));
    let held: number | null = null;
    renderer.domElement.addEventListener("pointerdown", (event) => {
      held = event.clientX;
      renderer.domElement.setPointerCapture(event.pointerId);
    });
    renderer.domElement.addEventListener("pointerup", () => (held = null));
    renderer.domElement.addEventListener("pointercancel", () => (held = null));
    renderer.domElement.addEventListener("pointermove", (event) => {
      if (held === null) return;
      turntable.rotation.y += (event.clientX - held) * 0.012;
      held = event.clientX;
      draw();
    });
    return { renderer, scene, camera, turntable };
  }
  const draw = () => view?.renderer.render(view.scene, view.camera);

  return (who: Profile, look: Look) => {
    const name = make("h2", who.name);
    const tags = make("p", "", "tags");
    for (const text of [who.number && `#${who.number}`, who.pronouns, who.age && `${words.age} ${who.age}`]) if (text) tags.append(make("span", String(text)));
    const parts: HTMLElement[] = [name, tags];
    if (who.knows) {
      const knows = make("dl");
      knows.append(make("dt", words.knows), make("dd", who.knows));
      parts.push(knows);
    }
    if (who.phrase) parts.push(make("q", who.phrase));
    // Only ever a plain https link, whatever the guest book sends.
    if (who.link?.startsWith("https://"))
      parts.push(Object.assign(make("a", who.link.slice(8).replace(/\/$/, "")), { href: who.link, target: "_blank", rel: "noopener noreferrer nofollow ugc" }));
    const turn = Object.assign(make("button", words.turn, "turn"), { type: "button" });
    turn.addEventListener("click", () => {
      if (!view) return;
      view.turntable.rotation.y += Math.PI;
      draw();
    });
    parts.push(turn);
    about.replaceChildren(...parts);
    if (document.pointerLockElement) document.exitPointerLock();
    sheet.showModal();

    view ??= viewer();
    const figure = makeFigure(shapes(), look);
    figure.root.rotation.x = Math.PI;
    figure.root.scale.setScalar(1 / 20);
    figure.root.position.y = FEET / 20;
    if (shown) view.turntable.remove(shown);
    shown = new THREE.Group();
    shown.add(figure.root);
    shown.scale.setScalar(scale);
    shown.position.y = 0.2; // on top of the studs, not sunk between them
    view.turntable.rotation.y = -0.35;
    // Framed by the figure's own height, so hats and tall hair still fit.
    const tall = new THREE.Box3().setFromObject(shown).max.y;
    view.turntable.add(shown);
    const { width, height } = stage.getBoundingClientRect();
    view.renderer.setSize(width, height);
    view.camera.aspect = width / height;
    view.camera.updateProjectionMatrix();
    const far = (tall * 0.95) / Math.tan(THREE.MathUtils.degToRad(14));
    view.camera.position.set(0, tall * 0.5 + far * 0.25, far);
    view.camera.lookAt(0, tall * 0.4, 0);
    draw();
  };
}
