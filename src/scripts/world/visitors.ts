// Visitors' figures from the guest book: each wanders the town with a name tag, and says its
// note when the player comes near.
import * as THREE from "three";
import { fetchFor } from "../codes";
import { FEET, loadShapes, makeFigure } from "../figure";
import { valid, type Look } from "../../lib/figure-look";
import { motionAllowed } from "../motion";

const MOST = 24; // figures walking at once, to keep the town quick
const POSE = 1 / 12;
const SPEED = 3.5;

interface Entry {
  name: string;
  note: string;
  look: Look;
}

export function visitors(api: string, town: {
  scene: THREE.Scene;
  holder: HTMLElement;
  camera: THREE.PerspectiveCamera;
  player: THREE.Vector3;
  free: (x: number, z: number) => boolean;
  floor: (x: number, z: number) => number;
  /** Whether the player is waving, so a neighbour can wave back. */
  waving: () => boolean;
  scale: number;
}) {
  const folk: ((dt: number) => void)[] = [];
  const bodies: THREE.Vector3[] = []; // where each one is, so they keep apart
  const anywhere = (near?: THREE.Vector3) => {
    for (let i = 0; i < 40; i++) {
      const x = near ? near.x + (Math.random() - 0.5) * 16 : (Math.random() - 0.5) * 104;
      const z = near ? near.z + (Math.random() - 0.5) * 16 : Math.random() * 62 - 18;
      if (town.free(x, z)) return new THREE.Vector3(x, town.floor(x, z), z);
    }
    return null;
  };

  async function arrive() {
    const response = await fetch(`${api}/visitors`);
    if (!response.ok) return;
    const entries = ((await response.json()) as Entry[]).sort(() => Math.random() - 0.5).slice(0, MOST);
    if (!entries.length) return;
    const shapes = await loadShapes(true);
    for (const entry of entries) {
      const at = anywhere();
      if (!at) continue;
      try {
        const figure = makeFigure(shapes, await fetchFor(shapes, valid(entry.look)));
        add(figure, entry, at);
      } catch {} // a figure whose parts can't be fetched stays away
    }
  }

  function add(figure: ReturnType<typeof makeFigure>, entry: Entry, at: THREE.Vector3) {
    figure.root.rotation.x = Math.PI;
    figure.root.scale.setScalar(1 / 20);
    figure.root.position.y = FEET / 20;
    const walker = new THREE.Group();
    walker.add(figure.root);
    walker.scale.setScalar(town.scale);
    walker.position.copy(at);
    town.scene.add(walker);
    bodies.push(walker.position);

    const tag = document.createElement("div");
    tag.className = "town-tag";
    const note = Object.assign(document.createElement("p"), { textContent: entry.note, hidden: true });
    const name = Object.assign(document.createElement("button"), { type: "button", textContent: entry.name });
    let pinned = false;
    name.addEventListener("click", () => (pinned = !pinned));
    tag.append(note, name);
    town.holder.append(tag);

    let goal: THREE.Vector3 | null = null;
    let rest = Math.random() * 3;
    let held = 0;
    let step = 0;
    let greet = 0; // poses left of a wave
    let met = false;
    const spot = new THREE.Vector3();
    folk.push((dt) => {
      const near = walker.position.distanceTo(town.player) < 8;
      let walking = false;
      // A wave for whoever walks up, and one back whenever they wave.
      if (near && (!met || town.waving())) greet = Math.max(greet, met ? 8 : 12);
      met = near;
      if (near) {
        // Stop and face whoever came over.
        walker.rotation.y = Math.atan2(town.player.x - walker.position.x, town.player.z - walker.position.z);
      } else if (!motionAllowed()) {
        goal = null;
      } else if (goal) {
        spot.subVectors(goal, walker.position).setY(0);
        const left = spot.length();
        spot.normalize();
        const x = walker.position.x + spot.x * SPEED * dt;
        const z = walker.position.z + spot.z * SPEED * dt;
        const crowded = bodies.some((o) => o !== walker.position && Math.hypot(o.x - x, o.z - z) < 2.2 && o.distanceTo(walker.position) > Math.hypot(o.x - x, o.z - z));
        if (left < 0.3 || crowded || !town.free(x, z)) (goal = null), (rest = 1 + Math.random() * 4);
        else {
          walker.position.set(x, town.floor(x, z), z);
          walker.rotation.y = Math.atan2(spot.x, spot.z);
          walking = true;
        }
      } else if ((rest -= dt) <= 0) goal = anywhere(walker.position);

      held += dt;
      if (held >= POSE) {
        held %= POSE;
        step = walking ? step + (SPEED * POSE) / 1.6 : 0; // 1.6 studs to a step
        const swing = Math.sin(step * Math.PI) * 0.6;
        figure.legs.forEach((leg, i) => (leg.rotation.x = i ? -swing : swing));
        figure.arms.forEach((arm, i) => (arm.rotation.x = i ? swing * 0.8 : -swing * 0.8));
        if (greet > 0) figure.arms[1].rotation.x = -2.5 + (greet-- % 4 < 2 ? 0.25 : -0.25);
      }

      spot.copy(walker.position).setY(walker.position.y + 6).project(town.camera);
      const away = town.camera.position.distanceTo(walker.position);
      tag.hidden = spot.z > 1 || Math.abs(spot.x) > 1.05 || Math.abs(spot.y) > 1.05 || away < 4;
      tag.style.left = `${((spot.x + 1) / 2) * town.holder.clientWidth}px`;
      tag.style.top = `${((1 - spot.y) / 2) * town.holder.clientHeight}px`;
      note.hidden = !entry.note || !(near || pinned);
    });
  }

  void arrive().catch(() => {}); // the town works without its guests
  return (dt: number) => folk.forEach((move) => move(dt));
}
