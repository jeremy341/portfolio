// The figure on the About page, which can be turned, taken apart and made to wave.
import { studded } from "./bricks";
import * as THREE from "three";
import { idle } from "./idle";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { FEET, loadShapes, makeFigure } from "./figure";
import { motionAllowed } from "./motion";

const SCALE = 1 / 24;

export async function build(figure: HTMLElement) {
  const stage = figure.querySelector<HTMLElement>(".brick-stage")!;
  const shapes = await loadShapes();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8578, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(5, 10, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 8, bottom: -4 });
  scene.add(sun);

  const { root: me, parts, arms, look: heads, face, plastic, mesh, group } = makeFigure(shapes);
  const plate = plastic("#4b9f4a");
  const upright = (y: number) => {
    const made = group(scene, 0, y, 0);
    made.rotation.x = Math.PI;
    made.scale.setScalar(SCALE);
    return made;
  };

  // A small studded baseplate, at the real stud spacing.
  const floor = upright(0);
  mesh(floor, new THREE.BoxGeometry(120, 8, 80), plate).position.y = 4;
  const stud = new THREE.CylinderGeometry(6, 6, 4, 24).rotateX(Math.PI);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) mesh(floor, stud, studded(plate)).position.set(-50 + i * 20, -2, -30 + j * 20);

  me.rotation.x = Math.PI;
  me.scale.setScalar(SCALE);
  me.position.y = FEET * SCALE + 0.02;
  scene.add(me);

  // Dragging turns the figure. The wheel and vertical swipes stay with the page.
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false, minPolarAngle: 0.9, maxPolarAngle: 1.5, autoRotateSpeed: 1 });
  renderer.domElement.style.touchAction = "pan-y";
  controls.autoRotate = motionAllowed();

  let apart = false;
  let distance = 15;
  let height = 2.1;
  let waving = 0;
  let turnTo: number | null = null;
  let pointer = 0;
  controls.target.set(0, height, 0);
  camera.position.set(0, height + 2.4, distance);
  controls.addEventListener("start", () => {
    controls.autoRotate = false;
    turnTo = null;
  });
  stage.addEventListener("pointermove", (event) => {
    const box = stage.getBoundingClientRect();
    pointer = (event.clientX - box.left) / box.width - 0.5;
  });
  stage.addEventListener("pointerleave", () => (pointer = 0));

  const button = (name: string) => figure.querySelector<HTMLButtonElement>(`[data-brick-${name}]`)!;
  button("turn").addEventListener("click", () => {
    controls.autoRotate = false;
    turnTo = (turnTo ?? controls.getAzimuthalAngle()) + Math.PI;
  });
  button("apart").addEventListener("click", () => {
    apart = !apart;
    button("apart").setAttribute("aria-pressed", String(apart));
    controls.autoRotate = false;
    distance = apart ? 21 : 15;
    height = apart ? 3.3 : 2.1;
  });
  button("wave").addEventListener("click", () => (waving = 2.4));

  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = stage;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  }).observe(stage);

  const clock = new THREE.Clock();
  const offset = new THREE.Vector3();
  const spot = new THREE.Spherical();
  const still = idle(30);
  const frame = (time: number) => {
    if (still(time)) return;
    face.show(waving > 0 ? "happy" : "rest", false, performance.now() / 1000);
    const delta = Math.min(clock.getDelta(), 0.05);
    const ease = motionAllowed() ? 1 - Math.exp(-delta * 6) : 1;
    for (const { group: piece, home, out } of parts) piece.position.lerp(apart ? out : home, ease);
    waving = Math.max(0, waving - delta);
    const raise = waving && !apart ? -2.5 + Math.sin(waving * 11) * 0.3 : 0;
    arms[1].rotation.x += (raise - arms[1].rotation.x) * ease;
    const look = apart || !motionAllowed() ? 0 : pointer * 0.7;
    for (const turned of heads) turned.rotation.y += (look - turned.rotation.y) * ease;

    controls.target.y += (height - controls.target.y) * ease;
    spot.setFromVector3(offset.copy(camera.position).sub(controls.target));
    spot.radius += (distance - spot.radius) * ease;
    if (turnTo !== null) {
      const left = turnTo - spot.theta;
      // The shortest way round, since the angle wraps at half a turn.
      const short = Math.atan2(Math.sin(left), Math.cos(left));
      spot.theta += short * ease;
      if (Math.abs(short) < 0.01) turnTo = null;
    }
    camera.position.setFromSpherical(spot).add(controls.target);
    controls.update(delta);
    renderer.render(scene, camera);
  };

  // Only draws while the figure is on screen.
  new IntersectionObserver(([entry]) => {
    clock.getDelta();
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  }).observe(stage);
}
