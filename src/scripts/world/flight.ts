// The master build: while something puts itself back together, the builder zips round it,
// climbing and diving on a tilted circle with streaks behind, and lands where they set off.
import * as THREE from "three";

const LAPS = 1.5;
const STREAKS = [["#ffffff", 0], ["#f7ce33", 0.9], ["#35b8ff", -0.9]] as const;
const LONG = 10; // lengths of streak kept

export type Flying = { time: number; long: number; centre: THREE.Vector3; radius: number; height: number; from: THREE.Vector3; angle: number };

export function flights(scene: THREE.Scene) {
  const trails = STREAKS.map(([color]) => {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    return Array.from({ length: LONG }, (_, i) => {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material.clone());
      (piece.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - i / LONG);
      piece.visible = false;
      scene.add(piece);
      return piece;
    });
  });
  let flying: Flying | null = null;
  let past: THREE.Vector3[] = [];
  const along = (f: Flying, k: number) => {
    const eased = k * k * (3 - 2 * k);
    const out = Math.sin(Math.PI * Math.min(1, k * 3, (1 - k) * 3) * 0.5); // out to the circle and back
    const angle = f.angle + eased * LAPS * Math.PI * 2;
    const round = new THREE.Vector3(f.centre.x + Math.sin(angle) * f.radius, 0, f.centre.z + Math.cos(angle) * f.radius);
    const at = f.from.clone().lerp(round, out);
    // Tilted: high on one side and low on the other, with a quicker weave on top.
    at.y = f.from.y + out * (f.height * (0.65 + 0.45 * Math.sin(angle - f.angle)) + Math.sin(angle * 4) * 1.2);
    return at;
  };
  return {
    get on() {
      return !!flying;
    },
    start(centre: THREE.Vector3, radius: number, height: number, from: THREE.Vector3, long: number) {
      flying = { time: 0, long, centre, radius, height, from: from.clone(), angle: Math.atan2(from.x - centre.x, from.z - centre.z) };
      past = [];
    },
    /** Where the builder is now, and which way they point; null once landed. */
    update(dt: number) {
      if (!flying) return null;
      flying.time += dt;
      const k = Math.min(1, flying.time / flying.long);
      const at = along(flying, k);
      const next = along(flying, Math.min(1, k + 0.02));
      const way = next.clone().sub(at);
      past.unshift(at.clone());
      past.length = Math.min(past.length, LONG + 1);
      STREAKS.forEach(([, side], n) =>
        trails[n].forEach((piece, i) => {
          const [a, b] = [past[i], past[i + 1]];
          piece.visible = k < 1 && !!b && a.distanceTo(b) > 0.05;
          if (!piece.visible) return;
          piece.position.copy(a).lerp(b, 0.5).setY((a.y + b.y) / 2 + 2 + side);
          piece.scale.set(0.14, 0.14, a.distanceTo(b));
          piece.lookAt(b.x, b.y + 2 + side, b.z);
        }),
      );
      const result = { at, heading: Math.atan2(way.x, way.z), dive: THREE.MathUtils.clamp(way.y * 1.2, -0.5, 0.5), done: k >= 1, centre: flying.centre };
      if (k >= 1) flying = null;
      return result;
    },
  };
}
