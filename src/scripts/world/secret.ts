// The skateboard's hiding place, a bush built over it, and what happens on finding it, the way
// LEGO's games celebrate: the bush bursts, studs fly into you, a gold brick spins, a banner drops.
import * as THREE from "three";
import { play } from "../brick-sound";
import { motionAllowed } from "../motion";
import { brickMesh, H } from "./town";

// [x, level, z, width, depth] from the middle: two walls, a roof that rests on both, and a top.
// The board lies in the tunnel between the walls.
const BUSH: [number, number, number, number, number][] = [
  [-3, 0, -3, 2, 4], [-3, 0, 1, 2, 2], [1, 0, -3, 2, 2], [1, 0, -1, 2, 4],
  [-3, 1, -3, 2, 2], [-3, 1, -1, 2, 4], [1, 1, -3, 2, 4], [1, 1, 1, 2, 2],
  [-3, 2, -3, 6, 2], [-3, 2, -1, 6, 2], [-3, 2, 1, 6, 2],
  [-2, 3, -2, 4, 2], [-2, 3, 0, 2, 2], [0, 3, 0, 2, 2], [-1, 4, -1, 2, 2],
];
const BURST = 2.4; // seconds the whole thing lasts
const GOLD = () => new THREE.MeshStandardMaterial({ color: "#d9a520", metalness: 0.85, roughness: 0.25, emissive: "#3a2a00" });

interface Flying {
  mesh: THREE.Object3D;
  speed: THREE.Vector3;
  spin: number;
}

export function secret(scene: THREE.Scene) {
  const at = new THREE.Vector3();
  const cover = new THREE.Group();
  scene.add(cover);
  const bricks = BUSH.map(([x, level, z, w, d]) => {
    const brick = brickMesh(cover, w, d, "green");
    brick.position.set(x + w / 2, level * H, z + d / 2);
    return brick;
  });
  // A glint over the leaves now and then: the only clue.
  const glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  cover.add(glint);
  glint.position.set(0.6, 5 * H + 1, 0);

  let hidden = true;
  let time = -1; // since it was opened
  let clock = 0;
  let board: THREE.Object3D | null = null;
  let after = () => {};
  let flying: Flying[] = [];
  let studs: Flying[] = [];
  let trophy: THREE.Object3D | null = null;
  const stud = new THREE.CylinderGeometry(0.42, 0.42, 0.22, 16);
  const colours = ["#d9a520", "#c9ced3", "#d9a520", "#2a6fd1"].map(
    (color) => new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.3 }),
  );
  const from = new THREE.Vector3();

  const finish = () => {
    for (const { mesh } of [...flying, ...studs]) mesh.removeFromParent();
    trophy?.removeFromParent();
    cover.removeFromParent();
    flying = studs = [];
    trophy = null;
    time = -1;
    after();
  };

  return {
    /** Where it was put. */
    place(x: number, y: number, z: number) {
      at.set(x, y, z);
      cover.position.copy(at);
    },
    get hidden() {
      return hidden;
    },
    get opening() {
      return time >= 0;
    },
    /** The top of the bush at a point, or 0, so nobody walks through it. */
    top(x: number, z: number) {
      return hidden && Math.abs(x - at.x) < 3.4 && Math.abs(z - at.z) < 3.4 ? at.y + 4 * H : 0;
    },
    near: (who: THREE.Vector3) => hidden && Math.hypot(who.x - at.x, who.z - at.z) < 7,
    /** Bursts the bush. `prize` rises out of it and ends at `who`; then `done` is called. */
    open(prize: THREE.Object3D, done: () => void) {
      if (!hidden) return;
      hidden = false;
      (board = prize), (after = done), (from.copy(prize.position), (time = 0));
      glint.visible = false;
      play("break");
      if (!motionAllowed()) return finish();
      flying = bricks.map((mesh) => {
        const out = new THREE.Vector3(mesh.position.x, 0, mesh.position.z);
        if (out.lengthSq() < 0.1) out.set(Math.random() - 0.5, 0, Math.random() - 0.5);
        out.normalize().multiplyScalar(5 + Math.random() * 7);
        out.y = 9 + Math.random() * 9;
        return { mesh, speed: out, spin: (Math.random() - 0.5) * 12 };
      });
      studs = Array.from({ length: 36 }, (_, i) => {
        const mesh = new THREE.Mesh(stud, colours[i % colours.length]);
        mesh.position.copy(at).setY(at.y + 2);
        scene.add(mesh);
        const turn = (i / 36) * Math.PI * 2;
        const far = 4 + Math.random() * 6;
        return { mesh, speed: new THREE.Vector3(Math.sin(turn) * far, 10 + Math.random() * 10, Math.cos(turn) * far), spin: 6 + Math.random() * 8 };
      });
      trophy = brickMesh(scene, 2, 4, "yellow");
      trophy.traverse((node) => (node as THREE.Mesh).isMesh && ((node as THREE.Mesh).material = GOLD()));
      // A chime of little clicks, each higher than the last.
      for (let i = 0; i < 10; i++) play("snap", 0.5, 0.5 + i * 0.1, 0.9 + i * 0.09);
    },
    /** `who` is where the studs and the prize fly to. */
    update(dt: number, who: THREE.Vector3) {
      clock += dt;
      if (hidden) {
        const blink = clock % 3;
        glint.visible = blink < 0.45;
        glint.scale.setScalar(Math.sin((blink / 0.45) * Math.PI) || 0.01);
        glint.rotation.y = clock * 5;
        return;
      }
      if (time < 0 || !board) return;
      time += dt;
      const floor = at.y;
      for (const { mesh, speed, spin } of flying) {
        // The cover's group sits at the hiding place, so its own floor is zero.
        if (mesh.position.y > 0 || speed.y > 0) {
          speed.y -= 36 * dt;
          mesh.position.addScaledVector(speed, dt);
          mesh.rotation.x += spin * dt;
          mesh.position.y = Math.max(0, mesh.position.y);
        }
        // Debris blinks before it goes, as it does in the games.
        mesh.visible = time < 1.5 || Math.floor(time * 12) % 2 === 0;
      }
      studs.forEach(({ mesh, speed, spin }, i) => {
        mesh.rotation.x += spin * dt;
        const pull = time - 0.8 - i * 0.02;
        if (pull <= 0) {
          speed.y -= 36 * dt;
          mesh.position.addScaledVector(speed, dt);
          if (mesh.position.y < floor + 0.2) (mesh.position.y = floor + 0.2), speed.set(0, 0, 0);
        } else {
          mesh.position.lerp(from.copy(who).setY(who.y + 3), Math.min(1, dt * 14));
          if (mesh.position.distanceTo(from) < 0.8) mesh.visible = false;
        }
      });
      if (trophy) {
        const up = Math.min(1, time / 0.6);
        trophy.position.set(at.x, floor + 3 + up * 7, at.z);
        trophy.rotation.y = time * 6;
        trophy.scale.setScalar(time > 2 ? Math.max(0.01, 1 - (time - 2) / 0.4) : up);
      }
      // The prize lifts out spinning, then comes to you.
      const lift = Math.min(1, time / 0.7);
      board.position.y = floor + 0.2 + lift * 4;
      board.rotation.y += dt * (time < 1.6 ? 9 : 4);
      if (time > 1.6) board.position.lerp(from.copy(who).setY(who.y + 1.5), Math.min(1, dt * 10));
      if (time >= BURST) finish();
    },
  };
}
