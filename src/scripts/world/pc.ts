// The €400 PC: two desks of LEGO's own pieces, and the PC's parts lying hidden about town.
// Bring all three back, they drop into the case and its lights come on. Every shape is the
// part LEGO moulds (from LDraw), its printed patterns included.
import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { play } from "../brick-sound";
import { motionAllowed } from "../motion";
import { flatten } from "./flatten";
import { plastic } from "./town";

export type PartId = "gpu" | "ram" | "fan";
export const PARTS: PartId[] = ["gpu", "ram", "fan"];

/** LDraw's colour numbers, as printed on these parts. */
const PRINTS: Record<string, string> = { "0": "#1b2a34", "2": "#00852b", "4": "#b40000", "14": "#fac80a", "15": "#f4f4f4", "72": "#646464", "288": "#00451a" };
const TAN = "#d7ba8c";
const LIGHT = "#aee9ef"; // LEGO's trans light blue
const PLATE = 0.4;
const BRICK = 1.2;

type Shapes = Map<string, [colour: string, geometry: THREE.BufferGeometry][]>;
let loading: Promise<Shapes> | undefined;
/** The parts, upright, footprint centred and resting on y = 0, one stud to a unit. */
function load() {
  return (loading ??= fetch("/lego/gear.json")
    .then((response) => response.json() as Promise<Record<string, string>>)
    .then((packed) => {
      const shapes: Shapes = new Map();
      for (const [key, value] of Object.entries(packed)) {
        const [id, colour = ""] = key.split(":");
        // Base64 of 16-bit coordinates in fiftieths of a unit, like every other shape.
        const ints = new Int16Array(Uint8Array.from(atob(value), (c) => c.charCodeAt(0)).buffer);
        const raw = new THREE.BufferGeometry();
        raw.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(ints, (v) => v / 50 / 20), 3));
        const made = toCreasedNormals(raw, 0.6).rotateX(Math.PI);
        shapes.set(id, [...(shapes.get(id) ?? []), [colour, made]]);
      }
      for (const pieces of shapes.values()) {
        const box = new THREE.Box3();
        for (const [, geometry] of pieces) geometry.computeBoundingBox(), box.union(geometry.boundingBox!);
        const middle = box.getCenter(new THREE.Vector3());
        for (const [, geometry] of pieces) geometry.translate(-middle.x, -box.min.y, -middle.z);
      }
      return shapes;
    }));
}

