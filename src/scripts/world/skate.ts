// The skateboard: LEGO's minifigure deck (part 42511) with its two wheel axles (2496), and how a
// figure stands on it. The deck's two studs sit along its length, so the rider stands sideways.
import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { plastic } from "./town";

/** Deck top above the ground: the wheels' underside is 24.3 LDraw units below it. */
export const DECK = 24.3 / 20;
const KICK = 0.5; // seconds a kickflip takes

export function skateboard() {
  const group = new THREE.Group();
  const deck = new THREE.Group();
  deck.position.y = DECK;
  group.add(deck);
  group.visible = false;
  const axles: THREE.Mesh[] = [];
  void fetch("/lego/skate.json")
    .then((response) => response.json() as Promise<Record<string, string>>)
    .then((shapes) => {
      const part = (id: string, colour: string) => {
        // Base64 of 16-bit coordinates in fiftieths of a unit, like every other shape.
        const ints = new Int16Array(Uint8Array.from(atob(shapes[id]), (c) => c.charCodeAt(0)).buffer);
        const raw = new THREE.BufferGeometry();
        raw.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(ints, (v) => v / 50 / 20), 3));
        const mesh = new THREE.Mesh(toCreasedNormals(raw, 0.6).rotateX(Math.PI), plastic(colour));
        mesh.castShadow = true;
        return mesh;
      };
      const top = part("42511", "red");
      top.rotation.y = Math.PI / 2; // lengthways, the way it rolls
      deck.add(top);
      for (const end of [-1, 1]) {
        const axle = part("2496", "black");
        axle.position.set(0, -14.3 / 20, (end * 29.6) / 20);
        deck.add(axle);
        axles.push(axle);
      }
    })
    .catch(() => {});

  let flick = 0; // time left of a kickflip
  return {
    group,
    kickflip() {
      if (!flick) flick = KICK;
    },
    get flicking() {
      return flick > 0;
    },
    /** `air` is how the jump is going: rising, falling or 0 on the ground. */
    update(dt: number, rolled: number, air: number) {
      for (const axle of axles) axle.rotation.x += rolled / 0.5;
      flick = Math.max(0, flick - dt);
      // Turned in held steps, as everything in a brick film is.
      deck.rotation.z = flick ? (Math.floor((1 - flick / KICK) * 8) / 8) * Math.PI * 2 : 0;
      // An ollie: nose up on the way up, level at the top, nose down a little coming in.
      deck.rotation.x = flick || !air ? 0 : air > 4 ? -0.3 : air < -5 ? 0.12 : 0;
      deck.position.y = DECK - (flick ? 0.9 * Math.sin((1 - flick / KICK) * Math.PI) : 0);
    },
    /** Where the rider's body and limbs go. Negative turns a limb forwards. */
    stance(time: number, pushing: boolean, turn: number, air: boolean) {
      if (air) return { yaw: Math.PI / 2, x: 0, z: 0, legs: [0, 0], arms: [-2.2, 1.4] };
      if (pushing) {
        // Facing ahead, one foot on the front stud and the other swinging back to push.
        const kick = Math.sin(((time % 0.6) / 0.6) * Math.PI);
        return { yaw: 0, x: -0.5, z: 0.5, legs: [kick * 0.9, 0], arms: [-0.3 - kick * 0.6, 0.2 + kick * 0.5] };
      }
      // Sideways, both leg holes on the deck's studs, arms out and working through the turns.
      return { yaw: Math.PI / 2, x: 0, z: 0, legs: [0, 0], arms: [-0.9 - turn * 0.25, 0.7 - turn * 0.25] };
    },
  };
}
