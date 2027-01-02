// The walkable world: the brick figure walks a town where each building is a section.
// It moves like a figure in a brick film: stiff limbs, poses held for two frames of 24, no
// squash and no blur. The camera stays with the figure, as in a third-person game: dragging
// looks around it, the wheel comes closer, and all the way in goes first person. A button
// lets the camera go free, to roam as in a CAD program.
import * as THREE from "three";
import CameraControls from "camera-controls";
import { savedLook } from "../../lib/figure-look";
import { fetchFor } from "../codes";
import { play } from "../brick-sound";
import { LEG, FEET, loadShapes, makeFigure } from "../figure";
import { flatten } from "./flatten";
import { motionAllowed } from "../motion";
import { H, NAME_Z, SIZE, island, stage, type Loose } from "./town";
import { terrain } from "./ground";
import { open } from "./ui";
import { seatNear, UNDER, type Seat } from "./seat";
import { visitors } from "./visitors";
import { REBUILD, smashing, VISION } from "./smash";
import { hands } from "./master";
import { LEVELS, governor } from "./quality";
import { cachedShadows } from "./shadows";
import { builder } from "./build";
import { secret } from "./secret";
import { showcase } from "./showcase";
import { skateboard, stance as onBoard, DECK, type Trick } from "./skate";
import { drive, still as standing, MAX } from "./skate-drive";
import { biscuit } from "./biscuit";

const POSE = 1 / 15; // seconds each pose is held, as in a brick film
const SWING = 0.82; // how far a leg swings, in radians
const STRIDE = 2 * (LEG / 20) * Math.sin(SWING); // ground covered by one step
const SPEED = 7; // studs a second
const SCALE = 1; // of the figure: true to the town, so its legs are one stud each
CameraControls.install({ THREE });

const EYE = 4.4;
const FOV_FIRST = 60; // vertical: about 90 degrees across on a wide screen
const HOME = { distance: 92, elevation: 42 };
const CLOSEST = 22; // scrolling closer than this goes first person
/** Where the automatic camera settles behind a walking figure. */
const CHASE = { distance: 44, pitch: 0.46 };
const FARTHEST = 150;

