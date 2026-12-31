// Anything built can be smashed: it bursts into its own bricks, lies about for a while, and
// then puts itself back together from the bottom up.
import * as THREE from "three";
import { play } from "../brick-sound";
import { motionAllowed } from "../motion";
import { settle, type Lying } from "./rest";
import { label, light } from "./vision";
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
const RATTLE = 0.5; // seconds the pile jumps about first
const RISE = 2.2; // seconds in which the bricks set off, faster and faster
const HOP = 0.35; // one brick's way back
/** Before building: the bricks light up and show their numbers. */
export const VISION = 1.5;
const NUMBERS = 14; // more would only be a cloud
/** How long a rebuild takes. */
export const REBUILD = RATTLE + RISE + HOP;

type Piece = { mesh: THREE.Object3D; home: THREE.Vector3; turn: THREE.Euler; speed: THREE.Vector3; spin: THREE.Vector3; lay: THREE.Vector3; lie: THREE.Euler; size: THREE.Vector3; middle: THREE.Vector3; plain?: () => void; tag?: THREE.Sprite; rest?: { at: THREE.Vector3; turn: THREE.Euler; box: Lying } };

const QUARTER = Math.PI / 2;
const turned = new THREE.Matrix4();
/** Half the height a brick takes up at the angle it is at, so that no corner goes under. */
function reachDown(p: Piece) {
  const m = turned.makeRotationFromEuler(p.mesh.rotation).elements;
  return (Math.abs(m[1]) * p.size.x + Math.abs(m[5]) * p.size.y + Math.abs(m[9]) * p.size.z) / 2;
}
type Heap = { id: string; thing: Thing; pieces: Piece[]; time: number; rising: number; back: number; called: boolean; seeing: number; heard: boolean };

