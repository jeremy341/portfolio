// Building: pick a brick and a colour, point, and click it onto the studs or onto other bricks.
// What is built is as solid as the rest of the town, and can be picked up again.
import * as THREE from "three";
import { play } from "../brick-sound";
import { brickMesh, H, type Loose } from "./town";

/** Real bricks, as width and depth: 3005, 3004, 3003 and 3001. */
export const SHAPES: [number, number][] = [[1, 1], [2, 1], [2, 2], [4, 2]];
const MOST = 250; // bricks at once
const TALLEST = 24;

type Site = {
  loose: Loose[];
  /** The height a brick would rest at. */
  restingY(x: number, z: number, w: number, d: number): number;
  /** Whether it would pass through the town. */
  taken(x: number, y: number, z: number, w: number, d: number): boolean;
  topmost(b: Loose): boolean;
  who(): THREE.Vector3;
  /** Whether someone else stands there. */
  someone(x: number, z: number): boolean;
};

export function builder(scene: THREE.Scene, camera: THREE.Camera, site: Site) {
  let shape = 2;
  let colour = "red";
  let turned = false;
  let ghost: THREE.Group | undefined;
  let spot: { x: number; y: number; z: number } | undefined;
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
  const aimed = new THREE.Vector2();
  const size = () => (turned ? [SHAPES[shape][1], SHAPES[shape][0]] : SHAPES[shape]);

  const clear = () => {
    if (ghost) scene.remove(ghost);
    ghost = undefined;
  };
  const remake = () => {
    clear();
    const [w, d] = size();
    ghost = brickMesh(scene, w, d, colour);
    ghost.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const faded = (m: THREE.Material) => Object.assign(m.clone(), { transparent: true, opacity: 0.55, depthWrite: false });
      part.material = Array.isArray(part.material) ? part.material.map(faded) : faded(part.material);
      part.castShadow = false;
    });
    ghost.visible = false;
  };
  const under = () => {
    const hit = ray.intersectObjects(site.loose.map((b) => b.group), true)[0];
    return hit && { hit, brick: site.loose.find((b) => b.group.getObjectById(hit.object.id))! };
  };
  const api = {
    on: false,
    start() {
      api.on = true;
      remake();
    },
    stop() {
      api.on = false;
      spot = undefined;
      clear();
    },
    pick(next: { shape?: number; colour?: string }) {
      shape = next.shape ?? shape;
      colour = next.colour ?? colour;
      if (api.on) remake();
    },
    rotate() {
      turned = !turned;
      if (api.on) remake(), api.aim(aimed.x, aimed.y);
      play("click", 0.3);
    },
    /** Points at a place on the screen, in -1 to 1 both ways. */
    aim(sx: number, sy: number) {
      if (!ghost) return;
      aimed.set(sx, sy);
      ray.setFromCamera(aimed, camera);
      const target = under();
      const point = target ? target.hit.point.clone().addScaledVector(target.hit.face!.normal, 0.05) : ray.ray.intersectPlane(floor, new THREE.Vector3());
      spot = undefined;
      ghost.visible = false;
      const me = site.who();
      if (!point || Math.hypot(point.x - me.x, point.z - me.z) > 45) return;
      const [w, d] = size();
      const [x, z] = [Math.round(point.x - w / 2), Math.round(point.z - d / 2)];
      const y = site.restingY(x, z, w, d);
      const onMe = Math.abs(x + w / 2 - me.x) < w / 2 + 0.9 && Math.abs(z + d / 2 - me.z) < d / 2 + 0.9 && y < me.y + 5;
      let onThem = false;
      for (let i = 0; i <= w && !onThem; i++) for (let j = 0; j <= d && !onThem; j++) onThem = y < 6 && site.someone(x + i, z + j);
      if (onMe || onThem || y > TALLEST || site.taken(x, y, z, w, d)) return;
      spot = { x, y, z };
      ghost.visible = true;
      ghost.position.set(x + w / 2, y, z + d / 2);
    },
    place() {
      if (!spot || site.loose.length >= MOST) return false;
      const [w, d] = size();
      const group = brickMesh(scene, w, d, colour);
      group.position.set(spot.x + w / 2, spot.y, spot.z + d / 2);
      site.loose.push({ group, ...spot, w, d });
      play("snap", 1, 0, spot.y ? 1.15 : 1);
      api.aim(aimed.x, aimed.y);
      return true;
    },
    /** Takes away the brick pointed at, if nothing sits on it. */
    remove() {
      ray.setFromCamera(aimed, camera);
      const target = under();
      if (!target || !site.topmost(target.brick)) return false;
      scene.remove(target.brick.group);
      site.loose.splice(site.loose.indexOf(target.brick), 1);
      play("pick", 0.9);
      api.aim(aimed.x, aimed.y);
      return true;
    },
  };
  return api;
}
