// Biscuit, the town's own dinosaur: LEGO's baby T-rex (part 30464) in tan. It potters about near
// the start, and answers questions from a fixed list (no server, no AI).
import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { play } from "../brick-sound";
import { motionAllowed } from "../motion";

const HOME = { x: 9, z: 17 };
const HIGH = 63.25 / 20; // studs from its soles to the top of its head

interface Topic {
  keys: string[];
  answer: string;
}

async function shape() {
  const packed = ((await (await fetch("/lego/biscuit.json")).json()) as Record<string, string>)["30464"];
  const ints = new Int16Array(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(ints, (v) => v / 50), 3));
  return toCreasedNormals(geometry, 0.6);
}

export function biscuit(town: {
  scene: THREE.Scene;
  holder: HTMLElement;
  camera: THREE.PerspectiveCamera;
  player: THREE.Vector3;
  free: (x: number, z: number) => boolean;
  floor: (x: number, z: number) => number;
}) {
  const panel = town.holder.parentElement!.querySelector<HTMLElement>("[data-chat]");
  const tag = town.holder.parentElement!.querySelector<HTMLButtonElement>("[data-chat-open]");
  if (!panel || !tag) return { open: () => false, update: (_dt: number) => {} };

  const creature = new THREE.Group();
  creature.position.set(HOME.x, town.floor(HOME.x, HOME.z), HOME.z);
  town.scene.add(creature);
  let ready = false;
  void shape().then((geometry) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: "#e4cd9e", roughness: 0.42 }));
    mesh.rotation.x = Math.PI; // the library's parts hang downwards
    mesh.scale.setScalar(1 / 20);
    mesh.castShadow = true;
    creature.add(mesh);
    ready = true;
  }).catch(() => {}); // the town works without it

  // ---- talking
  const log = panel.querySelector<HTMLElement>("[data-chat-log]")!;
  const form = panel.querySelector("form")!;
  const input = form.querySelector("input")!;
  const topics: Topic[] = [...panel.querySelectorAll<HTMLButtonElement>("[data-topic]")].map((button) => ({
    keys: (button.dataset.keys ?? "").split(" "),
    answer: button.dataset.answer ?? "",
  }));
  const say = (from: "me" | "you", text: string, link?: HTMLElement | null) => {
    const line = Object.assign(document.createElement("p"), { className: `chat-${from}`, textContent: text });
    if (link) line.append(" ", link.cloneNode(true));
    log.append(line);
    log.scrollTop = log.scrollHeight;
  };
  const reply = (topic: number) => {
    const button = panel.querySelectorAll<HTMLElement>("[data-topic]")[topic];
    say("me", topics[topic]?.answer ?? log.dataset.unknown!, button?.parentElement?.querySelector<HTMLElement>(`[data-link="${topic}"]`)?.querySelector("a"));
    play("click", 0.3, 0, 1.4);
  };
  const open = () => {
    if (!ready) return false;
    document.exitPointerLock?.();
    panel.hidden = false;
    if (!log.childElementCount) say("me", log.dataset.hello!);
    if (matchMedia("(pointer: fine)").matches) input.focus();
    return true;
  };
  const close = () => (panel.hidden = true);
  tag.addEventListener("click", () => void open());
  panel.querySelector("[data-chat-close]")!.addEventListener("click", close);
  panel.addEventListener("keydown", (event) => event.key === "Escape" && close());
  panel.querySelectorAll<HTMLButtonElement>("[data-topic]").forEach((button, i) =>
    button.addEventListener("click", () => {
      say("you", button.textContent!);
      reply(i);
    }));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const asked = input.value.trim();
    if (!asked) return;
    say("you", asked);
    input.value = "";
    // The topic that matches the most of what was typed; whole words or their beginnings.
    const words = asked.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const scores = topics.map((topic) => topic.keys.filter((key) => words.some((word) => word.startsWith(key))).length);
    reply(scores.some(Boolean) ? scores.indexOf(Math.max(...scores)) : -1);
  });

  // ---- pottering about
  let goal: THREE.Vector3 | null = null;
  let rest = 2;
  let hop = 0;
  const spot = new THREE.Vector3();
  const near = () => creature.position.distanceTo(town.player) < 6;

  return {
    /** Starts a chat if the player is close enough. */
    open: () => near() && open(),
    update(dt: number) {
      if (!ready) return;
      const at = creature.position;
      if (near() || !panel.hidden) {
        goal = null;
        creature.rotation.y = Math.atan2(town.player.x - at.x, town.player.z - at.z);
      } else if (goal && motionAllowed()) {
        spot.subVectors(goal, at).setY(0);
        const left = spot.length();
        spot.normalize();
        const x = at.x + spot.x * 2.5 * dt;
        const z = at.z + spot.z * 2.5 * dt;
        if (left < 0.3 || !town.free(x, z)) (goal = null), (rest = 1 + Math.random() * 4);
        else {
          at.set(x, at.y, z);
          creature.rotation.y = Math.atan2(spot.x, spot.z);
          hop += dt * 3;
        }
      } else if ((rest -= dt) <= 0) {
        const x = HOME.x + (Math.random() - 0.5) * 12;
        const z = HOME.z + (Math.random() - 0.5) * 8;
        if (town.free(x, z)) goal = new THREE.Vector3(x, 0, z);
        rest = 1;
      }
      // Little hops, in held steps like the rest of the town; it stays on the ground at rest.
      const up = goal ? Math.abs(Math.sin((Math.floor(hop * 6) / 6) * Math.PI)) * 0.45 : 0;
      at.y = town.floor(at.x, at.z) + up;

      spot.copy(at).setY(at.y + HIGH + 1).project(town.camera);
      tag.hidden = !panel.hidden || spot.z > 1 || Math.abs(spot.x) > 1.05 || Math.abs(spot.y) > 1.05;
      tag.style.left = `${((spot.x + 1) / 2) * town.holder.clientWidth}px`;
      tag.style.top = `${((1 - spot.y) / 2) * town.holder.clientHeight}px`;
    },
  };
}
