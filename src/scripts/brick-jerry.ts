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

const drawFace: Draw = (g) => {
  g.fillStyle = g.strokeStyle = "#111";
  g.lineCap = "round";
  for (const [x, side] of [[196, -1], [316, 1]]) {
    g.beginPath();
    g.ellipse(x, 102, 19, 23, 0, 0, 7);
    g.fill();
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(x - 25, 62 - side * 3);
    g.quadraticCurveTo(x, 50, x + 25, 62 + side * 3);
    g.stroke();
  }
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(208, 158);
  g.quadraticCurveTo(262, 198, 310, 150);
  g.stroke();
  g.fillStyle = "#fff";
  for (const x of [203, 323]) {
    g.beginPath();
    g.arc(x, 93, 7, 0, 7);
    g.fill();
  }
};

/** The front of the hoodie: collar, drawstrings, pocket and a small chip badge. */
const drawHoodie: Draw = (g) => {
  g.lineCap = g.lineJoin = "round";
  const line = (width: number, colour: string, points: [number, number][]) => {
    g.lineWidth = width;
    g.strokeStyle = colour;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const shade = "rgba(0,0,0,.45)";
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(120, 0);
  g.quadraticCurveTo(190, 112, 260, 0);
  g.fill();
  g.fillStyle = "#d9dde2";
  g.beginPath();
  g.moveTo(152, 0);
  g.quadraticCurveTo(190, 62, 228, 0);
  g.fill();
  line(9, "#f4f4f4", [[165, 55], [158, 140]]);
  line(9, "#f4f4f4", [[215, 55], [222, 124]]);
  line(13, "#a0a5a9", [[158, 142], [157, 156]]);
  line(13, "#a0a5a9", [[222, 126], [223, 140]]);
  line(7, shade, [[75, 305], [108, 212], [272, 212], [305, 305]]);
  line(10, shade, [[20, 306], [360, 306]]);
  g.fillStyle = "#f4f4f4";
  g.fillRect(250, 110, 46, 46);
  for (const a of [260, 273, 286]) {
    line(5, "#f4f4f4", [[a, 100], [a, 166]]);
    line(5, "#f4f4f4", [[240, a - 140], [306, a - 140]]);
  }
  g.fillStyle = "#1b2a34";
  g.fillRect(261, 121, 24, 24);
};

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
  const skin = plastic("#7c503a");
  const dark = plastic("#1b2a34");
  const hoodie = plastic("#0055bf");
  const shoe = plastic("#f4f4f4");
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
  const print = (parent: THREE.Object3D, width: number, height: number, texture: THREE.Texture, y: number, back = false) => {
    const made = mesh(parent, new THREE.PlaneGeometry(width, height), decal(texture));
    made.castShadow = false;
    made.position.set(0, y, back ? 10.15 : -10.15);
    made.rotation[back ? "z" : "x"] = Math.PI;
  };

  const torso = part(0, 0, 0, 0, -18, 0);
  mesh(torso, shapes["973"], hoodie);
  print(torso, 38, 32, canvasTexture(380, 320, drawHoodie), 16);
  // My 88x31 button, printed on the back.
  new THREE.TextureLoader().load("/buttons/yoshi-jeremy.gif", (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    print(torso, 29, (29 * 31) / 88, texture, 14, true);
  });

  const head = part(0, -24, 0, 0, -44, 0);
  const neck = group(head);
  mesh(neck, shapes["3626c"], skin);
  const face = mesh(neck, new THREE.CylinderGeometry(13.08, 13.08, 17, 48, 1, true, -1.25, 2.5), decal(canvasTexture(512, 256, drawFace)));
  face.castShadow = false;
  face.position.y = 10.5;
  face.rotation.x = Math.PI;
  const hair = group(part(0, -24, 0, 0, -74, 0));
  mesh(hair, shapes["87995"], plastic("#161616"));

  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const swing = group(part(side * 15.55, 8, 0, side * 30, -18, 0));
    arms.push(swing);
    mesh(swing, shapes[side < 0 ? "3818" : "3819"], hoodie).rotation.z = side < 0 ? 0.172 : -0.172;
    const hand = mesh(swing, shapes["3820"], skin);
    const k = side < 0 ? 1 : -1;
    hand.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().set(0.985, 0.123 * k, -0.12 * k, 0, -0.17 * k, 0.71, -0.696, 0, 0, 0.707, 0.707, 0, 0, 0, 0, 1),
    );
    hand.position.set(side * 8.15, 17.8, -10);
  }
  mesh(part(0, 32, 0, 0, -4, 0), shapes["3815"], dark);
  for (const side of [-1, 1]) {
    const leg = part(0, 44, 0, side * 20, 8, 0);
    mesh(leg, shapes[side < 0 ? "3816" : "3817"], dark);
    mesh(leg, new THREE.BoxGeometry(17.6, 6, 1), shoe).position.set(side * 10.5, 25, -10.8);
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
    for (const turned of [neck, hair]) turned.rotation.y += (look - turned.rotation.y) * ease;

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
