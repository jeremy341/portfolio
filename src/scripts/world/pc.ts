// The €400 PC: a case on a desk with nothing in it, and its parts lying hidden about town.
// Bring all three back and it builds itself and boots. Everything is bricks and plates.
import * as THREE from "three";
import { play } from "../brick-sound";
import { motionAllowed } from "../motion";
import { PLATE } from "./layout";
import { brickMesh, H } from "./town";

export type PartId = "gpu" | "ram" | "fan";
export const PARTS: PartId[] = ["gpu", "ram", "fan"];
type Piece = [x: number, y: number, z: number, w: number, d: number, colour: string, h?: number];

const MODELS: Record<PartId, Piece[]> = {
  // A graphics card: a green board with a two-fan cooler on it.
  gpu: [[0, 0, 0, 6, 2, "green", PLATE], [-1, PLATE, 0, 4, 2, "black"], [-2, PLATE + H, 0, 2, 2, "grey", PLATE], [0, PLATE + H, 0, 2, 2, "grey", PLATE], [2.5, PLATE, 0, 1, 2, "grey"]],
  // Two sticks of memory.
  ram: [[0, 0, -1, 6, 1, "tan", PLATE], [0, PLATE, -1, 6, 1, "green"], [0, 0, 1, 6, 1, "tan", PLATE], [0, PLATE, 1, 6, 1, "green"]],
  // A case fan.
  fan: [[0, 0, 0, 4, 4, "black", PLATE], [0, PLATE, 0, 4, 1, "white", PLATE], [0, PLATE, -1.5, 1, 2, "white", PLATE], [0, PLATE, 1.5, 1, 2, "white", PLATE], [0, PLATE * 2, 0, 2, 2, "blue", PLATE]],
};

const build = (pieces: Piece[]) => {
  const group = new THREE.Group();
  for (const [x, y, z, w, d, colour, h] of pieces) brickMesh(group, w, d, colour, h).position.set(x, y, z);
  return group;
};

/** What the screen shows, off or booted. */
function screen(on: boolean) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 480, height: 280 });
  const g = canvas.getContext("2d")!;
  g.fillStyle = on ? "#0b3d91" : "#10151a";
  g.fillRect(0, 0, 480, 280);
  if (on) {
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.font = "800 84px system-ui, sans-serif";
    g.fillText("JERRY", 240, 140);
    g.font = "600 34px ui-monospace, monospace";
    g.fillText("€400 · used parts", 240, 210);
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
  for (const [x, z] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) for (const y of [0, H]) brickMesh(desk, 2, 2, "brown").position.set(x, y, z);
  brickMesh(desk, 8, 6, "tan", PLATE).position.y = H * 2;
  const top = H * 2 + PLATE;
  // The case, open at the top until the parts are in.
  for (const n of [0, 1]) brickMesh(desk, 2, 4, "black").position.set(2.5, top + n * H, 0);
  const lid = brickMesh(desk, 2, 4, "black", PLATE);
  // The monitor on its foot, and a keyboard in front.
  brickMesh(desk, 2, 2, "grey", PLATE).position.set(-1.5, top, -1);
  brickMesh(desk, 1, 1, "grey").position.set(-1.5, top + PLATE, -1);
  const stand = top + PLATE + H;
  brickMesh(desk, 6, 1, "black").position.set(-1.5, stand, -1);
  brickMesh(desk, 6, 1, "black").position.set(-1.5, stand + H, -1);
  brickMesh(desk, 6, 1, "black").position.set(-1.5, stand + H * 2, -1);
  const off = screen(false);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.2), new THREE.MeshBasicMaterial({ map: off }));
  face.position.set(-1.5, stand + H * 1.5, -0.48);
  desk.add(face);
  brickMesh(desk, 4, 2, "grey", PLATE).position.set(-1.5, top, 1.5);
  const lidHome = new THREE.Vector3(2.5, top + H * 2, 0);
  const lidAside = new THREE.Vector3(0.5, top, 1.5);
  lid.position.copy(lidAside);

  const glint = () => new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const parts = PARTS.map((id) => {
    const model = build(MODELS[id]);
    scene.add(model);
    const spark = glint();
    spark.position.y = 3.2;
    model.add(spark);
    return { id, model, spark, found: false };
  });
  let built = false;
  let time = -1; // since the build began
  let clock = 0;
  const count = () => parts.filter((part) => part.found).length;
  const beside = (who: THREE.Vector3, at: THREE.Vector3, reach: number) => Math.hypot(who.x - at.x, who.z - at.z) < reach;

  return {
    place(at: THREE.Vector3, hides: THREE.Vector3[]) {
      desk.position.copy(at);
      parts.forEach((part, i) => part.model.position.copy(hides[i]));
    },
    /** The height of the desk at a point, or 0, so nobody walks through it. */
    top(x: number, z: number) {
      return Math.abs(x - desk.position.x) < 4.4 && Math.abs(z - desk.position.z) < 3.4 ? desk.position.y + top : 0;
    },
    /** What there is to say on walking up to something, once for each. */
    near(who: THREE.Vector3): "part" | "desk" | null {
      if (parts.some((part) => !part.found && beside(who, part.model.position, 5.5))) return "part";
      return !built && beside(who, desk.position, 7.5) ? "desk" : null;
    },
    /** What happens on pressing E here, or null if there is nothing of the PC's in reach. */
    act(who: THREE.Vector3): Found | null {
      const part = parts.find((p) => !p.found && beside(who, p.model.position, 5));
      if (part) {
        part.found = true;
        part.spark.removeFromParent();
        const model = part.model.clone(true);
        part.model.removeFromParent();
        play("pick", 0.9);
        return { kind: "part", id: part.id, model, count: count() };
      }
      if (!beside(who, desk.position, 7)) return null;
      if (built) return { kind: "booted" };
      if (count() < parts.length) return { kind: "missing", count: count() };
      built = true;
      time = 0;
      // The parts come back out, to fly into the case.
      parts.forEach((p, i) => {
        scene.add(p.model);
        p.model.position.set(desk.position.x - 4 + i * 4, desk.position.y + 9, desk.position.z + 3);
      });
      parts.forEach((_, i) => play("snap", 0.8, 0.5 + i * 0.45));
      const model = desk.clone(true);
      const whole = model.children.find((child) => child.position.equals(lidAside));
      whole?.position.copy(lidHome);
      (model.children.find((child) => (child as THREE.Mesh).geometry?.type === "PlaneGeometry") as THREE.Mesh).material = new THREE.MeshBasicMaterial({ map: screen(true) });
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
      if (time < 0) return;
      time += motionAllowed() ? dt : 10;
      const slot = new THREE.Vector3(desk.position.x + 2.5, desk.position.y + top + H, desk.position.z);
      parts.forEach((part, i) => {
        if (time < 0.5 + i * 0.45) return;
        part.model.position.lerp(slot, Math.min(1, dt * 7));
        part.model.scale.multiplyScalar(Math.max(0, 1 - dt * 2.5));
        if (part.model.scale.x < 0.25 || time > 3) part.model.removeFromParent();
      });
      if (time > 2) lid.position.lerp(lidHome, Math.min(1, dt * 9));
      if (time > 2.6) {
        lid.position.copy(lidHome);
        for (const part of parts) part.model.removeFromParent();
        (face.material as THREE.MeshBasicMaterial).map = screen(true);
        play("snap", 0.9, 0, 0.8);
        time = -1;
      }
    },
  };
}