export function smashing(scene: THREE.Scene, things: Map<string, Thing>, floor: (x: number, z: number) => number, blocked: (x: number, z: number) => boolean = () => false) {
  const gone = new Set<string>();
  const heaps: Heap[] = [];
  let held = 0;
  let near = { x: Infinity, z: Infinity }; // where the figure stands
  const taken = (x: number, z: number) => blocked(x, z) || Math.hypot(x - near.x, z - near.z) < 1.4;
  /** A piece's size standing straight, and where its middle is from its own origin. */
  const measure = (mesh: THREE.Object3D) => {
    const was = mesh.rotation.clone();
    mesh.rotation.set(0, 0, 0);
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    mesh.rotation.copy(was);
    return { size: box.getSize(new THREE.Vector3()), middle: box.getCenter(new THREE.Vector3()).sub(mesh.position) };
  };
  /** Picks how and where this piece will lie: flat or on its side, at the angle it fell. */
  const choose = (p: Piece) => {
    const turn = p.mesh.rotation;
    turn.reorder("YXZ"); // the heading last, after any tipping over
    const whole = (angle: number) => Math.round(angle / (Math.PI * 2)) * Math.PI * 2; // the same, without spinning back
    const { x: w, y: h, z: d } = p.size;
    // Over onto a side, where that is a way it would stand: not a thin plate on its edge.
    const over = [d <= h * 1.7 ? "x" : "", w <= h * 1.7 ? "z" : ""].filter(Boolean);
    const luck = Math.random();
    const tip = over.length && luck < 0.35 ? over[Math.floor(Math.random() * over.length)] : "";
    const way = Math.random() < 0.5 ? QUARTER : -QUARTER;
    // Now and then it lands on its head.
    const upright = (angle: number) => (luck > 0.8 ? Math.PI : whole(angle));
    const lie = new THREE.Euler(tip === "x" ? way : tip ? whole(turn.x) : upright(turn.x), turn.y, tip === "z" ? way : whole(turn.z), "YXZ");
    const [wide, high, deep] = tip === "x" ? [w, d, h] : tip === "z" ? [h, w, d] : [w, h, d];
    const middle = p.middle.clone().applyEuler(lie);
    const lying = heaps.flatMap((heap) => heap.pieces.flatMap((other) => (other.rest ? [other.rest.box] : [])));
    const at = p.mesh.position;
    const spot = settle(at.x + middle.x, at.z + middle.z, wide, high, deep, lie.y, floor, lying, 10, taken);
    p.rest = { at: new THREE.Vector3(spot.x, spot.y, spot.z).sub(middle), turn: lie, box: spot.box };
  };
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
        if (gone.has(id) || far > reach || heaps.some((h) => h.id === id)) continue;
        const [cx, cz] = [THREE.MathUtils.clamp(x, t.x0, t.x1) - x, THREE.MathUtils.clamp(z, t.z0, t.z1) - z];
        const facing = far < 0.1 || cx * Math.sin(heading) + cz * Math.cos(heading) > 0;
        const mark = far + (facing ? 0 : 3);
        if (mark < score) (score = mark), (best = id);
      }
      return best;
    },
    smash(id: string) {
      const thing = things.get(id);
      if (!thing || gone.has(id) || heaps.some((h) => h.id === id)) return false;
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
          lay: new THREE.Vector3(), lie: new THREE.Euler(), ...measure(mesh),
        };
      });
      heaps.push({ id, thing, pieces, time: 0, rising: -1, back: 0, called: false, seeing: 0, heard: false });
      return true;
    },
    /** Puts the nearest heap back together now, and says what it was. */
    rebuild(x: number, z: number, reach = 14) {
      const heap = heaps.filter((h) => h.rising < 0 && !h.called && h.time > 0.6 && away(h.thing, x, z) < reach).sort((a, b) => away(a.thing, x, z) - away(b.thing, x, z))[0];
      if (!heap) return null;
      heap.called = true;
      const colours = heap.pieces.map((p) => ((p.mesh as THREE.Mesh).material as THREE.MeshStandardMaterial).color).filter(Boolean);
      return { thing: heap.thing, colours };
    },
    update(dt: number, who: THREE.Vector3) {
      near = who;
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
            if (heap.called && motionAllowed()) heap.seeing = VISION;
            heap.pieces.sort((a, b) => a.home.y - b.home.y);
            for (const p of heap.pieces) {
              // Called back early: it sets off from where it was going to lie.
              if (!p.rest) choose(p);
              p.mesh.position.copy(p.rest!.at);
              p.mesh.rotation.copy(p.rest!.turn);
              p.lay.copy(p.mesh.position);
              p.lie.copy(p.mesh.rotation);
            }
            for (const p of heap.pieces) p.rest = undefined;
            gone.delete(heap.id); // solid again from now on, so nothing walks into it
          } else {
            // The crash is heard when the first brick hits the ground.
            const crash = () => {
              if (!heap.heard) (heap.heard = true), play("break");
            };
            if (heap.time > 0.9) crash();
            const t = Math.min(step, 0.1);
            for (const p of heap.pieces) {
              const at = p.mesh.position;
              const turn = p.mesh.rotation;
              if (p.rest) {
                // Tipping over onto its place, a held pose or two at a time.
                const k = motionAllowed() ? 0.5 : 1;
                at.lerp(p.rest.at, at.distanceToSquared(p.rest.at) < 0.04 ? 1 : k);
                turn.set(turn.x + (p.rest.turn.x - turn.x) * k, turn.y + (p.rest.turn.y - turn.y) * k, turn.z + (p.rest.turn.z - turn.z) * k);
                if (at.equals(p.rest.at)) turn.copy(p.rest.turn);
                else at.y = Math.max(at.y, floor(at.x, at.z) + reachDown(p));
                continue;
              }
              p.speed.y -= 34 * t;
              at.addScaledVector(p.speed, t);
              at.x = THREE.MathUtils.clamp(at.x, 1 - SIZE.x, SIZE.x - 1);
              at.z = THREE.MathUtils.clamp(at.z, 1 - SIZE.z, SIZE.z - 1);
              turn.x += p.spin.x * t;
              turn.y += p.spin.y * t;
              turn.z += p.spin.z * t;
              const ground = floor(at.x, at.z) + reachDown(p);
              if (at.y < ground) {
                crash();
                at.y = ground;
                p.speed.multiplyScalar(0.4).setY(Math.abs(p.speed.y) * 0.25);
                p.spin.multiplyScalar(0.5);
                if (p.speed.lengthSq() < 4) choose(p);
              }
              if (!p.rest && heap.time > 1.3) choose(p); // all down before anyone starts to rebuild
            }
          }
          continue;
        }
        if (heap.seeing > 0) {
          heap.seeing = Math.max(0, heap.seeing - step);
          const gone = 1 - heap.seeing / VISION;
          let numbers = 0;
          heap.pieces.forEach((p, i) => {
            // One after another they light up, and rise a little.
            const k = THREE.MathUtils.clamp((gone - (i / heap.pieces.length) * 0.5) / 0.35, 0, 1);
            const number = p.mesh.userData.part as string | undefined;
            const shown = number && numbers < NUMBERS && ++numbers;
            if (!k) return;
            if (!p.plain) {
              p.plain = light(p.mesh, i % 5 === 2);
              if (shown) scene.add((p.tag = label(number)));
              if (shown && numbers % 2) play("click", 0.25, 0, 1.3 + numbers * 0.05);
            }
            p.mesh.position.y = p.lay.y + (1 - (1 - k) * (1 - k)) * 1.6;
            p.tag?.position.set(p.mesh.position.x, p.mesh.position.y + 1.4, p.mesh.position.z);
          });
          if (!heap.seeing) for (const p of heap.pieces) p.lay.copy(p.mesh.position);
          continue;
        }
        heap.rising += step;
        const frame = Math.floor(heap.rising * 15);
        let done = 0;
        heap.pieces.forEach((p, i) => {
          // Each sets off after the one below it, the gaps getting shorter.
          const k = THREE.MathUtils.clamp((heap.rising - RATTLE - Math.sqrt(i / heap.pieces.length) * RISE) / HOP, 0, 1);
          p.mesh.position.lerpVectors(p.lay, p.home, k);
          p.mesh.position.y += Math.sin(Math.PI * k) * 4.5 + (k === 0 && (frame + i) % 3 === 0 ? 0.45 : 0);
          if (k === 1) p.mesh.rotation.copy(p.turn);
          else p.mesh.rotation.set(p.lie.x + (p.turn.x - p.lie.x) * k, p.lie.y + (p.turn.y - p.lie.y) * k, p.lie.z + (p.turn.z - p.lie.z) * k, p.lie.order);
          if (k > 0 && p.tag) scene.remove(p.tag), (p.tag = undefined);
          if (k === 1) p.plain?.(), (p.plain = undefined), done++;
        });
        if (done > heap.back) play("snap", 0.5, 0, 0.9 + (done / heap.pieces.length) * 0.5), (heap.back = done);
        if (done === heap.pieces.length) {
          for (const p of heap.pieces) scene.remove(p.mesh);
          heap.thing.show();
          heaps.splice(heaps.indexOf(heap), 1);
        }
      }
    },
  };
}
