// The €400 PC: a case on a desk with an empty board in it, and its parts lying hidden about
// town. Bring all three back and they fly into their slots and it boots. Bricks and plates,
// stood on edge where a board or a fan needs it.
import * as THREE from "three";
import { play } from "../brick-sound";
import { motionAllowed } from "../motion";
import { PLATE } from "./layout";
import { flatten } from "./flatten";
import { brickMesh, H, plastic } from "./town";

export type PartId = "gpu" | "ram" | "fan";
export const PARTS: PartId[] = ["gpu", "ram", "fan"];

/** A plate or brick at a place; x and z are its middle, y its bottom. */
const brick = (parent: THREE.Object3D, w: number, d: number, colour: string, x: number, y: number, z: number, h = PLATE) => {
  const made = brickMesh(parent, w, d, colour, h);
  made.position.set(x, y, z);
  return made;
};
/** A plate stood on edge, studs to the front; here x, y and z are its middle and back face. */
const stood = (parent: THREE.Object3D, w: number, tall: number, colour: string, x: number, y: number, z: number) => {
  const made = brick(parent, w, tall, colour, x, y, z);
  made.rotation.x = Math.PI / 2;
  return made;
};
const box = (parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
  const made = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  made.position.set(x, y, z);
  made.castShadow = true;
  parent.add(made);
  return made;
};
/** A round fan facing the front: a black ring, five blades and a hub. */
function rotor(parent: THREE.Object3D, r: number, x: number, y: number, z: number) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 28), plastic("black"));
  ring.position.set(x, y, z);
  const blades = new THREE.Group();
  blades.position.set(x, y, z);
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 5) * Math.PI * 2;
    box(arm, r * 0.32, r * 0.78, 0.1, plastic("white"), 0, r * 0.48, 0).rotation.y = 0.5;
    blades.add(arm);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.28, 0.3, 16), plastic("sky"));
  hub.rotation.x = Math.PI / 2;
  blades.add(hub);
  parent.add(ring, blades);
  return blades;
}

/** The three parts, each standing and facing the front, about its own middle. */
const MODELS: Record<PartId, (spins: THREE.Object3D[]) => THREE.Group> = {
  // A graphics card: a green board, a black cooler and two fans.
  gpu(spins) {
    const card = new THREE.Group();
    stood(card, 4, 2, "green", 0, 0, -0.45);
    box(card, 3.8, 1.7, 0.45, plastic("black"), 0, 0, 0.18);
    for (const x of [-0.95, 0.95]) spins.push(rotor(card, 0.68, x, 0, 0.5));
    stood(card, 1, 2, "grey", -2.5, 0, -0.45);
    return card;
  },
  // Two sticks of memory, each with its chips and a lit edge.
  ram() {
    const pair = new THREE.Group();
    for (const x of [-0.35, 0.35]) {
      box(pair, 0.28, 2.4, 0.7, plastic("green"), x, 0, 0);
      for (const y of [-0.75, -0.15, 0.45]) box(pair, 0.34, 0.42, 0.5, plastic("black"), x, y, 0);
      box(pair, 0.34, 0.3, 0.74, plastic("red"), x, 1.3, 0);
    }
    return pair;
  },
  // The cooler's fan.
  fan(spins) {
    const fan = new THREE.Group();
    for (const [w, h, x, y] of [[2.4, 0.3, 0, 1.05], [2.4, 0.3, 0, -1.05], [0.3, 2.4, 1.05, 0], [0.3, 2.4, -1.05, 0]]) box(fan, w, h, 0.45, plastic("black"), x, y, 0);
    spins.push(rotor(fan, 0.9, 0, 0, 0.1));
    return fan;
  },
};
/** Where each sits inside the case. */
const SLOTS: Record<PartId, THREE.Vector3> = {
  gpu: new THREE.Vector3(0.2, 2.5, 0.2),
  ram: new THREE.Vector3(1.55, 5.6, 0.2),
  fan: new THREE.Vector3(-0.55, 5.6, 0.45),
};

