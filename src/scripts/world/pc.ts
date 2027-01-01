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
/** What lights up: dim until the PC boots, then running through the colours. */
const rgb = new THREE.MeshBasicMaterial({ color: "#2a3238" });
const ring = (parent: THREE.Object3D, r: number, x: number, y: number, z: number) => {
  const made = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 6, 32), rgb);
  made.position.set(x, y, z);
  made.userData.moves = true;
  parent.add(made);
};

/** A round fan facing the front: a black ring, five blades and a hub. */
function rotor(parent: THREE.Object3D, r: number, x: number, y: number, z: number) {
  const frame = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 28), plastic("black"));
  frame.position.set(x, y, z);
  ring(parent, r * 0.86, x, y, z + 0.14);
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
  parent.add(frame, blades);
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

/** What the screen shows, off or booted: wide enough to run across all three panels. */
function screen(on: boolean) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 880, height: 320 });
  const g = canvas.getContext("2d")!;
  const fill = (colour: string, x: number, y: number, w: number, h: number) => ((g.fillStyle = colour), g.fillRect(x, y, w, h));
  fill(on ? "#6ec6f5" : "#10151a", 0, 0, 880, 320);
  if (on) {
    // A sunny brick landscape of its own: studded hills, clouds and a taskbar.
    for (const [x, y] of [[70, 44], [640, 30], [780, 70]]) fill("#fff", x, y, 90, 24), fill("#fff", x + 20, y - 18, 46, 18);
    for (let x = 0; x < 880; x += 40) {
      const high = 70 + Math.round(Math.sin(x / 110) * 2) * 24;
      fill(x % 80 ? "#2f9e44" : "#37b24d", x, 290 - high, 40, high);
      fill("#51cf66", x + 10, 282 - high, 20, 8);
    }
    fill("#16202b", 0, 290, 880, 30);
    ["#e03131", "#fab005", "#1971c2", "#2f9e44"].forEach((colour, i) => fill(colour, 14 + i * 34, 296, 22, 18));
    g.textAlign = "center";
    g.fillStyle = "#fff";
    g.strokeStyle = "#16202b";
    g.lineWidth = 10;
    g.lineJoin = "round";
    g.font = "900 104px system-ui, sans-serif";
    g.strokeText("JERRY", 440, 140);
    g.fillText("JERRY", 440, 140);
    g.font = "700 34px ui-monospace, monospace";
    g.lineWidth = 6;
    g.strokeText("€400 · used parts", 440, 190);
    g.fillText("€400 · used parts", 440, 190);
  } else {
    g.fillStyle = "#56616b";
    g.font = "600 32px ui-monospace, monospace";
    g.fillText("no signal_", 260, 60);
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

/** Where the chair stands, from the desk's middle. */
const CHAIR = { x: -5.5, z: 5.8 };

export function pc(scene: THREE.Scene) {
  const desk = new THREE.Group();
  scene.add(desk);
  const top = H * 2 + PLATE;
  // The desk: four legs, a top and a dark mat under the keyboard.
  for (const x of [-8, 8]) for (const z of [-3, 3]) for (const y of [0, H]) brick(desk, 2, 2, "brown", x, y, z, H);
  brick(desk, 18, 8, "tan", 0, H * 2, 0);
  brick(desk, 8, 4, "dark", -3.8, top, 1.8);
  // A wide curved monitor: a middle panel and two wings turned in on hinge bricks.
  brick(desk, 4, 2, "grey", -3.3, top, -2);
  brick(desk, 2, 1, "grey", -3.3, top + PLATE, -2.2, H);
  const low = top + PLATE + H;
  const off = screen(false);
  const picture = new THREE.MeshBasicMaterial({ map: off });
  /** One panel, `wide` studs of the picture from `from` studs along it. */
  const panel = (parent: THREE.Object3D, wide: number, from: number, x: number, z: number) => {
    for (let n = 0; n < 4; n++) brick(parent, wide, 1, "black", x, low + n * H, z, H);
    const sheet = new THREE.PlaneGeometry(wide - 0.08, 4.4);
    const uv = sheet.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, (from + uv.getX(i) * wide) / 11);
    const face = new THREE.Mesh(sheet, picture);
    face.position.set(x, low + H * 2, z + 0.54);
    parent.add(face);
  };
  panel(desk, 7, 2, -3.3, -2.2);
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(-3.3 + side * 3.5, 0, -2.2);
    wing.rotation.y = -side * 0.34;
    desk.add(wing);
    panel(wing, 2, side < 0 ? 0 : 9, side, 0);
  }
  // The keyboard, its keys in every colour, the mouse and its light.
  brick(desk, 7, 2, "black", -3.8, top + PLATE, 1.7);
  const keycaps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.38, 0.22, 0.38), new THREE.MeshBasicMaterial(), 48);
  const cap = new THREE.Matrix4();
  const colour = new THREE.Color();
  for (let i = 0; i < 48; i++) {
    keycaps.setMatrixAt(i, cap.makeTranslation(-7.05 + (i % 16) * 0.43, top + PLATE * 2 + 0.22, 1.2 + Math.floor(i / 16) * 0.5));
    keycaps.setColorAt(i, colour.set("#c3cbd2"));
  }
  desk.add(keycaps);
  brick(desk, 1, 2, "white", 1, top, 1.7);
  box(desk, 0.16, 0.12, 1.5, rgb, 1, top + PLATE + 0.24, 1.7).userData.moves = true;
  // A speaker either side, each with its cone.
  for (const x of [-8.5, 2]) {
    for (let n = 0; n < 2; n++) brick(desk, 1, 2, "black", x, top + n * H, 0, H);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 20), plastic("grey"));
    cone.rotation.x = Math.PI / 2;
    cone.position.set(x, top + H * 0.7, 1.05);
    desk.add(cone);
    ring(desk, 0.38, x, top + H * 0.7, 1.1);
  }
  // Headphones, hung on their stand.
  brick(desk, 1, 1, "grey", -8.4, top, 2.4);
  box(desk, 0.3, 2.2, 0.3, plastic("grey"), -8.4, top + PLATE + 1.1, 2.4);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.17, 8, 20, Math.PI), plastic("black"));
  band.position.set(-8.4, top + PLATE + 1.6, 2.4);
  desk.add(band);
  for (const side of [-1, 1]) {
    box(desk, 0.4, 0.9, 0.9, plastic("black"), -8.4 + side * 0.75, top + PLATE + 1.2, 2.4);
    box(desk, 0.14, 0.6, 0.6, plastic("red"), -8.4 + side * 0.5, top + PLATE + 1.2, 2.4);
  }
  // A red mug, so that somebody sits here.
  brick(desk, 1, 1, "red", 8, top, 2.5, H);
  // The chair, pushed back and turned aside: a star of feet, a post, a seat and a tall back.
  const chair = new THREE.Group();
  chair.position.set(CHAIR.x, 0, CHAIR.z);
  chair.rotation.y = 0.55;
  desk.add(chair);
  for (let i = 0; i < 5; i++) {
    const foot = new THREE.Group();
    foot.rotation.y = (i / 5) * Math.PI * 2;
    box(foot, 0.4, 0.3, 1.7, plastic("dark"), 0, 0.35, 0.85);
    box(foot, 0.4, 0.4, 0.4, plastic("black"), 0, 0.2, 1.6);
    chair.add(foot);
  }
  box(chair, 0.6, 1.4, 0.6, plastic("grey"), 0, 1.1, 0);
  brick(chair, 4, 4, "black", 0, 1.7, 0, PLATE);
  brick(chair, 2, 4, "red", 0, 2.1, 0, PLATE);
  for (let n = 0; n < 4; n++) {
    for (const x of [-1.5, 1.5]) brick(chair, 1, 1, "black", x, 2.1 + n * H, 1.5, H);
    brick(chair, 2, 1, "red", 0, 2.1 + n * H, 1.5, H);
  }
  brick(chair, 4, 1, "black", 0, 2.1 + 4 * H, 1.5, H);
  for (const x of [-1.8, 1.8]) box(chair, 0.4, 0.3, 2.2, plastic("black"), x, 3.2, 0.2), box(chair, 0.3, 1.1, 0.3, plastic("grey"), x, 2.6, 0.2);
  flatten(chair, true);
  chair.userData.moves = true; // its own shape already

  // The case: floor, back, sides and a glass front, with the board already in.
  const tower = new THREE.Group();
  tower.position.set(5.6, top, -0.6);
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
  // The shroud over the supply, heatsinks, the ports and sleeved cables.
  for (let n = 0; n < 2; n++) brick(tower, 4, 1, "dark", 0, PLATE + n * PLATE, 0.7);
  box(tower, 2.4, 0.35, 0.3, plastic("grey"), -0.5, 7.15, -0.02);
  box(tower, 0.5, 1.6, 0.35, plastic("grey"), -1.75, 5.7, 0);
  for (const [colour, from, to] of [["red", -1.4, -1.6], ["white", -1.1, -1.25], ["black", 1.5, 1.8]] as const) {
    const path = new THREE.CubicBezierCurve3(
      new THREE.Vector3(from, 1.2, 0.5), new THREE.Vector3(from - 0.2, 2.2, 1.1), new THREE.Vector3(to, 2.8, 0.7), new THREE.Vector3(to, 3.9, -0.1),
    );
    const cable = new THREE.Mesh(new THREE.TubeGeometry(path, 16, 0.09, 6), plastic(colour));
    tower.add(cable);
  }
  for (const x of [-2.02, 2.02]) box(tower, 0.16, H * 6 - 0.2, 0.16, rgb, x, PLATE + H * 3, 1.52).userData.moves = true;
  const glass = new THREE.MeshStandardMaterial({ color: "#bfe8ff", transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false });
  box(tower, 4, H * 6, 0.08, glass, 0, PLATE + H * 3, 1.46).castShadow = false;
  box(tower, 4, 0.18, 0.18, rgb, 0, PLATE + 0.12, 1.52).userData.moves = true;
  box(tower, 0.22, 0.22, 0.18, rgb, 2.5, PLATE + H * 6 - 0.3, 1.52).userData.moves = true; // the power light
  const lid = brickMesh(tower, 6, 3, "black", PLATE);
  const lidHome = new THREE.Vector3(0, PLATE + H * 6, 0);
  const lidAside = new THREE.Vector3(-3.6, 0, 3.2);
  lid.position.copy(lidAside);
  // The desk and the case stand still, so each is one shape; the lid and what glows do not.
  lid.userData.moves = tower.userData.moves = true;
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
    picture.map = on ? screen(true) : off;
    rgb.color.set(on ? "#35e0ff" : "#2a3238");
  };

  return {
    place(at: THREE.Vector3, hides: THREE.Vector3[]) {
      desk.position.copy(at);
      parts.forEach((part, i) => part.lying.position.copy(hides[i]));
    },
    /** The height of the desk at a point, or 0, so nobody walks through it. */
    top(x: number, z: number) {
      const [dx, dz] = [x - desk.position.x, z - desk.position.z];
      const on = (Math.abs(dx) < 9.4 && Math.abs(dz) < 4.4) || Math.hypot(dx - CHAIR.x, dz - CHAIR.z) < 2.4;
      return on ? desk.position.y + top : 0;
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
      if (booted && motionAllowed()) {
        for (const blades of spins) blades.rotation.z -= dt * 14;
        // The lights run through the colours, the keys a wave behind one another.
        rgb.color.setHSL((clock * 0.12) % 1, 0.9, 0.55);
        for (let i = 0; i < keycaps.count; i++) keycaps.setColorAt(i, colour.setHSL((clock * 0.12 + (i % 16) / 20) % 1, 0.85, 0.62));
        keycaps.instanceColor!.needsUpdate = true;
      }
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