export async function start(hero: HTMLElement) {
  if (!document.createElement("canvas").getContext("webgl2")) return;
  const [shapes] = await Promise.all([loadShapes(savedLook() !== null), document.fonts.load('800 32px "Figtree Variable"').catch(() => [])]);
  // How far the loading screen's bar has got.
  const loaded = (part: number) => document.documentElement.style.setProperty("--loaded", String(part));
  loaded(0.55);
  const world = open(hero);
  const holder = hero.querySelector<HTMLElement>("[data-ground]")!;
  const scene = new THREE.Scene();
  const { renderer, camera, resize } = stage(scene, holder);
  // Every visit shuffles the town: the houses swap places, always facing inwards.
  const seed = Math.floor(Math.random() * 1e9);
  const { places, loose, things, studsFor } = island(scene, world.title, seed);
  loaded(0.85);
  const canvas = renderer.domElement;

  const me = makeFigure(shapes, await fetchFor(shapes, savedLook()));
  me.root.rotation.x = Math.PI;
  me.root.scale.setScalar(1 / 20);
  me.root.position.y = FEET / 20;
  for (const hand of me.hands) hand.userData.moves = true; // measured when a brick is carried
  flatten(me.root, false, true);
  const body = new THREE.Group();
  body.add(me.root);
  body.scale.setScalar(SCALE);
  const MIDDLE = 2.5; // height the figure turns about in a flip
  const flipper = new THREE.Group();
  flipper.position.y = MIDDLE;
  body.position.y = -MIDDLE;
  flipper.add(body);
  const walker = new THREE.Group();
  walker.add(flipper);
  walker.position.set(0, 0.3, 16);
  scene.add(walker);

  // Look direction in first person; otherwise the orbit controls own the camera.
  let yaw = 0;
  let pitch = 0;
  let first = false;
  let heading = Math.PI; // facing away from the starting camera

  const controls = new CameraControls(camera, canvas);
  Object.assign(controls, {
    smoothTime: 0.22, // zoom, reset and following glide
    draggingSmoothTime: 0.05, // dragging stays close to the hand
    dollyToCursor: true,
    minDistance: 14,
    maxDistance: 270, // a tall narrow screen stands far back to see the whole town
    minPolarAngle: 0.1,
    maxPolarAngle: 1.45,
  });
  controls.setBoundary(new THREE.Box3(new THREE.Vector3(-SIZE.x, 0, -SIZE.z), new THREE.Vector3(SIZE.x, 12, SIZE.z)));
  const { ACTION } = CameraControls;
  controls.mouseButtons.left = controls.mouseButtons.middle = ACTION.ROTATE;
  controls.mouseButtons.right = ACTION.TRUCK;
  controls.touches.one = ACTION.TOUCH_ROTATE;
  controls.touches.two = ACTION.TOUCH_DOLLY_TRUCK;
  controls.touches.three = ACTION.TOUCH_TRUCK;
  holder.addEventListener("pointerdown", (event) => {
    controls.mouseButtons.middle = event.shiftKey ? ACTION.TRUCK : ACTION.ROTATE;
  }, { capture: true });
  const from = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const look = (eye: THREE.Vector3, target: THREE.Vector3, ease: boolean) =>
    void controls.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, ease);
  // The camera that follows: where it is asked to be, and where it has got to.
  let free = false;
  // The camera follows by itself from behind, unless switched off.
  let auto = true;
  try {
    auto = localStorage.getItem("world-auto-camera") !== "off";
  } catch {}
  let zoomed = false; // the visitor has chosen a distance, which is then theirs
  const want = { yaw: 0, pitch: THREE.MathUtils.degToRad(HOME.elevation), distance: HOME.distance };
  const now = { ...want };
  const middle = walker.position.clone().setY(walker.position.y + 4);
  const snap = () => Object.assign(now, want);
  let peek = 0;
  const follow = (dt: number) => {
    const ease = motionAllowed() ? 1 - Math.exp(-dt * 10) : 1;
    now.yaw += Math.atan2(Math.sin(want.yaw - now.yaw), Math.cos(want.yaw - now.yaw)) * ease;
    now.pitch += (want.pitch - now.pitch) * ease;
    now.distance += (want.distance - now.distance) * ease;
    middle.lerp(from.copy(walker.position).setY(walker.position.y + 4), ease);
    // Behind the name wall it looks from higher up, over the top of it.
    peek += ((walker.position.z < NAME_Z && Math.abs(walker.position.x) < 50 ? 1 : 0) - peek) * ease * 0.5;
    const pitch = now.pitch + Math.max(0, 1.2 - now.pitch) * peek;
    // A narrow screen stands further back to see as much to the sides.
    const reach = now.distance * Math.max(1, 0.85 / camera.aspect);
    camera.position.set(Math.sin(now.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(now.yaw) * Math.cos(pitch)).multiplyScalar(reach).add(middle);
    camera.lookAt(middle);
  };
  const freeButton = world.ui.querySelector<HTMLButtonElement>("[data-world-free]")!;
  const setFree = (on: boolean) => {
    if (on === free) return;
    free = on;
    freeButton.setAttribute("aria-pressed", String(on));
    controls.enabled = on;
    if (on) look(camera.position, middle, false);
    else want.yaw = now.yaw = controls.azimuthAngle;
    hero.classList.add("has-moved");
  };
  const home = () => {
    setFree(false);
    zoomed = false;
    Object.assign(want, { yaw: 0, pitch: THREE.MathUtils.degToRad(HOME.elevation), distance: HOME.distance });
    if (!motionAllowed()) snap();
  };
  controls.enabled = false;
  controls.addEventListener("controlstart", () => hero.classList.add("has-moved"));
  // A pressed wheel would otherwise start the browser's own scrolling.
  canvas.addEventListener("mousedown", (event) => event.button === 1 && event.preventDefault());
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  const orbitFov = camera.fov;

  const firstButton = world.ui.querySelector<HTMLButtonElement>("[data-world-first]")!;
  const setFirst = (on: boolean) => {
    if (on === first) return;
    first = on;
    firstButton.setAttribute("aria-pressed", String(on));
    if (on) {
      setFree(false);
      yaw = heading + Math.PI; // look where the figure was looking
      pitch = 0;
    } else {
      // Come out behind the figure, far enough that one scroll doesn't go straight back in.
      want.yaw = now.yaw = yaw;
      want.distance = now.distance = CLOSEST + 12;
    }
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

  freeButton.addEventListener("click", () => {
    setFirst(false);
    setFree(!free);
  });

  const autoButton = world.ui.querySelector<HTMLButtonElement>("[data-world-auto]")!;
  autoButton.setAttribute("aria-pressed", String(auto));
  autoButton.addEventListener("click", () => {
    auto = !auto;
    zoomed = false;
    autoButton.setAttribute("aria-pressed", String(auto));
    try {
      localStorage.setItem("world-auto-camera", auto ? "on" : "off");
    } catch {}
  });

  // The wheel, or a pinch, comes closer. All the way in is first person, and back out leaves it.
  const zoom = (by: number) => {
    zoomed = true;
    want.distance = Math.min(FARTHEST, want.distance * by);
    hero.classList.add("has-moved");
    if (want.distance < CLOSEST) setFirst(true);
  };
  holder.addEventListener("wheel", (event) => {
    if (free && !first) return; // the free camera zooms itself
    event.preventDefault();
    if (first) {
      if (event.deltaY > 0) setFirst(false);
      return;
    }
    zoom(Math.exp(THREE.MathUtils.clamp(event.deltaY, -240, 240) * 0.0015));
  }, { capture: true, passive: false });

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
    if (master.on) return;
    // Space and letters belong to a focused button or link, not to the figure.
    const onControl = event.target instanceof HTMLElement && event.target.matches("button, a");
    if (moves[k]) {
      keys.add(k);
      goal = null;
      wanted = undefined;
      sitting = false;
      event.preventDefault();
    } else if (k === " " && !onControl) {
      event.preventDefault();
      if (!event.repeat) jump();
    } else if (k === "shift") keys.add(k);
    else if (k === "t" && !event.repeat) (building(!yard.on), hero.classList.add("has-moved"));
    else if (yard.on && k === "r") !event.repeat && yard.rotate();
    else if (yard.on && k === "escape") building(false);
    else if (k === "v") setFirst(!first);
    else if (k === "i" && !event.repeat) guests.profile();
    else if (k === "e" && !event.repeat) (grab(), hero.classList.add("has-moved"));
    else if (k === "c") (riding ? !event.repeat && trick("spin") : sit(), hero.classList.add("has-moved"));
    else if (k === "z" && !event.repeat) trick("flip");
    else if (k === "g") (cheer(), hero.classList.add("has-moved"));
    else if (k === "b") (breakApart(), hero.classList.add("has-moved"));
    else if (k === "h") (setFirst(false), home());
    else if (k === "q" && !event.repeat) (smash(), hero.classList.add("has-moved"));
    else if (k === "x" && !event.repeat) (riding ? keys.add("x") : dance(), hero.classList.add("has-moved"));
    else if (k === "f" && !event.repeat) (highFive(), hero.classList.add("has-moved"));
    else if (k === "r" && !event.repeat) (riding ? jumps || dismount() : holding && mount(), hero.classList.add("has-moved"));
    else if (k === "p" && !event.repeat) photo(!hero.classList.contains("is-photo"));
    else if (k === "escape" && hero.classList.contains("is-photo")) photo(false);
    else if (k === "escape") setFirst(false);
    else if (k === "enter" && near && event.target === document.body) world.link(near)?.click();
  });
  addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());

  // Thumbs or keys: a touch brings up the buttons, typing puts them away. A page cannot ask
  // whether a keyboard is connected, so it goes by whatever was last used.
  const touchMode = (on: boolean) => hero.classList.toggle("is-touch", on);
  touchMode(matchMedia("(pointer: coarse)").matches);
  addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLElement && event.target.matches("input, textarea, [role=combobox]")) return;
    if (moves[event.key.toLowerCase()] || event.key.length === 1) touchMode(false);
  });
  addEventListener("pointerdown", (event) => event.pointerType === "touch" && touchMode(true), true);

  // A click or tap walks there; a drag is the camera's. In first person a drag looks around.
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
  let press: { x: number; y: number; id: number; far: boolean } | undefined;
  let stick: { id: number; x: number; y: number; dx: number; dy: number } | undefined;
  let gaze: { id: number; x: number; y: number } | undefined;
  const fingers = new Map<number, { x: number; y: number }>();
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  // The thumb stick on screen.
  const pad = world.ui.querySelector<HTMLElement>("[data-world-stick]")!;
  const knob = pad.firstElementChild as HTMLElement;
  const push = (event: PointerEvent) => {
    const { left, top, width, height } = pad.getBoundingClientRect();
    const dx = (event.clientX - left - width / 2) / 45;
    const dy = (event.clientY - top - height / 2) / 45;
    const far = Math.max(1, Math.hypot(dx, dy)); // kept within the ring
    stick = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: dx / far, dy: dy / far };
    knob.style.translate = `${(dx / far) * 40}px ${(dy / far) * 40}px`;
  };
  pad.addEventListener("pointerdown", (event) => {
    pad.setPointerCapture(event.pointerId);
    goal = null;
    wanted = undefined;
    sitting = false;
    hero.classList.add("has-moved");
    push(event);
  });
  pad.addEventListener("pointermove", (event) => event.pointerId === stick?.id && push(event));
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    pad.addEventListener(type, () => ((stick = undefined), (knob.style.translate = "")));

  const spot = new THREE.Vector3();
  canvas.addEventListener("pointerdown", (event) => {
    if (first) {
      if (yard.on && event.pointerType === "mouse" && document.pointerLockElement) return buildHere(event);
      // Touch: the left half walks like a thumb stick, the right half looks. A mouse that
      // is not captured yet is captured by clicking, and can drag in the meantime.
      canvas.setPointerCapture(event.pointerId);
      const at = { id: event.pointerId, x: event.clientX, y: event.clientY };
      if (event.pointerType === "touch" && event.clientX < holder.clientWidth / 2) stick = { ...at, dx: 0, dy: 0 };
      else gaze = at;
      if (event.pointerType === "mouse" && !document.pointerLockElement) lock();
      return;
    }
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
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
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const apartBefore = fingers.size === 2 ? spread() : 0;
    const [dx, dy] = [event.clientX - finger.x, event.clientY - finger.y];
    Object.assign(finger, { x: event.clientX, y: event.clientY });
    if (press && event.pointerId === press.id && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 7) press.far = true;
    if (free) return;
    if (fingers.size === 2) return zoom(apartBefore / Math.max(1, spread()));
    if (press && !press.far) return;
    want.yaw -= dx * 0.006;
    looked = 0;
    want.pitch = THREE.MathUtils.clamp(want.pitch + dy * 0.004, 0.2, 1.15);
    hero.classList.add("has-moved");
  });
  const release = (event: PointerEvent) => {
    fingers.delete(event.pointerId);
    if (event.pointerId === stick?.id) stick = undefined;
    if (event.pointerId === gaze?.id) gaze = undefined;
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  const lift = (event: PointerEvent) => {
    const was = press;
    press = undefined;
    if (yard.on) {
      // A click or tap builds; a drag is still the camera's.
      const tapped = was ? !was.far || (event.button === 2 && Math.hypot(event.clientX - was.x, event.clientY - was.y) < 7) : false;
      if (tapped && was!.id === event.pointerId && event.type === "pointerup") buildHere(event), hero.classList.add("has-moved");
      return;
    }
    if (!was || was.far || was.id !== event.pointerId || event.type !== "pointerup") return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1),
      camera,
    );
    const brick = ray.intersectObjects(loose.map((b) => b.group), true)[0];
    const target = brick && loose.find((b) => b.group.getObjectById(brick.object.id));
    const hit = ray.intersectObjects(places.map((place) => place.group), true)[0];
    const house = hit && places.find((p) => p.group.getObjectById(hit.object.id));
    sitting = false;
    wanted = target && target !== carried && !carried && topmost(target) ? target : undefined;
    // A click on a brick fetches it, on a building walks to its door.
    goal = wanted
      ? new THREE.Vector3(wanted.x + wanted.w / 2, 0, wanted.z + wanted.d / 2)
      : house ? house.door.clone() : ray.ray.intersectPlane(floor, new THREE.Vector3());
    hero.classList.add("has-moved");
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);

  // --- what the figure can do besides walking --------------------------------
  let carried: Loose | undefined;
  let wanted: Loose | undefined; // a brick clicked on, to fetch
  let sitting = false;
  let rise = 0; // vertical speed
  let jumps = 0;
  let flip = 0; // seconds of a flip left
  let apart = 0; // seconds of falling apart left
  const FLIP = 0.6;
  const APART = 3.4;
  const FLIGHT = 0.9; // seconds in the air on the way out
  const BACK = 0.6; // seconds to fly back together
  const over = (b: Loose, x: number, z: number, margin = 0.5) =>
    x > b.x - margin && x < b.x + b.w + margin && z > b.z - margin && z < b.z + b.d + margin;
  /** How high the soles are while walking over a point: on top of the studs, or flat on tiles. */
  const floorAt = (x: number, z: number) =>
    loose.reduce((top, b) => (b !== carried && over(b, x, z) ? Math.max(top, b.y + H + 0.2) : top), Math.max(land.surface(x, z) + (land.studded(x, z) ? 0.2 : 0), stash.top(x, z)));
  const smasher = smashing(scene, things, (x, z) => land.surface(x, z) + (land.studded(x, z) ? 0.2 : 0), (x, z) => land.blocked(x, z));
  let hooray = 0; // poses left with both arms up
  const land = terrain(seed, smasher.gone);
  /** A brick too high to step onto, where a figure standing here would be in it. */
  const inBrick = (x: number, z: number, feet: number) =>
    loose.some((b) => b !== carried && over(b, x, z, 0.9) && b.y + H > feet + 0.6 && b.y < feet + 5);
  const stash = secret(scene);
  /** The top of a plate, tile or loose brick at a point, without its studs. */
  const surfaceAt = (x: number, z: number) => {
    let top = land.surface(x, z);
    for (const b of loose) if (b !== carried && over(b, x, z, 0)) top = Math.max(top, b.y + H);
    return top;
  };
  const blocked = land.blocked;
  let seat: Seat | null = null;
  let stand: Seat | null = null; // where the feet click onto studs
  let still = 0; // seconds without moving
  let falling: { brick: Loose; time: number } | null = null; // one just put down
  const place = (b: Loose) => b.group.position.set(b.x + b.w / 2, b.y, b.z + b.d / 2);
  const overlap = (a: Loose, b: Loose) =>
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z) > 0.5;
  const topmost = (b: Loose) => !loose.some((o) => o !== b && o.y > b.y && overlap(o, b));
  const reachable = () =>
    loose
      .filter((b) => topmost(b) && Math.hypot(b.x + b.w / 2 - walker.position.x, b.z + b.d / 2 - walker.position.z) < 4.5)
      .sort((a, b) => b.y - a.y)[0];
  // A carried brick is part of the figure, resting on its hands, so it walks, jumps and flips
  // with it. In first person the figure is hidden, so the brick is held in view instead.
  const CARRY = -0.85; // how far the arms reach forward
  const hold = () => {
    const brick = carried!.group;
    if (first) {
      if (brick.parent !== scene) scene.add(brick), brick.scale.setScalar(1);
      brick.rotation.set(0, heading, 0);
      brick.position.set(
        walker.position.x + Math.sin(heading) * 4.2,
        walker.position.y + EYE - 3,
        walker.position.z + Math.cos(heading) * 4.2,
      );
      return;
    }
    if (brick.parent === body) return;
    for (const arm of me.arms) arm.rotation.x = CARRY;
    walker.updateWorldMatrix(true, true);
    const grip = new THREE.Box3();
    for (const hand of me.hands) grip.expandByObject(hand);
    const size = grip.getSize(new THREE.Vector3());
    const at = body.worldToLocal(grip.getCenter(new THREE.Vector3()));
    // Two studs wide fits between the hands; anything wider rests on top of them.
    const lift = carried!.w > 2 ? size.y / (2 * SCALE) - 0.15 : -H / (2 * SCALE);
    body.add(brick);
    brick.scale.setScalar(1 / SCALE);
    brick.rotation.set(0, 0, 0);
    brick.position.set(at.x, at.y + lift, Math.max(at.z + 0.15, 1.4)); // clear of the chest
  };
  const take = (b: Loose) => {
    carried = b;
    wanted = undefined;
    sitting = false;
    play("pick", 0.9);
  };
  // A brick rests on the highest thing under it, studs or tiles.
  const restingY = (x: number, z: number, w: number, d: number, self?: Loose) => {
    let y = loose.reduce((top, o) => (o !== self && o !== carried && overlap(o, { group: o.group, x, y: 0, z, w, d }) ? Math.max(top, o.y + H) : top), 0);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) y = Math.max(y, land.surface(x + i + 0.5, z + j + 0.5));
    return y;
  };
  // Put down just ahead, snapped to the studs, on top of whatever is there.
  const put = () => {
    const b = carried!;
    const x = Math.round(walker.position.x + Math.sin(heading) * 3.2 - b.w / 2);
    const z = Math.round(walker.position.z + Math.cos(heading) * 3.2 - b.d / 2);
    const y = restingY(x, z, b.w, b.d, b);
    if (land.taken(x, y, z, b.w, b.d)) return;
    Object.assign(b, { x, y, z });
    scene.add(b.group);
    b.group.scale.setScalar(1);
    b.group.rotation.set(0, 0, 0);
    place(b);
    carried = undefined;
    // It drops the last bit and clicks on.
    if (motionAllowed()) falling = { brick: b, time: 0 };
    else play("snap");
  };
  const grab = () => {
    if (apart) return;
    if (master.on) return;
    if (riding) return void (jumps || dismount());
    if (yard.on) return void yard.place();
    if (carried) return put();
    if (stash.opening) return;
    if (holding) return mount();
    if (boardNear()) return pickUp();
    if (guests.talk()) return play("click", 0.4, 0, 1.3);
    falling = null;
    const found = reachable();
    if (found) take(found);
    else if (dino.open()) return;
    else if (near) world.link(near)?.click();
  };
  // --- abilities ---------------------------------------------------------------
  const board = skateboard();
  // Rider and board tip together on the rig, about an axle, for ollies and manuals.
  const rig = new THREE.Group();
  rig.add(flipper, board.group);
  walker.add(rig);
  walker.rotation.order = "YXZ"; // so it can lean into a turn
  const ride = standing(0);
  let lean = 0;
  let tip = 0; // nose up is negative
  let slide = 0; // the board turned across the way it is going, braking
  let looked = 0; // seconds since the camera was last dragged
  let riding = false;
  let dancing = false;
  let five = 0; // poses left of a high five
  const raise = () => (flipper.position.y = MIDDLE + (riding ? DECK : 0));
  // The skateboard is hidden in town. It is parked behind a house until someone finds it,
  // carries it off and rides it; stepping off leaves it wherever that is.
  let holding = false;
  let found = false;
  const park = (x: number, z: number, turned: number) => {
    scene.add(board.group);
    board.group.visible = true;
    board.group.position.set(x, floorAt(x, z), z);
    board.group.rotation.set(0, turned, 0);
  };
  const settle = () => {
    body.position.x = body.position.z = 0;
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    tip = slide = lean = walker.rotation.z = 0;
    keys.delete("x");
    riding = false;
    hero.classList.remove("is-skating");
    raise();
  };
  const pickUp = () => {
    holding = true;
    found = true;
    goal = null;
    dancing = sitting = false;
    walker.add(board.group);
    board.group.position.set(0, 1.1, 1.5);
    board.group.rotation.set(0, Math.PI / 2, 0); // across the arms
    play("pick", 0.9);
    call(shout.dataset.held!);
  };
  const mount = () => {
    if (jumps) return;
    holding = false;
    riding = true;
    goal = null;
    Object.assign(ride, standing(heading));
    rig.add(board.group);
    board.group.position.set(0, 0, 0);
    board.group.rotation.set(0, 0, 0);
    hero.classList.add("is-skating");
    raise();
    (rise = 9), (jumps = 1); // a little hop on
    play("snap", 0.7);
  };
  /** Gets off, leaving the board where it is; the figure steps to whichever side is clear. */
  const dismount = () => {
    const { x, z } = walker.position;
    settle();
    park(x, z, heading);
    for (const side of [1, -1]) {
      const [sx, sz] = [x + Math.cos(heading) * 2.2 * side, z - Math.sin(heading) * 2.2 * side];
      if (blocked(sx, sz) || floorAt(sx, sz) > walker.position.y + 0.6) continue;
      walker.position.set(sx, walker.position.y, sz);
      break;
    }
    (rise = 9), (jumps = 1);
    play("snap", 0.7);
  };
  const drop = () => {
    holding = false;
    park(walker.position.x, walker.position.z, heading + Math.PI / 2);
  };
  const boardNear = () => !stash.hidden && !stash.opening && !riding && !holding && board.group.parent === scene && walker.position.distanceTo(board.group.position) < 4.5;
  /** Behind one of the houses at the back, out of sight from the start, under a bush. */
  const hide = () => {
    const put = (x: number, z: number) => {
      park(x, z, Math.PI / 2); // along the bush's tunnel, its ends turned from the camera
      stash.place(x, floorAt(x, z) - 0.2, z);
    };
    const facing = places.filter((p) => {
      const middle = new THREE.Box3().setFromObject(p.group).getCenter(new THREE.Vector3());
      return p.door.z - middle.z > 3;
    });
    const house = (facing.length ? facing : places)[seed % (facing.length || places.length)];
    const box = new THREE.Box3().setFromObject(house.group);
    const middle = box.getCenter(new THREE.Vector3());
    const behind = middle.clone().setZ(box.min.z - 5);
    for (let ring = 0; ring < 30; ring++)
      for (let turn = 0; turn < 12; turn++) {
        const x = Math.round(behind.x + Math.sin((turn / 12) * Math.PI * 2) * ring);
        const z = Math.round(behind.z + Math.cos((turn / 12) * Math.PI * 2) * ring);
        if ([-3, 0, 3].every((dx) => [-3, 0, 3].every((dz) => !blocked(x + dx, z + dz) && floorAt(x + dx, z + dz) <= 0.6))) return put(x, z);
      }
    put(0, -30);
  };
  // Finding it: the celebration plays, and the board ends up in your hands.
  const banner = world.ui.querySelector<HTMLElement>("[data-secret]")!;
  let closing = 0;
  let close = () => {};
  const announce = (kind: string, name: string, model: THREE.Object3D) => {
    clearTimeout(closing);
    close();
    banner.querySelector("small")!.textContent = kind;
    banner.querySelector("strong")!.textContent = name;
    banner.hidden = false;
    close = showcase(banner.querySelector<HTMLElement>("[data-diorama]")!, model);
    closing = window.setTimeout(() => ((banner.hidden = true), close(), (close = () => {})), 5500);
  };
  const unlock = () => {
    goal = null;
    dancing = sitting = false;
    found = true;
    wave = 0;
    proud = 3;
    heading = Math.atan2(board.group.position.x - walker.position.x, board.group.position.z - walker.position.z);
    stash.open(board.group, () => {
      board.group.rotation.set(0, 0, 0);
      pickUp();
    });
    announce(banner.dataset.secretFound!, banner.dataset.skateboard!, board.group);
  };
  const dance = () => {
    if (apart || jumps || riding || carried || holding) return;
    sitting = false;
    goal = null;
    dancing = !dancing;
    guests.dance(dancing);
    play("click", 0.6);
  };
  const highFive = () => {
    if (apart || jumps || carried || riding || holding) return;
    const partner = guests.highFive();
    if (!partner) return;
    dancing = sitting = false;
    heading = Math.atan2(partner.x - walker.position.x, partner.z - walker.position.z);
    five = 14;
    play("snap", 0.9, 0.25, 1.2);
  };
  // Smashes what is faced. By the pieces, the figure builds it back by hand. The bush hides the skateboard, and only this gets it out.
  const master = hands(scene);
  const smash = () => {
    if (apart || riding || master.on) return;
    if (stash.near(walker.position)) {
      if (carried) put();
      return unlock();
    }
    // By a pile, the same key builds it back.
    const heap = smasher.rebuild(walker.position.x, walker.position.z, 8);
    if (heap) return build(heap);
    const id = smasher.target(walker.position.x, walker.position.z, heading);
    if (!id) return;
    const thing = things.get(id)!;
    dancing = sitting = false;
    heading = Math.atan2((thing.x0 + thing.x1) / 2 - walker.position.x, (thing.z0 + thing.z1) / 2 - walker.position.z);
    proud = 1.2;
    smasher.smash(id);
  };
  const build = (heap: NonNullable<ReturnType<typeof smasher.rebuild>>) => {
    if (!motionAllowed()) return;
    const { x, z } = walker.position;
    const { thing, colours } = heap;
    if (carried) put();
    goal = null;
    wanted = undefined;
    dancing = sitting = false;
    keys.clear();
    heading = Math.atan2((thing.x0 + thing.x1) / 2 - x, (thing.z0 + thing.z1) / 2 - z);
    // The blur is in the colours of the arms and of what is being built.
    const own: THREE.Color[] = [];
    for (const arm of me.arms) arm.traverse((part) => part instanceof THREE.Mesh && !Array.isArray(part.material) && own.push(...(part.userData.colours ?? [(part.material as THREE.MeshStandardMaterial).color])));
    master.start(REBUILD + VISION / 2, colours.flatMap((c, i) => (own.length ? [c, own[i % own.length]] : [c])), VISION / 2);
  };
  /** Over the figure's usual pose: hands flying, hips bobbing, and a hop when it is done. */
  const work = (dt: number) => {
    if (!master.on) return;
    const now = master.update(dt, walker.position, heading, me.arms);
    if (now) {
      body.position.y = -MIDDLE + now.bob;
      body.rotation.set(now.lean, now.twist, 0);
    } else {
      body.rotation.set(0, 0, 0);
      proud = 1.2;
      hooray = 9;
      play("snap", 0.9, 0, 1.25);
    }
  };
  // --- building ----------------------------------------------------------------
  const yard = builder(scene, camera, { loose, restingY, taken: land.taken, topmost, who: () => walker.position, someone: (x, z) => guests.blocks(x, z) });
  const bar = world.ui.querySelector<HTMLElement>("[data-build-bar]")!;
  let taking = false; // a click takes a brick away instead of adding one
  const pressed = (attr: string, value: string) =>
    bar.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute(attr) === value)));
  const building = (on: boolean) => {
    if (on && (riding || apart || master.on)) return;
    if (on && carried) put();
    bar.hidden = !on;
    hero.classList.toggle("is-building", on);
    goal = null;
    if (on) yard.start();
    else yard.stop(), (taking = false), bar.querySelector("[data-build-remove]")!.setAttribute("aria-pressed", "false");
  };
  const removing = () => {
    taking = !taking;
    bar.querySelector("[data-build-remove]")!.setAttribute("aria-pressed", String(taking));
  };
  bar.addEventListener("click", (event) => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    const { buildShape, buildColour } = button.dataset;
    if (buildShape) yard.pick({ shape: Number(buildShape) }), pressed("data-build-shape", buildShape);
    else if (buildColour) yard.pick({ colour: buildColour }), pressed("data-build-colour", buildColour);
    else if ("buildTurn" in button.dataset) yard.rotate();
    else if ("buildRemove" in button.dataset) removing();
    else if ("buildDone" in button.dataset) return building(false);
    play("click", 0.3);
  });
  /** Where on the screen is being pointed at; the middle of it in first person. */
  const aimAt = (event?: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    if (!event || (first && document.pointerLockElement)) return yard.aim(0, 0);
    yard.aim(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
  };
  const buildHere = (event: PointerEvent) => {
    aimAt(event);
    if (taking || event.button === 2) yard.remove();
    else yard.place();
  };
  canvas.addEventListener("contextmenu", (event) => yard.on && event.preventDefault());
  canvas.addEventListener("pointermove", (event) => yard.on && aimAt(event));
  const photo = (on: boolean) => {
    hero.classList.toggle("is-photo", on);
    document.documentElement.classList.toggle("is-photo", on);
  };
  const snapshot = () => {
    renderer.render(scene, camera);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "jerrys-town.png" });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
    play("click");
  };
  // Tricks show their name for a moment.
  const shout = world.ui.querySelector<HTMLElement>("[data-skate-trick]")!;
  let shouted = 0;
  const call = (name: string) => {
    shout.textContent = name;
    shout.hidden = false;
    clearTimeout(shouted);
    shouted = window.setTimeout(() => (shout.hidden = true), name.length > 20 ? 2800 : 900);
  };
  const trick = (kind: Trick) => {
    if (!riding || apart) return;
    if (jumps === 0) (rise = 14), (jumps = 1);
    // Only on the way up, so the deck is back under the feet before landing.
    if (rise > 0 && motionAllowed() && board.trick(kind)) {
      play("click", 0.5, 0, kind === "flip" ? 1.3 : 1.05);
      call(kind === "flip" ? "Kickflip!" : "360 shove-it!");
      proud = 1.2;
    }
  };
  const actions: Record<string, () => void> = { smash, build: () => building(!yard.on), dance, five: highFive, photo: () => photo(true), shoot: snapshot, done: () => photo(false) };
  for (const button of world.ui.querySelectorAll<HTMLButtonElement>("[data-act]"))
    button.addEventListener("click", () => {
      button.closest("details")?.removeAttribute("open");
      hero.classList.add("has-moved");
      actions[button.dataset.act!]();
    });

  const jump = () => {
    if (apart || master.on) return;
    if (sitting) return void (sitting = false);
    if (riding) {
      // An ollie; asked again in the air, a kickflip.
      if (jumps === 0) (rise = 14), (jumps = 1), play("click", 0.5, 0, 0.7), call("Ollie");
      else trick("flip");
    } else if (jumps === 0) (rise = 15), (jumps = 1), play("click", 0.35, 0, 0.8);
    else if (jumps === 1) (rise = 11), (jumps = 2), (flip = motionAllowed() ? FLIP : 0), play("click", 0.4, 0, 1.2);
    hero.classList.add("has-moved");
  };
  // Sitting clicks the leg holes onto studs, so the figure shuffles to the nearest place that fits.
  const sit = () => {
    if (jumps || apart || riding || holding) return;
    dancing = false;
    if (sitting) sitting = false;
    else {
      const facing = first ? yaw + Math.PI : heading;
      seat = onBrick(facing) ?? seatNear(surfaceAt, blocked, walker.position, facing);
      if (!seat) return;
      sitting = true;
      heading = seat.heading;
      pace.set(0, 0, 0);
      hero.classList.add("has-moved");
    }
    goal = null;
    play("snap", 0.6, 0, 0.85);
  };
  // A brick close by makes a seat: the figure hops up, its leg holes onto the brick's studs.
  const onBrick = (facing: number) => {
    const away = (b: Loose) => Math.hypot(b.x + b.w / 2 - walker.position.x, b.z + b.d / 2 - walker.position.z);
    for (const b of loose.filter((b) => b !== carried && topmost(b) && away(b) < 4).sort((p, q) => away(p) - away(q))) {
      const top = { x: b.x + b.w / 2, y: b.y + H, z: b.z + b.d / 2 };
      for (const turn of [0, 1, -1, 2]) {
        const found = seatNear(surfaceAt, blocked, top, facing + (turn * Math.PI) / 2);
        if (found && Math.abs(found.y - top.y) < 0.01 && over(b, found.x, found.z, 0.5)) return found;
      }
    }
    return null;
  };
  const cheer = () => {
    if (!jumps && !apart) wave = 18;
  };
  // How far below its joint each piece reaches when turned (the figure's y points down).
  const corners = me.parts.map(({ group }) => {
    group.updateWorldMatrix(true, true);
    const back = group.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    group.traverse((node) => {
      const { geometry } = node as THREE.Mesh;
      if (!geometry) return;
      geometry.computeBoundingBox();
      box.union(geometry.boundingBox!.clone().applyMatrix4(back.clone().multiply(node.matrixWorld)));
    });
    if (box.isEmpty()) return [];
    return [box.min.x, box.max.x].flatMap((x) => [box.min.y, box.max.y].map((y) => ({ x, y })));
  });
  const reach = (i: number, spin: number) => Math.max(0, ...corners[i].map((c) => c.x * Math.sin(spin) + c.y * Math.cos(spin)));
  const lie: number[] = [];
  const high: number[] = [];
  const earth: number[] = []; // the ground where each piece comes down, in figure units
  /** Where every piece is, so long after breaking: out in an arc, one bounce, rest, and back.
   *  It is only asked on each new pose, so the flight moves in held steps, as in a brick film. */
  const tumble = () => {
    const t = APART - apart;
    const calm = !motionAllowed();
    const out = calm ? 1 : Math.min(1, t / FLIGHT);
    const home = apart < BACK ? (calm ? 1 : 1 - apart / BACK) : 0;
    const bounce = calm ? 0 : THREE.MathUtils.clamp((t - FLIGHT) / 0.3, 0, 1);
    me.parts.forEach((part, i) => {
      const where = out * (1 - home);
      part.group.position.lerpVectors(part.home, part.out, where);
      // A turn and a bit on the way, coming to rest on its side.
      part.group.rotation.z = (lie[i] + Math.sign(lie[i]) * Math.PI * 2) * out * (1 - home);
      // y points down, so up is less. No piece goes through the ground on the way.
      const ground = THREE.MathUtils.lerp(FEET, earth[i], where);
      if (!home) part.group.position.y = Math.min(part.group.position.y, ground - reach(i, part.group.rotation.z));
      part.group.position.y -= calm ? 0 : high[i] * Math.sin(Math.PI * out) + high[i] * 0.18 * Math.sin(Math.PI * bounce) + 30 * Math.sin(Math.PI * home);
    });
  };
  // Falls into its parts, the way a figure does, and clicks back together.
  const breakApart = () => {
    if (apart || jumps) return;
    if (riding) settle(), park(walker.position.x, walker.position.z, heading);
    else if (holding) drop();
    dancing = false;
    if (carried) put();
    if (carried) return; // nowhere to set the brick down
    apart = APART;
    play("break");
    sitting = false;
    // Thrown all around: each piece its own way, five to ten studs out, and it ends up lying
    // with its lowest point on whatever is there. A wall or a tree stops it short.
    me.root.updateWorldMatrix(true, false);
    me.parts.forEach((part, i) => {
      const spin = i % 2 ? Math.PI / 2 : -Math.PI / 2;
      lie[i] = spin;
      high[i] = 90 + Math.random() * 110;
      const turn = ((i + Math.random() * 0.6) / me.parts.length) * Math.PI * 2;
      let far = 100 + Math.random() * 110;
      let at: THREE.Vector3;
      do {
        part.out.set(part.home.x + Math.sin(turn) * far, 0, part.home.z + Math.cos(turn) * far);
        at = me.root.localToWorld(spot.copy(part.out));
        far -= 20;
      } while (blocked(at.x, at.z) && far > 0);
      earth[i] = FEET - (floorAt(at.x, at.z) - walker.position.y) * 20;
      part.out.y = earth[i] - reach(i, spin);
    });
  };
  world.ui.querySelector("[data-world-jump]")!.addEventListener("click", jump);
  world.ui.querySelector("[data-world-grab]")!.addEventListener("click", grab);
  hide();

  const marker = new THREE.Mesh(new THREE.TorusGeometry(1, 0.18, 8, 32), new THREE.MeshBasicMaterial({ color: "#f7ce33" }));
  marker.rotation.x = Math.PI / 2;
  scene.add(marker);

  // Neighbours and, if the site has a guest book, the figures visitors moved in.
  const gathering = places.find((p) => p.id === "visitors")!.door;
  const guests = visitors(hero.dataset.visitors, { scene, holder, camera, player: walker.position, scale: SCALE, home: gathering, chatter: JSON.parse(hero.dataset.chatter ?? "[]"), speech: JSON.parse(hero.dataset.speech ?? '{"replies":[],"bump":"","profile":{},"hall":{},"neighbours":[]}'), waving: () => wave > 0, free: (x, z) => !blocked(x, z) && floorAt(x, z) <= 0.6, floor: floorAt });
  world.ui.querySelector("[data-open-hall]")?.addEventListener("click", guests.hall);

  // Biscuit is parked: its code stays in biscuit.ts, and the switch brings it back.
  const BISCUIT = false;
  const dino = BISCUIT
    ? biscuit({ scene, holder, camera, player: walker.position, free: (x, z) => !blocked(x, z) && floorAt(x, z) <= 0.6, floor: floorAt })
    : { open: () => false, update: (_dt: number) => {} };

  // The pose changes on a slower clock than the picture: that is the brick-film look.
  let held = 0;
  let kicked = false; // whether this push has been heard
  let wheelie = false;
  let bonk = 0; // time left of the face after a crash
  let proud = 0; // and after a trick
  let turning = heading;
  let walking = false;
  let wave = 0;
  let idle = 0;
  let glance = 0;
  let phase = 0; // where in its stride the figure is
  let walked = 0; // ground covered since the last pose
  let landing = 0; // poses left of taking a landing
  const pose = () => {
    const calm = !motionAllowed();
    if (apart) tumble();
    const stride = walking && !jumps && !sitting && !riding;
    // The stride is measured along the ground, so the feet keep up with it instead of sliding.
    const was = phase;
    phase = stride ? phase + (Math.min(walked, STRIDE * 0.45) / STRIDE) * Math.PI : 0;
    walked = 0;
    const swing = Math.sin(phase) * SWING;
    // Coming down from a jump, the legs kick forward for a moment to take the landing.
    const crouch = !jumps && !sitting && landing > 0;
    landing = Math.max(0, landing - 1);
    wave = walking ? 0 : Math.max(0, wave - 1);
    // Negative turns a limb forwards. Legs: walking, tucked up in the air, or out when sitting.
    const legs = sitting ? [-Math.PI / 2, -Math.PI / 2] : jumps ? (rise > 0 ? [-0.9, -0.5] : [-0.3, 0.3]) : crouch ? [-0.65, -0.65] : [swing, -swing];
    const arms = carried || holding ? [CARRY, CARRY] : jumps ? [-2.6, -2.6] : sitting ? [-0.5, -0.5] : [-swing * 0.85, swing * 0.85];
    if (wave && !carried) arms[1] = -2.5 + (wave % 4 < 2 ? 0.25 : -0.25);
    // On the board, the stance decides the limbs and which way the body faces.
    const stance = riding ? onBoard(ride, performance.now() / 1000, { air: jumps > 0, manual: wheelie, landing: landing > 0 }) : null;
    if (stance) legs.splice(0, 2, ...stance.legs), arms.splice(0, 2, ...stance.arms);
    // Dancing goes on a beat of four: an arm up in turn, hips swinging.
    const beat = Math.floor(performance.now() / 250) % 4;
    if (dancing) arms.splice(0, 2, beat % 2 ? -2.7 : -0.6, beat % 2 ? -0.6 : -2.7);
    if (five > 0) (five--, (arms[1] = -2.4));
    if (hooray > 0) (hooray--, (arms[0] = arms[1] = hooray > 6 ? -1.6 : -2.7));
    // Building, the arms work away at it.
    me.face.show(
      apart || bonk > 0 ? "surprised" : wave || five > 0 || dancing || proud > 0 || flip > 0 ? "happy" : (riding && ride.speed > 8) || yard.on ? "focused" : "rest",
      false,
      performance.now() / 1000,
    );
    me.legs.forEach((leg, i) => (leg.rotation.x = legs[i]));
    me.arms.forEach((arm, i) => (arm.rotation.x = arms[i]));
    // A flip turns in held steps too.
    flipper.rotation.x = flip > 0 ? (Math.ceil((1 - flip / FLIP) * 7) / 7) * Math.PI * 2 : 0;
    // Stiff legs lower the hips as they spread, and the body rocks from foot to foot.
    // Sitting lowers the hip axle until the backs of the legs rest on the surface.
    const drop = sitting ? (LEG / 20) * SCALE - UNDER : (LEG / 20) * SCALE * (1 - Math.cos(crouch ? 0.65 : stride ? swing : 0));
    body.position.y = -MIDDLE - (calm && !sitting ? 0 : drop);
    // The hips turn with each step while the head stays on course, and a run leans in.
    const twist = calm || !stride ? 0 : Math.sin(phase) * 0.09;
    if (!stance) body.rotation.set(calm || !stride || !keys.has("shift") ? 0 : 0.12, twist, calm || !stride ? 0 : Math.sin(phase) * 0.035);
    if (dancing) body.rotation.set(0, [0.5, 0, -0.5, 0][beat], beat % 2 ? 0.08 : -0.08);
    // A footstep each time a leg reaches the end of its swing.
    if (stride && !riding && Math.floor(phase / Math.PI + 0.5) !== Math.floor(was / Math.PI + 0.5)) play(Math.sin(phase) > 0 ? "step1" : "step2", 0.28);
    idle = walking ? 0 : idle + 1;
    if (idle % 30 === 29 && !calm) glance = [-0.7, 0, 0.7][Math.floor(Math.random() * 3)];
    if (walking) glance = 0;
    if (stance) {
      // The pushing foot is heard as it meets the ground.
      const driving = ride.pushing && !jumps && stance.legs[0] > 0.6;
      if (driving && !kicked) play("step2", 0.35);
      kicked = driving;
      // From one stance to the other takes a couple of poses rather than none.
      body.position.x += (stance.x - body.position.x) * 0.65;
      body.position.z += (stance.z - body.position.z) * 0.65;
      body.rotation.set(0, body.rotation.y + (stance.yaw - body.rotation.y) * 0.65, 0);
    }
    // Sideways on the board, the head still looks where it is going.
    for (const turned of me.look) turned.rotation.y = stance ? body.rotation.y : glance - twist;
    // Doors swing open in held steps as someone walks up.
    for (const p of places) {
      const to = p.id === near ? 1.9 : 0;
      const gap = to - p.hinge.rotation.y;
      if (!gap) continue;
      if (p.hinge.rotation.y === 0) play("pick", 0.45, 0, 0.75);
      p.hinge.rotation.y = calm || Math.abs(gap) < 0.4 ? to : p.hinge.rotation.y + Math.sign(gap) * 0.4;
      p.inside.visible = p.hinge.rotation.y !== 0;
    }
  };

  // Shadows follow the held poses rather than every frame, and quality steps down if need be.
  renderer.shadowMap.autoUpdate = false;
  const sun = scene.children.find((c): c is THREE.DirectionalLight => c instanceof THREE.DirectionalLight && c.castShadow)!;
  let studScale = 0;
  const sharpness = (level: number) => {
    const { ratio, shadows } = LEVELS[level];
    renderer.setPixelRatio(Math.min(devicePixelRatio, ratio));
    sun.shadow.mapSize.set(shadows, shadows);
    resize();
  };
  const castShadows = cachedShadows(renderer, scene, sun);
  const watch = governor();
  sharpness(0);
  let drawn = 0; // when the last frame was
  let active = 0; // when something last happened: a touch, a key, or the camera moving
  const lastSeen = new THREE.Vector3();
  for (const type of ["pointerdown", "pointermove", "wheel", "keydown", "keyup"])
    addEventListener(type, () => (active = performance.now()), { capture: true, passive: true });
  let away = false; // scrolled out of sight
  new IntersectionObserver(([entry]) => (away = !entry.isIntersecting)).observe(holder);
  let shaded = 0; // seconds since the shadows were redone
  const clock = new THREE.Clock();
  const direction = new THREE.Vector3();
  const before = new THREE.Vector3();
  const at0 = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const gaze3 = new THREE.Vector3();
  let blend = 0; // 0 outside, 1 behind the figure's eyes
  const pace = new THREE.Vector3();
  renderer.setAnimationLoop((time) => {
    // A 120 Hz screen needs no more than 60, and nothing moves behind an open window.
    // Left alone, it redraws half as often: only the neighbours and blinks are moving then.
    if (camera.position.distanceToSquared(lastSeen) > 1e-4) active = time;
    const resting = time - active > 2000;
    if (away || time - drawn < 1000 / (resting ? 32 : 66) || document.querySelector("dialog[open]")) return;
    lastSeen.copy(camera.position);
    drawn = time;
    const since = clock.getDelta();
    // The slower pace at rest says nothing about the machine.
    const slower = resting ? null : watch(since);
    if (slower !== null) sharpness(slower);
    const dt = Math.min(since, 0.05);
    let x = 0;
    let z = 0;
    for (const k of keys) if (moves[k]) (x += moves[k][0]), (z += moves[k][1]);
    if (stick) (x += stick.dx), (z -= stick.dy);
    if (first && !riding) {
      const turn = (keys.has("arrowright") ? 1 : 0) - (keys.has("arrowleft") ? 1 : 0);
      yaw -= turn * 2.2 * dt;
      x -= turn;
    } else if (!first) {
      yaw = free ? controls.azimuthAngle : now.yaw;
    }
    const forward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    direction.set(forward.x * z - forward.z * x, 0, forward.z * z + forward.x * x);
    if (riding) direction.set(0, 0, 0); // the board is steered below, its own way
    if (!keys.size && !stick && goal) {
      direction.set(goal.x - walker.position.x, 0, goal.z - walker.position.z);
      if (direction.length() < (wanted ? 3.2 : riding ? 3 : 0.3)) {
        if (wanted && topmost(wanted) && !carried) {
          heading = Math.atan2(direction.x, direction.z);
          take(wanted);
        }
        goal = null;
        direction.set(0, 0, 0);
      }
    }
    if (apart || sitting) direction.set(0, 0, 0);
    if (dancing && direction.lengthSq() > 0) (dancing = false), guests.dance(false);
    smasher.update(dt, walker.position);
    if (master.on) (goal = null), keys.clear(), pace.set(0, 0, 0), (rise = jumps = 0);
    if (yard.on && first && document.pointerLockElement) yard.aim(0, 0);
    let moved = false;
    before.copy(walker.position);
    if (direction.lengthSq() > 1) direction.normalize();
    else if (!first) direction.normalize();
    if (riding) {
      // The keys steer the board itself; a clicked spot is steered to.
      let push = z > 0;
      let steer = -x;
      if (!keys.size && !stick && goal) {
        const off = Math.atan2(goal.x - walker.position.x, goal.z - walker.position.z) - ride.heading;
        push = true;
        steer = THREE.MathUtils.clamp(Math.atan2(Math.sin(off), Math.cos(off)) * 2, -1, 1);
      }
      const was = ride.heading;
      drive(ride, { push, brake: z < 0, steer }, dt);
      heading = ride.heading;
      if (first) yaw += Math.atan2(Math.sin(heading - was), Math.cos(heading - was));
      direction.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(dt * ride.speed);
      const at = walker.position;
      if (ride.speed > 0.05) {
        // The hitbox is the deck itself: its middle and near each end, each about two studs wide.
        const fits = (x: number, z: number, turned: number) =>
          [-1.6, 0, 1.6].every((along) => {
            const [px, pz] = [x + Math.sin(turned) * along, z + Math.cos(turned) * along];
            return !blocked(px, pz) && floorAt(px, pz) <= at.y + 0.6 && !inBrick(px, pz, at.y) && !guests.hit(px, pz, 1.7, at.x, at.z);
          });
        const [nx, nz] = [at.x + direction.x, at.z + direction.z];
        if (fits(nx, nz, ride.heading) || (!fits(at.x, at.z, ride.heading) && !blocked(nx, nz))) (at.x = nx), (at.z = nz), (moved = true);
        else {
          // Glance along a wall where it can, rather than stopping dead.
          const along = [[nx, at.z, direction.x], [at.x, nz, direction.z]].sort((p, q) => Math.abs(q[2]) - Math.abs(p[2]))
            .find(([x, z, by]) => Math.abs(by) > Math.abs(direction.length() * 0.35) && fits(x, z, ride.heading));
          if (along) (at.x = along[0]), (at.z = along[1]), (ride.speed *= 1 - dt * 3), (moved = true);
          else {
            if (ride.speed > 3) play("snap", 0.5, 0, 0.7), (bonk = 0.6);
            (ride.speed = 0), (goal = null);
          }
        }
      }
      if (moved) hero.classList.add("has-moved");
    }
    // A short run-up and stop, so steps don't start and end with a jerk.
    pace.lerp(direction, 1 - Math.exp(-dt * 12));
    if (riding) pace.set(0, 0, 0);
    direction.copy(pace).multiplyScalar(dt * SPEED * (keys.has("shift") ? 1.7 : 1));
    if (pace.lengthSq() > 0.02) {
      const at = walker.position;
      // A brick higher than a small step has to be jumped onto.
      // Someone already inside a brick, having dropped beside it, may still walk out.
      const free = (x: number, z: number) =>
        (!blocked(x, z) || blocked(at.x, at.z)) && floorAt(x, z) <= at.y + 0.6 && !guests.blocks(x, z) && (!inBrick(x, z, at.y) || inBrick(at.x, at.z, at.y));
      if (free(at.x + direction.x, at.z)) (at.x += direction.x), (moved ||= Math.abs(direction.x) > 0.01);
      if (free(at.x, at.z + direction.z)) (at.z += direction.z), (moved ||= Math.abs(direction.z) > 0.01);
      if (!moved) goal = null;
      if (!first) heading = Math.atan2(direction.x, direction.z);
      if (moved) hero.classList.add("has-moved");
    } else {
      pace.set(0, 0, 0);
    }
    if (first && !sitting && !riding && !apart) heading = yaw + Math.PI;
    // Only the limbs are held in poses; turning is smooth, so steering feels direct.
    const off = Math.atan2(Math.sin(heading - turning), Math.cos(heading - turning));
    turning += off * (1 - Math.exp(-dt * 16));
    walker.rotation.y = turning;
    if (riding) {
      const ease = (rate: number) => 1 - Math.exp(-dt * rate);
      const manual = keys.has("x") && !jumps && ride.speed > 2;
      lean += ((!jumps ? -ride.turn * (ride.speed / MAX) * 0.14 : 0) - lean) * ease(8);
      walker.rotation.z = lean;
      // Nose up leaving the ground and in a manual, a little down coming in.
      tip += ((manual ? -0.32 : !jumps ? 0 : rise > 5 ? -0.35 : rise < -6 ? 0.14 : 0) - tip) * ease(18);
      slide += ((ride.braking && ride.speed > 6 ? 1.15 : 0) - slide) * ease(12);
      const axle = tip < 0 ? -1.48 : 1.48; // it tips about the wheels that stay down
      rig.rotation.set(tip, slide, 0);
      rig.position.set(0, axle * Math.sin(tip), axle * (1 - Math.cos(tip)));
      board.update(dt, ride.speed * dt);
      if (manual && !wheelie) call("Manual");
      wheelie = manual;
      // The camera swings in behind, unless it is being looked around with.
      if (auto && !free && looked > 2 && ride.speed > 3) {
        const behind = ride.heading + Math.PI - want.yaw;
        want.yaw += Math.atan2(Math.sin(behind), Math.cos(behind)) * ease(1.6);
      }
    }
    walking = moved;
    looked += dt;
    // Third person: swing round behind the way the figure walks. Walking towards the camera
    // leaves it be, or it would spin right round.
    if (auto && moved && !riding && !free && !first && looked > 1.2) {
      const behind = heading + Math.PI - want.yaw;
      const turn = Math.atan2(Math.sin(behind), Math.cos(behind));
      const ease = 1 - Math.exp(-dt * 1.8);
      if (Math.abs(turn) < 2.5) want.yaw += turn * ease;
      want.pitch += (CHASE.pitch - want.pitch) * ease;
      if (!zoomed) want.distance += (CHASE.distance - want.distance) * ease;
    }
    if (moved) walked += Math.hypot(walker.position.x - before.x, walker.position.z - before.z);
    // Gravity, and landing on whatever is below.
    const under = floorAt(walker.position.x, walker.position.z);
    if (master.on) {
      stand = null;
    } else if (sitting && seat) {
      const glide = motionAllowed() ? 1 - Math.exp(-dt * 16) : 1;
      walker.position.lerp(spot.set(seat.x, seat.y, seat.z), glide);
      if (walker.position.distanceTo(spot) < 0.01) walker.position.copy(spot);
    } else if (jumps || walker.position.y > under + 0.7) {
      // Only a real drop counts as being in the air: a step from studs to tiles is not a jump.
      rise -= 40 * dt;
      walker.position.y += rise * dt;
      if (!jumps) jumps = 1; // walked off an edge
      if (walker.position.y <= under && rise <= 0) {
        walker.position.y = under;
        rise = jumps = flip = 0;
        landing = motionAllowed() ? 2 : 0;
        if (riding) play("snap", 0.8, 0, 0.8);
        else play("step1", 0.7, 0, 0.8);
      }
    } else if (!stand) walker.position.y = under;
    // Standing still on studs, the feet click onto them, the way a real figure stands.
    still = master.on || moved || goal || keys.size || jumps || sitting || apart || first || carried || riding ? 0 : still + dt;
    if (!still) stand = null;
    else if (still > 0.25 && !stand) {
      const spot = seatNear(surfaceAt, blocked, at0.copy(walker.position).setY(walker.position.y - 0.2), heading, 0);
      if (spot && land.studded(spot.x, spot.z)) (stand = spot), (heading = spot.heading), play("click", 0.25);
    }
    if (stand) walker.position.lerp(spot.set(stand.x, stand.y, stand.z), motionAllowed() ? 1 - Math.exp(-dt * 12) : 1);
    if (falling) {
      const { brick } = falling;
      falling.time += dt / 0.18;
      brick.group.position.y = brick.y + 1.4 * Math.max(0, 1 - falling.time ** 2);
      if (falling.time >= 1) (falling = null), play("snap", 1, 0, brick.y ? 1.15 : 1);
    }
    flip = Math.max(0, flip - dt);
    bonk = Math.max(0, bonk - dt);
    proud = Math.max(0, proud - dt);
    // Coming across the board for the first time.
    if (!found && stash.near(walker.position)) (found = true), call(shout.dataset.found!);
    stash.update(dt, walker.position);
    if (apart) {
      apart = Math.max(0, apart - dt);
      if (!apart) for (const part of me.parts) part.group.position.copy(part.home), (part.group.rotation.z = 0);
    }
    held += dt;
    if (held >= POSE) {
      held %= POSE;
      pose();
    }
    work(dt);
    marker.visible = !!goal;
    if (goal) marker.position.set(goal.x, 0.45, goal.z);

    if (carried) hold();
    const here = places.find((p) => !smasher.gone.has(p.id) && Math.hypot(walker.position.x - p.door.x, walker.position.z - p.door.z) < 3.5)?.id;
    if (here !== near) {
      near = here;
      world.show(here);
      if (here) wave = 16;
    }

    const at = walker.position;
    // The free camera glides along with a walk; the following one is simply kept behind.
    if (free) {
      if (moved) {
        controls.getTarget(aim).add(from.copy(at).sub(before).setY(0));
        void controls.moveTo(aim.x, aim.y, aim.z, true);
      }
      controls.update(dt);
      controls.getTarget(middle, false);
    } else follow(dt);
    // Going into first person and back is a short flight, not a cut.
    blend = motionAllowed() ? THREE.MathUtils.clamp(blend + (first ? dt : -dt) / 0.4, 0, 1) : first ? 1 : 0;
    const mix = blend * blend * (3 - 2 * blend);
    if (mix > 0) {
      eye.set(at.x, at.y - 0.3 + EYE + (riding ? DECK : 0), at.z);
      gaze3.set(at.x + forward.x * Math.cos(pitch) * 10, eye.y + Math.sin(pitch) * 10, at.z + forward.z * Math.cos(pitch) * 10);
      camera.position.lerp(eye, mix);
      camera.lookAt(aim.copy(middle).lerp(gaze3, mix));
      // A flip takes the view over with it, once round, head first.
      if (first && flip > 0) camera.rotateX(-(1 - flip / FLIP) * Math.PI * 2);
    }
    const fov = THREE.MathUtils.lerp(orbitFov, FOV_FIRST, mix);
    if (camera.fov !== fov) (camera.fov = fov), camera.updateProjectionMatrix();
    const scale = canvas.height / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    if (scale !== studScale) studsFor((studScale = scale));
    // Through its own eyes the figure is left out, but not the board, or its pieces once apart.
    flipper.visible = mix < 0.7 || apart > 0;
    guests.update(dt);
    dino.update(dt);
    shaded += dt;
    if (shaded >= 1 / 30 || !sun.shadow.map) (shaded = 0), castShadows(camera);
    renderer.render(scene, camera);
  });
}
