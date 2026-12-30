// The walkable world: the brick figure walks a town where each building is a section.
// It moves like a figure in a brick film: stiff limbs, poses held for two frames of 24, no
// squash and no blur. The camera stays smooth, and runs from high above down to the figure's eyes.
import * as THREE from "three";
import { clack, soundSwitch } from "../brick-sound";
import { LEG, FEET, loadShapes, makeFigure } from "../figure";
import { motionAllowed } from "../motion";
import { island, stage, SIZE, TREES } from "./town";
import { open } from "./ui";

const POSE = 1 / 12; // seconds each pose is held
const SPEED = 9; // studs a second
const SCALE = 1.2; // of the figure, against the town
const EYE = 4.9;

export async function start(hero: HTMLElement) {
  if (!document.createElement("canvas").getContext("webgl2")) return;
  const [shapes] = await Promise.all([loadShapes(), document.fonts.load('800 32px "Figtree Variable"').catch(() => [])]);
  const world = open(hero);
  const holder = hero.querySelector<HTMLElement>("[data-ground]")!;
  const scene = new THREE.Scene();
  const { renderer, camera } = stage(scene, holder);
  const places = island(scene, world.title);
  const canvas = renderer.domElement;

  const me = makeFigure(shapes);
  me.root.rotation.x = Math.PI;
  me.root.scale.setScalar(1 / 20);
  me.root.position.y = FEET / 20;
  const body = new THREE.Group();
  body.add(me.root);
  body.scale.setScalar(SCALE);
  const walker = new THREE.Group();
  walker.add(body);
  walker.position.set(0, 0.3, 16);
  scene.add(walker);

  // Where the camera is: zoom 1 is high above the town, towards 0 comes down behind the figure.
  let zoom = 0.82;
  let yaw = 0;
  let pitch = 0;
  let first = false;
  let heading = Math.PI; // facing away from the starting camera
  try {
    const saved = JSON.parse(sessionStorage.getItem("world-at") ?? "null");
    if (saved) {
      [walker.position.x, walker.position.z, yaw, zoom, heading] = saved;
      hero.classList.add("has-moved");
    }
  } catch {}
  addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem("world-at", JSON.stringify([walker.position.x, walker.position.z, yaw, zoom, heading]));
    } catch {}
  });

  const firstButton = world.ui.querySelector<HTMLButtonElement>("[data-world-first]")!;
  const setFirst = (on: boolean) => {
    if (on === first) return;
    first = on;
    firstButton.setAttribute("aria-pressed", String(on));
    pitch = 0;
    if (on) yaw = heading + Math.PI; // look where the figure was looking
    else zoom = Math.max(zoom, 0.22);
    hero.classList.add("has-moved");
  };
  firstButton.addEventListener("click", () => setFirst(!first));
  soundSwitch(world.ui.querySelector<HTMLButtonElement>("[data-world-sound]"));

  const change = (amount: number) => {
    if (first) {
      if (amount > 0) setFirst(false);
      return;
    }
    zoom = Math.min(1, zoom + amount);
    if (zoom < 0.08) {
      zoom = 0.22;
      setFirst(true);
    }
    hero.classList.add("has-moved");
  };
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode ? 30 : 1);
    change(THREE.MathUtils.clamp(pixels, -120, 120) * 0.0009);
  }, { passive: false });

  // Keys: in first person the sideways keys turn, otherwise they walk.
  const keys = new Set<string>();
  const moves: Record<string, [number, number]> = {
    arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  let goal: THREE.Vector3 | null = null;
  let near: string | undefined;
  addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLElement && event.target.matches("input, textarea, [role=combobox]")) return;
    if (document.querySelector("dialog[open]")) return;
    const k = event.key.toLowerCase();
    if (moves[k]) {
      keys.add(k);
      goal = null;
      event.preventDefault();
    } else if (k === "+" || k === "=") change(-0.1);
    else if (k === "-") change(0.1);
    else if (k === "v") setFirst(!first);
    else if (k === "enter" && near && event.target === document.body) world.link(near)?.click();
  });
  addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());

  // Pointer: drag looks around, a tap walks there, two fingers pinch.
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
  const fingers = new Map<number, { x: number; y: number }>();
  let travelled = 0;
  let span = 0;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    if (!fingers.size) travelled = 0;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    span = 0;
  });
  canvas.addEventListener("pointermove", (event) => {
    const last = fingers.get(event.pointerId);
    if (!last) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    travelled += Math.hypot(dx, dy);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const wide = Math.hypot(a.x - b.x, a.y - b.y);
      if (span) change((span - wide) * 0.003);
      span = wide;
      travelled = 99;
    } else if (travelled > 8) {
      yaw -= dx * 0.005;
      if (first) pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -0.7, 0.9);
      hero.classList.add("has-moved");
    }
  });
  const lift = (event: PointerEvent) => {
    if (!fingers.delete(event.pointerId) || fingers.size || travelled > 8 || event.type !== "pointerup") return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1),
      camera,
    );
    const hit = ray.intersectObjects(places.map((place) => place.group), true)[0];
    const place = hit && places.find((p) => p.group.getObjectById(hit.object.id));
    // Tapping a building walks to its door.
    goal = place ? place.door.clone() : ray.ray.intersectPlane(floor, new THREE.Vector3());
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);

  const marker = new THREE.Mesh(new THREE.TorusGeometry(1, 0.18, 8, 32), new THREE.MeshBasicMaterial({ color: "#f7ce33" }));
  marker.rotation.x = Math.PI / 2;
  scene.add(marker);

  const blocked = (x: number, z: number) =>
    Math.abs(x) > SIZE.x - 2 ||
    Math.abs(z) > SIZE.z - 2 ||
    places.some((p) => x > p.box.min.x - 0.8 && x < p.box.max.x + 0.8 && z > p.box.min.z - 0.8 && z < p.box.max.z + 0.8) ||
    (z > -25 && z < -19.5 && Math.abs(x) < 31) ||
    TREES.some(([tx, tz]) => Math.hypot(x - tx - 2, z - tz - 2) < 3);

  // The pose changes on a slower clock than the picture: that is the brick-film look.
  let held = 0;
  let step = 0;
  let turning = heading;
  let walking = false;
  let hop = 0;
  let wave = 0;
  let idle = 0;
  let glance = 0;
  const pose = () => {
    const calm = !motionAllowed();
    step = walking ? step + 1 : 0;
    const phase = (step * Math.PI) / 4; // four poses to a step
    const swing = Math.sin(phase) * 0.75;
    me.legs[0].rotation.x = swing;
    me.legs[1].rotation.x = -swing;
    wave = walking ? 0 : Math.max(0, wave - 1);
    me.arms[0].rotation.x = -swing * 0.85;
    me.arms[1].rotation.x = wave ? -2.5 + (wave % 4 < 2 ? 0.25 : -0.25) : swing * 0.85;
    // Turn an eighth at a time, with a little hop for an about-turn.
    const off = Math.atan2(Math.sin(heading - turning), Math.cos(heading - turning));
    if (!hop && !calm && Math.abs(off) > 2.2) hop = 3;
    turning += THREE.MathUtils.clamp(off, -Math.PI / 4, Math.PI / 4);
    walker.rotation.y = turning;
    // Stiff legs lower the hips as they spread, and the body rocks from foot to foot.
    const drop = (LEG / 20) * SCALE * (1 - Math.cos(swing));
    body.position.y = calm ? 0 : -drop + [0, 0.35, 0.7, 0.5][hop];
    body.rotation.z = calm ? 0 : Math.sin(phase) * 0.08;
    hop = Math.max(0, hop - 1);
    if (walking && step % 4 === 2) clack(260, 0.07);
    idle = walking ? 0 : idle + 1;
    if (idle % 30 === 29 && !calm) glance = [-0.7, 0, 0.7][Math.floor(Math.random() * 3)];
    if (walking) glance = 0;
    for (const turned of me.look) turned.rotation.y = glance;
  };

  const clock = new THREE.Clock();
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const wantEye = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const direction = new THREE.Vector3();
  let settled = false;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    let x = 0;
    let z = 0;
    for (const k of keys) (x += moves[k][0]), (z += moves[k][1]);
    if (first) {
      yaw -= x * 2.2 * dt;
      x = 0;
    }
    const forward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    direction.set(forward.x * z - forward.z * x, 0, forward.z * z + forward.x * x);
    if (!keys.size && goal) {
      direction.set(goal.x - walker.position.x, 0, goal.z - walker.position.z);
      if (direction.length() < 0.5) (goal = null), direction.set(0, 0, 0);
    }
    let moved = false;
    if (direction.lengthSq() > 0.001) {
      direction.normalize().multiplyScalar(dt * SPEED);
      const at = walker.position;
      if (!blocked(at.x + direction.x, at.z)) (at.x += direction.x), (moved ||= Math.abs(direction.x) > 0.01);
      if (!blocked(at.x, at.z + direction.z)) (at.z += direction.z), (moved ||= Math.abs(direction.z) > 0.01);
      if (!moved) goal = null;
      heading = Math.atan2(direction.x, direction.z);
      if (moved) hero.classList.add("has-moved");
    } else if (first) {
      heading = yaw + Math.PI;
    }
    walking = moved;
    held += dt;
    if (held >= POSE) {
      held %= POSE;
      pose();
    }
    marker.visible = !!goal;
    if (goal) marker.position.set(goal.x, 0.45, goal.z);

    const here = places.find((p) => Math.hypot(walker.position.x - p.door.x, walker.position.z - p.door.z) < 3.5)?.id;
    if (here !== near) {
      near = here;
      world.show(here);
      if (here) wave = 16;
    }

    const at = walker.position;
    let fov = 30;
    if (first) {
      fov = 68;
      wantEye.set(at.x, EYE, at.z);
      wantLook.set(at.x + forward.x * Math.cos(pitch) * 10, EYE - Math.sin(pitch) * 10, at.z + forward.z * Math.cos(pitch) * 10);
    } else {
      const elevation = THREE.MathUtils.degToRad(10 + 62 * zoom);
      // A narrow screen needs to stand further back to see the same width.
      const distance = 14 * Math.pow(170 / 14, zoom) * (1 + (Math.max(1, 1.05 / camera.aspect) - 1) * zoom);
      wantLook.set(at.x + forward.x * 10 * zoom, 5 - 2 * zoom, at.z + forward.z * 10 * zoom);
      direction.set(-forward.x * Math.cos(elevation), Math.sin(elevation), -forward.z * Math.cos(elevation));
      let reach = distance;
      if (zoom < 0.45) {
        // Keep buildings from coming between the camera and the figure.
        ray.set(wantLook, direction);
        ray.far = distance;
        const wall = ray.intersectObjects(places.map((p) => p.group), true)[0];
        if (wall) reach = Math.max(6, wall.distance - 1);
        ray.far = Infinity;
      }
      wantEye.copy(wantLook).addScaledVector(direction, reach);
    }
    const ease = settled ? 1 - Math.exp(-dt * (first ? 14 : 6)) : 1;
    settled = true;
    eye.lerp(wantEye, ease);
    look.lerp(wantLook, ease);
    camera.position.copy(eye);
    camera.lookAt(look);
    // Seen from high up, the picture sits lower, so the name clears the top bar.
    const { clientWidth: width, clientHeight: height } = holder;
    camera.setViewOffset(width, height, 0, first ? 0 : -height * 0.21 * zoom, width, height);
    camera.updateProjectionMatrix();
    if (Math.abs(camera.fov - fov) > 0.1) {
      camera.fov += (fov - camera.fov) * ease;
      camera.updateProjectionMatrix();
    }
    walker.visible = !(first && eye.distanceTo(wantEye) < 5);
    renderer.render(scene, camera);
  });
}
