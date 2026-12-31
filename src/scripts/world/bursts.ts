// A landing or a breakage throws up loose 1x1 round plates, as a brick film does for dust and
// debris. They move in held steps, never blurred.
import * as THREE from "three";
import { STUD, studded } from "../bricks";
import { plastic } from "./town";

const plate = new THREE.CylinderGeometry(0.48, 0.48, 0.4, 16);
const stud = new THREE.CylinderGeometry(STUD.radius, STUD.radius, STUD.height, 16);
const COLOURS = ["red", "blue", "yellow", "white", "grey"];

export function bursts(scene: THREE.Scene) {
  const flying: { piece: THREE.Group; speed: THREE.Vector3; floor: number; age: number }[] = [];
  return {
    pop(at: THREE.Vector3, count: number) {
      for (let i = 0; i < count; i++) {
        const material = plastic(COLOURS[Math.floor(Math.random() * COLOURS.length)]) as THREE.MeshStandardMaterial;
        const piece = new THREE.Group();
        const top = new THREE.Mesh(stud, studded(material));
        top.position.y = 0.2 + STUD.height / 2;
        piece.add(new THREE.Mesh(plate, material), top);
        piece.position.set(at.x, at.y + 0.2, at.z);
        const turn = (i / count) * Math.PI * 2 + Math.random();
        const out = 3 + Math.random() * 6;
        scene.add(piece);
        flying.push({ piece, speed: new THREE.Vector3(Math.sin(turn) * out, 7 + Math.random() * 7, Math.cos(turn) * out), floor: at.y + 0.2, age: 0 });
      }
    },
    step(dt: number) {
      for (let i = flying.length - 1; i >= 0; i--) {
        const bit = flying[i];
        bit.age += dt;
        if (bit.age > 1.1) {
          scene.remove(bit.piece);
          flying.splice(i, 1);
          continue;
        }
        bit.speed.y -= 40 * dt;
        bit.piece.position.addScaledVector(bit.speed, dt);
        if (bit.piece.position.y < bit.floor) (bit.piece.position.y = bit.floor), bit.speed.set(0, 0, 0);
        else bit.piece.rotation.x += 0.8;
      }
    },
  };
}