/** What the screen shows, off or booted. */
function screen(on: boolean) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 560, height: 320 });
  const g = canvas.getContext("2d")!;
  g.fillStyle = on ? "#0b3d91" : "#10151a";
  g.fillRect(0, 0, 560, 320);
  if (on) {
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.font = "800 96px system-ui, sans-serif";
    g.fillText("JERRY", 280, 165);
    g.font = "600 38px ui-monospace, monospace";
    g.fillText("€400 · used parts", 280, 245);
  } else {
    g.fillStyle = "#56616b";
    g.font = "600 32px ui-monospace, monospace";
    g.fillText("no signal_", 34, 60);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export type Found =
  | { kind: "part"; id: PartId; model: THREE.Object3D; count: number }
  | { kind: "missing"; count: number }
  | { kind: "built"; model: THREE.Object3D }
  | { kind: "booted" };

export function pc(scene: THREE.Scene) {
  const desk = new THREE.Group();
  scene.add(desk);
  const top = H * 2 + PLATE;
  // The desk: four legs and a top.
  for (const x of [-7, 7]) for (const z of [-3, 3]) for (const y of [0, H]) brick(desk, 2, 2, "brown", x, y, z, H);
  brick(desk, 16, 8, "tan", 0, H * 2, 0);
  // The monitor on its foot, with a thin black frame about the picture.
  brick(desk, 4, 2, "grey", -3, top, -2);
  brick(desk, 2, 1, "grey", -3, top + PLATE, -2.2, H);
  const low = top + PLATE + H;
  for (let n = 0; n < 4; n++) brick(desk, 8, 1, "black", -3, low + n * H, -2.2, H);
  const off = screen(false);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.2), new THREE.MeshBasicMaterial({ map: off }));
  face.position.set(-3, low + H * 2, -1.66);
  desk.add(face);
  // The keyboard, key by key, and the mouse.
  brick(desk, 6, 2, "dark", -3, top, 1.6);
  const keycaps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.2, 0.4), plastic("white"), 33);
  const cap = new THREE.Matrix4();
  for (let i = 0; i < 33; i++) keycaps.setMatrixAt(i, cap.makeTranslation(-5.5 + (i % 11) * 0.5, top + PLATE + 0.1, 1.1 + Math.floor(i / 11) * 0.5));
  desk.add(keycaps);
  brick(desk, 1, 2, "black", 1, top, 1.6);
  // A red mug, so that somebody sits here.
  brick(desk, 1, 1, "red", -7, top, 1.5, H);

  // The case: floor, back, sides and a glass front, with the board already in.
  const tower = new THREE.Group();
  tower.position.set(4.8, top, -0.6);
  desk.add(tower);
  brick(tower, 6, 3, "black", 0, 0, 0);
  for (let n = 0; n < 6; n++) {
    brick(tower, 6, 1, "black", 0, PLATE + n * H, -1, H);
    for (const x of [-2.5, 2.5]) brick(tower, 1, 2, "black", x, PLATE + n * H, 0.5, H);
  }
  stood(tower, 4, 6, "green", 0, PLATE + 3.6, -0.5);
  box(tower, 1.3, 1.3, 0.25, plastic("grey"), -0.55, 5.6, -0.02); // the processor's cap
  for (const x of [1.3, 1.8]) box(tower, 0.2, 2.5, 0.12, plastic("black"), x, 5.6, -0.05); // memory slots
  box(tower, 3.8, 0.25, 0.12, plastic("black"), 0.2, 2.5, -0.05); // the card's slot
  for (const [x, y] of [[-1.5, 3.6], [-0.7, 3.6], [0.9, 1.1], [1.5, 3.7]]) box(tower, 0.45, 0.45, 0.2, plastic("dark"), x, y, -0.05);
  const glass = new THREE.MeshStandardMaterial({ color: "#bfe8ff", transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false });
  box(tower, 4, H * 6, 0.08, glass, 0, PLATE + H * 3, 1.46).castShadow = false;
  const glow = new THREE.MeshBasicMaterial({ color: "#2a3238" });
  box(tower, 4, 0.18, 0.18, glow, 0, PLATE + 0.12, 1.35);
  box(tower, 0.18, 0.18, 0.18, glow, 2.5, PLATE + H * 6 - 0.3, 1.52); // the power light
  const lid = brickMesh(tower, 6, 3, "black", PLATE);
  const lidHome = new THREE.Vector3(0, PLATE + H * 6, 0);
  const lidAside = new THREE.Vector3(-3.6, 0, 3.2);
  lid.position.copy(lidAside);
  // The desk and the case stand still, so each is one shape; the lid and what glows do not.
  lid.userData.moves = tower.userData.moves = true;
  for (const child of tower.children) if (child instanceof THREE.Mesh && child.material === glow) child.userData.moves = true;
  flatten(tower, true);
  flatten(desk, true);

  const spins: THREE.Object3D[] = [];
  const glint = () => new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const parts = PARTS.map((id) => {
    const model = MODELS[id](spins);
    // Lying face up where it is hidden.
    const lying = new THREE.Group();
    model.rotation.x = -Math.PI / 2;
    model.position.y = 0.6;
    lying.add(model);
    scene.add(lying);
    const spark = glint();
    spark.position.y = 3.2;
    lying.add(spark);
    return { id, model, lying, spark, found: false, seated: false };
  });
  let built = false;
  let booted = false;
  let time = -1; // since the build began
  let clock = 0;
  const count = () => parts.filter((part) => part.found).length;
  const beside = (who: THREE.Vector3, at: THREE.Vector3, reach: number) => Math.hypot(who.x - at.x, who.z - at.z) < reach;
  const light = (on: boolean) => {
    (face.material as THREE.MeshBasicMaterial).map = on ? screen(true) : off;
    glow.color.set(on ? "#35e0ff" : "#2a3238");
  };

  return {
    place(at: THREE.Vector3, hides: THREE.Vector3[]) {
      desk.position.copy(at);
      parts.forEach((part, i) => part.lying.position.copy(hides[i]));
    },
    /** The height of the desk at a point, or 0, so nobody walks through it. */
    top(x: number, z: number) {
      return Math.abs(x - desk.position.x) < 8.4 && Math.abs(z - desk.position.z) < 4.4 ? desk.position.y + top : 0;
    },
    /** What there is to say on walking up to something, once for each. */
    near(who: THREE.Vector3): "part" | "desk" | null {
      if (parts.some((part) => !part.found && beside(who, part.lying.position, 5.5))) return "part";
      return !built && beside(who, desk.position, 12) ? "desk" : null;
    },
    /** What happens on pressing E here, or null if there is nothing of the PC's in reach. */
    act(who: THREE.Vector3): Found | null {
      const part = parts.find((p) => !p.found && beside(who, p.lying.position, 5));
      if (part) {
        part.found = true;
        part.lying.removeFromParent();
        const model = part.model.clone(true);
        model.rotation.x = 0;
        model.position.set(0, 1.6, 0);
        play("pick", 0.9);
        return { kind: "part", id: part.id, model, count: count() };
      }
      if (!beside(who, desk.position, 11)) return null;
      if (built) return { kind: "booted" };
      if (count() < parts.length) return { kind: "missing", count: count() };
      built = true;
      time = 0;
      // The parts come back out above the desk, to fly into the case.
      parts.forEach((p, i) => {
        tower.add(p.model);
        p.model.rotation.set(0, 0, 0);
        p.model.position.set(-7 + i * 3.2, 9, 4);
      });
      parts.forEach((_, i) => play("snap", 0.8, 0.8 + i * 0.6));
      // What the banner shows: the case as it will be.
      const model = tower.clone(true);
      model.position.set(0, 0, 0);
      return { kind: "built", model };
    },
    update(dt: number) {
      clock += dt;
      for (const [i, part] of parts.entries()) {
        if (part.found) continue;
        const blink = (clock + i) % 2.5;
        part.spark.visible = blink < 0.45;
        part.spark.scale.setScalar(Math.sin((blink / 0.45) * Math.PI) || 0.01);
      }
      if (booted && motionAllowed()) for (const blades of spins) blades.rotation.z -= dt * 14;
      if (time < 0) return;
      time += motionAllowed() ? dt : 10;
      parts.forEach((part, i) => {
        if (part.seated || time < 0.4 + i * 0.6) return;
        const slot = SLOTS[part.id];
        part.model.position.lerp(slot, Math.min(1, dt * 6));
        part.model.rotation.y = Math.min(1, part.model.position.distanceTo(slot) / 8) * Math.PI * 2;
        if (part.model.position.distanceTo(slot) < 0.15 || time > 4) {
          part.seated = true;
          part.model.position.copy(slot);
          part.model.rotation.y = 0;
          play("snap", 1);
        }
      });
      if (time > 2.4) lid.position.lerp(lidHome, Math.min(1, dt * 8));
      if (time > 3.4) {
        lid.position.copy(lidHome);
        for (const part of parts) part.model.position.copy(SLOTS[part.id]), part.model.rotation.set(0, 0, 0), (part.seated = true);
        light(true);
        booted = true;
        play("snap", 0.9, 0, 0.8);
        time = -1;
      }
    },
  };
}