/** One part in one colour: x and z are its middle on the stud grid, y its underside. */
function put(shapes: Shapes, parent: THREE.Object3D, id: string, colour: string, x = 0, y = 0, z = 0, turn = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = turn;
  for (const [printed, geometry] of shapes.get(id) ?? []) {
    const mesh = new THREE.Mesh(geometry, plastic(printed ? PRINTS[printed] : colour));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  parent.add(group);
  return group;
}

/** The three parts, each small enough to carry off. */
const MODELS: Record<PartId, (shapes: Shapes, into: THREE.Group) => void> = {
  // A graphics card: a plate with its two fans.
  gpu(shapes, card) {
    put(shapes, card, "3623", "black");
    for (const x of [-1, 1]) put(shapes, card, "98138", "grey", x, PLATE);
  },
  // Two sticks of memory.
  ram(shapes, pair) {
    for (const z of [-0.5, 0.5]) put(shapes, pair, "2431", "red", 0, 0, z);
  },
  // The cooler's fan: a propeller on its plate.
  fan(shapes, fan) {
    put(shapes, fan, "3022", "black");
    put(shapes, fan, "2421", "black", 0, PLATE);
  },
};

/** Where things stand, from the middle between the desks. */
const DESKS = [-5, 5];
const CHAIR_Z = 3.5;
const TOP = BRICK + PLATE; // of a desk
const TOWER = { x: -2, z: -1 }; // of the PC, on the first desk
const LID = TOP + BRICK * 3;

export type Found =
  | { kind: "part"; id: PartId; model: THREE.Object3D; count: number }
  | { kind: "missing"; count: number }
  | { kind: "built"; model: THREE.Object3D }
  | { kind: "booted" };

export function pc(scene: THREE.Scene) {
  const desk = new THREE.Group();
  scene.add(desk);
  const lights = new THREE.MeshBasicMaterial({ color: "#2a3238" });
  // The case's lid, which lies in front of it until the parts are in.
  const lid = new THREE.Group();
  const lidHome = new THREE.Vector3(TOWER.x, LID, TOWER.z);
  const lidAside = new THREE.Vector3(TOWER.x, TOP, TOWER.z + 2);
  lid.position.copy(lidAside);
  lid.userData.moves = true;

  const spark = () => new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const parts = PARTS.map((id) => {
    const model = new THREE.Group();
    // Where it is hidden.
    const lying = new THREE.Group();
    lying.add(model);
    scene.add(lying);
    const glint = spark();
    glint.position.y = 2.4;
    lying.add(glint);
    return { id, model, lying, spark: glint, found: false, seated: false };
  });

  void load()
    .then((shapes) => {
      for (const part of parts) MODELS[part.id](shapes, part.model);
      for (const [i, at] of DESKS.entries()) {
        const table = new THREE.Group();
        table.position.x = at;
        desk.add(table);
        const on = (id: string, colour: string, x: number, y: number, z: number, turn = 0) => put(shapes, table, id, colour, x, y, z, turn);
        for (const x of [-3.5, 3.5]) for (const z of [-1.5, 1.5]) on("3062b", "brown", x, 0, z);
        on("3035", TAN, 0, BRICK, 0);
        // A chair pulled up: a foot, a stem and LEGO's own seat.
        on("3022", "black", 0, 0, CHAIR_Z);
        on("3022", "black", 0, PLATE, CHAIR_Z);
        on("4079", i ? "blue" : "red", 0, PLATE * 2, CHAIR_Z, Math.PI);
        if (i === 0) {
          // The €400 PC: three screens, its case of grille bricks, keyboard and mouse.
          on("3039p23", "white", 0, TOP, -1);
          on("3039pca", "white", 2, TOP, -1);
          for (let n = 0; n < 3; n++) {
            on("2877", "black", TOWER.x, TOP + n * BRICK, TOWER.z + 0.5);
            on("3004", "black", TOWER.x, TOP + n * BRICK, TOWER.z - 0.5);
          }
          on("3069bpcc", "white", 1, TOP, 0.5);
          on("98138", "grey", 2.5, TOP, 0.5);
          on("3899", "red", 3.5, TOP, 1.5);
          on("14045", "black", -3, TOP, 1.5);
        } else {
          // A second station for a friend.
          on("3039p34", "white", -1, TOP, -1);
          on("3039p23", "white", 1, TOP, -1);
          for (let n = 0; n < 2; n++) on("2877", "dark", 3, TOP + n * BRICK, -1.5);
          on("98138", LIGHT, 2.5, TOP + BRICK * 2, -1.5);
          on("3069bpcc", "white", -1, TOP, 0.5);
          on("98138", "grey", 0.5, TOP, 0.5);
          on("53118", "black", 2, TOP, 1.5);
          for (const x of [-3.5]) on("3005", "black", x, TOP, -1.5), on("98138", "black", x, TOP + BRICK, -1.5);
        }
      }
      // The lid, with its lights.
      put(shapes, lid, "3022", "black");
      for (const x of [-0.5, 0.5]) {
        for (const z of [-0.5, 0.5]) {
          const light = put(shapes, lid, "98138", LIGHT, x, PLATE, z);
          for (const mesh of light.children) (mesh as THREE.Mesh).material = lights;
        }
      }
      lid.position.x += DESKS[0];
      lidHome.x += DESKS[0];
      lidAside.x += DESKS[0];
      flatten(desk, true);
      desk.add(lid);
      scene.userData.stale = true; // new things cast shadows
    })
    .catch(() => {});

  let built = false;
  let booted = false;
  let time = -1; // since the build began
  let clock = 0;
  const count = () => parts.filter((part) => part.found).length;
  const beside = (who: THREE.Vector3, at: THREE.Vector3, reach: number) => Math.hypot(who.x - at.x, who.z - at.z) < reach;

  return {
    place(at: THREE.Vector3, hides: THREE.Vector3[]) {
      desk.position.copy(at);
      parts.forEach((part, i) => part.lying.position.copy(hides[i]));
    },
    /** The height of the desk at a point, or 0, so nobody walks through it. */
    top(x: number, z: number) {
      const [dx, dz] = [x - desk.position.x, z - desk.position.z];
      const height = Math.max(
        ...DESKS.map((at) =>
          Math.abs(dx - at) < 4.4 && Math.abs(dz) < 2.4 ? TOP : Math.abs(dx - at) < 1.4 && Math.abs(dz - CHAIR_Z) < 1.4 ? BRICK + PLATE : 0,
        ),
      );
      return height ? desk.position.y + height : 0;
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
      // The parts come back out above the case, to drop into it.
      parts.forEach((p, i) => {
        desk.add(p.model);
        p.model.position.set(DESKS[0] + TOWER.x - 2 + i * 2, LID + 4, TOWER.z);
      });
      parts.forEach((_, i) => play("snap", 0.8, 0.8 + i * 0.6));
      // What the banner shows: the setup as it will be.
      const model = desk.clone(true);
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
      // The lights run through the colours.
      if (booted && motionAllowed()) lights.color.setHSL((clock * 0.12) % 1, 0.9, 0.6);
      if (time < 0) return;
      time += motionAllowed() ? dt : 10;
      const mouth = new THREE.Vector3(DESKS[0] + TOWER.x, LID, TOWER.z);
      parts.forEach((part, i) => {
        if (part.seated || time < 0.4 + i * 0.6) return;
        part.model.position.lerp(mouth, Math.min(1, dt * 6));
        if (part.model.position.distanceTo(mouth) < 0.2 || time > 4) {
          // Gone into the case.
          part.seated = true;
          part.model.removeFromParent();
          play("snap", 1);
        }
      });
      if (time > 2.4) lid.position.lerp(lidHome, Math.min(1, dt * 8));
      if (time > 3.4) {
        lid.position.copy(lidHome);
        for (const part of parts) part.model.removeFromParent(), (part.seated = true);
        lights.color.set("#35e0ff");
        booted = true;
        play("snap", 0.9, 0, 0.8);
        time = -1;
      }
    },
  };
}
