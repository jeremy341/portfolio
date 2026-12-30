// The brick figure: real minifigure part shapes (public/lego/parts.json), assembled at the
// same offsets as the real pieces. Units are LDraw units: 20 to a stud, -y is up, -z is front.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { motionAllowed } from "./motion";

const SCALE = 1 / 24;
/** Height of the feet below the torso's origin, in LDraw units. */
const FEET = 72;

type Draw = (g: CanvasRenderingContext2D) => void;

function canvasTexture(width: number, height: number, draw: Draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** My face: thick brows, heavy-lidded eyes, moustache and chin beard. The glasses are 3D. */
const drawFace: Draw = (g) => {
  g.lineCap = g.lineJoin = "round";
  const ink = "#120c0a";
  for (const x of [184, 328]) {
    g.fillStyle = "#f3ece6";
    g.beginPath();
    g.ellipse(x, 110, 25, 14, 0, 0, 7);
    g.fill();
    g.fillStyle = ink;
    g.beginPath();
    g.arc(x, 111, 13, 0, 7);
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(x + 5, 107, 4, 0, 7);
    g.fill();
    // The lid sits a little low.
    g.strokeStyle = ink;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x - 26, 102);
    g.quadraticCurveTo(x, 94, x + 26, 102);
    g.stroke();
  }
  g.strokeStyle = ink;
  g.lineWidth = 15;
  for (const [x, side] of [[184, -1], [328, 1]]) {
    g.beginPath();
    g.moveTo(x - side * 32, 60);
    g.quadraticCurveTo(x, 46, x + side * 38, 62);
    g.stroke();
  }
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(214, 178);
  g.quadraticCurveTo(236, 162, 256, 169);
  g.quadraticCurveTo(276, 162, 298, 178);
  g.stroke();
  g.fillStyle = "#a0534c";
  g.beginPath();
  g.moveTo(222, 188);
  g.quadraticCurveTo(256, 178, 290, 186);
  g.quadraticCurveTo(258, 214, 222, 188);
  g.fill();
  g.fillStyle = ink;
  g.beginPath();
  g.moveTo(234, 222);
  g.quadraticCurveTo(256, 214, 278, 222);
  g.quadraticCurveTo(272, 248, 256, 248);
  g.quadraticCurveTo(240, 248, 234, 222);
  g.fill();
};

/** Black rectangular frames that wrap round the head, with arms running back to the ears. */
function glasses(material: THREE.Material) {
  const made = new THREE.Group();
  const onHead = (x: number, y: number, radius = 14.1) => new THREE.Vector3(x, y + 1.1, -Math.sqrt(radius * radius - x * x));
  const tube = (points: THREE.Vector3[], thickness: number, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(points, closed, "catmullrom", 0.2);
    const piece = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, thickness, 10, closed), material);
    piece.castShadow = true;
    made.add(piece);
  };
  for (const side of [-1, 1]) {
    const corners = [[1.3, 6.4], [2.4, 5.6], [8.4, 5.6], [9.6, 6.6], [9.6, 10.8], [8.4, 11.9], [2.4, 11.9], [1.3, 10.8]];
    tube(corners.map(([x, y]) => onHead(x * side, y)), 0.62, true);
    const arm = [0.75, 1.05, 1.4, 1.72].map((angle) => new THREE.Vector3(Math.sin(angle) * 14.1 * side, 8.1, -Math.cos(angle) * 14.1));
    tube([onHead(9.6 * side, 6.9), ...arm], 0.55);
  }
  tube([onHead(-1.4, 7.4), onHead(0, 6.8, 14.3), onHead(1.4, 7.4)], 0.5);
  return made;
}

