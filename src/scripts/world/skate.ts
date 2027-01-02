// The skateboard: LEGO's minifigure deck (part 42511) with its two wheel axles (2496), and how a
// figure stands on it. The deck's two studs sit along its length, so the rider stands sideways.
import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { plastic } from "./town";
import { KICK, PUSH_EVERY, type Ride } from "./skate-drive";

/** Deck top above the ground: the wheels' underside is 24.3 LDraw units below it. */
export const DECK = 24.3 / 20;
const AXLE = 29.6 / 20; // from the middle of the deck to each axle
const WHEEL = 0.5; // radius
const TRICK = 0.5; // seconds a flip or a spin takes
export type Trick = "flip" | "spin";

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
        const axle = part("2496", "white");
        axle.position.set(0, -14.3 / 20, end * AXLE);
        // A dot off the middle of each wheel: a plain round wheel doesn't seem to turn.
        for (const side of [-1, 1]) {
          const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 12).rotateZ(Math.PI / 2), plastic("black"));
          dot.position.set(side * 1.21, 0.26, 0);
          axle.add(dot);
        }
        deck.add(axle);
        axles.push(axle);
      }
    })
    .catch(() => {});

  let trick: Trick | null = null;
  let left = 0;
  return {
    group,
    /** Starts a trick, unless one is still going. Answers whether it did. */
    trick(kind: Trick) {
      if (left) return false;
      (trick = kind), (left = TRICK);
      return true;
    },
    update(dt: number, rolled: number) {
      for (const axle of axles) axle.rotation.x += rolled / WHEEL;
      left = Math.max(0, left - dt);
      // Turned in held steps, as everything in a brick film is. The deck drops away underneath.
      const done = left ? Math.floor((1 - left / TRICK) * 8) / 8 : 0;
      deck.rotation.z = trick === "flip" ? done * Math.PI * 2 : 0;
      deck.rotation.y = trick === "spin" ? done * Math.PI * 2 : 0;
      deck.position.y = DECK - (left ? (trick === "flip" ? 0.9 : 0.4) * Math.sin((1 - left / TRICK) * Math.PI) : 0);
    },
  };
}

/** Where the rider's body and limbs go. Negative turns a limb forwards. */
export function stance(ride: Ride, time: number, { air = false, manual = false, landing = false }) {
  const sideways = { yaw: Math.PI / 2, x: 0, z: 0, legs: [0, 0] };
  if (air) return { ...sideways, arms: [-2.2, 1.5] };
  if (landing) return { ...sideways, arms: [-1.6, 1.2] };
  if (manual) return { ...sideways, arms: [-1.5 + Math.sin(time * 7) * 0.25, 1.5 + Math.sin(time * 7) * 0.25] };
  // Braking, the board slides sideways and the arms go up.
  if (ride.braking) return { ...sideways, arms: [-1.9, 1.3] };
  if (ride.pushing) {
    // Facing ahead, one foot on the front stud and the other swinging back to push.
    const part = (ride.cycle / PUSH_EVERY) % 1;
    const kick = part < KICK ? Math.sin((part / KICK) * Math.PI) : 0;
    return { yaw: 0, x: -0.5, z: 0.5, legs: [kick * 1.05, 0], arms: [-0.2 - kick * 0.9, 0.2 + kick * 0.7] };
  }
  // Standing easy when slow; arms out through the turns, and wobbling near top speed.
  if (ride.speed < 1) return { ...sideways, arms: [-0.2, 0.2] };
  const wobble = ride.speed > 15 ? Math.sin(time * 11) * 0.18 : 0;
  return { ...sideways, arms: [-0.9 - ride.turn * 0.35 + wobble, 0.7 - ride.turn * 0.35 + wobble] };
}
