// The town as a diorama: drag to turn the island, click a building to fly to it. Switched off
// for now; HomeContent chooses which 3D homepage is on.
import * as THREE from "three";
import { motionAllowed } from "../motion";
import { island, stage, type Place } from "./town";
import { open } from "./ui";

export async function start(hero: HTMLElement) {
  if (!document.createElement("canvas").getContext("webgl2")) return;
  await document.fonts.load('800 32px "Figtree Variable"').catch(() => []);
  const world = open(hero);
  world.ui.querySelector<HTMLElement>(".world-bar")!.hidden = true;
  const scene = new THREE.Scene();
  const { renderer, camera } = stage(scene, hero.querySelector<HTMLElement>("[data-ground]")!);
  const { places } = island(scene, world.title);
  const canvas = renderer.domElement;
  const angle = THREE.MathUtils.degToRad(57);
  let turn = 0.35;
  let spin = motionAllowed();
  let chosen: Place | undefined;
  let distance = 170;
  const target = new THREE.Vector3(0, 4, -4);
  const ray = new THREE.Raycaster();
  const under = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1),
      camera,
    );
    const hit = ray.intersectObjects(places.map((p) => p.group), true)[0];
    return hit && places.find((p) => p.group.getObjectById(hit.object.id));
  };
  let down: { x: number; turn: number; moved: boolean } | undefined;
  canvas.addEventListener("pointerdown", (event) => {
    down = { x: event.clientX, turn, moved: false };
    spin = false;
    hero.classList.add("has-moved");
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!down) return void (canvas.style.cursor = under(event) ? "pointer" : "grab");
    if (Math.abs(event.clientX - down.x) > 6) down.moved = true;
    if (down.moved) turn = down.turn - (event.clientX - down.x) * 0.006;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (down && !down.moved) world.show((chosen = under(event))?.id);
    down = undefined;
  });
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const ease = 1 - Math.exp(-dt * 4);
    if (spin) turn += dt * 0.08;
    target.lerp(chosen ? chosen.box.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 4, -4), ease);
    distance += ((chosen ? 70 : 165) * Math.max(1, 1.25 / camera.aspect) - distance) * ease;
    if (chosen) turn -= turn * ease;
    camera.position
      .set(Math.sin(turn) * Math.cos(angle), Math.sin(angle), Math.cos(turn) * Math.cos(angle))
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);
    renderer.render(scene, camera);
  });
}
