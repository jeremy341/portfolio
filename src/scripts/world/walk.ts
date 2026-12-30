// The walkable world: the brick figure walks a town where each building is a section.
// It moves like a figure in a brick film: stiff limbs, poses held for two frames of 24, no
// squash and no blur. The camera works as in a CAD program: the wheel zooms to the pointer,
// pressing the wheel (or dragging) turns the view, Shift or the right button moves it. It never
// turns by itself; it only follows along when the figure nears the edge of the picture.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { clack, soundSwitch } from "../brick-sound";
import { LEG, FEET, loadShapes, makeFigure } from "../figure";
import { motionAllowed } from "../motion";
import { island, stage, SIZE, TREES } from "./town";
import { open } from "./ui";

const POSE = 1 / 12; // seconds each pose is held
const SPEED = 9; // studs a second
const SCALE = 1.2; // of the figure, against the town
const EYE = 5.2;
const FOV_FIRST = 60; // vertical: about 90 degrees across on a wide screen
const HOME = { target: [0, 6, -7], distance: 118, elevation: 50 };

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

  // Look direction in first person; otherwise the orbit controls own the camera.
  let yaw = 0;
  let pitch = 0;
  let first = false;
  let heading = Math.PI; // facing away from the starting camera

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enableDamping: true,
    dampingFactor: 0.18,
    rotateSpeed: 0.8,
    zoomToCursor: true,
    screenSpacePanning: false,
    minDistance: 12,
    maxDistance: 190,
    minPolarAngle: 0.1,
    maxPolarAngle: 1.45,
  });
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  const home = () => {
    const a = THREE.MathUtils.degToRad(HOME.elevation);
    // A narrow screen needs to stand further back to see the same width.
    const distance = Math.min(controls.maxDistance, HOME.distance * Math.max(1, 1.1 / (holder.clientWidth / holder.clientHeight)));
    controls.target.fromArray(HOME.target);
    camera.position.set(0, Math.sin(a), Math.cos(a)).multiplyScalar(distance).add(controls.target);
    controls.update();
  };
  home();
  controls.addEventListener("start", () => hero.classList.add("has-moved"));
  // A pressed wheel would otherwise start the browser's own scrolling.
  canvas.addEventListener("mousedown", (event) => event.button === 1 && event.preventDefault());
  try {
    const saved = JSON.parse(sessionStorage.getItem("town") ?? "null");
    if (saved) {
      walker.position.fromArray(saved.walker);
      camera.position.fromArray(saved.camera);
      controls.target.fromArray(saved.target);
      heading = saved.heading;
      controls.update();
      hero.classList.add("has-moved");
    }
  } catch {}
  const orbit = { camera: new THREE.Vector3(), fov: camera.fov };
  addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem("town", JSON.stringify({
        walker: walker.position.toArray(),
        camera: (first ? orbit.camera : camera.position).toArray(),
        target: controls.target.toArray(),
        heading,
      }));
    } catch {}
  });

  const firstButton = world.ui.querySelector<HTMLButtonElement>("[data-world-first]")!;
  const setFirst = (on: boolean) => {
    if (on === first) return;
    first = on;
    firstButton.setAttribute("aria-pressed", String(on));
    controls.enabled = !on;
    if (on) {
      orbit.camera.copy(camera.position);
      yaw = heading + Math.PI; // look where the figure was looking
      pitch = 0;
    } else {
      camera.position.copy(orbit.camera);
      controls.update();
    }
    camera.fov = on ? FOV_FIRST : orbit.fov;
    camera.updateProjectionMatrix();
    walker.visible = !on;
    hero.classList.add("has-moved", ...(on ? ["is-first"] : []));
    if (!on) {
      hero.classList.remove("is-first");
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    } else {
      firstButton.blur();
      lock();
    }
  };
  // With the mouse captured it looks around, as in first-person games; Esc gives it back.
  const lock = () => {
    if (matchMedia("(pointer: coarse)").matches) return;
    try {
      void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    } catch {}
  };
  document.addEventListener("pointerlockchange", () => {
    if (!document.pointerLockElement) setFirst(false);
  });
  const lookBy = (dx: number, dy: number, rate: number) => {
    yaw -= dx * rate;
    pitch = THREE.MathUtils.clamp(pitch - dy * rate, -1.2, 1.2);
  };
  document.addEventListener("mousemove", (event) => {
    if (first && document.pointerLockElement === canvas) lookBy(event.movementX, event.movementY, 0.0022);
  });
  firstButton.addEventListener("click", () => setFirst(!first));
  world.ui.querySelector("[data-world-reset]")!.addEventListener("click", () => {
    setFirst(false);
    home();
  });
  soundSwitch(world.ui.querySelector<HTMLButtonElement>("[data-world-sound]"));

  // Scrolling back leaves first person.
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    if (first && event.deltaY > 0) setFirst(false);
  }, { passive: false });

  // Keys walk, relative to the view. In first person the left and right arrows turn.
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
    } else if (k === "shift") keys.add(k);
    else if (k === "v") setFirst(!first);
    else if (k === "e" && first && near) world.link(near)?.click();
    else if (k === "h") (setFirst(false), home());
    else if (k === "enter" && near && event.target === document.body) world.link(near)?.click();
  });
  addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());

  // A click or tap walks there; a drag is the camera's. In first person a drag looks around.
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
  let press: { x: number; y: number; id: number; far: boolean } | undefined;
  let stick: { id: number; x: number; y: number; dx: number; dy: number } | undefined;
  let gaze: { id: number; x: number; y: number } | undefined;
  canvas.addEventListener("pointerdown", (event) => {
    if (first) {
      // Touch: the left half walks like a thumb stick, the right half looks. A mouse that
      // is not captured yet is captured by clicking, and can drag in the meantime.
      canvas.setPointerCapture(event.pointerId);
      const at = { id: event.pointerId, x: event.clientX, y: event.clientY };
      if (event.pointerType === "touch" && event.clientX < holder.clientWidth / 2) stick = { ...at, dx: 0, dy: 0 };
      else gaze = at;
      if (event.pointerType === "mouse" && !document.pointerLockElement) lock();
      return;
    }
    if (!event.isPrimary) return void (press = undefined); // a second finger is a pinch
    press = { x: event.clientX, y: event.clientY, id: event.pointerId, far: event.button !== 0 };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (first) {
      if (event.pointerId === stick?.id) {
        stick.dx = THREE.MathUtils.clamp((event.clientX - stick.x) / 45, -1, 1);
        stick.dy = THREE.MathUtils.clamp((event.clientY - stick.y) / 45, -1, 1);
      } else if (event.pointerId === gaze?.id && !document.pointerLockElement) {
        lookBy(event.clientX - gaze.x, event.clientY - gaze.y, 0.005);
        Object.assign(gaze, { x: event.clientX, y: event.clientY });
      }
      return;
    }
    if (press && event.pointerId === press.id && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 7) press.far = true;
  });
  const release = (event: PointerEvent) => {
    if (event.pointerId === stick?.id) stick = undefined;
    if (event.pointerId === gaze?.id) gaze = undefined;
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  const lift = (event: PointerEvent) => {
    const was = press;
    press = undefined;
    if (!was || was.far || was.id !== event.pointerId || event.type !== "pointerup") return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1),
      camera,
    );
    const hit = ray.intersectObjects(places.map((place) => place.group), true)[0];
    const place = hit && places.find((p) => p.group.getObjectById(hit.object.id));
    // Clicking a building walks to its door.
    goal = place ? place.door.clone() : ray.ray.intersectPlane(floor, new THREE.Vector3());
    hero.classList.add("has-moved");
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
    // Stiff legs lower the hips as they spread, and the body rocks from foot to foot.
    const drop = (LEG / 20) * SCALE * (1 - Math.cos(swing));
    body.position.y = calm ? 0 : -drop;
    body.rotation.z = calm ? 0 : Math.sin(phase) * 0.05;
    if (walking && step % 4 === 2) clack(260, 0.07);
    idle = walking ? 0 : idle + 1;
    if (idle % 30 === 29 && !calm) glance = [-0.7, 0, 0.7][Math.floor(Math.random() * 3)];
    if (walking) glance = 0;
    for (const turned of me.look) turned.rotation.y = glance;
  };

  const clock = new THREE.Clock();
  const direction = new THREE.Vector3();
  const shift = new THREE.Vector3();
  const pace = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    let x = 0;
    let z = 0;
    for (const k of keys) if (moves[k]) (x += moves[k][0]), (z += moves[k][1]);
    if (first) {
      if (stick) (x += stick.dx), (z -= stick.dy);
      const turn = (keys.has("arrowright") ? 1 : 0) - (keys.has("arrowleft") ? 1 : 0);
      yaw -= turn * 2.2 * dt;
      x -= turn;
    } else {
      yaw = controls.getAzimuthalAngle();
    }
    const forward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    direction.set(forward.x * z - forward.z * x, 0, forward.z * z + forward.x * x);
    if (!keys.size && goal) {
      direction.set(goal.x - walker.position.x, 0, goal.z - walker.position.z);
      if (direction.length() < 0.3) (goal = null), direction.set(0, 0, 0);
    }
    let moved = false;
    if (direction.lengthSq() > 1) direction.normalize();
    else if (!first) direction.normalize();
    // A short run-up and stop, so steps don't start and end with a jerk.
    pace.lerp(direction, 1 - Math.exp(-dt * 12));
    direction.copy(pace).multiplyScalar(dt * SPEED * (keys.has("shift") ? 1.7 : 1));
    if (pace.lengthSq() > 0.02) {
      const at = walker.position;
      if (!blocked(at.x + direction.x, at.z)) (at.x += direction.x), (moved ||= Math.abs(direction.x) > 0.01);
      if (!blocked(at.x, at.z + direction.z)) (at.z += direction.z), (moved ||= Math.abs(direction.z) > 0.01);
      if (!moved) goal = null;
      if (!first) heading = Math.atan2(direction.x, direction.z);
      if (moved) hero.classList.add("has-moved");
    } else {
      pace.set(0, 0, 0);
    }
    if (first) heading = yaw + Math.PI;
    // Only the limbs are held in poses; turning is smooth, so steering feels direct.
    const off = Math.atan2(Math.sin(heading - turning), Math.cos(heading - turning));
    turning += off * (1 - Math.exp(-dt * 16));
    walker.rotation.y = turning;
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
    if (first) {
      camera.position.set(at.x, EYE, at.z);
      camera.lookAt(at.x + forward.x * Math.cos(pitch) * 10, EYE + Math.sin(pitch) * 10, at.z + forward.z * Math.cos(pitch) * 10);
    } else {
      // Follow only near the edge of the picture, and without turning the view.
      const room = camera.position.distanceTo(controls.target) * 0.22;
      shift.set(at.x - controls.target.x, 0, at.z - controls.target.z);
      const out = shift.length() - room;
      if (moved && out > 0) {
        shift.setLength(Math.min(out, SPEED * 1.3 * dt));
        camera.position.add(shift);
        controls.target.add(shift);
      }
      controls.update(dt);
      // Panning can't lose the town.
      shift.copy(controls.target);
      controls.target.set(
        THREE.MathUtils.clamp(shift.x, -SIZE.x, SIZE.x), THREE.MathUtils.clamp(shift.y, 0, 12), THREE.MathUtils.clamp(shift.z, -SIZE.z, SIZE.z),
      );
      camera.position.add(shift.sub(controls.target).negate());
    }
    renderer.render(scene, camera);
  });
}