export async function build(figure: HTMLElement) {
  const stage = figure.querySelector<HTMLElement>(".brick-stage")!;
  const response = await fetch("/lego/parts.json");
  if (!response.ok) throw new Error(String(response.status));
  const shapes: Record<string, THREE.BufferGeometry> = {};
  for (const [id, packed] of Object.entries((await response.json()) as Record<string, string>)) {
    // Each shape is base64 of 16-bit coordinates in fiftieths of a unit.
    const ints = new Int16Array(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(ints, (v) => v / 50), 3));
    shapes[id] = toCreasedNormals(geometry, 0.6);
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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

  const plastic = (color: string) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const skin = plastic("#5f3109");
  // LEGO's own colours, as LDraw lists them.
  const black = plastic("#1b2a34");
  const jeans = plastic("#19325a");
  const hoodie = black.clone();
  hoodie.side = THREE.DoubleSide;
  const frames = plastic("#0b0b0c");
  const hairPlastic = new THREE.MeshPhysicalMaterial({ color: "#141211", roughness: 0.55, clearcoat: 0.15, side: THREE.DoubleSide });
  const plate = plastic("#d8d0c0");

  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const made = new THREE.Group();
    made.position.set(x, y, z);
    parent.add(made);
    return made;
  };
  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const made = new THREE.Mesh(geometry, material);
    made.castShadow = made.receiveShadow = true;
    parent.add(made);
    return made;
  };
  const upright = (y: number) => {
    const made = group(scene, 0, y, 0);
    made.rotation.x = Math.PI;
    made.scale.setScalar(SCALE);
    return made;
  };

  // A small studded baseplate, at the real stud spacing.
  const floor = upright(0);
  mesh(floor, new THREE.BoxGeometry(120, 8, 80), plate).position.y = 4;
  const stud = new THREE.CylinderGeometry(6, 6, 4, 24);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) mesh(floor, stud, plate).position.set(-50 + i * 20, -2, -30 + j * 20);

  const me = upright(FEET * SCALE + 0.02);
  const parts: { group: THREE.Group; home: THREE.Vector3; out: THREE.Vector3 }[] = [];
  /** A body part: where it sits, and how far it drifts when the figure is taken apart. */
  const part = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => {
    const made = group(me, x, y, z);
    parts.push({ group: made, home: made.position.clone(), out: new THREE.Vector3(x + dx, y + dy, z + dz) });
    return made;
  };
  const decal = (texture: THREE.Texture) =>
    new THREE.MeshPhysicalMaterial({ map: texture, transparent: true, roughness: 0.3, clearcoat: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  const torso = part(0, 0, 0, 0, -18, 0);
  // The torso is LEGO's printed hoodie: each print colour comes as its own set of faces.
  const inks: Record<string, string> = { "0": "#1b2a34", "2": "#00852b", "15": "#f4f4f4", "80": "#767676" };
  mesh(torso, shapes["973puf"], hoodie);
  // Yellow is LEGO's stand-in for skin on a print, so the neckline takes my skin colour.
  mesh(torso, shapes["973puf:14"], skin);
  for (const [code, color] of Object.entries(inks)) {
    const faces = shapes[`973puf:${code}`];
    if (!faces) continue;
    const ink = plastic(color);
    ink.side = THREE.DoubleSide;
    mesh(torso, faces, ink);
  }
  mesh(torso, shapes["15428"], hoodie);
  const head = part(0, -24, 0, 0, -44, 0);
  const neck = group(head);
  mesh(neck, shapes["3626c"], skin);
  const face = mesh(neck, new THREE.CylinderGeometry(13.08, 13.08, 17, 48, 1, true, -1.25, 2.5), decal(canvasTexture(512, 256, drawFace)));
  face.castShadow = false;
  face.position.y = 10.5;
  face.rotation.x = Math.PI;
  const specs = group(part(0, -24, 0, 0, -44, -22));
  specs.add(glasses(frames));
  const hair = group(part(0, -24, 0, 0, -74, 0));
  mesh(hair, shapes["7195"], hairPlastic);

  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const swing = group(part(side * 15.55, 8, 0, side * 30, -18, 0));
    arms.push(swing);
    mesh(swing, shapes[side < 0 ? "3818" : "3819"], black).rotation.z = side < 0 ? 0.172 : -0.172;
    const hand = mesh(swing, shapes["3820"], skin);
    const k = side < 0 ? 1 : -1;
    hand.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().set(0.985, 0.123 * k, -0.12 * k, 0, -0.17 * k, 0.71, -0.696, 0, 0, 0.707, 0.707, 0, 0, 0, 0, 1),
    );
    hand.position.set(side * 8.15, 17.8, -10);
  }
  mesh(part(0, 32, 0, 0, -4, 0), shapes["3815"], jeans);
  for (const side of [-1, 1]) {
    const leg = part(0, 44, 0, side * 20, 8, 0);
    mesh(leg, shapes[side < 0 ? "3816" : "3817"], jeans);
  }

  // Dragging turns the figure. The wheel and vertical swipes stay with the page.
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false, minPolarAngle: 0.9, maxPolarAngle: 1.5, autoRotateSpeed: 1 });
  renderer.domElement.style.touchAction = "pan-y";
  controls.autoRotate = motionAllowed();

  let apart = false;
  let distance = 13;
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
    distance = apart ? 20 : 13;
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
  const frame = () => {
    const delta = Math.min(clock.getDelta(), 0.05);
    const ease = motionAllowed() ? 1 - Math.exp(-delta * 6) : 1;
    for (const { group: piece, home, out } of parts) piece.position.lerp(apart ? out : home, ease);
    waving = Math.max(0, waving - delta);
    const raise = waving && !apart ? -2.5 + Math.sin(waving * 11) * 0.3 : 0;
    arms[1].rotation.x += (raise - arms[1].rotation.x) * ease;
    const look = apart || !motionAllowed() ? 0 : pointer * 0.7;
    for (const turned of [neck, hair, specs]) turned.rotation.y += (look - turned.rotation.y) * ease;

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
