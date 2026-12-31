// Building by hand, as figures do in the films and games: stood by the pile, hands going
// faster than the eye, so that they smear into little bricks ("brick blur").
import * as THREE from "three";

export function hands(scene: THREE.Scene) {
  const blur = new THREE.Group();
  scene.add(blur);
  const shape = new THREE.BoxGeometry(0.55, 0.34, 0.55);
  const bits = Array.from({ length: 12 }, () => {
    const bit = new THREE.Mesh(shape, new THREE.MeshBasicMaterial());
    blur.add(bit);
    return bit;
  });
  let left = 0;
  let long = 0;
  let pose = 0;
  let waiting = 0;
  let held = 0;
  blur.visible = false;

  return {
    get on() {
      return left > 0;
    },
    /** Still looking over the bricks: the hands haven't started. */
    get looking() {
      return waiting > 0;
    },
    /** `colours` are those of what is being built. */
    start(seconds: number, colours: THREE.Color[], wait = 0) {
      left = long = seconds + wait;
      waiting = wait;
      bits.forEach((bit, i) => (bit.material as THREE.MeshBasicMaterial).color.copy(colours[i % colours.length]));
    },
    /** Moves the arms and the blur; answers with how the body leans, or null when done. */
    update(dt: number, at: THREE.Vector3, heading: number, arms: THREE.Object3D[]) {
      if (left <= 0) return null;
      left = Math.max(0, left - dt);
      if (waiting > 0) {
        waiting -= dt;
        return { bob: 0, lean: -0.08, twist: Math.sin(waiting * 4) * 0.35 }; // looking about
      }
      held += dt;
      if (held >= 1 / 15) (held = 0), pose++;
      const done = left === 0;
      blur.visible = !done;
      // Left and right take turns, a pose each.
      arms.forEach((arm, i) => (arm.rotation.x = done ? 0 : (pose + i) % 2 ? -1.9 : -0.6));
      bits.forEach((bit, i) => {
        const side = i % 2 ? 1 : -1;
        const jump = Math.sin((pose + 1) * (i + 3) * 1.7);
        const reach = 1.5 + Math.sin(pose * (i + 2) * 2.3) * 0.5;
        const across = side * (1.7 + jump * 0.6);
        bit.position.set(
          at.x + Math.sin(heading) * reach + Math.cos(heading) * across,
          at.y + 2.8 + Math.cos(pose * (i + 5) * 1.3) * 1.2,
          at.z + Math.cos(heading) * reach - Math.sin(heading) * across,
        );
        bit.rotation.set(jump, jump * 2, jump * 3);
      });
      return done ? null : { bob: pose % 2 ? 0.12 : 0, lean: 0.14 + (pose % 4 < 2 ? 0.05 : 0), twist: Math.sin((left / long) * Math.PI * 7) * 0.22 };
    },
  };
}
