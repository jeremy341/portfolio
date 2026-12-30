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

/** My face: thick brows, heavy-lidded eyes, a thin moustache and soft chin hair. The glasses are 3D. */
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
  g.fillStyle = "#a0534c";
  g.beginPath();
  g.moveTo(224, 188);
  g.quadraticCurveTo(240, 178, 256, 183);
  g.quadraticCurveTo(272, 178, 288, 188);
  g.quadraticCurveTo(278, 212, 256, 212);
  g.quadraticCurveTo(234, 212, 224, 188);
  g.fill();
  g.strokeStyle = "#5a2620";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(224, 188);
  g.quadraticCurveTo(256, 195, 288, 188);
  g.stroke();
  // A thin moustache, lighter in the middle.
  for (const side of [-1, 1]) {
    hair(g, 70, (a, b) => [256 + side * (5 + a * 38), 166 + a * a * 15 + b * 7], side * 0.9);
  }
  // Soft hair along the bottom of the chin, fading out towards the jaw.
  hair(g, 130, (a, b) => {
    const x = (a - 0.5) * 92;
    return [256 + x, 240 - (x * x) / 130 + b * 15];
  }, 0);
  hair(g, 60, (a, b) => [256 + (a - 0.5) * 30, 238 + b * 17], 0);
};

/** Short separate strokes, placed by the same sequence on every visit. */
function hair(g: CanvasRenderingContext2D, count: number, at: (a: number, b: number) => number[], lean: number) {
  g.strokeStyle = "rgba(14,8,6,.62)";
  g.lineWidth = 2.2;
  for (let i = 1; i <= count; i++) {
    const [x, y] = at((i * 0.618) % 1, (i * 0.755) % 1);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + lean * 6, y + 6);
    g.stroke();
  }
}

/** My puffer jacket, hanging open over a black hoodie. */
const drawJacket: Draw = (g) => {
  g.lineCap = g.lineJoin = "round";
  const stroke = (width: number, colour: string, points: [number, number][]) => {
    g.lineWidth = width;
    g.strokeStyle = colour;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  // The hoodie shows where the zip is open.
  g.fillStyle = "#151517";
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(252, 0);
  g.lineTo(230, 320);
  g.lineTo(150, 320);
  g.fill();
  for (const [from, to] of [[128, 150], [252, 230]]) stroke(9, "#26262b", [[from, 0], [to, 320]]);
  stroke(5, "#9a9ca2", [[134, 12], [154, 312]]);
  // Drawstrings.
  stroke(8, "#8b8a90", [[172, 22], [168, 160]]);
  stroke(8, "#8b8a90", [[208, 22], [212, 148]]);
  // The quilting of the puffer, a seam and its shadow.
  for (const [y, left, right] of [[112, 137, 243], [212, 143, 237]]) {
    for (const [from, to] of [[4, left], [right, 376]]) {
      stroke(8, "rgba(10,10,14,.55)", [[from, y], [to, y + 4]]);
      stroke(4, "rgba(255,255,255,.22)", [[from, y - 7], [to, y - 3]]);
    }
  }
  stroke(10, "#2c2d32", [[0, 306], [150, 306]]);
  stroke(10, "#2c2d32", [[230, 306], [380, 306]]);
};

/** Splits a shape in two at a height, so one moulding can carry two colours. */
function splitAt(geometry: THREE.BufferGeometry, height: number) {
  const at = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const halves = [0, 1].map(() => ({ position: [] as number[], normal: [] as number[] }));
  for (let i = 0; i < at.count; i += 3) {
    const half = halves[(at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3 < height ? 0 : 1];
    for (let k = i; k < i + 3; k++) {
      half.position.push(at.getX(k), at.getY(k), at.getZ(k));
      half.normal.push(normal.getX(k), normal.getY(k), normal.getZ(k));
    }
  }
  return halves.map((half) => {
    const made = new THREE.BufferGeometry();
    made.setAttribute("position", new THREE.Float32BufferAttribute(half.position, 3));
    made.setAttribute("normal", new THREE.Float32BufferAttribute(half.normal, 3));
    return made;
  });
}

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
  const black = plastic("#141416");
  const jacket = plastic("#43454a");
  const jeans = plastic("#141416");
  const white = plastic("#f4f4f4");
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
  mesh(torso, shapes["973"], jacket);
  const front = mesh(torso, new THREE.PlaneGeometry(37, 31), decal(canvasTexture(380, 320, drawJacket)));
  front.castShadow = false;
  front.position.set(0, 16, -10.15);
  front.rotation.x = Math.PI;
  // Cloth is less shiny than the rest, which keeps the black from reading as blue.
  const cloth = black.clone();
  cloth.roughness = 0.6;
  cloth.clearcoat = 0.1;
  cloth.envMapIntensity = 0.5;
  mesh(torso, shapes["15428"], cloth);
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
  // The sides are faded: skin shows through under the longer hair on top.
  const [top, sides] = splitAt(shapes["79688"], 5);
  mesh(hair, top, hairPlastic);
  mesh(hair, sides, plastic("#24140c"));

  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const swing = group(part(side * 15.55, 8, 0, side * 30, -18, 0));
    arms.push(swing);
    mesh(swing, shapes[side < 0 ? "3818" : "3819"], jacket).rotation.z = side < 0 ? 0.172 : -0.172;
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
    // Black sneakers moulded onto the legs, on a white sole.
    const [trousers, foot] = splitAt(shapes[side < 0 ? "3816" : "3817"], 18);
    mesh(leg, trousers, jeans);
    mesh(leg, foot, black);
    // The sole sits just above the studs, which would otherwise hide it.
    foot.computeBoundingBox();
    const { min, max } = foot.boundingBox!;
    const sole = mesh(leg, new THREE.BoxGeometry(max.x - min.x + 0.8, 2.4, max.z - min.z + 0.8), white);
    sole.position.set((min.x + max.x) / 2, 22.8, (min.z + max.z) / 2);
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
