// Anything built can be smashed: it bursts into its own bricks, lies about for a while, and
// then puts itself back together from the bottom up.
import * as THREE from "three";
import { play } from "../brick-sound";
import { motionAllowed } from "../motion";
import { SIZE } from "./town";

/** Something that can be smashed: the ground it covers, and how to take it out of the town. */
export type Thing = {
  x0: number; x1: number; z0: number; z1: number;
  hide(): void;
  show(): void;
  /** Its bricks as separate meshes, each where it belongs. */
  pieces(): THREE.Object3D[];
};

const REST = 12; // seconds in pieces before it rebuilds by itself
const RISE = 2.4; // seconds to go back together
const HOP = 0.8; // one brick's way back
/** How long a rebuild takes. */
export const REBUILD = RISE + HOP;

type Piece = { mesh: THREE.Object3D; home: THREE.Vector3; turn: THREE.Euler; speed: THREE.Vector3; spin: THREE.Vector3; lay: THREE.Vector3; lie: THREE.Euler };
type Heap = { id: string; thing: Thing; pieces: Piece[]; time: number; rising: number; back: number; called: boolean };

export function smashing(scene: THREE.Scene, things: Map<string, Thing>, floor: (x: number, z: number) => number) {
  const gone = new Set<string>();
  const heaps: Heap[] = [];
  let held = 0;
  const away = (t: Thing, x: number, z: number) => Math.hypot(Math.max(t.x0 - x, 0, x - t.x1), Math.max(t.z0 - z, 0, z - t.z1));

  return {
    /** What is smashed just now, so nothing bumps into it. */
    gone,
    /** The nearest whole thing within reach, preferring what is faced. */
    target(x: number, z: number, heading: number, reach = 4.5) {
      let best: string | undefined;
      let score = Infinity;
      for (const [id, t] of things) {
        const far = away(t, x, z);
        if (gone.has(id) || far > reach) continue;
        const [cx, cz] = [THREE.MathUtils.clamp(x, t.x0, t.x1) - x, THREE.MathUtils.clamp(z, t.z0, t.z1) - z];
        const facing = far < 0.1 || cx * Math.sin(heading) + cz * Math.cos(heading) > 0;
        const mark = far + (facing ? 0 : 3);
        if (mark < score) (score = mark), (best = id);
      }
      return best;
    },
    smash(id: string) {
      const thing = things.get(id);
      if (!thing || gone.has(id)) return false;
      gone.add(id);
      thing.hide();
      const middle = new THREE.Vector3((thing.x0 + thing.x1) / 2, 0, (thing.z0 + thing.z1) / 2);
      const pieces = thing.pieces().map((mesh): Piece => {
        scene.add(mesh);
        const out = mesh.position.clone().sub(middle).setY(0).normalize().multiplyScalar(2 + Math.random() * 9);
        const speed = out.add(new THREE.Vector3((Math.random() - 0.5) * 6, 5 + Math.random() * 13, (Math.random() - 0.5) * 6));
        return {
          mesh, speed, home: mesh.position.clone(), turn: mesh.rotation.clone(),
          spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(12),
          lay: new THREE.Vector3(), lie: new THREE.Euler(),
        };
      });
      heaps.push({ id, thing, pieces, time: 0, rising: -1, back: 0, called: false });
      play("break");
      return true;
    },
    /** Puts the nearest heap back together now, and says what it was. */
    rebuild(x: number, z: number, reach = 14) {
      const heap = heaps.filter((h) => h.rising < 0 && !h.called && h.time > 0.6 && away(h.thing, x, z) < reach).sort((a, b) => away(a.thing, x, z) - away(b.thing, x, z))[0];
      if (!heap) return null;
      heap.called = true;
      return heap.thing;
    },
    update(dt: number, who: THREE.Vector3) {
      held += dt;
      if (held < 1 / 15) return; // held poses, as in a brick film
      const step = motionAllowed() ? held : 99;
      held = 0;
      for (const heap of [...heaps]) {
        heap.time += step;
        if (heap.rising < 0) {
          // It waits until nobody stands where it has to go.
          if (heap.called || (heap.time >= REST && away(heap.thing, who.x, who.z) > 1.2)) {
            heap.rising = 0;
            heap.pieces.sort((a, b) => a.home.y - b.home.y);
            for (const p of heap.pieces) p.lay.copy(p.mesh.position), p.lie.copy(p.mesh.rotation);
          } else if (heap.time < 3) {
            for (const p of heap.pieces) {
              const at = p.mesh.position;
              p.speed.y -= 34 * Math.min(step, 0.1);
              at.addScaledVector(p.speed, Math.min(step, 0.1));
              at.x = THREE.MathUtils.clamp(at.x, 1 - SIZE.x, SIZE.x - 1);
              at.z = THREE.MathUtils.clamp(at.z, 1 - SIZE.z, SIZE.z - 1);
              const ground = floor(at.x, at.z) + 0.5;
              if (at.y < ground) {
                at.y = ground;
                p.speed.multiplyScalar(0.4).setY(Math.abs(p.speed.y) * 0.25);
                p.spin.multiplyScalar(0.5);
                if (p.speed.lengthSq() < 4) p.speed.set(0, 0, 0), p.spin.set(0, 0, 0);
              }
              p.mesh.rotation.x += p.spin.x * Math.min(step, 0.1);
              p.mesh.rotation.y += p.spin.y * Math.min(step, 0.1);
              p.mesh.rotation.z += p.spin.z * Math.min(step, 0.1);
            }
          }
          continue;
        }
        heap.rising += step;
        const cx = (heap.thing.x0 + heap.thing.x1) / 2;
        const cz = (heap.thing.z0 + heap.thing.z1) / 2;
        let done = 0;
        heap.pieces.forEach((p, i) => {
          const k = THREE.MathUtils.clamp((heap.rising - (i / heap.pieces.length) * RISE) / HOP, 0, 1);
          p.mesh.position.lerpVectors(p.lay, p.home, k);
          // On the way they whirl round the middle, up and over.
          const lift = Math.sin(Math.PI * k);
          const [dx, dz] = [p.mesh.position.x - cx, p.mesh.position.z - cz];
          const turned = lift * 2.6;
          p.mesh.position.x = cx + (dx * Math.cos(turned) + dz * Math.sin(turned)) * (1 + lift * 0.5);
          p.mesh.position.z = cz + (dz * Math.cos(turned) - dx * Math.sin(turned)) * (1 + lift * 0.5);
          p.mesh.position.y += lift * (4 + (i % 4) * 1.4);
          p.mesh.rotation.set(p.lie.x + (p.turn.x - p.lie.x) * k, p.lie.y + (p.turn.y - p.lie.y) * k + lift * 3, p.lie.z + (p.turn.z - p.lie.z) * k);
          if (k === 1) done++;
        });
        if (done > heap.back) play("snap", 0.5, 0, 0.9 + (done / heap.pieces.length) * 0.5), (heap.back = done);
        if (done === heap.pieces.length) {
          for (const p of heap.pieces) scene.remove(p.mesh);
          heap.thing.show();
          gone.delete(heap.id);
          heaps.splice(heaps.indexOf(heap), 1);
        }
      }
    },
  };
}
